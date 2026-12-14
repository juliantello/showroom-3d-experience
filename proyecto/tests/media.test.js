import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { PRODUCTS } from '../src/data/products.js'

/**
 * Recursos multimedia del S4c, generados con Blender (proyecto/blender/):
 * - promo_video.py → public/media/promo.webm (VP9 + Opus), promo.mp4 (H.264 + AAC,
 *   respaldo para Safari) y promo-poster.webp.
 * - matcap.py → public/images/matcaps/clay.webp.
 * Se leen las cabeceras de los archivos sin decodificarlos. Los videos no cuentan
 * en el presupuesto de modelos, pero tienen el suyo.
 */
const MEDIA = new URL('../public/media/', import.meta.url)
const MATCAP = new URL('../public/images/matcaps/clay.webp', import.meta.url)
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
  assert.ok(existsSync(MATCAP), 'falta public/images/matcaps/clay.webp (npm run media:matcap)')
  const { width, height } = webpSize(readFileSync(MATCAP))
  assert.equal(width, 256)
  assert.equal(height, 256)
  assert.ok(statSync(MATCAP).size < 60 * 1024)
})
