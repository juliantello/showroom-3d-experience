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

/** ¿Está el punto { x, z } dentro de la tienda (entre las caras centrales de las paredes)? */
export const isInsideStore = (point) =>
  Boolean(point) && Math.abs(point.x) < width / 2 && Math.abs(point.z) < depth / 2

/** Centro (x) de los tramos laterales de la pared frontal; útil para colgar elementos. */
export const FRONT_SIDE_CENTER_X = ENTRANCE.width / 2 + sideWidth / 2

/** Acera frente a la fachada (plano horizontal, a nivel del piso interior). */
export const SIDEWALK = {
  position: [0, 0.001, FACADE_Z + EXTERIOR.sidewalkDepth / 2],
  size: [EXTERIOR.sidewalkWidth, EXTERIOR.sidewalkDepth],
}

/**
 * Plaza transitable frente al local (modo avatar, Sprint 4). Rectángulo en planta
 * entre la fachada y plazaDepth metros hacia +Z, con plazaMargin metros libres a
 * cada lado del edificio. Contiene la acera y el punto de inicio del avatar.
 */
const buildingHalfX = width / 2 + t / 2
const plazaHalfX = buildingHalfX + EXTERIOR.plazaMargin
export const PLAZA = {
  minX: -plazaHalfX,
  maxX: plazaHalfX,
  minZ: FACADE_Z,
  maxZ: FACADE_Z + EXTERIOR.plazaDepth,
}

/**
 * Límites invisibles de la plaza: un frente, dos laterales y dos cierres entre las
 * esquinas del edificio y los laterales (si no, se podía rodear el local). Cajas
 * { id, position (centro), size } de BOUNDARY_THICKNESS de grosor y BOUNDARY_HEIGHT
 * de alto; solo los usa la física: no se dibujan.
 */
export const BOUNDARY_THICKNESS = 0.2
export const BOUNDARY_HEIGHT = 3
const bt = BOUNDARY_THICKNESS
const bh = BOUNDARY_HEIGHT
const plazaCenterZ = (PLAZA.minZ + PLAZA.maxZ) / 2
const plazaLength = PLAZA.maxZ - PLAZA.minZ
const closureWidth = plazaHalfX - buildingHalfX + bt
const closureCenterX = buildingHalfX + closureWidth / 2
export const PLAZA_BOUNDARIES = [
  { id: 'boundary-front', position: [0, bh / 2, PLAZA.maxZ + bt / 2], size: [2 * (plazaHalfX + bt), bh, bt] },
  { id: 'boundary-left', position: [-(plazaHalfX + bt / 2), bh / 2, plazaCenterZ], size: [bt, bh, plazaLength + bt] },
  { id: 'boundary-right', position: [plazaHalfX + bt / 2, bh / 2, plazaCenterZ], size: [bt, bh, plazaLength + bt] },
  { id: 'boundary-corner-left', position: [-closureCenterX, bh / 2, FACADE_Z - bt / 2], size: [closureWidth, bh, bt] },
  { id: 'boundary-corner-right', position: [closureCenterX, bh / 2, FACADE_Z - bt / 2], size: [closureWidth, bh, bt] },
]

/** Umbral metálico que cubre el espesor de la pared bajo la entrada. */
export const THRESHOLD = {
  position: [0, 0.006, FRONT_WALL_Z],
  size: [ENTRANCE.width, 0.012, t],
}

/**
 * Marco de aluminio de la entrada: dos jambas y un cabezal (cajas).
 * Las jambas se solapan 2 cm con la pared y sobresalen 2 cm por cada cara.
 */
const FRAME_PROFILE = 0.08
const FRAME_DEPTH = t + 0.04
const jambX = ENTRANCE.width / 2 + FRAME_PROFILE / 2 - 0.02
const jambHeight = ENTRANCE.height + FRAME_PROFILE

export const ENTRANCE_FRAME = [
  { id: 'frame-left', position: [-jambX, jambHeight / 2, FRONT_WALL_Z], size: [FRAME_PROFILE, jambHeight, FRAME_DEPTH] },
  { id: 'frame-right', position: [jambX, jambHeight / 2, FRONT_WALL_Z], size: [FRAME_PROFILE, jambHeight, FRAME_DEPTH] },
  {
    id: 'frame-head',
    position: [0, ENTRANCE.height + FRAME_PROFILE / 2 - 0.02, FRONT_WALL_Z],
    size: [ENTRANCE.width + FRAME_PROFILE * 2 - 0.04, FRAME_PROFILE, FRAME_DEPTH],
  },
]

/** Ancho realmente libre de la entrada (entre las jambas). */
export const ENTRANCE_CLEAR_WIDTH = 2 * (jambX - FRAME_PROFILE / 2)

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

/**
 * Puerta corrediza automática de la entrada (H7, blender/door.py → door.glb).
 * - position: origen del modelo, centro del hueco a nivel del piso, en la cara
 *   interior de la pared frontal (las hojas corren por dentro, junto a la pared).
 * - leafWidth / leafHeight: cada hoja cubre medio hueco y se desliza `slide`
 *   metros hacia su lado (abierta, el borde exterior llega a x = ±2·leafWidth).
 * - leafZ: plano de las hojas respecto al origen (−Z = interior).
 * - leafDepth / floorGap: grosor del collider de cada hoja y holgura con el piso.
 * - leaves: nombre del nodo de cada hoja en door.glb y lado hacia el que se abre.
 * - zone: caja del sensor de presencia (centro y semiejes). Cubre el recorrido
 *   de las hojas más un margen y empieza a 2 m de cada lado de la pared; el
 *   punto de inicio del avatar (acera) queda fuera, así la puerta arranca cerrada.
 */
const DOOR_LEAF_WIDTH = 1.22
const DOOR_LEAF_HEIGHT = 2.61

export const DOOR = {
  position: [0, 0, FRONT_WALL_Z - t / 2],
  leafWidth: DOOR_LEAF_WIDTH,
  leafHeight: DOOR_LEAF_HEIGHT,
  slide: DOOR_LEAF_WIDTH,
  leafZ: -0.06,
  leafDepth: 0.045,
  floorGap: 0.01,
  leaves: [
    { name: 'LeafLeft', side: -1 },
    { name: 'LeafRight', side: 1 },
  ],
  zone: {
    center: [0, ENTRANCE.height / 2, FRONT_WALL_Z],
    halfSize: [2.8, ENTRANCE.height / 2, 2.0],
  },
}

/** Distancia máxima (x) que alcanzan las hojas abiertas. */
export const DOOR_REACH = DOOR.leafWidth + DOOR.slide

/**
 * Cabezal del operador de la puerta (HEADER en blender/door.py): caja oscura
 * sobre el hueco, pegada a la cara interior de la pared frontal. No la alcanza
 * el avatar, pero la cámara en tercera persona sí: sin collider se metía dentro
 * al cruzar la entrada (franja negra en la parte superior de la vista).
 */
export const DOOR_HEADER = {
  width: 4.9,
  depth: 0.16,
  bottom: 2.585,
  top: 2.845,
  sensorDrop: 0.05, // el sensor interior cuelga bajo el cabezal
}
