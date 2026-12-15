import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { resolveMovement, ROOM_LIMITS, OBSTACLES } from '../src/utils/collision.js'
import { NAVIGATION, ROOM } from '../src/config/sceneConfig.js'
import { PRODUCTS } from '../src/data/products.js'

/**
 * Pruebas de límites y colisiones (HU13) y del cálculo de movimiento (HU03).
 * Ejecutar con: npm test
 */
const EPS = 1e-9
const near = (a, b, eps = EPS) => Math.abs(a - b) < eps

test('una posición libre no se modifica', () => {
  const p = resolveMovement(0, 3)
  assert.ok(near(p.x, 0) && near(p.z, 3))
})

// Los puntos de prueba están en tramos de pared sin mobiliario
// (las estanterías ocupan z≈0..3 en los laterales y el mostrador x≈-2..2 y, desde el M5, la vitrina gaming x≈3..5,5 al fondo).
test('bordes: no se atraviesa ninguna de las cuatro paredes', () => {
  assert.equal(resolveMovement(99, -1).x, ROOM_LIMITS.x)
  assert.equal(resolveMovement(-99, -1).x, -ROOM_LIMITS.x)
  assert.equal(resolveMovement(0, 99).z, ROOM_LIMITS.z)
  assert.equal(resolveMovement(-4, -99).z, -ROOM_LIMITS.z)
})

test('esquinas: el visitante queda dentro en las cuatro esquinas', () => {
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const p = resolveMovement(sx * 50, sz * 50)
    assert.equal(p.x, sx * ROOM_LIMITS.x)
    assert.equal(p.z, sz * ROOM_LIMITS.z)
  }
})

test('deslizamiento: contra una pared se conserva el movimiento en el eje libre', () => {
  const p = resolveMovement(99, -1)
  assert.equal(p.x, ROOM_LIMITS.x)
  assert.ok(near(p.z, -1))
})

test('la cámara nunca queda a menos de su radio de la cara interior de la pared', () => {
  const innerFaceX = ROOM.width / 2 - ROOM.wallThickness / 2
  assert.ok(innerFaceX - resolveMovement(99, -1).x >= NAVIGATION.playerRadius - EPS)
})

test('exhibidores: no se puede entrar en ellos (incluido el centro exacto)', () => {
  assert.equal(OBSTACLES.length, PRODUCTS.length)
  for (const o of OBSTACLES) {
    for (const [x, z] of [[o.x, o.z], [o.x + 0.2, o.z + 0.1], [o.x - 0.5, o.z]]) {
      const p = resolveMovement(x, z)
      const distance = Math.hypot(p.x - o.x, p.z - o.z)
      assert.ok(distance >= o.radius + NAVIGATION.playerRadius - EPS, `distancia ${distance}`)
    }
  }
})

test('diagonal: misma velocidad que en línea recta y relativa a la orientación', () => {
  const UP = new THREE.Vector3(0, 1, 0)
  const step = (strafe, forward, yaw) =>
    new THREE.Vector3(strafe, 0, -forward).normalize().multiplyScalar(NAVIGATION.moveSpeed).applyAxisAngle(UP, yaw)

  assert.ok(near(step(1, 1, 0).length(), step(0, 1, 0).length()))

  const forward = step(0, 1, 0)
  assert.ok(near(forward.x, 0) && near(forward.z, -NAVIGATION.moveSpeed)) // W avanza hacia -Z

  const turnedLeft = step(0, 1, Math.PI / 2)
  assert.ok(near(turnedLeft.x, -NAVIGATION.moveSpeed) && near(turnedLeft.z, 0))
})

test('recorrido simulado: 10 s avanzando en diagonal nunca sale de la sala ni entra en un exhibidor', () => {
  let x = 0
  let z = 4.5
  for (let frame = 0; frame < 600; frame++) {
    ;({ x, z } = resolveMovement(x + 0.05, z - 0.05))
    assert.ok(Math.abs(x) <= ROOM_LIMITS.x && Math.abs(z) <= ROOM_LIMITS.z)
    for (const o of OBSTACLES) {
      assert.ok(Math.hypot(x - o.x, z - o.z) >= o.radius + NAVIGATION.playerRadius - EPS)
    }
  }
  assert.ok(near(x, ROOM_LIMITS.x) && near(z, -ROOM_LIMITS.z)) // terminó en la esquina
})
