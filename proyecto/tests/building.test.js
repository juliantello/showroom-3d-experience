import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATAR, CAMERA, ENTRANCE, ROOM, VIEWPOINTS } from '../src/config/sceneConfig.js'
import { CANOPY, EXTERIOR_SIGN, FACADE_Z, FRONT_WALL_Z, isInsideStore, SIDEWALK, WALLS } from '../src/data/buildingLayout.js'
import { PRODUCTS } from '../src/data/products.js'
import { AD_SCREENS, AD_SCREEN_SIZE } from '../src/data/storeLayout.js'
import { ROOM_LIMITS, resolveMovement } from '../src/utils/collision.js'

/** Pruebas de la fachada y la entrada (Sprint 3, H2). */
const EPS = 1e-9
const frontWalls = WALLS.filter((wall) => wall.id.startsWith('wall-front'))

// Extensión en X e Y de una caja { position, size }.
const span = (wall, axis) => [
  wall.position[axis] - wall.size[axis] / 2,
  wall.position[axis] + wall.size[axis] / 2,
]

test('la pared frontal deja libre el hueco de la entrada', () => {
  for (const wall of frontWalls) {
    const [minX, maxX] = span(wall, 0)
    const [minY] = span(wall, 1)
    const overlapsOpeningX = maxX > -ENTRANCE.width / 2 + EPS && minX < ENTRANCE.width / 2 - EPS
    // Solo el dintel puede cruzar el hueco en X, y siempre por encima de la entrada.
    if (overlapsOpeningX) assert.ok(minY >= ENTRANCE.height - EPS, `${wall.id} invade la entrada`)
  }
})

test('los tramos de la pared frontal cubren todo el ancho y alto restantes', () => {
  const sides = frontWalls.filter((wall) => wall.id !== 'wall-front-lintel')
  const sideWidth = sides.reduce((sum, wall) => sum + wall.size[0], 0)
  assert.ok(Math.abs(sideWidth + ENTRANCE.width - ROOM.width) < EPS)

  const lintel = frontWalls.find((wall) => wall.id === 'wall-front-lintel')
  assert.ok(Math.abs(span(lintel, 1)[1] - ROOM.height) < EPS)
  assert.ok(Math.abs(span(lintel, 1)[0] - ENTRANCE.height) < EPS)
  for (const wall of frontWalls) assert.equal(wall.position[2], FRONT_WALL_Z)
})

test('ninguna pantalla publicitaria tapa la entrada', () => {
  const halfWidth = AD_SCREEN_SIZE.width / 2 + AD_SCREEN_SIZE.bezel
  const halfHeight = AD_SCREEN_SIZE.height / 2 + AD_SCREEN_SIZE.bezel
  for (const screen of AD_SCREENS) {
    const [x, y, z] = screen.position
    if (Math.abs(z - FRONT_WALL_Z) > ROOM.wallThickness) continue // no está en la pared frontal
    const clearX = Math.abs(x) - halfWidth >= ENTRANCE.width / 2
    const clearY = y - halfHeight >= ENTRANCE.height
    assert.ok(clearX || clearY, `${screen.id} se superpone con la entrada`)
  }
})

test('la acera empieza en la fachada y la marquesina queda sobre la entrada', () => {
  assert.ok(Math.abs(SIDEWALK.position[2] - SIDEWALK.size[1] / 2 - FACADE_Z) < EPS)
  assert.ok(CANOPY.position[1] - CANOPY.size[1] / 2 > ENTRANCE.height)
  assert.ok(CANOPY.size[0] > ENTRANCE.width)
  assert.ok(EXTERIOR_SIGN.position[1] + EXTERIOR_SIGN.height / 2 <= ROOM.height)
})

test('el modo libre (Sprint 1-2) sigue sin poder salir por la entrada', () => {
  const p = resolveMovement(0, FRONT_WALL_Z + 2)
  assert.ok(p.z <= ROOM_LIMITS.z + EPS)
})

test('los productos solo se pueden seleccionar con el visitante dentro de la tienda', () => {
  const at = ([x, , z]) => ({ x, z })
  assert.equal(isInsideStore(at(AVATAR.spawn.position)), false, 'inicio del avatar, en la plaza')
  assert.equal(isInsideStore(at(VIEWPOINTS.exterior.position)), false, 'Vista exterior')
  assert.equal(isInsideStore(null), false, 'el avatar aún no ha cargado')
  assert.equal(isInsideStore(at(CAMERA.position)), true, 'perspectiva Entrada')
  for (const product of PRODUCTS) assert.equal(isInsideStore(at(product.position)), true, product.id)
})
