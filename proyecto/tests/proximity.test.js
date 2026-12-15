import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATAR, INTERACTION } from '../src/config/sceneConfig.js'
import { getPedestal, PRODUCTS } from '../src/data/products.js'
import {
  buildInteractionZones,
  findInteractionTarget,
  horizontalDistance,
  interactAction,
} from '../src/utils/productProximity.js'

const ZONES = buildInteractionZones(PRODUCTS, getPedestal, INTERACTION)
const find = (x, z, current = null) => findInteractionTarget({ x, z }, ZONES, current, INTERACTION)
const zone = (id) => ZONES.find((item) => item.id === id)

test('hay una zona por producto, centrada en su exhibidor', () => {
  assert.equal(ZONES.length, PRODUCTS.length)
  for (const product of PRODUCTS) {
    const z = zone(product.id)
    assert.equal(z.x, product.position[0])
    assert.equal(z.z, product.position[2])
    assert.equal(z.reach, getPedestal(product).radius + INTERACTION.reach)
  }
})

test('el avatar pegado al exhibidor siempre alcanza el producto', () => {
  // La cápsula no puede acercarse al centro más que radio del exhibidor + radio del avatar.
  for (const product of PRODUCTS) {
    const z = zone(product.id)
    const closest = getPedestal(product).radius + AVATAR.radius
    assert.ok(closest < z.reach, `${product.id}: ${closest} < ${z.reach}`)
    assert.equal(find(z.x + closest, z.z), product.id)
  }
})

test('fuera del alcance no hay producto activo (exterior y centro de la sala)', () => {
  assert.equal(find(AVATAR.spawn.position[0], AVATAR.spawn.position[2]), null)
  assert.equal(find(0, -0.8), null)
})

test('histéresis: el producto activo se conserva un poco más allá del alcance', () => {
  const z = zone('laptop')
  const justOutside = z.reach + INTERACTION.releaseMargin / 2
  assert.equal(find(z.x + justOutside, z.z), null, 'sin estar activo no entra')
  assert.equal(find(z.x + justOutside, z.z, 'laptop'), 'laptop', 'activo se conserva')
  assert.equal(find(z.x + z.reach + INTERACTION.releaseMargin + 0.01, z.z, 'laptop'), null)
})

test('con dos productos al alcance gana el más cercano, de forma determinista', () => {
  const zones = [
    { id: 'b', x: 0, z: 0, reach: 2 },
    { id: 'a', x: 2, z: 0, reach: 2 },
  ]
  const opts = { releaseMargin: 0.25, switchMargin: 0.15 }
  assert.equal(findInteractionTarget({ x: 0.4, z: 0 }, zones, null, opts), 'b')
  assert.equal(findInteractionTarget({ x: 1.6, z: 0 }, zones, null, opts), 'a')
  // Equidistante: el id menor.
  assert.equal(findInteractionTarget({ x: 1, z: 0 }, zones, null, opts), 'a')
  // El activo solo cede si el otro está claramente más cerca.
  assert.equal(findInteractionTarget({ x: 1.05, z: 0 }, zones, 'b', opts), 'b')
  assert.equal(findInteractionTarget({ x: 1.2, z: 0 }, zones, 'b', opts), 'a')
})

test('en la sala real, entre portátil y tableta se elige el más cercano', () => {
  const laptop = zone('laptop')
  const tablet = zone('tablet')
  const nearLaptop = { x: laptop.x + 0.2 * (tablet.x - laptop.x), z: laptop.z + 0.4 * (tablet.z - laptop.z) }
  assert.equal(find(nearLaptop.x, nearLaptop.z), 'laptop')
  const nearTablet = { x: laptop.x + 0.8 * (tablet.x - laptop.x), z: laptop.z + 0.6 * (tablet.z - laptop.z) }
  assert.equal(find(nearTablet.x, nearTablet.z), 'tablet')
})

test('horizontalDistance ignora la altura', () => {
  assert.equal(horizontalDistance({ x: 0, y: 5, z: 0 }, { x: 3, y: 0, z: 4 }), 5)
})

test('la tecla E abre el producto cercano o cierra el panel abierto', () => {
  assert.equal(interactAction(null, null), null)
  assert.equal(interactAction('phone', null), 'open')
  assert.equal(interactAction('phone', 'phone'), 'close')
  // Panel abierto con clic en otro producto: E también lo cierra.
  assert.equal(interactAction('phone', 'laptop'), 'close')
  assert.equal(interactAction(null, 'phone'), 'close')
})
