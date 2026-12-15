/**
 * Proximidad a los productos (Sprint 4, H8, HU23).
 * Funciones puras (sin Three.js ni React) para probarlas con node:test.
 *
 * Se usa la distancia horizontal en lugar de sensores de Rapier: son pocos
 * productos, el cálculo por frame es trivial, es determinista y, como no es un
 * collider, nunca puede bloquear al avatar.
 */

/** Distancia horizontal (plano XZ) entre dos puntos {x, z}. */
export const horizontalDistance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/**
 * Zonas de interacción a partir de los productos.
 * products: [{ id, position: [x, y, z], ... }]; pedestalOf(product) → { radius }.
 * Devuelve [{ id, x, z, reach }], con reach = radio del exhibidor + options.reach.
 */
export function buildInteractionZones(products, pedestalOf, options) {
  return products.map((product) => ({
    id: product.id,
    x: product.position[0],
    z: product.position[2],
    reach: pedestalOf(product).radius + options.reach,
  }))
}

/**
 * Producto con el que se puede interactuar desde `position` ({x, z}), o null.
 *
 * - Entra en la selección un producto a reach o menos; el que ya está activo
 *   (currentId) se conserva hasta reach + releaseMargin (histéresis).
 * - Si hay varios, gana el más cercano; a igual distancia, el id menor
 *   (orden determinista).
 * - El activo solo cede ante otro que esté al menos switchMargin más cerca.
 */
export function findInteractionTarget(position, zones, currentId, options) {
  const { releaseMargin = 0, switchMargin = 0 } = options
  let best = null
  let current = null

  for (const zone of zones) {
    const distance = horizontalDistance(position, zone)
    const isCurrent = zone.id === currentId
    const limit = zone.reach + (isCurrent ? releaseMargin : 0)
    if (distance > limit) continue
    const candidate = { id: zone.id, distance }
    if (isCurrent) current = candidate
    if (!best || distance < best.distance || (distance === best.distance && zone.id < best.id)) {
      best = candidate
    }
  }

  if (current && best.id !== current.id && best.distance > current.distance - switchMargin) {
    return current.id
  }
  return best ? best.id : null
}

/**
 * Qué hace la tecla E (HU24):
 * - 'close': hay un panel abierto (del producto cercano o elegido con clic);
 *   E lo cierra y devuelve el control del recorrido.
 * - 'open': no hay panel y hay un producto al alcance.
 * - null: ni panel ni producto cercano; la tecla no hace nada.
 */
export function interactAction(nearbyId, selectedId) {
  if (selectedId) return 'close'
  return nearbyId ? 'open' : null
}
