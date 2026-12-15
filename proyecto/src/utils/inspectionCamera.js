/**
 * Inspección del producto (Sprint 4, H10, HU27).
 * Funciones puras (sin Three.js ni React) para probarlas con node:test.
 *
 * La cámara orbita alrededor de un punto del producto (target) con la misma
 * convención que la cámara en tercera persona (yaw 0 = cámara en +Z mirando a −Z;
 * pitch positivo = cámara por encima). Ver orbitPosition en thirdPersonCamera.js.
 */

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

/** Punto que mira la cámara: centro del producto sobre su exhibidor. */
export function inspectionTarget(product, pedestal, baseLift = 0) {
  const [x, , z] = product.position
  return { x, y: pedestal.height + baseLift + product.inspect.focus, z }
}

/** Distancia inicial y límites del zoom para un producto. */
export function inspectionLimits(product, { zoomRange }) {
  const distance = product.inspect.distance
  return { distance, minDistance: distance * zoomRange[0], maxDistance: distance * zoomRange[1] }
}

/**
 * Yaw de la órbita que deja la cámara del lado desde el que ya se mira el producto
 * (la transición es corta y no desorienta). from y target: { x, z }.
 */
export function yawFrom(from, target) {
  return Math.atan2(from.x - target.x, from.z - target.z)
}

/**
 * Zoom con la rueda: exponencial (cada paso cambia la distancia en la misma
 * proporción, cerca o lejos) y limitado. wheelDelta > 0 (rueda hacia atrás) aleja.
 */
export function applyZoom(distance, wheelDelta, sensitivity, { minDistance, maxDistance }) {
  return clamp(distance * Math.exp(wheelDelta * sensitivity), minDistance, maxDistance)
}

/** Progreso suavizado (smootherstep) de una transición de `duration` segundos. */
export function transitionProgress(elapsed, duration) {
  const t = clamp(duration > 0 ? elapsed / duration : 1, 0, 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/**
 * Tecla I o botón «Inspeccionar»: empieza o termina la inspección.
 * Solo se puede inspeccionar con un producto seleccionado (panel abierto).
 */
export function inspectAction(inspecting, selectedId) {
  if (inspecting) return 'stop'
  return selectedId ? 'start' : null
}

/**
 * Esc: primero termina la inspección (la cámara vuelve al recorrido y el panel
 * sigue abierto); una segunda pulsación cierra el panel.
 */
export function cancelAction(inspecting, selectedId) {
  if (inspecting) return 'stop-inspection'
  return selectedId ? 'close-panel' : null
}
