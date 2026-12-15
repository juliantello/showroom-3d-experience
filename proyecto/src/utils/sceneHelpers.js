/**
 * Vista de ayudantes de depuración (?helpers, Sprint 4, S4c).
 * Función pura: traduce los MISMOS datos que usa la lógica (colliders de Rapier,
 * zonas de interacción, sensor de la puerta) a formas que SceneHelpers.jsx dibuja
 * con líneas. Si un mueble o una zona se mueve, su ayudante lo acompaña.
 *
 * Formas:
 * - box:      { id, kind: 'box', position, size: [x, y, z], rotationY, color }
 * - cylinder: { id, kind: 'cylinder', position, radius, height, color }
 * - ring:     { id, kind: 'ring', position, radius, color }   (círculo en el suelo)
 */
export const HELPER_COLORS = {
  collider: '#4fd1ff', // colliders fijos (paredes, muebles, exhibidores)
  boundary: '#ff9f43', // límites invisibles de la plaza (solo frenan al avatar)
  interaction: '#3ddc84', // alcance de la tecla E en cada producto
  door: '#f6c945', // sensor de la puerta automática
}

/** El suelo es una caja de 60 m: dibujarla solo taparía la cuadrícula. */
const SKIPPED_COLLIDERS = new Set(['ground'])
const RING_HEIGHT = 0.02

export function buildHelperShapes({ colliders, zones, doorZone }) {
  const shapes = []
  for (const collider of colliders) {
    if (SKIPPED_COLLIDERS.has(collider.id)) continue
    const color = collider.group === 'boundary' ? HELPER_COLORS.boundary : HELPER_COLORS.collider
    if (collider.shape === 'cylinder') {
      shapes.push({
        id: collider.id,
        kind: 'cylinder',
        position: collider.position,
        radius: collider.radius,
        height: collider.halfHeight * 2,
        color,
      })
    } else {
      shapes.push({
        id: collider.id,
        kind: 'box',
        position: collider.position,
        size: collider.halfExtents.map((half) => half * 2),
        rotationY: collider.rotationY ?? 0,
        color,
      })
    }
  }
  for (const zone of zones) {
    shapes.push({
      id: `reach-${zone.id}`,
      kind: 'ring',
      position: [zone.x, RING_HEIGHT, zone.z],
      radius: zone.reach,
      color: HELPER_COLORS.interaction,
    })
  }
  if (doorZone) {
    shapes.push({
      id: 'door-sensor',
      kind: 'box',
      position: doorZone.center,
      size: doorZone.halfSize.map((half) => half * 2),
      rotationY: 0,
      color: HELPER_COLORS.door,
    })
  }
  return shapes
}
