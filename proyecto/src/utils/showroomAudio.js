/**
 * Sonido del showroom generado con Web Audio (HU14).
 * No usa archivos de audio: el ambiente es un acorde suave de osciladores
 * filtrados y el aviso de selección es una campanilla corta. Así no hay
 * descargas ni licencias de terceros.
 *
 * El AudioContext se crea en la primera llamada a start(), que siempre
 * ocurre tras un gesto del usuario (activar el sonido), como exigen los
 * navegadores para reproducir audio.
 */
const AMBIENT_VOLUME = 0.05
const FADE_SECONDS = 1.2
const PAD_NOTES = [110, 164.81, 220.0, 277.18] // La2, Mi3, La3, Do#4 (acorde de La mayor)

export function createShowroomAudio() {
  let context = null
  let master = null
  let pad = null

  const ensureContext = () => {
    if (context) return context
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return null
    context = new AudioContextClass()
    master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    return context
  }

  /** Acorde sostenido con un leve vibrato de volumen (LFO). */
  const buildPad = () => {
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 900
    filter.Q.value = 0.7
    filter.connect(master)

    const lfo = context.createOscillator()
    const lfoDepth = context.createGain()
    lfo.frequency.value = 0.15
    lfoDepth.gain.value = 0.25
    lfo.connect(lfoDepth)

    const voices = PAD_NOTES.map((frequency, index) => {
      const osc = context.createOscillator()
      const gain = context.createGain()
      osc.type = index % 2 === 0 ? 'sine' : 'triangle'
      osc.frequency.value = frequency
      osc.detune.value = (index - 1.5) * 4 // ligera desafinación para dar "cuerpo"
      gain.gain.value = 0.5 / PAD_NOTES.length + 0.1
      lfoDepth.connect(gain.gain)
      osc.connect(gain).connect(filter)
      osc.start()
      return osc
    })
    lfo.start()

    return {
      stop(at) {
        voices.forEach((osc) => osc.stop(at))
        lfo.stop(at)
      },
    }
  }

  return {
    /** Inicia (o reanuda) el ambiente con un fundido de entrada. */
    start() {
      if (!ensureContext()) return
      context.resume()
      if (!pad) pad = buildPad()
      const now = context.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(AMBIENT_VOLUME, now + FADE_SECONDS)
    },

    /** Detiene el ambiente con un fundido de salida. */
    stop() {
      if (!context || !pad) return
      const now = context.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(0, now + FADE_SECONDS / 2)
      pad.stop(now + FADE_SECONDS / 2 + 0.05)
      pad = null
    },

    /** Campanilla breve al seleccionar un producto. */
    chime() {
      if (!context || context.state !== 'running') return
      const now = context.currentTime
      ;[880, 1318.5].forEach((frequency, index) => {
        const osc = context.createOscillator()
        const gain = context.createGain()
        osc.type = 'sine'
        osc.frequency.value = frequency
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.exponentialRampToValueAtTime(index === 0 ? 0.12 : 0.05, now + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7)
        osc.connect(gain).connect(context.destination)
        osc.start(now)
        osc.stop(now + 0.75)
      })
    },

    /** Libera el contexto de audio (al salir del showroom). */
    dispose() {
      if (!context) return
      context.close()
      context = null
      master = null
      pad = null
    },
  }
}
