import { ENTRANCE, EXTERIOR, ROOM } from '../config/sceneConfig.js'

/**
 * Geometría del edificio: paredes (con el hueco de la entrada) y elementos
 * de la fachada. Es la única fuente de estas medidas: la usan Room y Exterior
 * para dibujar y, desde el H3, la capa de física para generar los colliders.
 */
const { width, depth, height, wallThickness: t } = ROOM

/** Plano central de la pared frontal y su cara exterior. */
export const FRONT_WALL_Z = depth / 2
export const FACADE_Z = FRONT_WALL_Z + t / 2

const sideWidth = (width - ENTRANCE.width) / 2
const lintelHeight = height - ENTRANCE.height

/**
 * Paredes como cajas { id, position (centro), size [x, y, z] }.
 * La pared frontal se divide en dos tramos laterales y un dintel sobre la entrada.
 */
export const WALLS = [
  { id: 'wall-back', position: [0, height / 2, -depth / 2], size: [width, height, t] },
  { id: 'wall-left', position: [-width / 2, height / 2, 0], size: [t, height, depth] },
  { id: 'wall-right', position: [width / 2, height / 2, 0], size: [t, height, depth] },
  {
    id: 'wall-front-left',
    position: [-(ENTRANCE.width / 2 + sideWidth / 2), height / 2, FRONT_WALL_Z],
    size: [sideWidth, height, t],
  },
  {
    id: 'wall-front-right',
    position: [ENTRANCE.width / 2 + sideWidth / 2, height / 2, FRONT_WALL_Z],
    size: [sideWidth, height, t],
  },
  {
    id: 'wall-front-lintel',
    position: [0, ENTRANCE.height + lintelHeight / 2, FRONT_WALL_Z],
    size: [ENTRANCE.width, lintelHeight, t],
  },
]

/** Centro (x) de los tramos laterales de la pared frontal; útil para colgar elementos. */
export const FRONT_SIDE_CENTER_X = ENTRANCE.width / 2 + sideWidth / 2

/** Acera frente a la fachada (plano horizontal, a nivel del piso interior). */
export const SIDEWALK = {
  position: [0, 0.001, FACADE_Z + EXTERIOR.sidewalkDepth / 2],
  size: [EXTERIOR.sidewalkWidth, EXTERIOR.sidewalkDepth],
}

/** Umbral metálico que cubre el espesor de la pared bajo la entrada. */
export const THRESHOLD = {
  position: [0, 0.006, FRONT_WALL_Z],
  size: [ENTRANCE.width, 0.012, t],
}

/** Marquesina sobre la entrada (sobresale de la fachada). */
export const CANOPY = {
  position: [0, ENTRANCE.height + 0.45, FACADE_Z + 0.5],
  size: [ENTRANCE.width + 1.6, 0.1, 1.0],
}

/** Letrero exterior sobre la marquesina (mismo diseño que el interior). */
export const EXTERIOR_SIGN = {
  position: [0, 3.6, FACADE_Z],
  width: 2.8,
  height: 0.6,
}
