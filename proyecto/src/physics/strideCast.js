import { AVATAR } from '../config/sceneConfig.js'

/**
 * Espacio libre para el paso del avatar: distancia desde su eje hasta el primer
 * obstáculo en la dirección dada, barriendo una cápsula casi igual a la suya
 * (Rapier castShape). Recibe world y rapier para probarla sin navegador.
 *
 * La cápsula empieza a la altura que el avatar puede subir (no choca con el suelo)
 * y es 1 cm más estrecha (al caminar pegado a una pared no choca con ella).
 */
const NARROWING = 0.01
// Como en cameraCast.js: los sensores (puerta) no cuentan en ninguna versión de Rapier.
const isSolid = (collider) => !collider.isSensor()
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 }
const RADIUS = AVATAR.radius - NARROWING
const BOTTOM = AVATAR.stepHeight + 0.01
const TOP = 2 * (AVATAR.halfHeight + AVATAR.radius)

export const createStrideShape = (rapier) => new rapier.Capsule((TOP - BOTTOM) / 2 - RADIUS, RADIUS)

/** feet y direction: { x, y, z } y { x, z } unitario. Devuelve como máximo RADIUS + maxDistance. */
export function strideClearance(world, rapier, shape, feet, direction, maxDistance, avatarCollider) {
  const hit = world.castShape(
    { x: feet.x, y: feet.y + (BOTTOM + TOP) / 2, z: feet.z },
    IDENTITY,
    { x: direction.x, y: 0, z: direction.z },
    shape,
    0,
    maxDistance,
    true,
    rapier.QueryFilterFlags.EXCLUDE_SENSORS,
    undefined,
    avatarCollider ?? undefined,
    undefined,
    isSolid,
  )
  return RADIUS + (hit ? hit.time_of_impact : maxDistance)
}
