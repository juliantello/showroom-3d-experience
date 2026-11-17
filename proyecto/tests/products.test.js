import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PRODUCTS, findProductById } from '../src/data/products.js'
import { ROOM_LIMITS, OBSTACLES } from '../src/utils/collision.js'
import { CAMERA, NAVIGATION } from '../src/config/sceneConfig.js'

/** Pruebas de integridad de los datos de productos (HU02, HU05, HU06). */

test('hay al menos tres productos con id único', () => {
  assert.ok(PRODUCTS.length >= 3)
  const ids = new Set(PRODUCTS.map((p) => p.id))
  assert.equal(ids.size, PRODUCTS.length)
})

test('cada producto tiene los datos que muestra el panel', () => {
  for (const p of PRODUCTS) {
    assert.ok(p.name?.length > 0, `${p.id}: nombre`)
    assert.ok(p.description?.length > 0, `${p.id}: descripción`)
    assert.ok(Array.isArray(p.features) && p.features.length > 0, `${p.id}: características`)
  }
})

test('findProductById encuentra productos y devuelve null si no existen', () => {
  assert.equal(findProductById('phone')?.name, 'Teléfono inteligente')
  assert.equal(findProductById('no-existe'), null)
  assert.equal(findProductById(null), null)
})

test('los exhibidores están dentro de la sala y no se solapan', () => {
  for (const o of OBSTACLES) {
    assert.ok(Math.abs(o.x) + o.radius < ROOM_LIMITS.x + NAVIGATION.playerRadius)
    assert.ok(Math.abs(o.z) + o.radius < ROOM_LIMITS.z + NAVIGATION.playerRadius)
  }
  for (let i = 0; i < OBSTACLES.length; i++) {
    for (let j = i + 1; j < OBSTACLES.length; j++) {
      const a = OBSTACLES[i]
      const b = OBSTACLES[j]
      // Debe quedar espacio para que el visitante pase entre ellos.
      const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius
      assert.ok(gap > NAVIGATION.playerRadius * 2, `hueco ${gap.toFixed(2)} m`)
    }
  }
})

test('la cámara inicial está dentro de la sala y fuera de los exhibidores', () => {
  const [x, , z] = CAMERA.position
  assert.ok(Math.abs(x) <= ROOM_LIMITS.x && Math.abs(z) <= ROOM_LIMITS.z)
  for (const o of OBSTACLES) {
    assert.ok(Math.hypot(x - o.x, z - o.z) > o.radius + NAVIGATION.playerRadius)
  }
})
