"""
Música de ambiente del showroom en bucle sin cortes (corrección del 2026-12-14).

Ejecutar desde proyecto/:  npm run media:ambient

Fuente: «Friday Routine», de Michael Ramir C. (Mixkit, https://mixkit.co/free-stock-music),
con la licencia gratuita de Mixkit: uso libre en proyectos, sin redistribuir el archivo
suelto. El original va en proyecto/audio-fuentes/ (fuera de git, 3,2 MB).

El tema termina con un fundido a silencio: en bucle se oiría un hueco cada vuelta.
1. Se busca el final de la música antes del fundido (energía por ventanas de 0,25 s).
2. Bucle con fundido cruzado de igual potencia: y = x[F:E] y sus últimos F segundos se
   mezclan con x[0:F] (el inicio entra mientras el final sale). Al volver a y[0] = x[F] la
   señal sigue justo donde iba la mezcla: no hay salto.
3. Márgenes: se añaden PAD segundos del final de y delante y del inicio de y detrás. El
   codificador MP3 mete un retardo inicial que no todos los navegadores quitan; con los
   márgenes, la web repite el tramo [loopStart, loopEnd] (AudioBufferSourceNode) y un
   retardo constante desplaza los dos puntos por igual: el empalme sigue siendo continuo.
4. Nivel: se normaliza a TARGET_RMS (el volumen final lo pone la web, AMBIENT_MUSIC.volume).

Salidas: public/media/ambient.mp3 (MP3 128 kbps, estéreo, 44,1 kHz) y
blender/renders/ambient_loop.json (puntos del bucle; tests/media.test.js comprueba que
coinciden con AMBIENT_MUSIC en sceneConfig.js).
"""

import json
import os

import aud
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
SOURCE = os.path.join(PROJECT, 'audio-fuentes', 'sonido_ ambiente.mp3')
OUTPUT = os.path.join(PROJECT, 'public', 'media', 'ambient.mp3')
INFO = os.path.join(HERE, 'renders', 'ambient_loop.json')

RATE = 44100
CROSSFADE = 3.0      # s de fundido cruzado en el empalme
PAD = 0.5            # s de margen a cada lado del bucle
WINDOW = 0.25        # s por ventana al medir la energía
END_THRESHOLD = 0.5  # el final de la música: última ventana con más de la mitad de la energía típica
TARGET_RMS = 0.1     # ≈ −20 dBFS
BITRATE = 128000


def log(message):
    print(f'[ambiente] {message}', flush=True)


def rms(block):
    return float(np.sqrt(np.mean(block.astype(np.float64) ** 2)))


def music_end(x, rate):
    """Índice donde termina la música antes del fundido final."""
    size = int(WINDOW * rate)
    energies = [rms(x[i:i + size]) for i in range(0, len(x) - size, size)]
    typical = float(np.median(energies))
    last = max(i for i, energy in enumerate(energies) if energy > END_THRESHOLD * typical)
    return (last + 1) * size


def seamless_loop(x, end, fade):
    """y = x[fade:end] con sus últimos `fade` muestras mezcladas con x[0:fade] (igual potencia)."""
    y = x[fade:end].copy()
    t = np.linspace(0.0, 1.0, fade, endpoint=False)[:, None]
    fade_in = np.sin(t * np.pi / 2)
    fade_out = np.cos(t * np.pi / 2)
    y[-fade:] = x[end - fade:end] * fade_out + x[:fade] * fade_in
    return y


def main():
    if not os.path.exists(SOURCE):
        # audio-fuentes/ no va en git: en otro equipo se conserva el ambient.mp3 del repositorio.
        if os.path.exists(OUTPUT):
            log(f'sin el original ({SOURCE}); se conserva {OUTPUT}')
            return
        raise SystemExit(f'Falta la música de origen: {SOURCE}')
    sound = aud.Sound(SOURCE).resample(RATE, False)
    x = sound.data().astype(np.float32)
    if x.ndim == 1:
        x = x[:, None]
    if x.shape[1] == 1:
        x = np.repeat(x, 2, axis=1)
    log(f'origen: {len(x) / RATE:.2f} s, {x.shape[1]} canales')

    end = music_end(x, RATE)
    fade = int(CROSSFADE * RATE)
    y = seamless_loop(x, end, fade)
    log(f'final de la música en {end / RATE:.2f} s; bucle de {len(y) / RATE:.2f} s')

    # El empalme: diferencia entre la última muestra y la primera frente al paso típico.
    jump = float(np.abs(y[-1] - y[0]).max())
    step = float(np.percentile(np.abs(np.diff(y[:RATE], axis=0)), 99))
    log(f'salto en el empalme {jump:.4f} (paso típico p99 {step:.4f})')

    y *= TARGET_RMS / rms(y)
    peak = float(np.abs(y).max())
    if peak > 0.98:
        y *= 0.98 / peak
        log(f'pico limitado ({peak:.2f} → 0,98)')

    pad = int(PAD * RATE)
    padded = np.concatenate([y[-pad:], y, y[:pad]]).astype(np.float32)
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    if os.path.exists(OUTPUT):
        os.remove(OUTPUT)
    aud.Sound.buffer(padded, RATE).write(
        OUTPUT, RATE, aud.CHANNELS_STEREO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, BITRATE, 4096,
    )

    info = {
        'source': 'Friday Routine — Michael Ramir C. (Mixkit, licencia gratuita de Mixkit)',
        'loopStart': round(PAD, 4),
        'loopEnd': round(PAD + len(y) / RATE, 4),
        'loopSeconds': round(len(y) / RATE, 4),
        'rate': RATE,
        'jump': round(jump, 5),
        'typicalStep': round(step, 5),
    }
    with open(INFO, 'w', encoding='utf-8') as handle:
        json.dump(info, handle, ensure_ascii=False, indent=2)
        handle.write('\n')
    log(f'{OUTPUT}: {os.path.getsize(OUTPUT) / 1024:.0f} KB; bucle {info["loopStart"]}–{info["loopEnd"]} s')


main()
