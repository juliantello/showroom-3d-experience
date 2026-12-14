import { test } from 'node:test'
import assert from 'node:assert/strict'
import { INTERACTION } from '../src/config/sceneConfig.js'
import { DOOR } from '../src/data/buildingLayout.js'
import { getPedestal, PRODUCTS } from '../src/data/products.js'
import { STATIC_COLLIDERS } from '../src/physics/colliderLayout.js'
import { buildInteractionZones } from '../src/utils/productProximity.js'
import { buildHelperShapes, HELPER_COLORS } from '../src/utils/sceneHelpers.js'

const zones = buildInteractionZones(PRODUCTS, getPedestal, INTERACTION)
const shapes = buildHelperShapes({ colliders: STATIC_COLLIDERS, zones, doorZone: DOOR.zone })
const byId = new Map(shapes.map((shape) => [shape.id, shape]))

test('?helpers dibuja un contorno por collider fijo (menos el suelo), con sus mismas medidas', () => {
  for (const collider of STATIC_COLLIDERS) {
    const shape = byId.get(collider.id)
    if (collider.id === 'ground') {
      assert.equal(shape, undefined)
      continue
    }
    assert.ok(shape, `falta el ayudante de ${collider.id}`)
    assert.deepEqual(shape.position, collider.position)
    if (collider.shape === 'cylinder') {
      assert.equal(shape.radius, collider.radius)
      assert.equal(shape.height, collider.halfHeight * 2)
    } else {
      assert.deepEqual(shape.size, collider.halfExtents.map((half) => half * 2))
      assert.equal(shape.rotationY, collider.rotationY ?? 0)
    }
  }
})

test('los límites de la plaza se distinguen de los colliders normales', () => {
  for (const collider of STATIC_COLLIDERS.filter((c) => c.id !== 'ground')) {
    const expected = collider.group === 'boundary' ? HELPER_COLORS.boundary : HELPER_COLORS.collider
    assert.equal(byId.get(collider.id).color, expected, collider.id)
  }
  assert.ok(STATIC_COLLIDERS.some((collider) => collider.group === 'boundary'))
})

test('hay un círculo de alcance de la E por producto y la caja del sensor de la puerta', () => {
  for (const zone of zones) {
    const ring = byId.get(`reach-${zone.id}`)
    assert.equal(ring.kind, 'ring')
    assert.equal(ring.radius, zone.reach)
    assert.deepEqual([ring.position[0], ring.position[2]], [zone.x, zone.z])
  }
  const door = byId.get('door-sensor')
  assert.deepEqual(door.position, DOOR.zone.center)
  assert.deepEqual(door.size, DOOR.zone.halfSize.map((half) => half * 2))
})
