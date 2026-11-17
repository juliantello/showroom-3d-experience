import { PEDESTAL } from '../config/sceneConfig.js'

/**
 * Productos exhibidos en el showroom.
 * - id: identificador único usado en la selección.
 * - type: determina qué componente 3D se renderiza.
 * - position: posición del exhibidor sobre el piso [x, y, z].
 * - rotationY: orientación del producto sobre el exhibidor (rad).
 * - description / features: contenido del panel informativo (HU06).
 *   Son datos de demostración, no especificaciones de productos reales.
 */
export const PRODUCTS = [
  {
    id: 'laptop',
    type: 'laptop',
    name: 'Computador portátil',
    position: [-3.5, 0, -2],
    rotationY: 0.35,
    description:
      'Portátil ultradelgado con chasis de aluminio, pensado para trabajo creativo y productividad en movilidad.',
    features: [
      'Pantalla de 14" con alta resolución',
      'Chasis de aluminio de 1,4 kg',
      'Hasta 16 horas de batería',
      'Teclado retroiluminado y touchpad de vidrio',
    ],
  },
  {
    id: 'phone',
    type: 'phone',
    name: 'Teléfono inteligente',
    position: [0, 0, -2.5],
    rotationY: 0,
    description:
      'Smartphone con acabado en vidrio brillante y pantalla de bordes reducidos para una experiencia inmersiva.',
    features: [
      'Pantalla OLED de 6,5"',
      'Cámara principal de alta resolución',
      'Carga rápida e inalámbrica',
      'Cuerpo de vidrio con marco metálico',
    ],
  },
  {
    id: 'headphones',
    type: 'headphones',
    name: 'Audífonos',
    position: [3.5, 0, -2],
    rotationY: -0.35,
    description:
      'Audífonos de diadema con cancelación de ruido, almohadillas acolchadas y acabado mate.',
    features: [
      'Cancelación activa de ruido',
      'Conexión inalámbrica Bluetooth',
      'Hasta 30 horas de reproducción',
      'Almohadillas de espuma viscoelástica',
    ],
  },
]

/** Altura donde se apoya el producto (parte superior del exhibidor). */
export const DISPLAY_HEIGHT = PEDESTAL.height

/** Busca un producto por su id; devuelve null si no existe. */
export const findProductById = (id) => PRODUCTS.find((product) => product.id === id) ?? null
