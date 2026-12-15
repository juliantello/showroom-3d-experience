import { EXTERIOR, ROOM } from '../config/sceneConfig.js'
import { CANOPY, DOOR, DOOR_HEADER, ENTRANCE_FRAME, PLAZA_BOUNDARIES, WALLS } from '../data/buildingLayout.js'
import { PRODUCTS, getPedestal } from '../data/products.js'
import { COUNTER, SHELVES, SHELF_SIZE } from '../data/storeLayout.js'

/**
 * Colliders fijos del modo avatar (Sprint 3, H3), generados desde los mismos
 * datos que dibujan la escena: si se mueve un mueble, su collider lo acompaña.
 * Funciones puras (sin Rapier) para poder probarlas con node:test.
 *
 * Formato:
 * - cuboid:   { id, shape: 'cuboid', position, halfExtents: [x, y, z], rotationY }
 * - cylinder: { id, shape: 'cylinder', position, halfHeight, radius }
 * position es el centro del collider.
 * group (opcional): grupo de colisión (physics/collisionGroups.js), p. ej. 'boundary'.
 */

const GROUND_THICKNESS = 0.2

const box = (id, position, size, rotationY = 0) => ({
  id,
  shape: 'cuboid',
  position,
  halfExtents: size.map((value) => value / 2),
  rotationY,
})

/** Suelo único (interior + exterior); su cara superior está en y = 0. */
const ground = box(
  'ground',
  [0, -GROUND_THICKNESS / 2, 0],
  [EXTERIOR.groundSize, GROUND_THICKNESS, EXTERIOR.groundSize],
)

const walls = WALLS.map((wall) => box(wall.id, wall.position, wall.size))

const frame = ENTRANCE_FRAME.map((part) => box(part.id, part.position, part.size))

const canopy = box('canopy', CANOPY.position, CANOPY.size)

/**
 * Techo de la sala (H5): el avatar no lo alcanza, pero la cámara en tercera
 * persona choca con él y no sale por arriba al inclinarse.
 */
const CEILING_THICKNESS = 0.2
const ceiling = box(
  'ceiling',
  [0, ROOM.height + CEILING_THICKNESS / 2, 0],
  [ROOM.width + ROOM.wallThickness, CEILING_THICKNESS, ROOM.depth + ROOM.wallThickness],
)

/**
 * Cabezal del operador de la puerta (corrección del H7, encontrada en el H9):
 * la cámara en tercera persona choca con él en lugar de atravesarlo.
 * DOOR.position[2] es la cara interior de la pared; el cabezal entra en la sala (−Z).
 */
const doorHeaderBottom = DOOR_HEADER.bottom - DOOR_HEADER.sensorDrop
const doorHeader = box(
  'door-header',
  [0, (doorHeaderBottom + DOOR_HEADER.top) / 2, DOOR.position[2] - DOOR_HEADER.depth / 2],
  [DOOR_HEADER.width + 0.03, DOOR_HEADER.top - doorHeaderBottom, DOOR_HEADER.depth],
)

/** Exhibidores: cilindros con el radio de la base (igual que collision.js). */
const pedestals = PRODUCTS.map((product) => {
  const pedestal = getPedestal(product)
  return {
    id: `pedestal-${product.id}`,
    shape: 'cylinder',
    position: [product.position[0], pedestal.height / 2, product.position[2]],
    halfHeight: pedestal.height / 2,
    radius: pedestal.radius * 1.05,
  }
})

const counter = box(
  'counter',
  [COUNTER.position[0], COUNTER.size.height / 2, COUNTER.position[2]],
  [COUNTER.size.width, COUNTER.size.height, COUNTER.size.depth],
  COUNTER.rotationY,
)

const shelves = SHELVES.map((shelf) =>
  box(
    shelf.id,
    [shelf.position[0], SHELF_SIZE.height / 2, shelf.position[2]],
    [SHELF_SIZE.width, SHELF_SIZE.height, SHELF_SIZE.depth],
    shelf.rotationY,
  ),
)

/**
 * Límites invisibles de la plaza exterior (Sprint 4): solo frenan al avatar; la
 * cámara los ignora (grupo 'boundary').
 */
const boundaries = PLAZA_BOUNDARIES.map((wall) => ({ ...box(wall.id, wall.position, wall.size), group: 'boundary' }))

export const STATIC_COLLIDERS = [
  ground,
  ...walls,
  ...frame,
  canopy,
  ceiling,
  doorHeader,
  ...pedestals,
  counter,
  ...shelves,
  ...boundaries,
]
