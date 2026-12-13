import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATAR, AVATAR_MODEL } from '../src/config/sceneConfig.js'
import { damp, walkTimeScale, walkWeight } from '../src/utils/avatarAnimation.js'

/** Mezcla de animaciones del avatar humano (Sprint 3, H6). */
const { blend, walkCycleSpeed, minWalkTimeScale } = AVATAR_MODEL

test('quieto se ve el reposo y a velocidad de paso solo el caminar', () => {
  assert.equal(walkWeight(0, blend), 0)
  assert.equal(walkWeight(blend.idleBelow, blend), 0)
  assert.equal(walkWeight(blend.walkAbove, blend), 1)
  assert.equal(walkWeight(AVATAR.walkSpeed, blend), 1)
})

test('el peso del caminar crece sin saltos al acelerar', () => {
  let previous = 0
  for (let speed = 0; speed <= AVATAR.walkSpeed; speed += 0.05) {
    const weight = walkWeight(speed, blend)
    assert.ok(weight >= previous - 1e-12, `baja en ${speed.toFixed(2)} m/s`)
    assert.ok(weight - previous < 0.15, `salto en ${speed.toFixed(2)} m/s`)
    previous = weight
  }
})

test('a la velocidad de paso el clip va a ritmo normal: los pies no patinan', () => {
  // El ciclo Walk de blender/avatar.py está hecho para walkCycleSpeed.
  assert.equal(AVATAR.walkSpeed, walkCycleSpeed)
  assert.equal(walkTimeScale(AVATAR.walkSpeed, walkCycleSpeed, minWalkTimeScale), 1)
  assert.equal(walkTimeScale(walkCycleSpeed / 2, walkCycleSpeed), 0.5)
})

test('al arrancar o frenar el paso no se congela', () => {
  assert.equal(walkTimeScale(0, walkCycleSpeed, minWalkTimeScale), minWalkTimeScale)
  assert.ok(minWalkTimeScale > 0 && minWalkTimeScale < 1)
})

test('el suavizado se acerca al objetivo sin pasarse e independiente de los FPS', () => {
  const lambda = blend.damping
  const oneStep = damp(0, 1, lambda, 1 / 30)
  let twoSteps = damp(0, 1, lambda, 1 / 60)
  twoSteps = damp(twoSteps, 1, lambda, 1 / 60)
  assert.ok(oneStep > 0 && oneStep < 1)
  assert.ok(Math.abs(oneStep - twoSteps) < 1e-12)
  assert.equal(damp(0.4, 0.4, lambda, 0.1), 0.4)
})
