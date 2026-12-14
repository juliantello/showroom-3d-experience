import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NAVIGATION, ROOM, VIEWPOINTS } from '../src/config/sceneConfig.js'
import { PRODUCTS, getPedestal } from '../src/data/products.js'
import { DOOR_REACH } from '../src/data/buildingLayout.js'
import {
  AD_SCREENS,
  AD_SCREEN_SIZE,
  BRAND_SIGN,
  COUNTER,
  SHELF_SIZE,
  SHELF_THEMES,
  SHELVES,
  VITRINE_INTERIOR,
  footprint,
} from '../src/data/storeLayout.js'

/** Distribución de las vitrinas de vidrio (hito M3). */
const EPS = 1e-9
const WALL_X = ROOM.width / 2 - ROOM.wallThickness / 2
const WALL_Z = ROOM.depth / 2 - ROOM.wallThickness / 2
const vitrines = SHELVES.map((shelf) => ({ ...shelf, box: footprint(shelf, SHELF_SIZE) }))

/** Distancia en planta entre dos rectángulos (0 si se tocan o solapan). */
function gap(a, b) {
  const dx = Math.max(0, Math.abs(a.x - b.x) - a.halfX - b.halfX)
  const dz = Math.max(0, Math.abs(a.z - b.z) - a.halfZ - b.halfZ)
  return Math.hypot(dx, dz)
}

/** Dirección (en planta) hacia la que mira el frente (+Z local) de un mueble. */
const facing = (rotationY) => [Math.sin(rotationY), Math.cos(rotationY)]

test('cada vitrina tiene un tema con letrero y colores', () => {
  for (const shelf of SHELVES) {
    const theme = SHELF_THEMES[shelf.theme]
    assert.ok(theme, `${shelf.id}: tema ${shelf.theme} desconocido`)
    assert.ok(theme.label.length > 0 && theme.colors.length === 2)
  }
  assert.equal(new Set(SHELVES.map((shelf) => shelf.theme)).size, SHELVES.length, 'un tema por vitrina')
})

test('las vitrinas quedan dentro de la sala, con el fondo contra una pared y el frente hacia el centro', () => {
  for (const { id, box, rotationY } of vitrines) {
    assert.ok(Math.abs(box.x) + box.halfX <= WALL_X + EPS, `${id} atraviesa una pared lateral`)
    assert.ok(Math.abs(box.z) + box.halfZ <= WALL_Z + EPS, `${id} atraviesa la pared frontal o del fondo`)
    const againstWall =
      Math.abs(Math.abs(box.x) + box.halfX - WALL_X) < 1e-6 || Math.abs(Math.abs(box.z) + box.halfZ - WALL_Z) < 1e-6
    assert.ok(againstWall, `${id} no está pegada a una pared`)
    const [fx, fz] = facing(rotationY)
    assert.ok(fx * -box.x + fz * -box.z > 0, `${id} no mira hacia el centro de la sala`)
  }
})

test('la vitrina frontal deja libre la entrada y la zona de las hojas de la puerta corrediza (H7)', () => {
  // Abiertas, las hojas ocupan hasta x = ±DOOR_REACH (2,44 m).
  const doorReach = DOOR_REACH
  for (const { id, box } of vitrines.filter((v) => v.box.z + v.box.halfZ > WALL_Z - 0.01)) {
    const nearEdge = Math.abs(box.x) - box.halfX
    assert.ok(nearEdge >= doorReach + 0.2, `${id} a ${(nearEdge - doorReach).toFixed(2)} m de la puerta`)
  }
})

test('las vitrinas no chocan entre sí ni con el mostrador, y dejan paso hasta los exhibidores', () => {
  const passage = 2 * NAVIGATION.playerRadius
  const counter = footprint(COUNTER, COUNTER.size)
  vitrines.forEach((a, i) => {
    vitrines.slice(i + 1).forEach((b) => assert.ok(gap(a.box, b.box) > 0, `${a.id} y ${b.id} se solapan`))
    assert.ok(gap(a.box, counter) >= passage, `${a.id} demasiado cerca del mostrador`)
    for (const product of PRODUCTS) {
      const r = getPedestal(product).radius * 1.05
      const pedestal = { x: product.position[0], z: product.position[2], halfX: r, halfZ: r }
      assert.ok(gap(a.box, pedestal) >= passage, `${a.id} demasiado cerca del exhibidor ${product.id}`)
    }
  })
})

test('ninguna pantalla publicitaria se superpone a una vitrina', () => {
  for (const screen of AD_SCREENS) {
    const box = footprint(screen, { width: AD_SCREEN_SIZE.width, depth: AD_SCREEN_SIZE.depth })
    const bottom = screen.position[1] - AD_SCREEN_SIZE.height / 2
    for (const vitrine of vitrines) {
      const overlapsPlan = gap(box, vitrine.box) === 0
      assert.ok(!overlapsPlan || bottom >= SHELF_SIZE.height, `${screen.id} tapa ${vitrine.id}`)
    }
  }
})

test('las cámaras fijas no quedan dentro de una vitrina', () => {
  for (const viewpoint of Object.values(VIEWPOINTS)) {
    const [x, , z] = viewpoint.position
    const point = { x, z, halfX: 0, halfZ: 0 }
    for (const vitrine of vitrines) assert.ok(gap(point, vitrine.box) > 0.3, `${viewpoint.label} en ${vitrine.id}`)
  }
})

test('el interior de la vitrina cabe en su volumen', () => {
  const { levels, clearHeight, halfWidth, back, front } = VITRINE_INTERIOR
  assert.ok(halfWidth < SHELF_SIZE.width / 2)
  assert.ok(back > -SHELF_SIZE.depth / 2 && front < SHELF_SIZE.depth / 2 && back < front)
  levels.forEach((y, i) => {
    const next = levels[i + 1] ?? SHELF_SIZE.height - 0.16 // techo interior (cabezal de 16 cm)
    // Bajo cada repisa cuelga su perfil LED (2,6 cm).
    assert.ok(y + clearHeight <= next - 0.026 + EPS, `nivel ${i}: altura libre ${clearHeight} m no cabe`)
  })
})

test('M5: la fachada de vidrio queda despejada (ni vitrinas ni pantallas en la pared frontal)', () => {
  for (const { id, box } of vitrines) assert.ok(box.z + box.halfZ < WALL_Z - 0.5, `${id} está contra la fachada`)
  for (const screen of AD_SCREENS) assert.ok(screen.position[2] < WALL_Z - 0.5, `${screen.id} está en la fachada`)
})

test('M5: la vitrina gaming está en el fondo, a la derecha del mostrador, sin tapar el letrero', () => {
  const back = vitrines.find((v) => v.theme === 'gaming')
  assert.ok(Math.abs(back.box.z - back.box.halfZ + WALL_Z) < 1e-6, 'contra la pared del fondo')
  assert.ok(back.box.x - back.box.halfX > COUNTER.position[0] + COUNTER.size.width / 2, 'a la derecha del mostrador')
  const signBottom = BRAND_SIGN.position[1] - BRAND_SIGN.height / 2
  const signHalf = BRAND_SIGN.width / 2
  const clearOfSign = back.box.x - back.box.halfX > signHalf || SHELF_SIZE.height < signBottom
  assert.ok(clearOfSign, 'la vitrina tapa el letrero interno')
})
