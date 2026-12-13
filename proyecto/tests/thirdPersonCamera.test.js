import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { AVATAR, NAVIGATION, ROOM, THIRD_PERSON } from '../src/config/sceneConfig.js'
import { inputToDirection } from '../src/utils/avatarMotion.js'
import {
  applyOrbitDrag,
  avatarOpacity,
  orbitDirection,
  orbitPosition,
  resolveCameraDistance,
  smoothCameraDistance,
} from '../src/utils/thirdPersonCamera.js'

/** Cámara en tercera persona del modo avatar (Sprint 3, H5, HU17). */
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps
const origin = { x: 0, y: 0, z: 0 }

test('con yaw 0 la cámara queda detrás del avatar (+Z) y más alta al inclinarse', () => {
  const flat = orbitPosition(origin, 0, 0, 3)
  assert.ok(near(flat.x, 0) && near(flat.y, 0) && near(flat.z, 3))
  const high = orbitPosition(origin, 0, 0.5, 3)
  assert.ok(high.y > 0 && high.z < 3)
  assert.ok(near(Math.hypot(high.x, high.y, high.z), 3), 'la distancia se conserva al inclinar')
})

test('la dirección de la órbita es unitaria para cualquier ángulo', () => {
  for (const [yaw, pitch] of [[0, 0], [1, 0.3], [-2.5, -0.2], [3, 1.1]]) {
    const d = orbitDirection(yaw, pitch)
    assert.ok(near(Math.hypot(d.x, d.y, d.z), 1))
  }
})

test('W avanza hacia donde mira la cámara, gire como gire', () => {
  const keys = { forward: true, backward: false, left: false, right: false }
  for (const yaw of [0, 0.7, -1.9, 3]) {
    const camera = orbitPosition(origin, yaw, THIRD_PERSON.initialPitch, THIRD_PERSON.distance)
    const look = new THREE.Vector3(-camera.x, 0, -camera.z).normalize() // de la cámara hacia el avatar, en planta
    const move = inputToDirection(keys, yaw)
    assert.ok(near(move.x, look.x, 1e-9) && near(move.z, look.z, 1e-9), `yaw ${yaw}`)
  }
})

test('el arrastre gira la órbita y respeta los límites de inclinación', () => {
  const start = { yaw: 0, pitch: 0.3 }
  const right = applyOrbitDrag(start, 100, 0, NAVIGATION.lookSensitivity, THIRD_PERSON)
  assert.ok(right.yaw < 0, 'arrastrar a la derecha gira la vista a la derecha (igual que la Vista libre)')
  const down = applyOrbitDrag(start, 0, 100, NAVIGATION.lookSensitivity, THIRD_PERSON)
  assert.ok(down.pitch > start.pitch, 'arrastrar hacia abajo sube la cámara')
  assert.equal(applyOrbitDrag(start, 0, 1e6, 1, THIRD_PERSON).pitch, THIRD_PERSON.maxPitch)
  assert.equal(applyOrbitDrag(start, 0, -1e6, 1, THIRD_PERSON).pitch, THIRD_PERSON.minPitch)
})

test('la configuración inicial está dentro de los límites y la cámara cabe bajo el techo', () => {
  const { initialPitch, minPitch, maxPitch, distance, targetHeight, collisionRadius } = THIRD_PERSON
  assert.ok(minPitch <= initialPitch && initialPitch <= maxPitch)
  const height = targetHeight + Math.sin(initialPitch) * distance
  assert.ok(height + collisionRadius < ROOM.height, 'la vista inicial no choca con el techo')
  assert.ok(targetHeight < 2 * (AVATAR.halfHeight + AVATAR.radius), 'mira a la altura del avatar')
})

test('colisión: con un obstáculo la cámara queda antes del impacto, nunca por debajo del mínimo', () => {
  const { distance, minDistance } = THIRD_PERSON
  assert.equal(resolveCameraDistance(distance, null, minDistance), distance)
  assert.equal(resolveCameraDistance(distance, distance + 1, minDistance), distance)
  assert.equal(resolveCameraDistance(distance, 1.2, minDistance), 1.2)
  assert.equal(resolveCameraDistance(distance, 0, minDistance), minDistance)
})

test('suavizado: acercarse es inmediato y alejarse es gradual e independiente de los FPS', () => {
  assert.equal(smoothCameraDistance(3.8, 1, THIRD_PERSON.releaseDamping, 1 / 60), 1)
  const step = smoothCameraDistance(1, 3.8, THIRD_PERSON.releaseDamping, 1 / 60)
  assert.ok(step > 1 && step < 3.8)
  const run = (fps) => {
    let d = 1
    for (let i = 0; i < fps; i++) d = smoothCameraDistance(d, 3.8, THIRD_PERSON.releaseDamping, 1 / fps)
    return d
  }
  assert.ok(near(run(30), run(144), 1e-9), 'misma distancia tras 1 s a 30 y a 144 FPS')
})

test('el avatar se vuelve semitransparente solo con la cámara cerca', () => {
  const { fade } = THIRD_PERSON
  assert.equal(avatarOpacity(THIRD_PERSON.distance, fade), 1)
  assert.equal(avatarOpacity(fade.start, fade), 1)
  assert.equal(avatarOpacity(fade.end, fade), fade.minOpacity)
  assert.equal(avatarOpacity(THIRD_PERSON.minDistance, fade), fade.minOpacity)
  const middle = avatarOpacity((fade.start + fade.end) / 2, fade)
  assert.ok(middle > fade.minOpacity && middle < 1)
})
