/**
 * Mezcla de las animaciones del avatar humano (Sprint 3, H6).
 * Funciones puras (sin Three.js) para poder probarlas con node:test.
 *
 * El GLB trae dos clips que se reproducen a la vez y se mezclan por peso:
 * Idle (reposo) y Walk (caminar en el sitio). El ciclo de Walk está hecho
 * para una velocidad concreta (AVATAR_MODEL.walkCycleSpeed): si el clip se
 * reproduce a velocidad / walkCycleSpeed, los pies no patinan.
 */

const smoothstep = (t) => {
  const x = Math.min(Math.max(t, 0), 1)
  return x * x * (3 - 2 * x)
}

/**
 * Peso de Walk (0..1) según la velocidad horizontal (m/s): 0 por debajo de
 * idleBelow, 1 por encima de walkAbove y una curva suave entre ambos.
 */
export function walkWeight(speed, { idleBelow, walkAbove }) {
  return smoothstep((speed - idleBelow) / (walkAbove - idleBelow))
}

/**
 * Velocidad de reproducción de Walk: proporcional a la velocidad real para
 * que el pie apoyado avance con el suelo. Con un mínimo, para que al
 * arrancar o frenar (cuando Walk apenas pesa) el paso no se congele.
 */
export function walkTimeScale(speed, cycleSpeed, minScale = 0) {
  return Math.max(speed / cycleSpeed, minScale)
}

/**
 * Peso máximo de Walk (0..1) para que los pies no atraviesen un obstáculo: el
 * alcance crece con el peso desde `idle` hasta `stride`, y no puede superar la
 * distancia libre desde el eje del avatar (`clearance`).
 */
export function strideLimit(clearance, idle, stride) {
  return Math.min(Math.max((clearance - idle) / (stride - idle), 0), 1)
}

/** Suavizado exponencial de un valor (independiente de los FPS). */
export function damp(current, target, lambda, delta) {
  return current + (target - current) * (1 - Math.exp(-lambda * delta))
}
