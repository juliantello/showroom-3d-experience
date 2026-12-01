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

/**
 * Hueco de la entrada en la pared frontal (z = +ROOM.depth / 2), centrado en x = 0.
 * Lo ocupará la puerta corrediza de dos hojas (Sprint 3, H7).
 */
export const ENTRANCE = {
  width: 2.4,
  height: 2.6,
}

/** Zona exterior frente a la fachada (Sprint 3, H2). */
export const EXTERIOR = {
  groundSize: 60, // lado del suelo exterior; sus bordes se pierden en el fondo oscuro
  sidewalkDepth: 4.5, // acera desde la fachada hacia +Z
  sidewalkWidth: ROOM.width + 4,
}

export const CAMERA = {
  position: [0, 1.7, 5.2], // altura aproximada de los ojos; atrás para ver ambas filas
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

/**
 * Tipos de exhibidor. Cada producto indica cuál usa (`pedestal` en products.js).
 * - standard: productos grandes (fila del fondo).
 * - compact: productos pequeños (fila delantera); más bajo para quedar por debajo
 *   de la línea de visión hacia la fila del fondo.
 * labelOffset: altura del rótulo sobre el exhibidor (un producto puede sobrescribirla).
 */
export const PEDESTALS = {
  standard: { radius: 0.6, height: 1, labelOffset: 1.05 },
  compact: { radius: 0.45, height: 0.7, labelOffset: 0.6 },
}

/**
 * Puntos de vista predefinidos (HU11 / Wireframe 4).
 * - walkable: si se puede caminar con el teclado desde ese punto. La vista
 *   aérea está elevada, así que solo permite mirar con el mouse.
 * - La "entrada" coincide con la posición inicial (CAMERA) y es a la que
 *   vuelve el botón "Reiniciar recorrido".
 */
export const VIEWPOINTS = {
  entrance: {
    label: 'Entrada',
    description: 'Vista inicial frente a los exhibidores',
    position: CAMERA.position,
    target: CAMERA.target,
    walkable: true,
  },
  corner: {
    label: 'Esquina',
    description: 'Vista diagonal desde la esquina delantera derecha',
    position: [5.8, 1.7, 4.8],
    target: [-1, 1, -2.5],
    walkable: true,
  },
  overview: {
    label: 'Vista aérea',
    description: 'Vista elevada de toda la sala (solo mirar)',
    position: [0, 3.6, 5.4],
    target: [0, 0.4, -1.5],
    walkable: false,
  },
  exterior: {
    label: 'Vista exterior',
    description: 'Fachada y entrada de la tienda (solo mirar)',
    position: [0, 1.9, 13],
    target: [0, 2.1, 6],
    walkable: false,
  },
}

export const DEFAULT_VIEWPOINT = 'entrance'

/**
 * Modos de recorrido. Solo un modo controla la cámara a la vez.
 * - free: navegación en primera persona de los Sprint 1 y 2 (PlayerControls).
 * - avatar: recorrido en tercera persona (Sprint 3, en construcción).
 */
export const EXPERIENCE_MODES = {
  free: 'free',
  avatar: 'avatar',
}

export const DEFAULT_MODE = EXPERIENCE_MODES.free

/** Duración (s) de la transición suave entre puntos de vista. */
export const VIEW_TRANSITION_DURATION = 1.1

/**
 * Ambientes de iluminación (Wireframe 4).
 * hemisphere: [color cielo, color suelo, intensidad]
 * directional: luz principal con sombras.
 * environment: intensidad de los reflejos del mapa de entorno.
 */
export const LIGHTING_PRESETS = {
  showroom: {
    label: 'Exhibición',
    hemisphere: ['#ffffff', '#1a1d24', 0.45],
    directional: { color: '#ffffff', intensity: 2.6 },
    environment: 1,
  },
  day: {
    label: 'Día',
    hemisphere: ['#eaf4ff', '#3a3f48', 0.95],
    directional: { color: '#fff3dc', intensity: 3.2 },
    environment: 1.25,
  },
  night: {
    label: 'Noche',
    hemisphere: ['#5f72a8', '#0b0e14', 0.15],
    directional: { color: '#9fb4ff', intensity: 0.55 },
    environment: 0.35,
  },
}

export const DEFAULT_LIGHTING = 'showroom'
