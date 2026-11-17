import { ROOM, NAVIGATION, PEDESTAL } from '../config/sceneConfig.js'
import { PRODUCTS } from '../data/products.js'

/**
 * Colisiones básicas en el plano XZ (HU13).
 * - Paredes: se limita la posición al interior de la sala (AABB).
 *   Al limitar cada eje por separado, el visitante "se desliza" por la pared.
 * - Exhibidores: se tratan como círculos; si el visitante entra en uno,
 *   se le empuja hacia afuera en la dirección del centro.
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
  radius: PEDESTAL.radius * 1.05, // radio de la base del cilindro
}))

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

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

/** Devuelve la posición válida más cercana a la deseada. */
export function resolveMovement(x, z) {
  const free = pushOutOfObstacles(x, z)
  return clampToRoom(free.x, free.z)
}
