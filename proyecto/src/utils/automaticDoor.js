/**
 * Lógica de la puerta corrediza automática (H7), sin dependencias de React ni
 * de Three.js para poder probarla con node:test.
 *
 * Estado: { openness, hold }
 * - openness: 0 = cerrada, 1 = abierta del todo.
 * - hold: segundos que aún debe seguir abierta aunque la zona esté libre.
 */
export const CLOSED_DOOR = Object.freeze({ openness: 0, hold: 0 })

/**
 * Estado compartido entre la puerta visible (AutomaticDoor) y sus colliders
 * (DoorColliders): apertura, espera, ocupantes del sensor y desplazamiento de las hojas.
 */
export function createDoorState() {
  return { ...CLOSED_DOOR, occupants: 0, offset: 0 }
}

const clamp01 = (value) => Math.min(1, Math.max(0, value))

/**
 * Avanza la puerta `delta` segundos.
 * occupied: hay alguien en la zona del sensor.
 * timing: { openDuration, closeDuration, holdOpen } (DOOR_TIMING).
 * Mientras está ocupada se abre (y reinicia la espera); libre, espera `holdOpen`
 * segundos y luego se cierra. Si alguien llega mientras se cierra, se reabre
 * desde la posición en que estaba.
 */
export function updateDoor(state, occupied, delta, timing) {
  const dt = Math.max(0, delta)
  if (occupied) {
    return { openness: clamp01(state.openness + dt / timing.openDuration), hold: timing.holdOpen }
  }
  if (state.hold > 0) {
    // La espera solo descuenta con la puerta abierta: si se estaba abriendo,
    // termina de abrirse antes de cerrarse.
    const openness = clamp01(state.openness + dt / timing.openDuration)
    const hold = openness >= 1 ? Math.max(0, state.hold - dt) : state.hold
    return { openness, hold }
  }
  return { openness: clamp01(state.openness - dt / timing.closeDuration), hold: 0 }
}

/** Curva suave (smootherstep): arranca y frena sin sacudidas. */
export function easeDoor(openness) {
  const x = clamp01(openness)
  return x * x * x * (x * (x * 6 - 15) + 10)
}

/** Desplazamiento lateral de cada hoja (m) para una apertura dada. */
export function leafOffset(openness, slide) {
  return easeDoor(openness) * slide
}

/**
 * ¿Está el punto [x, y, z] (o {x, y, z}) dentro de la caja zone = { center, halfSize }?
 * margin agranda la caja (p. ej. el radio del avatar).
 */
export function isInsideZone(point, zone, margin = 0) {
  const p = Array.isArray(point) ? point : [point.x, point.y, point.z]
  return p.every((value, axis) => Math.abs(value - zone.center[axis]) <= zone.halfSize[axis] + margin)
}
