import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ANIMATION, INSPECTION } from '../src/config/sceneConfig.js'
import { COUNTER } from '../src/data/storeLayout.js'
import { getPedestal, PRODUCTS } from '../src/data/products.js'
import { ACTION_KEYS, getKeyAction } from '../src/utils/keyboard.js'
import {
  applyZoom,
  cancelAction,
  inspectAction,
  inspectionLimits,
  inspectionTarget,
  transitionProgress,
  yawFrom,
} from '../src/utils/inspectionCamera.js'
import { orbitPosition } from '../src/utils/thirdPersonCamera.js'

test('cada producto tiene datos de inspección razonables', () => {
  for (const product of PRODUCTS) {
    assert.ok(product.inspect, `${product.id} sin inspect`)
    assert.ok(product.inspect.focus > 0 && product.inspect.focus < 0.6, `${product.id} focus`)
    assert.ok(product.inspect.distance >= 0.5 && product.inspect.distance <= 2, `${product.id} distance`)
  }
})

test('el punto que se mira está sobre el exhibidor del producto', () => {
  for (const product of PRODUCTS) {
    const pedestal = getPedestal(product)
    const target = inspectionTarget(product, pedestal, ANIMATION.baseLift)
    assert.equal(target.x, product.position[0])
    assert.equal(target.z, product.position[2])
    assert.ok(target.y > pedestal.height, `${product.id}: ${target.y}`)
  }
})

test('con el zoom al mínimo la cámara queda fuera del exhibidor y por encima de él', () => {
  for (const product of PRODUCTS) {
    const pedestal = getPedestal(product)
    const target = inspectionTarget(product, pedestal, ANIMATION.baseLift)
    const { minDistance } = inspectionLimits(product, INSPECTION)
    // Con pitch ≥ 0 la cámara nunca baja del target, que está sobre el exhibidor.
    for (const pitch of [INSPECTION.minPitch, INSPECTION.maxPitch]) {
      const p = orbitPosition(target, 0.7, pitch, minDistance)
      assert.ok(p.y >= target.y - 1e-9 && p.y > pedestal.height, `${product.id} pitch ${pitch}`)
    }
    // Distancia mínima mayor que media diagonal del producto más grande (portátil 0,9 × 0,6 m).
    assert.ok(minDistance > 0.4, `${product.id}: ${minDistance}`)
  }
})

test('al alejarse al máximo detrás del teléfono, la cámara pasa por encima del mostrador', () => {
  const phone = PRODUCTS.find((p) => p.id === 'phone')
  const target = inspectionTarget(phone, getPedestal(phone), ANIMATION.baseLift)
  const { maxDistance } = inspectionLimits(phone, INSPECTION)
  const behind = orbitPosition(target, Math.PI, INSPECTION.minPitch, maxDistance)
  const counterFront = COUNTER.position[2] + COUNTER.size.depth / 2
  if (behind.z < counterFront) assert.ok(behind.y > COUNTER.size.height, `y ${behind.y}`)
})

test('zoom exponencial y limitado', () => {
  const limits = { minDistance: 0.6, maxDistance: 1.6 }
  assert.ok(applyZoom(1, 100, 0.0015, limits) > 1, 'rueda hacia atrás aleja')
  assert.ok(applyZoom(1, -100, 0.0015, limits) < 1, 'rueda hacia delante acerca')
  assert.equal(applyZoom(1, 1e6, 0.0015, limits), 1.6)
  assert.equal(applyZoom(1, -1e6, 0.0015, limits), 0.6)
  // Misma proporción cerca o lejos.
  const near = applyZoom(0.8, 50, 0.0015, limits) / 0.8
  const far = applyZoom(1.2, 50, 0.0015, limits) / 1.2
  assert.ok(Math.abs(near - far) < 1e-12)
})

test('yawFrom deja la cámara del lado desde el que se mira', () => {
  const target = { x: 0, z: 0 }
  assert.ok(Math.abs(yawFrom({ x: 0, z: 5 }, target)) < 1e-12) // desde +Z → yaw 0
  assert.ok(Math.abs(yawFrom({ x: 5, z: 0 }, target) - Math.PI / 2) < 1e-12)
  const p = orbitPosition({ x: 1, y: 0, z: 2 }, yawFrom({ x: 4, z: 6 }, { x: 1, z: 2 }), 0, 5)
  assert.ok(Math.abs(p.x - 4) < 1e-9 && Math.abs(p.z - 6) < 1e-9)
})

test('transición suave: empieza en 0, termina en 1 y es monótona', () => {
  assert.equal(transitionProgress(0, 0.8), 0)
  assert.equal(transitionProgress(0.8, 0.8), 1)
  assert.equal(transitionProgress(5, 0.8), 1)
  assert.equal(transitionProgress(1, 0), 1)
  let previous = 0
  for (let i = 1; i <= 100; i++) {
    const value = transitionProgress((i / 100) * 0.8, 0.8)
    assert.ok(value >= previous)
    previous = value
  }
})

test('tecla I / botón: empieza o termina la inspección; sin panel no hace nada', () => {
  assert.equal(inspectAction(false, null), null)
  assert.equal(inspectAction(false, 'phone'), 'start')
  assert.equal(inspectAction(true, 'phone'), 'stop')
})

test('Esc: primero sale de la inspección y luego cierra el panel', () => {
  assert.equal(cancelAction(true, 'phone'), 'stop-inspection')
  assert.equal(cancelAction(false, 'phone'), 'close-panel')
  assert.equal(cancelAction(false, null), null)
})

test('la tecla I es la acción inspect', () => {
  assert.equal(ACTION_KEYS.KeyI, 'inspect')
  assert.equal(getKeyAction({ code: 'KeyI', repeat: false, target: null }), 'inspect')
  assert.equal(getKeyAction({ code: 'KeyI', repeat: true, target: null }), null)
})
