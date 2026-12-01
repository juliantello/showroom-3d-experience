/**
 * Cálculos de orientación para los puntos de vista (HU11).
 * Funciones puras (sin Three.js) para poder probarlas con node:test.
 *
 * Convención: la cámara mira hacia -Z cuando yaw = pitch = 0;
 * yaw gira alrededor de Y y pitch inclina arriba/abajo (orden 'YXZ').
 */

/** Ángulos yaw/pitch para mirar desde `position` hacia `target`. */
export function lookAngles(position, target) {
  const dx = target[0] - position[0]
  const dy = target[1] - position[1]
  const dz = target[2] - position[2]
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  }
}

/** Diferencia angular más corta de `from` a `to`, en (-π, π]. */
export function shortestAngle(from, to) {
  let diff = (to - from) % (Math.PI * 2)
  if (diff > Math.PI) diff -= Math.PI * 2
  if (diff <= -Math.PI) diff += Math.PI * 2
  return diff
}

/** Suavizado de entrada y salida (0 → 1). */
export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/**
 * Estado interpolado de una transición de cámara para un progreso t ∈ [0, 1].
 * from / to: { position: [x, y, z], yaw, pitch }
 */
export function interpolateView(from, to, t) {
  const k = easeInOutCubic(Math.min(Math.max(t, 0), 1))
  return {
    position: from.position.map((value, i) => value + (to.position[i] - value) * k),
    yaw: from.yaw + shortestAngle(from.yaw, to.yaw) * k,
    pitch: from.pitch + (to.pitch - from.pitch) * k,
  }
}
