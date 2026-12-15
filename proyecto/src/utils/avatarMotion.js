import { shortestAngle } from './viewpoint.js'

/**
 * Cálculos del movimiento del avatar (Sprint 3, H4).
 * Funciones puras (sin Three.js ni Rapier) para poder probarlas con node:test.
 *
 * Convención (igual que la cámara, ver viewpoint.js): con yaw = 0 se mira
 * hacia -Z; yaw positivo gira en sentido antihorario visto desde arriba.
 */

/**
 * Dirección de avance en el plano XZ del mundo a partir de las teclas
 * { forward, backward, left, right } y del yaw de la cámara.
 * Devuelve un vector unitario, o { x: 0, z: 0 } si no hay entrada
 * (o si las teclas opuestas se anulan). La diagonal no es más rápida.
 */
export function inputToDirection(input, cameraYaw = 0) {
  const forward = Number(input.forward) - Number(input.backward)
  const strafe = Number(input.right) - Number(input.left)
  if (forward === 0 && strafe === 0) return { x: 0, z: 0 }

  // Espacio local de la cámara: adelante = -Z, derecha = +X.
  const length = Math.hypot(strafe, forward)
  const lx = strafe / length
  const lz = -forward / length
  // Rotación alrededor de Y (igual que Vector3.applyAxisAngle).
  const cos = Math.cos(cameraYaw)
  const sin = Math.sin(cameraYaw)
  return { x: lx * cos + lz * sin, z: -lx * sin + lz * cos }
}

/**
 * Acerca la velocidad actual a la deseada sin superar el cambio máximo
 * permitido en este frame: acelera si hay dirección deseada y frena si no.
 * velocity / target: { x, z } en m/s.
 */
export function approachVelocity(velocity, target, acceleration, deceleration, delta) {
  const accelerating = target.x !== 0 || target.z !== 0
  const maxChange = (accelerating ? acceleration : deceleration) * delta
  const dx = target.x - velocity.x
  const dz = target.z - velocity.z
  const distance = Math.hypot(dx, dz)
  if (distance <= maxChange || distance === 0) return { x: target.x, z: target.z }
  const k = maxChange / distance
  return { x: velocity.x + dx * k, z: velocity.z + dz * k }
}

/**
 * Dirección hacia la que debe mirar el avatar: la del movimiento real (al deslizarse
 * junto a una pared mira a lo largo de ella). Si está casi detenido contra un
 * obstáculo, la deseada. Devuelve null si no hay ninguna (conserva su orientación).
 */
export function facingDirection(actual, wanted, { minActual, minWanted }) {
  if (Math.hypot(actual.x, actual.z) > minActual) return actual
  return Math.hypot(wanted.x, wanted.z) > minWanted ? wanted : null
}

/** Yaw que orienta el frente del avatar (-Z local) hacia la dirección { x, z }. */
export function yawFromDirection(x, z) {
  return Math.atan2(-x, -z)
}

/**
 * Gira suavemente de `current` a `target` por el camino más corto.
 * Suavizado exponencial: independiente de los FPS.
 */
export function dampAngle(current, target, lambda, delta) {
  return current + shortestAngle(current, target) * (1 - Math.exp(-lambda * delta))
}

/**
 * Red de seguridad (Sprint 4): ¿ha caído el avatar por debajo del suelo?
 * `y` es la altura de los pies; `limit`, AVATAR.fallLimit.
 */
export function hasFallen(y, limit) {
  return Number.isFinite(y) ? y < limit : true
}
