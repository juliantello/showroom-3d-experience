import { PEDESTAL } from '../config/sceneConfig.js'

/**
 * Productos exhibidos en el showroom.
 * - id: identificador único (se usará en la selección, Fase 4).
 * - type: determina qué componente 3D se renderiza.
 * - position: posición del exhibidor sobre el piso [x, y, z].
 * - rotationY: orientación del producto sobre el exhibidor (rad).
 */
export const PRODUCTS = [
  {
    id: 'laptop',
    type: 'laptop',
    name: 'Computador portátil',
    position: [-3.5, 0, -2],
    rotationY: 0.35,
  },
  {
    id: 'phone',
    type: 'phone',
    name: 'Teléfono inteligente',
    position: [0, 0, -2.5],
    rotationY: 0,
  },
  {
    id: 'headphones',
    type: 'headphones',
    name: 'Audífonos',
    position: [3.5, 0, -2],
    rotationY: -0.35,
  },
]

/** Altura donde se apoya el producto (parte superior del exhibidor). */
export const DISPLAY_HEIGHT = PEDESTAL.height
