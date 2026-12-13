/**
 * Cámara en tercera persona del modo avatar (Sprint 3, H5, HU17).
 * Funciones puras (sin Three.js ni Rapier) para poder probarlas con node:test.
 *
 * La cámara orbita alrededor de un punto (target) sobre el avatar:
 * - yaw: giro horizontal. Con yaw = 0 la cámara está detrás (+Z) y mira hacia -Z,
 *   la misma convención que la cámara libre y que inputToDirection.
 * - pitch: elevación. Positivo = cámara por encima, mirando hacia abajo.
 * - distance: distancia al target, recortada si hay un obstáculo en medio.
 */

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

/** Dirección unitaria del target hacia la cámara. */
export function orbitDirection(yaw, pitch) {
  const horizontal = Math.cos(pitch)
  return { x: Math.sin(yaw) * horizontal, y: Math.sin(pitch), z: Math.cos(yaw) * horizontal }
}

/** Posición de la cámara en la órbita. target: { x, y, z }. */
export function orbitPosition(target, yaw, pitch, distance) {
  const d = orbitDirection(yaw, pitch)
  return { x: target.x + d.x * distance, y: target.y + d.y * distance, z: target.z + d.z * distance }
}

/**
 * Aplica el arrastre del mouse (píxeles) a la órbita.
 * Arrastrar a la derecha gira la vista a la derecha; arrastrar hacia abajo
 * sube la cámara (la vista mira más hacia abajo), como en la Vista libre.
 */
export function applyOrbitDrag({ yaw, pitch }, dx, dy, sensitivity, { minPitch, maxPitch }) {
  return { yaw: yaw - dx * sensitivity, pitch: clamp(pitch + dy * sensitivity, minPitch, maxPitch) }
}

/**
 * Distancia permitida tras lanzar la esfera de colisión del target hacia la cámara.
 * hitDistance: distancia hasta el primer impacto (null si no hay obstáculo).
 */
export function resolveCameraDistance(desired, hitDistance, minDistance) {
  if (hitDistance === null || hitDistance === undefined || hitDistance >= desired) return desired
  return Math.max(minDistance, hitDistance)
}

/**
 * Distancia del impacto de un shape cast de Rapier, o null si no hubo impacto.
 * El navegador usa la versión de Rapier de @react-three/rapier (0.19: `time_of_impact`);
 * las pruebas en Node cargan la 0.12 de la raíz de node_modules (`toi`). Acepta ambas.
 */
export function shapeCastDistance(hit) {
  if (!hit) return null
  const distance = hit.time_of_impact ?? hit.toi
  return Number.isFinite(distance) ? distance : null
}

/**
 * Suavizado asimétrico de la distancia: acercarse es inmediato (nunca se ve a
 * través de una pared) y alejarse es gradual (sin tirones al pasar obstáculos).
 * Exponencial: no depende de los FPS.
 */
export function smoothCameraDistance(current, target, releaseDamping, delta) {
  if (target <= current) return target
  return current + (target - current) * (1 - Math.exp(-releaseDamping * delta))
}

/** Opacidad del avatar según la distancia de la cámara (1 = opaco). */
export function avatarOpacity(distance, { start, end, minOpacity }) {
  const t = clamp((distance - end) / (start - end), 0, 1)
  return minOpacity + (1 - minOpacity) * t
}
