/**
 * Parámetros globales de la escena 3D (unidades en metros).
 * Centralizados aquí para reutilizarlos en la sala, la cámara
 * y, en la Fase 3, en los límites de navegación.
 */
export const ROOM = {
  width: 14, // eje X: de -7 a 7
  depth: 12, // eje Z: de -6 a 6
  height: 4,
  wallThickness: 0.2,
}

export const CAMERA = {
  position: [0, 1.7, 4.5], // altura aproximada de los ojos
  target: [0, 1.1, -2], // centro de la zona de exhibición
  fov: 55,
}

export const PEDESTAL = {
  radius: 0.6,
  height: 1,
}
