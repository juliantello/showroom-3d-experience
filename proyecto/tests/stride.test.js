import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { AVATAR, AVATAR_MODEL } from '../src/config/sceneConfig.js'
import { createStrideShape, strideClearance } from '../src/physics/strideCast.js'
import { strideLimit } from '../src/utils/avatarAnimation.js'
import { facingDirection } from '../src/utils/avatarMotion.js'

/** Los pies y las manos del avatar no atraviesan los obstáculos. */

// La Rapier del navegador (0.19), como en cameraCast.test.js.
const fromR3R = createRequire(createRequire(import.meta.url).resolve('@react-three/rapier'))
const RAPIER = (await import(pathToFileURL(fromR3R.resolve('@dimforge/rapier3d-compat')).href)).default
await RAPIER.init()

const { reach } = AVATAR_MODEL

test('la cápsula cubre las manos y los pies en reposo', () => {
  assert.ok(AVATAR.radius + AVATAR.skin > reach.idle)
})

test('el paso se acorta hasta el reposo y nunca llega más lejos que el espacio libre', () => {
  assert.equal(strideLimit(2, reach.idle, reach.front), 1)
  assert.equal(strideLimit(reach.idle, reach.idle, reach.front), 0)
  assert.equal(strideLimit(0.1, reach.idle, reach.front), 0)
  for (let free = reach.idle; free < 1; free += 0.05) {
    const weight = strideLimit(free, reach.idle, reach.front)
    assert.ok(reach.idle + weight * (reach.front - reach.idle) <= free + 1e-9)
  }
})

test('espacio libre medido con Rapier: pared delante, suelo, escalón bajo y pared al lado', () => {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  const box = (half, position) => world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...position), body)
  const side = AVATAR.radius + AVATAR.skin
  box([10, 0.1, 10], [0, -0.1, 0]) // suelo
  box([5, 1, 0.1], [0, 1, -1.1]) // pared con la cara en z = -1
  box([0.1, 1, 5], [side + 0.1, 1, 0]) // pared pegada a la derecha
  box([1, 0.05, 0.1], [0, 0.05, 0.7]) // escalón detrás: se puede subir
  world.step()
  const shape = createStrideShape(RAPIER)
  const free = (z, dz) => strideClearance(world, RAPIER, shape, { x: 0, y: 0.02, z }, { x: 0, z: dz }, 0.67)
  assert.ok(Math.abs(free(-0.5, -1) - 0.5) < 0.01, `pared a 0,5 m: ${free(-0.5, -1)}`)
  assert.ok(Math.abs(free(-1 + side, -1) - side) < 0.01, 'en contacto')
  assert.ok(free(0, 1) > reach.front, 'ni el suelo, ni el escalón, ni la pared lateral acortan el paso')
  world.free()
})

test('al deslizarse mira a lo largo de la pared; frenado de frente, hacia donde quiere ir', () => {
  const options = { minActual: 0.3, minWanted: 0.05 }
  const wanted = { x: -1.1, z: -1.1 }
  assert.deepEqual(facingDirection({ x: 0, z: -1.1 }, wanted, options), { x: 0, z: -1.1 })
  assert.deepEqual(facingDirection({ x: 0, z: 0 }, wanted, options), wanted)
  assert.equal(facingDirection({ x: 0, z: 0 }, { x: 0, z: 0 }, options), null)
})
