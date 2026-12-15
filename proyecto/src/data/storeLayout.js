import { ROOM } from '../config/sceneConfig.js'

/**
 * Distribución del mobiliario y la ambientación de la tienda.
 * Las posiciones se calculan desde la cara interior de las paredes
 * para que todo quede pegado a ellas aunque cambien las medidas de la sala.
 */
const WALL_X = ROOM.width / 2 - ROOM.wallThickness / 2 // cara interior pared lateral
const WALL_Z = ROOM.depth / 2 - ROOM.wallThickness / 2 // cara interior pared frontal/fondo

/** Letrero luminoso de marca sobre el mostrador (pared del fondo). */
export const BRAND_SIGN = {
  position: [0, 3.05, -WALL_Z + 0.03],
  width: 4.4,
  height: 0.95,
}

/** Mostrador de atención frente a la pared del fondo. */
export const COUNTER = {
  position: [0, 0, -4.9],
  size: { width: 3.2, height: 1.05, depth: 0.8 },
  rotationY: 0,
}

/**
 * Vitrinas de pared con puertas de vidrio (hito M3, modelo blender/vitrine.py).
 * Geometría local: ancho en X, fondo en Z, frente hacia +Z; la rotación las
 * orienta hacia la sala. Las medidas generan también los colliders.
 */
export const SHELF_SIZE = { width: 2.4, height: 2.0, depth: 0.5 }

/**
 * Interior de la vitrina (coincide con vitrine.py; lo comprueba tests/models.test.js):
 * levels = alturas de las superficies de apoyo (piso del zócalo + 3 repisas de vidrio),
 * clearHeight = altura libre sobre cada una (hasta el perfil LED de la repisa superior),
 * halfWidth = medio ancho libre, back/front = z utilizable (cremallera trasera y perfil delantero).
 */
export const VITRINE_INTERIOR = {
  levels: [0.35, 0.72, 1.09, 1.46],
  clearHeight: 0.34,
  halfWidth: 1.16,
  back: -0.21,
  front: 0.17,
}

/** Categoría de cada vitrina: texto del letrero y colores del degradado. */
export const SHELF_THEMES = {
  phones: { label: 'Teléfonos y relojes', colors: ['#2a1466', '#7b3fe4'] },
  audio: { label: 'Audio', colors: ['#4a0d14', '#e0573d'] },
  gaming: { label: 'Gaming y accesorios', colors: ['#06343a', '#14b8a6'] },
}

/** Centro (x) de la vitrina del fondo (M5). */
export const BACK_SHELF_X = 4.3

export const SHELVES = [
  { id: 'shelf-left', theme: 'phones', position: [-WALL_X + SHELF_SIZE.depth / 2, 0, 1.6], rotationY: Math.PI / 2 },
  { id: 'shelf-right', theme: 'audio', position: [WALL_X - SHELF_SIZE.depth / 2, 0, 1.6], rotationY: -Math.PI / 2 },
  {
    // M5: la fachada es de vidrio, así que la vitrina gaming pasa a la pared del fondo,
    // a la derecha del mostrador (entre este y la pantalla de la pared derecha).
    id: 'shelf-back',
    theme: 'gaming',
    position: [BACK_SHELF_X, 0, -WALL_Z + SHELF_SIZE.depth / 2],
    rotationY: 0,
  },
]

/** Pantallas publicitarias de las paredes laterales (la del frente se quitó en el M5: la fachada es de vidrio). */
export const AD_SCREEN_SIZE = { width: 2.4, height: 1.35, bezel: 0.06, depth: 0.06 }

export const AD_SCREENS = [
  {
    id: 'ad-laptop',
    productId: 'laptop',
    tagline: 'Potencia que te acompaña',
    colors: ['#0b2a5c', '#1e8fd9'],
    position: [-WALL_X + AD_SCREEN_SIZE.depth / 2, 2.1, -3.2],
    rotationY: Math.PI / 2,
  },
  {
    id: 'ad-headphones',
    productId: 'headphones',
    tagline: 'Sonido sin distracciones',
    colors: ['#4a0d14', '#e0573d'],
    position: [WALL_X - AD_SCREEN_SIZE.depth / 2, 2.1, -3.2],
    rotationY: -Math.PI / 2,
  },
]

/**
 * Huella en planta (eje X y Z del mundo) de un mueble rotado 0° o ±90°.
 * Se usa para las colisiones rectangulares.
 */
export function footprint({ position, rotationY = 0 }, { width, depth }) {
  const rotated = Math.abs(Math.sin(rotationY)) > 0.5
  return {
    x: position[0],
    z: position[2],
    halfX: (rotated ? depth : width) / 2,
    halfZ: (rotated ? width : depth) / 2,
  }
}
