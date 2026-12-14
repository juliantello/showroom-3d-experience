/**
 * Sonido del showroom con Web Audio (HU14).
 *
 * - Ambiente: desde el 2026-12-14, música en bucle sin cortes («Friday Routine», de
 *   Michael Ramir C., Mixkit; preparada con blender/ambient_audio.py). Se descarga y
 *   decodifica al activarse el sonido y se repite el tramo [loopStart, loopEnd] con un
 *   AudioBufferSourceNode (el elemento <audio> deja un hueco al volver a empezar).
 *   Si la música no se puede cargar, suena el acorde sintetizado de los Sprint 1-2.
 * - Aviso de selección: campanilla corta sintetizada.
 *
 * El AudioContext se crea en la primera llamada a start(), que siempre ocurre tras
 * un gesto del usuario (activar el sonido), como exigen los navegadores.
 *
 * options.music: { url, loopStart, loopEnd, volume } o null (solo el acorde).
 * options.createContext / options.loadBuffer: se sustituyen en las pruebas.
 */
const PAD_VOLUME = 0.05
const FADE_SECONDS = 1.2
const PAD_NOTES = [110, 164.81, 220.0, 277.18] // La2, Mi3, La3, Do#4 (acorde de La mayor)

function browserContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  return AudioContextClass ? new AudioContextClass() : null
}

async function fetchBuffer(context, url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return context.decodeAudioData(await response.arrayBuffer())
}

export function createShowroomAudio({ music = null, createContext = browserContext, loadBuffer = fetchBuffer } = {}) {
  let context = null
  let master = null
  let current = null // fuente sonando: música o acorde ({ kind, stop(at) })
  let playing = false
  let buffer = null
  let loading = null
  let musicFailed = !music

  const ensureContext = () => {
    if (context) return context
    context = createContext()
    if (!context) return null
    master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    return context
  }

  /** Acorde sostenido con un leve vibrato de volumen (LFO): el ambiente de los Sprint 1-2. */
  const buildPad = () => {
    const output = context.createGain()
    output.gain.value = PAD_VOLUME
    output.connect(master)

    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 900
    filter.Q.value = 0.7
    filter.connect(output)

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
      kind: 'pad',
      stop(at) {
        voices.forEach((osc) => osc.stop(at))
        lfo.stop(at)
      },
    }
  }

  /** Música en bucle: empieza en loopStart y repite [loopStart, loopEnd]. */
  const buildMusic = () => {
    const gain = context.createGain()
    gain.gain.value = music.volume
    gain.connect(master)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = music.loopStart
    source.loopEnd = Math.min(music.loopEnd, buffer.duration)
    source.connect(gain)
    source.start(context.currentTime, music.loopStart)
    return { kind: 'music', stop: (at) => source.stop(at) }
  }

  /** Pone a sonar la música (o el acorde si no hay música) si aún no suena nada. */
  const ensureSource = () => {
    if (current || !playing) return
    if (buffer) {
      current = buildMusic()
    } else if (musicFailed) {
      current = buildPad()
    } else if (!loading) {
      loading = loadBuffer(context, music.url)
        .then((decoded) => {
          buffer = decoded
        })
        .catch(() => {
          musicFailed = true
        })
        .finally(() => {
          loading = null
          if (context) ensureSource()
        })
    }
  }

  return {
    /** Inicia (o reanuda) el ambiente con un fundido de entrada. */
    start() {
      if (!ensureContext()) return
      context.resume()
      playing = true
      const now = context.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(1, now + FADE_SECONDS)
      ensureSource()
    },

    /** Detiene el ambiente con un fundido de salida. */
    stop() {
      playing = false
      if (!context || !current) return
      const now = context.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(0, now + FADE_SECONDS / 2)
      current.stop(now + FADE_SECONDS / 2 + 0.05)
      current = null
    },

    /** Qué suena ahora: 'music', 'pad' o null (para las pruebas y la depuración). */
    get playing() {
      return current?.kind ?? null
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
      playing = false
      if (!context) return
      context.close()
      context = null
      master = null
      current = null
    },
  }
}
