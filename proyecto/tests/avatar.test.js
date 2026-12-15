import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATAR, ROOM, THIRD_PERSON } from '../src/config/sceneConfig.js'
import { ENTRANCE_CLEAR_WIDTH, FACADE_Z, SIDEWALK } from '../src/data/buildingLayout.js'
import { approachVelocity, dampAngle, inputToDirection, yawFromDirection } from '../src/utils/avatarMotion.js'
import { lookAngles } from '../src/utils/viewpoint.js'

/** Movimiento del avatar (Sprint 3, H4). */
const EPS = 1e-9
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps
const keys = (pressed = {}) => ({ forward: false, backward: false, left: false, right: false, ...pressed })

test('sin teclas no hay dirección; las teclas opuestas se anulan', () => {
  assert.deepEqual(inputToDirection(keys()), { x: 0, z: 0 })
  assert.deepEqual(inputToDirection(keys({ forward: true, backward: true })), { x: 0, z: 0 })
})

test('con la cámara mirando a -Z: W avanza hacia -Z y D hacia +X', () => {
  const forward = inputToDirection(keys({ forward: true }), 0)
  assert.ok(near(forward.x, 0) && near(forward.z, -1))
  const right = inputToDirection(keys({ right: true }), 0)
  assert.ok(near(right.x, 1) && near(right.z, 0))
})

test('la dirección es relativa a la cámara y la diagonal no es más rápida', () => {
  // Cámara girada 90° a la izquierda: "adelante" pasa a ser -X.
  const turned = inputToDirection(keys({ forward: true }), Math.PI / 2)
  assert.ok(near(turned.x, -1) && near(turned.z, 0))
  const diagonal = inputToDirection(keys({ forward: true, right: true }), 0.7)
  assert.ok(near(Math.hypot(diagonal.x, diagonal.z), 1))
})

test('la velocidad acelera y frena de forma gradual, sin pasarse', () => {
  const step = approachVelocity({ x: 0, z: 0 }, { x: 0, z: -2 }, 10, 14, 0.05)
  assert.ok(near(step.z, -0.5)) // 10 m/s² · 0,05 s
  const reached = approachVelocity({ x: 0, z: -1.9 }, { x: 0, z: -2 }, 10, 14, 0.05)
  assert.deepEqual(reached, { x: 0, z: -2 })
  const braking = approachVelocity({ x: 2, z: 0 }, { x: 0, z: 0 }, 10, 14, 0.05)
  assert.ok(near(braking.x, 2 - 0.7)) // frena con la deceleración (14 m/s²)
  const stopped = approachVelocity({ x: 0.1, z: 0 }, { x: 0, z: 0 }, 10, 14, 0.05)
  assert.deepEqual(stopped, { x: 0, z: 0 })
})

test('el yaw del avatar usa la misma convención que la cámara', () => {
  for (const [x, z] of [[0, -1], [1, 0], [-1, 0], [0.6, 0.8]]) {
    assert.ok(near(yawFromDirection(x, z), lookAngles([0, 0, 0], [x, 0, z]).yaw))
  }
  // Girar hacia la dirección W con la cámara por defecto mantiene yaw 0.
  const w = inputToDirection(keys({ forward: true }), THIRD_PERSON.initialYaw)
  assert.ok(near(yawFromDirection(w.x, w.z), AVATAR.spawn.yaw))
})

test('el giro suavizado toma el camino corto y converge', () => {
  const start = 3
  const target = -3 // cruzar ±π es más corto que girar casi una vuelta
  const next = dampAngle(start, target, 12, 1 / 60)
  assert.ok(next > start, 'debe girar hacia +π, no hacia atrás')
  let yaw = 0
  for (let i = 0; i < 120; i++) yaw = dampAngle(yaw, 1.2, 12, 1 / 60)
  assert.ok(near(yaw, 1.2, 1e-4))
})

test('el avatar empieza fuera del local, sobre la acera y mirando a la entrada', () => {
  const [x, y, z] = AVATAR.spawn.position
  assert.ok(z - AVATAR.radius > FACADE_Z + EPS, 'fuera de la fachada')
  assert.ok(z < SIDEWALK.position[2] + SIDEWALK.size[1] / 2, 'sobre la acera')
  assert.ok(Math.abs(x) < SIDEWALK.size[0] / 2)
  assert.ok(y >= 0)
  assert.equal(AVATAR.spawn.yaw, 0) // yaw 0 = mirando hacia -Z, hacia la tienda
})

test('la cápsula del avatar cabe por la entrada y bajo el techo', () => {
  const height = 2 * (AVATAR.halfHeight + AVATAR.radius)
  assert.ok(2 * AVATAR.radius < ENTRANCE_CLEAR_WIDTH - 0.5, 'holgura de al menos 25 cm por lado')
  assert.ok(height < ROOM.height)
  assert.ok(height > 1.4 && height < 2, 'altura humana')
})
