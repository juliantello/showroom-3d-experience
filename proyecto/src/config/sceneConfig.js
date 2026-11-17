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

export const NAVIGATION = {
  moveSpeed: 3, // metros por segundo
  lookSensitivity: 0.0025, // radianes por píxel arrastrado
  pitchLimit: 1.2, // inclinación vertical máxima (~69°)
  playerRadius: 0.35, // radio de colisión del visitante
  maxFrameDelta: 0.1, // evita saltos si el navegador se pausa
}

export const ANIMATION = {
  baseLift: 0.05, // altura de flotación sobre el exhibidor (m)
  floatAmplitude: 0.03, // amplitud de la oscilación vertical (m)
  floatSpeed: 1.4, // velocidad de la oscilación (rad/s)
  spinSpeed: 0.8, // giro del producto seleccionado (rad/s)
  returnDamping: 4, // suavizado al volver a la orientación original
}

export const PEDESTAL = {
  radius: 0.6,
  height: 1,
}
