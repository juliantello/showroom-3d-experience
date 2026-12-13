import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { AVATAR, ROOM, THIRD_PERSON } from '../src/config/sceneConfig.js'
import { FACADE_Z, PLAZA, PLAZA_BOUNDARIES, SIDEWALK } from '../src/data/buildingLayout.js'
import { STATIC_COLLIDERS } from '../src/physics/colliderLayout.js'
import {
  CAMERA_QUERY_GROUPS,
  COLLIDER_GROUPS,
  DEFAULT_GROUPS,
  GROUP,
  groupsInteract,
  interactionGroups,
} from '../src/physics/collisionGroups.js'
import { castCameraSphere } from '../src/physics/cameraCast.js'
import { hasFallen } from '../src/utils/avatarMotion.js'
import { orbitDirection } from '../src/utils/thirdPersonCamera.js'

/**
 * Límites de la plaza exterior y red de seguridad del avatar (Sprint 4).
 * Antes el avatar podía salir del suelo de 60 m y caer sin fin.
 */

// La Rapier del navegador (0.19), como en cameraCast.test.js.
const fromR3R = createRequire(createRequire(import.meta.url).resolve('@react-three/rapier'))
const RAPIER = (await import(pathToFileURL(fromR3R.resolve('@dimforge/rapier3d-compat')).href)).default
await RAPIER.init()

const [spawnX, , spawnZ] = AVATAR.spawn.position

test('la plaza contiene el punto de inicio (con el radio del avatar) y la acera', () => {
  assert.ok(spawnX - AVATAR.radius > PLAZA.minX && spawnX + AVATAR.radius < PLAZA.maxX)
  assert.ok(spawnZ - AVATAR.radius > PLAZA.minZ && spawnZ + AVATAR.radius < PLAZA.maxZ)
  const [sx, , sz] = SIDEWALK.position
  const [sw, sd] = SIDEWALK.size
  assert.ok(sx - sw / 2 >= PLAZA.minX && sx + sw / 2 <= PLAZA.maxX, 'la acera cabe a lo ancho')
  assert.ok(sz + sd / 2 <= PLAZA.maxZ, 'la acera cabe a lo largo')
  assert.equal(PLAZA.minZ, FACADE_Z)
  assert.ok(PLAZA.maxX > ROOM.width / 2, 'deja paso a los lados del edificio')
})

test('los cinco límites son colliders fijos del grupo boundary', () => {
  const boundaries = STATIC_COLLIDERS.filter((collider) => collider.group === 'boundary')
  assert.deepEqual(boundaries.map((b) => b.id).sort(), PLAZA_BOUNDARIES.map((b) => b.id).sort())
  assert.equal(boundaries.length, 5)
  for (const b of boundaries) assert.ok(b.halfExtents[1] * 2 >= 2.5, `${b.id}: más alto que el avatar`)
})

test('grupos: el avatar choca con los límites; la cámara, no; el resto no cambia', () => {
  const boundary = COLLIDER_GROUPS.boundary
  assert.equal(boundary, interactionGroups([GROUP.boundary]))
  assert.ok(groupsInteract(DEFAULT_GROUPS, boundary), 'la cápsula del avatar (grupos por defecto)')
  assert.ok(!groupsInteract(CAMERA_QUERY_GROUPS, boundary), 'la consulta de la cámara')
  assert.ok(groupsInteract(CAMERA_QUERY_GROUPS, DEFAULT_GROUPS), 'paredes, muebles y techo siguen frenando la cámara')
})

test('hasFallen: por debajo del límite, o una altura no válida', () => {
  assert.equal(hasFallen(0.05, AVATAR.fallLimit), false)
  assert.equal(hasFallen(-1, AVATAR.fallLimit), false)
  assert.equal(hasFallen(AVATAR.fallLimit - 0.01, AVATAR.fallLimit), true)
  assert.equal(hasFallen(Number.NaN, AVATAR.fallLimit), true)
  assert.ok(AVATAR.fallLimit < 0)
})

/** Mundo con los mismos colliders y grupos que StaticColliders.jsx. */
function buildWorld({ groups = true } = {}) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  for (const c of STATIC_COLLIDERS) {
    const desc =
      c.shape === 'cylinder'
        ? RAPIER.ColliderDesc.cylinder(c.halfHeight, c.radius)
        : RAPIER.ColliderDesc.cuboid(...c.halfExtents)
    desc.setTranslation(...c.position)
    if (c.rotationY) desc.setRotation({ x: 0, y: Math.sin(c.rotationY / 2), z: 0, w: Math.cos(c.rotationY / 2) })
    if (groups && COLLIDER_GROUPS[c.group] !== undefined) desc.setCollisionGroups(COLLIDER_GROUPS[c.group])
    world.createCollider(desc, body)
  }
  world.step()
  return world
}

/** Camina en línea recta `meters` metros con el mismo controlador que AvatarController. */
function walk(world, angle, meters) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...AVATAR.spawn.position),
  )
  const capsule = world.createCollider(
    RAPIER.ColliderDesc.capsule(AVATAR.halfHeight, AVATAR.radius).setTranslation(0, AVATAR.halfHeight + AVATAR.radius, 0),
    body,
  )
  const kcc = world.createCharacterController(AVATAR.skin)
  kcc.setSlideEnabled(true)
  kcc.enableAutostep(AVATAR.stepHeight, AVATAR.radius, false)
  kcc.enableSnapToGround(AVATAR.snapToGround)
  kcc.setMaxSlopeClimbAngle(AVATAR.maxSlope)
  world.step()
  const step = 0.1
  let lowest = Infinity
  for (let travelled = 0; travelled < meters; travelled += step) {
    kcc.computeColliderMovement(
      capsule,
      { x: Math.sin(angle) * step, y: -0.05, z: Math.cos(angle) * step },
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    )
    const move = kcc.computedMovement()
    const p = body.translation()
    body.setNextKinematicTranslation({ x: p.x + move.x, y: p.y + move.y, z: p.z + move.z })
    world.step()
    lowest = Math.min(lowest, body.translation().y)
  }
  const end = body.translation()
  world.removeCharacterController(kcc)
  world.removeRigidBody(body)
  return { end, lowest }
}

test('caminando 40 m en 16 direcciones desde el inicio, el avatar no sale de la plaza ni del suelo', () => {
  const world = buildWorld()
  const margin = 0.05
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * 2 * Math.PI
    const { end, lowest } = walk(world, angle, 40)
    const label = `dirección ${(angle * 180 / Math.PI).toFixed(1)}°: (${end.x.toFixed(2)}, ${end.y.toFixed(2)}, ${end.z.toFixed(2)})`
    assert.ok(lowest > -0.1, `${label}: no cae (mínimo ${lowest.toFixed(2)})`)
    const insidePlaza =
      end.x >= PLAZA.minX - margin && end.x <= PLAZA.maxX + margin && end.z >= PLAZA.minZ - margin && end.z <= PLAZA.maxZ + margin
    const insideRoom = Math.abs(end.x) <= ROOM.width / 2 && end.z <= ROOM.depth / 2 && end.z >= -ROOM.depth / 2
    assert.ok(insidePlaza || insideRoom, label)
  }
})

test('sin los límites, el mismo paseo sale del suelo y cae (la prueba detecta el fallo anterior)', () => {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  for (const c of STATIC_COLLIDERS.filter((collider) => collider.group !== 'boundary')) {
    const desc =
      c.shape === 'cylinder'
        ? RAPIER.ColliderDesc.cylinder(c.halfHeight, c.radius)
        : RAPIER.ColliderDesc.cuboid(...c.halfExtents)
    world.createCollider(desc.setTranslation(...c.position), body)
  }
  world.step()
  const { lowest } = walk(world, 0, 40) // hacia +Z, alejándose de la fachada
  assert.ok(lowest < -1, `cae fuera del suelo de 60 m (mínimo ${lowest.toFixed(2)})`)
})

test('la cámara atraviesa los límites invisibles pero no las paredes', () => {
  const ball = new RAPIER.Ball(THIRD_PERSON.collisionRadius)
  const origin = { x: 0, y: 1.35, z: PLAZA.maxZ - 0.5 }
  const outward = orbitDirection(0, 0.35) // yaw 0: detrás del avatar, hacia +Z
  const withGroups = buildWorld()
  assert.equal(castCameraSphere(withGroups, RAPIER, ball, origin, outward, THIRD_PERSON.distance), null)
  // Comprobación de control: sin grupos, el límite frenaría la cámara.
  const withoutGroups = buildWorld({ groups: false })
  assert.ok(castCameraSphere(withoutGroups, RAPIER, ball, origin, outward, THIRD_PERSON.distance) < 1)
  // Las paredes del edificio siguen frenándola.
  assert.ok(castCameraSphere(withGroups, RAPIER, ball, { x: 0, y: 1.35, z: -4.5 }, orbitDirection(Math.PI, 0.35), THIRD_PERSON.distance) < 2)
})
