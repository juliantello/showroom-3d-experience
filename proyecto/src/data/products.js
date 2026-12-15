import { PEDESTALS } from '../config/sceneConfig.js'

/**
 * Productos exhibidos en el showroom (dos filas de tres).
 * - id: identificador único usado en la selección.
 * - type: determina qué componente 3D se renderiza.
 * - position: posición del exhibidor sobre el piso [x, y, z].
 * - rotationY: orientación del producto sobre el exhibidor (rad).
 * - pedestal: tipo de exhibidor ('standard' | 'compact'), ver sceneConfig.
 * - labelOffset (opcional): altura del rótulo sobre el exhibidor.
 * - featured (opcional): se muestra como muestra en la pantalla de bienvenida.
 * - image: render del propio modelo 3D (ruta relativa a /public), usado en
 *   la pantalla de bienvenida y en el panel informativo.
 * - inspect: inspección del producto (H10, HU27). focus = altura del punto que se
 *   mira sobre el exhibidor (≈ mitad del producto); distance = distancia inicial de la
 *   órbita (el zoom la deja entre INSPECTION.zoomRange × distance).
 * - description / features: contenido del panel informativo (HU06).
 *   Son datos de demostración, no especificaciones de productos reales.
 */
export const PRODUCTS = [
  // --- Fila del fondo: productos grandes ---
  {
    id: 'laptop',
    type: 'laptop',
    name: 'Computador portátil',
    position: [-3.5, 0, -2],
    rotationY: 0.35,
    pedestal: 'standard',
    featured: true,
    image: 'images/products/laptop.webp',
    inspect: { focus: 0.28, distance: 1.6 },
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
    pedestal: 'standard',
    featured: true,
    image: 'images/products/phone.webp',
    inspect: { focus: 0.32, distance: 1.2 },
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
    pedestal: 'standard',
    featured: true,
    image: 'images/products/headphones.webp',
    inspect: { focus: 0.4, distance: 1.4 },
    description:
      'Audífonos de diadema con cancelación de ruido, almohadillas acolchadas y acabado mate.',
    features: [
      'Cancelación activa de ruido',
      'Conexión inalámbrica Bluetooth',
      'Hasta 30 horas de reproducción',
      'Almohadillas de espuma viscoelástica',
    ],
  },

  // --- Fila delantera: productos pequeños, exhibidores más bajos ---
  {
    id: 'tablet',
    type: 'tablet',
    name: 'Tablet',
    position: [-3.2, 0, 0.9],
    rotationY: 0.45,
    pedestal: 'compact',
    image: 'images/products/tablet.webp',
    inspect: { focus: 0.23, distance: 1.3 },
    description:
      'Tablet de cuerpo de aluminio con pantalla amplia y lápiz digital, ideal para dibujar, tomar notas y ver contenido.',
    features: [
      'Pantalla de 11" con alta frecuencia de refresco',
      'Compatible con lápiz digital',
      'Cuerpo de aluminio de 6 mm de grosor',
      'Hasta 10 horas de batería',
    ],
  },
  {
    id: 'camera',
    type: 'camera',
    name: 'Cámara fotográfica',
    position: [0, 0, 0.9],
    rotationY: 0.25,
    pedestal: 'compact',
    labelOffset: 0.5,
    image: 'images/products/camera.webp',
    inspect: { focus: 0.16, distance: 1.0 },
    description:
      'Cámara sin espejo con cuerpo compacto, empuñadura ergonómica y objetivo intercambiable para fotografía y video.',
    features: [
      'Sensor de 24 megapíxeles',
      'Grabación de video en 4K',
      'Objetivo intercambiable',
      'Estabilización de imagen en el cuerpo',
    ],
  },
  {
    id: 'smartwatch',
    type: 'smartwatch',
    name: 'Reloj inteligente',
    position: [3.2, 0, 0.9],
    rotationY: -0.45,
    pedestal: 'compact',
    labelOffset: 0.78, // el reloj exhibido de pie es más alto
    image: 'images/products/smartwatch.webp',
    inspect: { focus: 0.12, distance: 0.75 },
    description:
      'Reloj inteligente con caja de aluminio y correa de silicona que registra actividad física, ritmo cardíaco y notificaciones.',
    features: [
      'Pantalla siempre activa',
      'Sensor de ritmo cardíaco',
      'Resistente al agua hasta 50 m',
      'Hasta 2 días de batería',
    ],
  },
]

/** Productos de muestra para la pantalla de bienvenida. */
export const FEATURED_PRODUCTS = PRODUCTS.filter((product) => product.featured)

/** Dimensiones del exhibidor de un producto (por defecto, 'standard'). */
export const getPedestal = (product) => PEDESTALS[product.pedestal] ?? PEDESTALS.standard

/** Busca un producto por su id; devuelve null si no existe. */
export const findProductById = (id) => PRODUCTS.find((product) => product.id === id) ?? null
