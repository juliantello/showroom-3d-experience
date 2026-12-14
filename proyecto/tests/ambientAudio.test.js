import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AMBIENT_MUSIC, PROMO_VIDEO } from '../src/config/sceneConfig.js'
import { createShowroomAudio } from '../src/utils/showroomAudio.js'

/**
 * Música de ambiente (corrección del 2026-12-14): «Friday Routine» (Mixkit) preparada
 * con blender/ambient_audio.py, en bucle sin cortes con Web Audio. La TV del video
 * queda en silencio (PROMO_VIDEO.sound = false) porque chocaba con la música.
 */
const MUSIC = new URL(`../public/${AMBIENT_MUSIC.src}`, import.meta.url)
const LOOP_INFO = new URL('../blender/renders/ambient_loop.json', import.meta.url)

test('ambient.mp3 existe, es MP3 y pesa menos de 2 MB', () => {
  assert.ok(existsSync(MUSIC), 'falta public/media/ambient.mp3: npm run media:ambient')
  const head = readFileSync(MUSIC).subarray(0, 3)
  const isMp3 = head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)
  assert.ok(isMp3, 'cabecera MP3')
  assert.ok(statSync(MUSIC).size < 2 * 1024 * 1024, `${statSync(MUSIC).size} bytes`)
})

test('los puntos del bucle de la web son los que calculó Blender', () => {
  const info = JSON.parse(readFileSync(LOOP_INFO, 'utf8'))
  assert.equal(AMBIENT_MUSIC.loopStart, info.loopStart)
  assert.equal(AMBIENT_MUSIC.loopEnd, info.loopEnd)
  assert.ok(info.loopSeconds >= 60 && info.loopSeconds <= 120, `bucle de ${info.loopSeconds} s`)
  assert.ok(info.jump < info.typicalStep, 'el empalme no salta más que un paso normal de la señal')
  assert.ok(AMBIENT_MUSIC.volume > 0 && AMBIENT_MUSIC.volume <= 1)
})

test('la TV del video queda en silencio y conserva el audio 3D desactivado', () => {
  assert.equal(PROMO_VIDEO.sound, false)
  const source = readFileSync(new URL('../src/components/scene/store/PromoTv.jsx', import.meta.url), 'utf8')
  assert.match(source, /useVideoSound\(video, PROMO_VIDEO\.sound && soundEnabled\)/)
  assert.match(source, /\{PROMO_VIDEO\.sound && <PromoAudio video=\{video\} \/>\}/)
})

// --- AudioContext simulado: registra qué fuentes se crean y arrancan. ---
function fakeContext() {
  const param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} })
  const node = (extra = {}) => ({ connect: (next) => next ?? {}, ...extra })
  const log = { buffers: [], oscillators: 0, closed: false }
  const context = {
    log,
    currentTime: 0,
    state: 'running',
    destination: {},
    resume() {},
    close() {
      log.closed = true
    },
    createGain: () => node({ gain: param() }),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }),
    createOscillator() {
      log.oscillators += 1
      return node({ frequency: param(), detune: param(), start() {}, stop() {} })
    },
    createBufferSource() {
      const source = node({
        start(when, offset) {
          source.started = { when, offset }
        },
        stop(at) {
          source.stopped = at
        },
      })
      log.buffers.push(source)
      return source
    },
  }
  return context
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const MUSIC_OPTIONS = { url: 'ambient.mp3', loopStart: 0.5, loopEnd: 91.75, volume: 0.35 }

test('suena la música en bucle desde loopStart cuando se carga', async () => {
  const context = fakeContext()
  const audio = createShowroomAudio({
    music: MUSIC_OPTIONS,
    createContext: () => context,
    loadBuffer: async () => ({ duration: 92.25 }),
  })
  audio.start()
  assert.equal(audio.playing, null, 'mientras carga no suena nada')
  await settle()
  assert.equal(audio.playing, 'music')
  const [source] = context.log.buffers
  assert.equal(source.loop, true)
  assert.equal(source.loopStart, 0.5)
  assert.equal(source.loopEnd, 91.75)
  assert.equal(source.started.offset, 0.5)
  assert.equal(context.log.oscillators, 0, 'sin el acorde sintetizado')

  audio.stop()
  assert.equal(audio.playing, null)
  assert.ok(source.stopped > 0, 'se detiene tras el fundido')
  audio.start()
  assert.equal(audio.playing, 'music', 'al reactivarlo no vuelve a descargar')
  assert.equal(context.log.buffers.length, 2)
  audio.dispose()
  assert.ok(context.log.closed)
})

test('si la música no carga, suena el acorde de los Sprint 1-2', async () => {
  const context = fakeContext()
  const audio = createShowroomAudio({
    music: MUSIC_OPTIONS,
    createContext: () => context,
    loadBuffer: async () => {
      throw new Error('404')
    },
  })
  audio.start()
  await settle()
  assert.equal(audio.playing, 'pad')
  assert.ok(context.log.oscillators > 0)
})

test('si se desactiva el sonido mientras carga, la música no arranca', async () => {
  const context = fakeContext()
  const audio = createShowroomAudio({
    music: MUSIC_OPTIONS,
    createContext: () => context,
    loadBuffer: async () => ({ duration: 92.25 }),
  })
  audio.start()
  audio.stop()
  await settle()
  assert.equal(audio.playing, null)
  assert.equal(context.log.buffers.length, 0)
})

test('sin música configurada suena el acorde (como antes)', () => {
  const context = fakeContext()
  const audio = createShowroomAudio({ createContext: () => context })
  audio.start()
  assert.equal(audio.playing, 'pad')
})
