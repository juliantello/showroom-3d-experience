import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ENTRANCE, ROOM } from '../src/config/sceneConfig.js'
import { ENTRANCE_CLEAR_WIDTH, FRONT_WALL_Z, WALLS } from '../src/data/buildingLayout.js'
import { BOX_OBSTACLES, OBSTACLES } from '../src/utils/collision.js'
import { STATIC_COLLIDERS } from '../src/physics/colliderLayout.js'
import { SHELVES } from '../src/data/storeLayout.js'

/** Colliders fijos del modo avatar (Sprint 3, H3). */
const EPS = 1e-9
const byId = new Map(STATIC_COLLIDERS.map((collider) => [collider.id, collider]))

// Huella en planta (XZ) de un cuboid girado 0° o ±90°, como footprint() de storeLayout.
const footprintXZ = (c) => {
  const rotated = Math.abs(Math.sin(c.rotationY)) > 0.5
  return {
    x: c.position[0],
    z: c.position[2],
    halfX: rotated ? c.halfExtents[2] : c.halfExtents[0],
    halfZ: rotated ? c.halfExtents[0] : c.halfExtents[2],
  }
}

test('los identificadores de los colliders son únicos', () => {
  assert.equal(byId.size, STATIC_COLLIDERS.length)
})

test('hay un suelo cuya cara superior está en y = 0', () => {
  const ground = byId.get('ground')
  assert.ok(ground)
  assert.ok(Math.abs(ground.position[1] + ground.halfExtents[1]) < EPS)
})

test('cada pared de la escena tiene su collider con las mismas medidas', () => {
  for (const wall of WALLS) {
    const collider = byId.get(wall.id)
    assert.ok(collider, wall.id)
    assert.deepEqual(collider.position, wall.position)
    assert.deepEqual(collider.halfExtents, wall.size.map((v) => v / 2))
  }
})

test('los exhibidores coinciden con los obstáculos circulares del modo libre', () => {
  const cylinders = STATIC_COLLIDERS.filter((c) => c.shape === 'cylinder')
  assert.equal(cylinders.length, OBSTACLES.length)
  for (const obstacle of OBSTACLES) {
    const match = cylinders.find(
      (c) => Math.abs(c.position[0] - obstacle.x) < EPS && Math.abs(c.position[2] - obstacle.z) < EPS,
    )
    assert.ok(match, `sin collider en (${obstacle.x}, ${obstacle.z})`)
    assert.ok(Math.abs(match.radius - obstacle.radius) < EPS)
    assert.ok(Math.abs(match.position[1] - match.halfHeight) < EPS, 'apoyado en el suelo')
  }
})

test('el mostrador y las vitrinas coinciden con los obstáculos rectangulares', () => {
  const ids = ['counter', ...SHELVES.map((shelf) => shelf.id)]
  for (const id of ids) assert.ok(byId.has(id), `falta el collider ${id}`)
  const furniture = ids.map((id) => footprintXZ(byId.get(id)))
  for (const obstacle of BOX_OBSTACLES) {
    const match = furniture.find(
      (f) =>
        Math.abs(f.x - obstacle.x) < EPS &&
        Math.abs(f.z - obstacle.z) < EPS &&
        Math.abs(f.halfX - obstacle.halfX) < EPS &&
        Math.abs(f.halfZ - obstacle.halfZ) < EPS,
    )
    assert.ok(match, `sin collider para el mueble en (${obstacle.x}, ${obstacle.z})`)
  }
})

test('ningún collider bloquea el paso libre de la entrada', () => {
  const halfClear = ENTRANCE_CLEAR_WIDTH / 2
  assert.ok(ENTRANCE_CLEAR_WIDTH > 2, 'la entrada debe dejar más de 2 m libres')
  for (const c of STATIC_COLLIDERS) {
    if (c.id === 'ground' || c.shape !== 'cuboid') continue
    const [x, y, z] = c.position
    const [hx, hy, hz] = c.halfExtents
    const crossesOpening = x - hx < halfClear - EPS && x + hx > -halfClear + EPS
    const atFrontWall = z - hz < FRONT_WALL_Z && z + hz > FRONT_WALL_Z
    const belowTop = y - hy < ENTRANCE.height - 0.05 // el cabezal del marco solapa 2 cm
    assert.ok(!(crossesOpening && atFrontWall && belowTop), `${c.id} bloquea la entrada`)
  }
})

test('el techo cubre toda la sala a su altura (la cámara en tercera persona no sale por arriba)', () => {
  const ceiling = byId.get('ceiling')
  assert.ok(ceiling)
  const [x, y, z] = ceiling.position
  const [hx, hy, hz] = ceiling.halfExtents
  assert.ok(Math.abs(y - hy - ROOM.height) < EPS, 'cara inferior a la altura de la sala')
  assert.ok(x - hx <= -ROOM.width / 2 && x + hx >= ROOM.width / 2)
  assert.ok(z - hz <= -ROOM.depth / 2 && z + hz >= ROOM.depth / 2)
})
