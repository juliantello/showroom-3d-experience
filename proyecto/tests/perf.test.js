import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import {
  createFrameWindow,
  formatPerfLine,
  percentile,
  rendererSnapshot,
  summarizeFrames,
} from '../src/utils/perfStats.js'
import { adjustDpr, initialDpr, maxDprFor } from '../src/utils/renderQuality.js'
import { RENDER_QUALITY } from '../src/config/sceneConfig.js'
import { PRODUCTS } from '../src/data/products.js'
import { prefetchWhenIdle } from '../src/loaders.js'
import viteConfig from '../vite.config.js'

/** Optimización (H11): medición, resolución adaptable, precarga, fragmentos y miniaturas. */

test('la ventana de fotogramas guarda las últimas N duraciones válidas', () => {
  const window = createFrameWindow(3)
  for (const ms of [10, 0, -5, Number.NaN, 20, 30, 40]) window.push(ms)
  assert.equal(window.count, 3)
  assert.deepEqual(window.values().sort((a, b) => a - b), [20, 30, 40])
})

test('percentil por rango más cercano', () => {
  assert.equal(percentile([], 0.95), 0)
  assert.equal(percentile([5], 0.95), 5)
  const values = Array.from({ length: 100 }, (_, i) => i + 1)
  assert.equal(percentile(values, 0.95), 95)
  assert.equal(percentile(values, 0), 1)
  assert.equal(percentile(values, 1), 100)
})

test('el resumen da fps medios, p95 y el peor fotograma', () => {
  assert.deepEqual(summarizeFrames([]), { fps: 0, avgMs: 0, p95Ms: 0, maxMs: 0 })
  const summary = summarizeFrames([10, 10, 10, 50])
  assert.equal(summary.avgMs, 20)
  assert.equal(summary.fps, 50)
  assert.equal(summary.p95Ms, 50)
  assert.equal(summary.maxMs, 50)
})

test('la instantánea del renderer y el texto del panel', () => {
  const info = { render: { calls: 160, triangles: 205000 }, memory: { geometries: 150, textures: 60 }, programs: [1, 2, 3] }
  const snapshot = rendererSnapshot(info)
  assert.deepEqual(snapshot, { calls: 160, triangles: 205000, geometries: 150, textures: 60, programs: 3 })
  assert.equal(rendererSnapshot({ ...info, programs: undefined }).programs, 0)
  const text = formatPerfLine(summarizeFrames([16.6, 16.8]), snapshot, 1.5)
  assert.match(text, /60 fps · dpr 1\.5/)
  assert.match(text, /160 draw calls/)
  assert.match(text, /205\.0k triángulos/)
})

test('densidad inicial: 1,5 salvo que el dispositivo tenga menos', () => {
  assert.equal(initialDpr(1), 1)
  assert.equal(initialDpr(1.25), 1.25)
  assert.equal(initialDpr(2), RENDER_QUALITY.startDpr)
  assert.equal(initialDpr(3), RENDER_QUALITY.startDpr)
  assert.equal(initialDpr(undefined), 1)
  assert.equal(initialDpr(0), 1)
  assert.equal(maxDprFor(3), RENDER_QUALITY.maxDpr)
})

test('la densidad baja y sube por pasos sin salir de sus límites', () => {
  assert.equal(adjustDpr(1.5, 'decline', 2), 1.25)
  assert.equal(adjustDpr(1.25, 'decline', 2), 1)
  assert.equal(adjustDpr(1, 'decline', 2), 1)
  assert.equal(adjustDpr(1.5, 'incline', 2), 1.75)
  assert.equal(adjustDpr(2, 'incline', 3), 2)
  // Nunca por encima de la densidad del dispositivo.
  assert.equal(adjustDpr(1, 'incline', 1), 1)
  assert.equal(adjustDpr(1.25, 'incline', 1.25), 1.25)
  // Valores fuera de la rejilla se redondean al paso.
  assert.equal(adjustDpr(1.6, 'decline', 2), 1.25)
  assert.equal(adjustDpr(1.5, 'otro', 2), 1.5)
})

/** Planificador falso: guarda la tarea y la ejecuta cuando la prueba quiere. */
function manualSchedule() {
  const tasks = []
  return { schedule: (callback) => { tasks.push(callback); return () => tasks.splice(tasks.indexOf(callback), 1) }, tasks }
}

test('la precarga ejecuta las cargas en orden, una tras otra, e ignora los fallos', async () => {
  const { schedule, tasks } = manualSchedule()
  const log = []
  const later = (name) => () => new Promise((resolve) => setTimeout(() => { log.push(name); resolve() }, 5))
  const failing = () => Promise.reject(new Error('sin red'))
  prefetchWhenIdle([later('escena'), failing, later('física')], { schedule })
  assert.deepEqual(log, [], 'no empieza hasta que el navegador queda libre')
  assert.equal(tasks.length, 1)
  await tasks[0]()
  assert.deepEqual(log, ['escena', 'física'])
})

test('cancelar la precarga (limpieza del efecto) evita lo que aún no empezó', async () => {
  const { schedule, tasks } = manualSchedule()
  const log = []
  const cancel = prefetchWhenIdle([async () => log.push('escena')], { schedule })
  cancel()
  assert.equal(tasks.length, 0, 'la tarea programada se retira')

  const second = manualSchedule()
  const stop = prefetchWhenIdle(
    [async () => { log.push('escena'); stop() }, async () => log.push('física')],
    { schedule: second.schedule },
  )
  await second.tasks[0]()
  assert.deepEqual(log, ['escena'], 'tras cancelar no se inicia la siguiente carga')
})

test('fragmentos: la bienvenida solo depende de React; Rapier queda aparte', () => {
  const chunk = viteConfig.build.rollupOptions.output.manualChunks
  const module = (path) => `C:/proyecto/node_modules/${path}`
  assert.equal(chunk(module('react/jsx-runtime.js')), 'react')
  assert.equal(chunk(module('react-dom/client.js')), 'react')
  assert.equal(chunk(module('scheduler/index.js')), 'react')
  assert.equal(chunk('\0vite/preload-helper.js'), 'react')
  assert.equal(chunk(module('three/build/three.module.js')), 'three')
  assert.equal(chunk(module('@react-three/fiber/dist/index.js')), 'r3f')
  assert.equal(chunk(module('@react-three/drei/core/useGLTF.js')), 'r3f')
  assert.equal(chunk(module('three-stdlib/loaders/GLTFLoader.js')), 'r3f')
  assert.equal(chunk(module('@react-three/rapier/dist/index.js')), undefined)
  assert.equal(chunk(module('@dimforge/rapier3d-compat/rapier.js')), undefined)
  assert.equal(chunk('C:\\proyecto\\node_modules\\react-dom\\client.js'), 'react', 'rutas de Windows')
  assert.equal(chunk('C:/proyecto/src/App.jsx'), undefined, 'el código propio lo reparte Rollup')
})

/** Cabecera de un WebP extendido (VP8X): transparencia y tamaño del lienzo. */
function webpInfo(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP')
  assert.equal(buffer.toString('ascii', 12, 16), 'VP8X', 'WebP extendido (necesario para la transparencia)')
  return { alpha: (buffer[20] & 0x10) !== 0, width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 }
}

test('miniaturas: WebP de 360 px con transparencia y menos de 40 KB cada una', () => {
  let total = 0
  for (const product of PRODUCTS) {
    assert.match(product.image, /\.webp$/, `${product.id}: WebP`)
    const file = new URL(`../public/${product.image}`, import.meta.url)
    const info = webpInfo(readFileSync(file))
    assert.ok(info.alpha, `${product.id}: con transparencia`)
    assert.deepEqual([info.width, info.height], [360, 360], `${product.id}: 360 × 360`)
    const size = statSync(file).size
    assert.ok(size < 40 * 1024, `${product.id}: ${size} bytes`)
    total += size
  }
  assert.ok(total < 200 * 1024, `seis miniaturas: ${(total / 1024).toFixed(0)} KB (antes 1,5 MB en PNG)`)
})

test('el original de cada miniatura (640 px) se conserva para regenerarla', () => {
  for (const product of PRODUCTS) {
    const master = new URL(`../blender/renders/${product.id}_miniatura.png`, import.meta.url)
    const png = readFileSync(master)
    assert.equal(png.readUInt32BE(16), 640, `${product.id}: ancho del original`)
  }
})
