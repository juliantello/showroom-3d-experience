import { shapeCastDistance } from '../utils/thirdPersonCamera.js'
import { CAMERA_QUERY_GROUPS } from './collisionGroups.js'

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 }

// Los sensores (puerta, etc.) no deben frenar la cámara. En rapier3d-compat 0.12
// castShape no aplicaba EXCLUDE_SENSORS; el predicado lo garantiza en cualquier versión.
const isSolid = (collider) => !collider.isSensor()

/**
 * Lanza la esfera de colisión de la cámara en tercera persona (H5) desde `origin`
 * en la dirección unitaria `direction`, hasta `maxDistance`. Devuelve la distancia
 * del primer obstáculo sólido o null si el camino está libre.
 *
 * Firma de rapier3d-compat 0.19 (la que trae @react-three/rapier 2): tras la forma
 * van targetDistance (0 = impacto al tocar) y maxToi (con velocidad unitaria, la
 * distancia). Probado en tests/cameraCast.test.js con esa misma versión.
 * No importa Rapier: recibe el mundo y el módulo, así se prueba en Node.
 * CAMERA_QUERY_GROUPS: la cámara no choca con los límites invisibles de la plaza.
 */
export function castCameraSphere(world, rapier, ball, origin, direction, maxDistance, excludeCollider) {
  const hit = world.castShape(
    origin,
    IDENTITY,
    direction,
    ball,
    0,
    maxDistance,
    true,
    rapier.QueryFilterFlags.EXCLUDE_SENSORS,
    CAMERA_QUERY_GROUPS,
    excludeCollider,
    undefined,
    isSolid,
  )
  return shapeCastDistance(hit)
}
