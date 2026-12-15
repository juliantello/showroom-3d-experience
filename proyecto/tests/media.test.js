import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { PRODUCTS } from '../src/data/products.js'
import { AD_SCREENS } from '../src/data/storeLayout.js'
import { KIOSK, MATCAP, PROMO_VIDEO } from '../src/config/sceneConfig.js'
import { avatarCoversKiosk, kioskDistanceFactor, pickVideoSource, rectsOverlap, screenFrame, screenRect } from '../src/utils/media.js'

/**
 * Recursos multimedia del S4c, generados con Blender (proyecto/blender/):
 * - promo_video.py → public/media/promo.webm (VP9 + Opus), promo.mp4 (H.264 + AAC,
 *   respaldo para Safari) y promo-poster.webp.
 * - matcap.py → public/images/matcaps/clay.webp.
 * Se leen las cabeceras de los archivos sin decodificarlos. Los videos no cuentan
 * en el presupuesto de modelos, pero tienen el suyo.
 */
const MEDIA = new URL('../public/media/', import.meta.url)
const MATCAP_FILE = new URL('../public/images/matcaps/clay.webp', import.meta.url)
const PROMO_SCRIPT = new URL('../blender/promo_video.py', import.meta.url)
const MAX_VIDEO_BYTES = 3 * 1024 * 1024
const PROMO_SECONDS = 12

const read = (name) => readFileSync(new URL(name, MEDIA))

/** Ancho y alto de un WebP (formatos VP8, VP8L y VP8X). */
function webpSize(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP')
  const chunk = buffer.toString('ascii', 12, 16)
  if (chunk === 'VP8X') {
    return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) }
  }
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21)
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) }
  }
  assert.equal(chunk, 'VP8 ')
  return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff }
}

/** Duración (s) de un MP4 leída de la caja mvhd (versión 0 o 1). */
function mp4Duration(buffer) {
  const at = buffer.indexOf('mvhd')
  assert.ok(at > 0, 'el MP4 no tiene caja mvhd')
  const version = buffer[at + 4]
  if (version === 1) {
    return Number(buffer.readBigUInt64BE(at + 28)) / buffer.readUInt32BE(at + 24)
  }
  return buffer.readUInt32BE(at + 20) / buffer.readUInt32BE(at + 16)
}

test('el video promocional existe en WebM y MP4 y respeta su presupuesto', () => {
  for (const name of ['promo.webm', 'promo.mp4']) {
    const url = new URL(name, MEDIA)
    assert.ok(existsSync(url), `falta public/media/${name} (npm run media:promo)`)
    const { size } = statSync(url)
    assert.ok(size > 100 * 1024, `${name} es sospechosamente pequeño (${size} B)`)
    assert.ok(size <= MAX_VIDEO_BYTES, `${name} pesa ${(size / 1024).toFixed(0)} KB`)
  }
})

test('promo.webm es Matroska/WebM con video VP9 y audio Opus', () => {
  const webm = read('promo.webm')
  assert.equal(webm.readUInt32BE(0), 0x1a45dfa3, 'cabecera EBML')
  assert.ok(webm.includes('webm'), 'DocType webm')
  assert.ok(webm.includes('V_VP9'), 'pista de video VP9')
  assert.ok(webm.includes('A_OPUS'), 'pista de audio Opus')
})

test('promo.mp4 es H.264 + AAC y dura lo que el bucle', () => {
  const mp4 = read('promo.mp4')
  assert.equal(mp4.toString('ascii', 4, 8), 'ftyp')
  assert.ok(mp4.includes('avc1'), 'video H.264')
  assert.ok(mp4.includes('mp4a'), 'audio AAC')
  const seconds = mp4Duration(mp4)
  assert.ok(Math.abs(seconds - PROMO_SECONDS) < 0.2, `dura ${seconds.toFixed(2)} s`)
})

test('el póster tiene la proporción 16:9 del video', () => {
  const { width, height } = webpSize(read('promo-poster.webp'))
  assert.equal(width, 960)
  assert.equal(height, 540)
})

test('el video recorre los seis productos de la tienda', () => {
  const script = readFileSync(PROMO_SCRIPT, 'utf8')
  const ids = [...script.matchAll(/dict\(id='(\w+)'/g)].map((match) => match[1])
  assert.deepEqual([...ids].sort(), PRODUCTS.map((product) => product.id).sort())
})

test('el matcap es una imagen cuadrada de 256 px', () => {
  assert.ok(existsSync(MATCAP_FILE), 'falta public/images/matcaps/clay.webp (npm run media:matcap)')
  const { width, height } = webpSize(readFileSync(MATCAP_FILE))
  assert.equal(width, 256)
  assert.equal(height, 256)
  assert.ok(statSync(MATCAP_FILE).size < 60 * 1024)
})

// --- Paso 2: integración web -------------------------------------------------

const PUBLIC = new URL('../public/', import.meta.url)

/** JSON de un GLB (cabecera de 12 bytes + fragmento JSON). */
function glbJson(name) {
  const buffer = readFileSync(new URL(`models/${name}.glb`, PUBLIC))
  const length = buffer.readUInt32LE(12)
  return JSON.parse(buffer.toString('utf8', 20, 20 + length))
}

test('la configuración del video apunta a archivos que existen y a una TV real', () => {
  for (const { src } of PROMO_VIDEO.sources) assert.ok(existsSync(new URL(src, PUBLIC)), src)
  assert.ok(existsSync(new URL(PROMO_VIDEO.poster, PUBLIC)))
  assert.ok(existsSync(new URL(MATCAP.texture, PUBLIC)))
  assert.ok(AD_SCREENS.some((screen) => screen.id === PROMO_VIDEO.screenId))
  // La primera opción es WebM (más ligera); el MP4 es el respaldo.
  assert.match(PROMO_VIDEO.sources[0].type, /webm/)
})

test('pickVideoSource elige la primera fuente que el navegador reproduce', () => {
  const sources = PROMO_VIDEO.sources
  assert.equal(pickVideoSource(sources, () => 'probably'), 'media/promo.webm')
  // Safari sin VP9: canPlayType('video/webm…') devuelve ''.
  assert.equal(pickVideoSource(sources, (type) => (type.includes('webm') ? '' : 'maybe')), 'media/promo.mp4')
  assert.equal(pickVideoSource(sources, () => ''), null)
})

test('kioskDistanceFactor: el HTML mide lo mismo que la pantalla', () => {
  // drei escala 1 px a distanceFactor / 400 unidades.
  const factor = kioskDistanceFactor(0.44, 440)
  assert.ok(Math.abs((factor / 400) * 440 - 0.44) < 1e-12)
})

/** Panel de w × h en XY con su normal hacia +Z, inclinado `tilt` rad hacia atrás y desplazado. */
function tiltedPanel(w, h, tilt, offset) {
  const corners = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h],
    [-w / 2, h],
  ]
  const positions = []
  const normals = []
  for (const [x, y] of corners) {
    positions.push(x + offset[0], y * Math.cos(tilt) + offset[1], -y * Math.sin(tilt) + offset[2])
    normals.push(0, Math.sin(tilt), Math.cos(tilt))
  }
  return { positions, normals }
}

test('screenFrame recupera medidas, centro y orientación de una pantalla inclinada', () => {
  const tilt = (12 * Math.PI) / 180
  const { positions, normals } = tiltedPanel(0.44, 0.275, tilt, [0, 0.23, 0.009])
  const frame = screenFrame(positions, normals)
  const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`)
  close(frame.width, 0.44)
  close(frame.height, 0.275)
  close(frame.normal[1], Math.sin(tilt))
  close(frame.normal[2], Math.cos(tilt))
  assert.deepEqual(frame.right, [1, 0, 0])
  // Centro: a media altura del panel y sobre su plano.
  close(frame.center[1], 0.23 + (0.275 / 2) * Math.cos(tilt))
  close(frame.center[2], 0.009 - (0.275 / 2) * Math.sin(tilt))
  // Base directa: right × up = normal.
  const [r, u, n] = [frame.right, frame.up, frame.normal]
  close(r[1] * u[2] - r[2] * u[1], n[0])
  close(r[2] * u[0] - r[0] * u[2], n[1])
  close(r[0] * u[1] - r[1] * u[0], n[2])
})

test('counter.glb tiene la pantalla que necesita el quiosco (nodo Screen dentro de Monitor)', () => {
  const json = glbJson('counter')
  const screenIndex = json.nodes.findIndex((node) => node.name === 'Screen')
  const monitor = json.nodes.find((node) => node.name === 'Monitor')
  assert.ok(screenIndex >= 0 && monitor?.children?.includes(screenIndex))
  const screen = json.nodes[screenIndex]
  const accessor = json.accessors[json.meshes[screen.mesh].primitives[0].attributes.POSITION]
  // Ancho en X: el que usa screenFrame para la escala del quiosco (0,44 m).
  assert.ok(Math.abs(accessor.max[0] - accessor.min[0] - 0.44) < 0.005)
  assert.ok(KIOSK.cssWidth >= 320 && KIOSK.maxDistance > 2)
})

test('el quiosco HTML se oculta solo si el avatar está delante y lo tapa (regresión 2026-12-14)', () => {
  assert.equal(screenRect([]), null)
  const kioskRect = screenRect([{ x: -0.2, y: 0.1 }, { x: 0.2, y: 0.4 }, { x: 0, y: 0.2 }])
  assert.deepEqual(kioskRect, { minX: -0.2, maxX: 0.2, minY: 0.1, maxY: 0.4 })
  const body = { minX: -0.1, maxX: 0.1, minY: -0.6, maxY: 0.3 }
  const aside = { minX: 0.3, maxX: 0.5, minY: -0.6, maxY: 0.3 }
  assert.ok(rectsOverlap(kioskRect, body))
  assert.ok(!rectsOverlap(kioskRect, aside))
  assert.ok(!rectsOverlap(kioskRect, null), 'sin proyección (detrás de la cámara) no tapa')

  const kiosk = { rect: kioskRect, distance: 4 }
  assert.ok(avatarCoversKiosk(kiosk, { rect: body, distance: 2.5 }), 'avatar entre la cámara y la pantalla')
  assert.ok(!avatarCoversKiosk(kiosk, { rect: body, distance: 5 }), 'avatar detrás del mostrador: el quiosco se ve')
  assert.ok(!avatarCoversKiosk(kiosk, { rect: aside, distance: 2.5 }), 'avatar al lado: el quiosco se ve')
})
