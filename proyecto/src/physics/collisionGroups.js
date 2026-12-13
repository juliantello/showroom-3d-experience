/**
 * Grupos de colisión de Rapier (Sprint 4). Funciones puras, sin Rapier.
 *
 * Rapier codifica los grupos de un collider en 32 bits: los 16 altos dicen a qué
 * grupos pertenece y los 16 bajos con qué grupos puede chocar. Dos colliders (o
 * un collider y una consulta) interactúan si cada uno pertenece a algún grupo que
 * el otro acepta. Los colliders sin grupos explícitos pertenecen a todos y aceptan
 * todos (0xFFFFFFFF).
 *
 * - boundary: límites invisibles de la plaza. Frenan al avatar, pero la cámara en
 *   tercera persona los ignora: una pared que no se ve no debe acercar la cámara.
 */
export const GROUP = { world: 0, boundary: 1 }

const ALL_GROUPS = Array.from({ length: 16 }, (_, index) => index)
const mask = (groups) => groups.reduce((bits, group) => bits | (1 << group), 0) & 0xffff

/** Valor de 32 bits para `collisionGroups` (pertenencia y filtro). */
export function interactionGroups(memberships, filters = ALL_GROUPS) {
  return ((mask(memberships) << 16) | mask(filters)) >>> 0
}

/** ¿Interactúan dos valores de grupos? (la misma regla que aplica Rapier). */
export function groupsInteract(a, b) {
  const membership = (value) => value >>> 16
  const filter = (value) => value & 0xffff
  return (membership(a) & filter(b)) !== 0 && (membership(b) & filter(a)) !== 0
}

export const DEFAULT_GROUPS = 0xffffffff

/** Grupos de los colliders fijos según su campo `group` (colliderLayout.js). */
export const COLLIDER_GROUPS = {
  boundary: interactionGroups([GROUP.boundary]),
}

/** Consulta de la cámara: choca con todo menos con los límites invisibles. */
export const CAMERA_QUERY_GROUPS = interactionGroups(
  ALL_GROUPS,
  ALL_GROUPS.filter((group) => group !== GROUP.boundary),
)
