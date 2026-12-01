import { ROOM, NAVIGATION } from '../config/sceneConfig.js'
import { PRODUCTS, getPedestal } from '../data/products.js'
import { COUNTER, SHELVES, SHELF_SIZE, footprint } from '../data/storeLayout.js'

/**
 * Colisiones básicas en el plano XZ (HU13).
 * - Paredes: se limita la posición al interior de la sala (AABB).
 *   Al limitar cada eje por separado, el visitante "se desliza" por la pared.
 * - Exhibidores: círculos; si el visitante entra, se le empuja hacia afuera
 *   en la dirección del centro.
 * - Mobiliario (mostrador, estanterías): rectángulos; se expulsa al visitante
 *   por el lado con menor penetración que quede dentro de la sala.
 */

/** Distancia máxima al centro permitida en cada eje. */
export const ROOM_LIMITS = {
  x: ROOM.width / 2 - ROOM.wallThickness / 2 - NAVIGATION.playerRadius,
  z: ROOM.depth / 2 - ROOM.wallThickness / 2 - NAVIGATION.playerRadius,
}

/** Obstáculos circulares generados a partir de los exhibidores. */
export const OBSTACLES = PRODUCTS.map((product) => ({
  x: product.position[0],
  z: product.position[2],
  radius: getPedestal(product).radius * 1.05, // radio de la base del cilindro
}))

/** Obstáculos rectangulares: mostrador y estanterías. */
export const BOX_OBSTACLES = [
  footprint(COUNTER, COUNTER.size),
  ...SHELVES.map((shelf) => footprint(shelf, SHELF_SIZE)),
]

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

const insideLimits = (x, z, limits) => Math.abs(x) <= limits.x + 1e-9 && Math.abs(z) <= limits.z + 1e-9

export function clampToRoom(x, z, limits = ROOM_LIMITS) {
  return {
    x: clamp(x, -limits.x, limits.x),
    z: clamp(z, -limits.z, limits.z),
  }
}

export function pushOutOfObstacles(x, z, obstacles = OBSTACLES, playerRadius = NAVIGATION.playerRadius) {
  let px = x
  let pz = z

  for (const obstacle of obstacles) {
    let dx = px - obstacle.x
    let dz = pz - obstacle.z
    let distance = Math.hypot(dx, dz)
    const minDistance = obstacle.radius + playerRadius

    if (distance < minDistance) {
      // Caso degenerado: exactamente en el centro → empujar hacia +Z.
      if (distance < 1e-6) {
        dx = 0
        dz = 1
        distance = 1
      }
      px = obstacle.x + (dx / distance) * minDistance
      pz = obstacle.z + (dz / distance) * minDistance
    }
  }

  return { x: px, z: pz }
}

/**
 * Expulsa al visitante de los rectángulos (ampliados por su radio).
 * Se prueban los cuatro lados y se elige el de menor desplazamiento
 * que quede dentro de la sala; así nunca se le empuja hacia una pared
 * (por ejemplo, detrás del mostrador).
 */
export function pushOutOfBoxes(
  x,
  z,
  boxes = BOX_OBSTACLES,
  playerRadius = NAVIGATION.playerRadius,
  limits = ROOM_LIMITS,
) {
  let px = x
  let pz = z

  for (const box of boxes) {
    const minX = box.x - box.halfX - playerRadius
    const maxX = box.x + box.halfX + playerRadius
    const minZ = box.z - box.halfZ - playerRadius
    const maxZ = box.z + box.halfZ + playerRadius
    if (px <= minX || px >= maxX || pz <= minZ || pz >= maxZ) continue

    const candidates = [
      { x: minX, z: pz, cost: px - minX },
      { x: maxX, z: pz, cost: maxX - px },
      { x: px, z: minZ, cost: pz - minZ },
      { x: px, z: maxZ, cost: maxZ - pz },
    ]
      .filter((c) => insideLimits(c.x, c.z, limits))
      .sort((a, b) => a.cost - b.cost)

    if (candidates.length > 0) {
      px = candidates[0].x
      pz = candidates[0].z
    }
  }

  return { x: px, z: pz }
}

/** Devuelve la posición válida más cercana a la deseada. */
export function resolveMovement(x, z) {
  const room = clampToRoom(x, z)
  const afterCircles = pushOutOfObstacles(room.x, room.z)
  const afterBoxes = pushOutOfBoxes(afterCircles.x, afterCircles.z)
  return clampToRoom(afterBoxes.x, afterBoxes.z)
}
