"""
Pista de audio del video promocional (hito S4c), sintetizada por código: sin
grabaciones ni bibliotecas de sonidos de terceros, así no hay licencias que
revisar.

- Fondo («pad»): acorde suave de senos con un trémolo lento. Todas las
  frecuencias son múltiplos de 1 / duración, así la onda es periódica y el
  bucle del video no hace clic al volver al principio.
- Campanas: un golpe por producto, al empezar cada tramo del video. Cada golpe
  suma parciales inarmónicos (como una campana o un vibráfono) con caída
  exponencial; se apaga antes del siguiente.

Solo usa numpy (incluido en Blender) y el módulo estándar wave.
"""

import math
import wave

import numpy as np

SAMPLE_RATE = 48000

# Acorde de La mayor con novena (Hz), la misma tonalidad que el ambiente de la web
# (utils/showroomAudio.js: La, Mi, La, Do#): cerca de la TV suenan juntos sin chocar.
# quantize() los ajusta a múltiplos de 1/duración.
PAD_CHORD = (110.0, 164.81, 220.0, 277.18, 329.63, 493.88)
PAD_WEIGHTS = (0.9, 0.55, 0.6, 0.35, 0.3, 0.12)
# Escala pentatónica de La mayor para las campanas (una nota por tramo).
BELL_NOTES = (880.0, 987.77, 1108.73, 1318.51, 1479.98, 1760.0)
BELL_PARTIALS = ((1.0, 1.0), (2.76, 0.42), (5.40, 0.18), (8.93, 0.07))


def quantize(frequency, duration):
    """Frecuencia más cercana que da un número entero de ciclos en `duration` segundos."""
    return max(1, round(frequency * duration)) / duration


def pad(duration, rate=SAMPLE_RATE, level=0.16):
    t = np.arange(int(round(duration * rate))) / rate
    out = np.zeros_like(t)
    for i, (freq, weight) in enumerate(zip(PAD_CHORD, PAD_WEIGHTS)):
        f = quantize(freq, duration)
        # Trémolo de 2 ciclos por bucle, desfasado por voz: el acorde «respira».
        tremolo = 0.75 + 0.25 * np.sin(2 * math.pi * 2 / duration * t + i * 1.1)
        out += weight * tremolo * np.sin(2 * math.pi * f * t + i * 0.7)
    return level * out / sum(PAD_WEIGHTS)


def bell(frequency, length, rate=SAMPLE_RATE, decay=3.2):
    t = np.arange(int(round(length * rate))) / rate
    out = np.zeros_like(t)
    for ratio, weight in BELL_PARTIALS:
        # Los parciales agudos se apagan antes.
        out += weight * np.exp(-decay * ratio ** 0.5 * t) * np.sin(2 * math.pi * frequency * ratio * t)
    attack = np.minimum(1.0, t / 0.004)  # 4 ms de ataque: sin clic
    return out * attack


def soundtrack(duration, hits, rate=SAMPLE_RATE, bell_level=0.32, peak=0.7):
    """
    Pista completa: pad + una campana en cada instante de `hits` (s). Devuelve
    muestras float en [-peak, peak]. Cada campana debe caber antes del final.
    """
    total = int(round(duration * rate))
    out = pad(duration, rate)
    for index, start in enumerate(hits):
        begin = int(round(start * rate))
        length = min(1.9, duration - start)
        note = bell(BELL_NOTES[index % len(BELL_NOTES)], length, rate)
        end = min(total, begin + note.size)
        out[begin:end] += bell_level * note[:end - begin]
    return out * (peak / np.max(np.abs(out)))


def write_wav(path, samples, rate=SAMPLE_RATE):
    """WAV mono de 16 bits."""
    data = (np.clip(samples, -1.0, 1.0) * 32767).astype('<i2')
    with wave.open(path, 'wb') as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(data.tobytes())
