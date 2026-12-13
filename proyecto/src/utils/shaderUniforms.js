/**
 * Estados visuales del exhibidor con shaders propios (Sprint 4): aro (ring.*.glsl)
 * y halo de proximidad (aura.*.glsl). Funciones puras, probadas en tests/shaders.test.js.
 *
 * - intensity: brillo base del aro (los valores del aro de los Sprint 1-3).
 * - pulse: animación del aro (0 = fijo).
 * - aura: fuerza del halo alrededor del producto (0 = no se dibuja).
 */
export const RING_STATES = {
  idle: { color: '#4fd1ff', intensity: 1.5, pulse: 0, aura: 0 },
  hover: { color: '#4fd1ff', intensity: 4, pulse: 0.5, aura: 0.55 },
  nearby: { color: '#4fd1ff', intensity: 4, pulse: 1, aura: 1 },
  selected: { color: '#ffb547', intensity: 4, pulse: 0.3, aura: 0.7 },
}

/**
 * Estado del exhibidor. Prioridad: seleccionado > al alcance del avatar (HU23) >
 * puntero encima (Vista libre) > reposo.
 */
export function ringState({ selected = false, nearby = false, hovered = false } = {}) {
  if (selected) return 'selected'
  if (nearby) return 'nearby'
  if (hovered) return 'hover'
  return 'idle'
}

/**
 * Acerca `current` a `target` con un suavizado exponencial independiente de los
 * fps (`rate` por segundo). Sirve para que los uniforms cambien sin saltos.
 */
export function approach(current, target, rate, delta) {
  if (!(delta > 0)) return current
  const next = target + (current - target) * Math.exp(-rate * delta)
  return Math.abs(next - target) < 1e-4 ? target : next
}

/** Por debajo de esta fuerza el halo no se dibuja (ni cuesta un draw call). */
export const AURA_VISIBLE_THRESHOLD = 0.005

/** Uniforms que declara cada shader y que el componente actualiza. */
export const RING_UNIFORMS = ['uColor', 'uIntensity', 'uPulse', 'uTime']
export const AURA_UNIFORMS = ['uColor', 'uStrength', 'uTime']
