import * as THREE from 'three'

/**
 * Texturas generadas por código con Canvas 2D.
 * Permiten demostrar mapas de color (map), rugosidad (roughnessMap)
 * y emisión (emissiveMap) sin descargar imágenes externas.
 * En el Sprint 3 podrán sustituirse por texturas horneadas en Blender.
 */

function createCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d') }
}

/** Generador pseudoaleatorio con semilla: el ruido es igual en cada carga. */
function seededRandom(seed) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

function toTexture(canvas, { color = true, repeat } = {}) {
  const texture = new THREE.CanvasTexture(canvas)
  // Los mapas de color van en sRGB; los de datos (rugosidad) en espacio lineal.
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.anisotropy = 8 // el renderer lo limita al máximo soportado
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(repeat[0], repeat[1])
  }
  return texture
}

/**
 * Piso de baldosas: devuelve { map, roughnessMap }.
 * Cada textura contiene 2×2 baldosas; `tilesX/tilesZ` es la cantidad total
 * de baldosas del piso, de ahí se calcula la repetición.
 */
export function createFloorTextures({ tilesX, tilesZ }) {
  const SIZE = 512
  const TILE = SIZE / 2
  const GROUT = 4
  const random = seededRandom(42)

  const color = createCanvas(SIZE, SIZE)
  const rough = createCanvas(SIZE, SIZE)

  // Base: juntas (grout)
  color.ctx.fillStyle = '#262b34'
  color.ctx.fillRect(0, 0, SIZE, SIZE)
  rough.ctx.fillStyle = '#e6e6e6' // juntas muy rugosas (mate)
  rough.ctx.fillRect(0, 0, SIZE, SIZE)

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const x = col * TILE + GROUT / 2
      const y = row * TILE + GROUT / 2
      const size = TILE - GROUT
      // Ligera variación de tono entre baldosas
      const shade = 50 + Math.floor(random() * 8)
      color.ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 9})`
      color.ctx.fillRect(x, y, size, size)
      rough.ctx.fillStyle = '#555555' // baldosa semipulida (~0,33)
      rough.ctx.fillRect(x, y, size, size)
    }
  }

  // Ruido fino para romper la uniformidad (color y rugosidad)
  for (let i = 0; i < 6000; i++) {
    const px = random() * SIZE
    const py = random() * SIZE
    const alpha = random() * 0.06
    color.ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
    color.ctx.fillRect(px, py, 2, 2)
    rough.ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 2})`
    rough.ctx.fillRect(px, py, 2, 2)
  }

  const repeat = [tilesX / 2, tilesZ / 2]
  return {
    map: toTexture(color.canvas, { repeat }),
    roughnessMap: toTexture(rough.canvas, { color: false, repeat }),
  }
}

/** Teclado del portátil: cuadrícula de teclas y barra espaciadora. */
export function createKeyboardTexture() {
  const W = 512
  const H = 220
  const { canvas, ctx } = createCanvas(W, H)
  ctx.fillStyle = '#1f2228'
  ctx.fillRect(0, 0, W, H)

  const COLS = 14
  const ROWS = 5
  const GAP = 5
  const keyW = (W - GAP * (COLS + 1)) / COLS
  const keyH = (H - GAP * (ROWS + 1)) / ROWS
  ctx.fillStyle = '#3b4049'

  for (let row = 0; row < ROWS; row++) {
    const y = GAP + row * (keyH + GAP)
    if (row === ROWS - 1) {
      // Última fila: teclas laterales + barra espaciadora
      const space = keyW * 6 + GAP * 5
      const sideKeys = (COLS - 6) / 2
      for (let i = 0; i < sideKeys; i++) {
        ctx.beginPath()
        ctx.roundRect(GAP + i * (keyW + GAP), y, keyW, keyH, 4)
        ctx.roundRect(W - GAP - (i + 1) * (keyW + GAP) + GAP, y, keyW, keyH, 4)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.roundRect((W - space) / 2, y, space, keyH, 4)
      ctx.fill()
    } else {
      for (let col = 0; col < COLS; col++) {
        ctx.beginPath()
        ctx.roundRect(GAP + col * (keyW + GAP), y, keyW, keyH, 4)
        ctx.fill()
      }
    }
  }
  return toTexture(canvas)
}

/** Pantalla del portátil: fondo degradado con ventanas y barra de tareas. */
export function createLaptopScreenTexture() {
  const W = 512
  const H = 320
  const { canvas, ctx } = createCanvas(W, H)

  const gradient = ctx.createLinearGradient(0, 0, W, H)
  gradient.addColorStop(0, '#0b2a5c')
  gradient.addColorStop(1, '#1e8fd9')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)

  // Ventanas
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.beginPath()
  ctx.roundRect(60, 50, 230, 150, 8)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.beginPath()
  ctx.roundRect(250, 110, 200, 140, 8)
  ctx.fill()
  ctx.fillStyle = '#1e6fd9'
  ctx.fillRect(60, 50, 230, 18)

  // Barra de tareas
  ctx.fillStyle = 'rgba(5, 10, 20, 0.75)'
  ctx.fillRect(0, H - 26, W, 26)
  ctx.fillStyle = '#4fd1ff'
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.arc(W / 2 - 60 + i * 30, H - 13, 7, 0, Math.PI * 2)
    ctx.fill()
  }
  return toTexture(canvas)
}

const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/**
 * Letrero de marca tipo neón: texto con resplandor sobre fondo transparente.
 * Se usa con un material no iluminado (MeshBasicMaterial) para que "brille".
 */
export function createBrandSignTexture({ title, subtitle }) {
  const W = 1024
  const H = 220
  const { canvas, ctx } = createCanvas(W, H)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Título con varias pasadas de resplandor
  ctx.font = `700 92px ${FONT_FAMILY}`
  ctx.shadowColor = '#4fd1ff'
  for (const blur of [40, 20, 8]) {
    ctx.shadowBlur = blur
    ctx.fillStyle = '#bff1ff'
    ctx.fillText(title.toUpperCase(), W / 2, 92)
  }
  ctx.shadowBlur = 0
  ctx.fillStyle = '#ffffff'
  ctx.fillText(title.toUpperCase(), W / 2, 92)

  // Subtítulo
  ctx.font = `500 30px ${FONT_FAMILY}`
  ctx.shadowColor = '#ffb547'
  ctx.shadowBlur = 12
  ctx.fillStyle = '#ffd9a0'
  ctx.fillText(subtitle.toUpperCase().split('').join(' '), W / 2, 172)

  return toTexture(canvas)
}

/** Ícono simplificado de cada producto para los anuncios. */
function drawProductIcon(ctx, type, cx, cy, size) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.lineCap = 'round'

  if (type === 'laptop') {
    ctx.beginPath()
    ctx.roundRect(-size * 0.42, -size * 0.36, size * 0.84, size * 0.54, 10)
    ctx.fill()
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
    ctx.fillRect(-size * 0.36, -size * 0.3, size * 0.72, size * 0.42)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.beginPath()
    ctx.moveTo(-size * 0.52, size * 0.22)
    ctx.lineTo(size * 0.52, size * 0.22)
    ctx.lineTo(size * 0.44, size * 0.3)
    ctx.lineTo(-size * 0.44, size * 0.3)
    ctx.closePath()
    ctx.fill()
  } else if (type === 'phone') {
    ctx.beginPath()
    ctx.roundRect(-size * 0.22, -size * 0.45, size * 0.44, size * 0.9, 18)
    ctx.fill()
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
    ctx.beginPath()
    ctx.roundRect(-size * 0.18, -size * 0.39, size * 0.36, size * 0.78, 10)
    ctx.fill()
  } else if (type === 'headphones') {
    ctx.lineWidth = size * 0.07
    ctx.beginPath()
    ctx.arc(0, size * 0.05, size * 0.36, Math.PI, 0)
    ctx.stroke()
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.roundRect(side * size * 0.36 - size * 0.1, -size * 0.02, size * 0.2, size * 0.36, 12)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Anuncio para las pantallas de pared: degradado, ícono, nombre y eslogan. */
export function createAdTexture({ type, title, tagline, colors, brand }) {
  const W = 1024
  const H = 576 // 16:9
  const { canvas, ctx } = createCanvas(W, H)

  const gradient = ctx.createLinearGradient(0, 0, W, H)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(1, colors[1])
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)

  // Círculos decorativos
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)'
  ctx.beginPath()
  ctx.arc(W * 0.78, H * 0.5, 260, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(W * 0.78, H * 0.5, 180, 0, Math.PI * 2)
  ctx.fill()

  drawProductIcon(ctx, type, W * 0.78, H * 0.5, 240)

  // Textos
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.font = `600 26px ${FONT_FAMILY}`
  ctx.fillText('NUEVO', 64, 150)
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 64px ${FONT_FAMILY}`
  ctx.fillText(title, 64, 230)
  ctx.font = `400 34px ${FONT_FAMILY}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
  ctx.fillText(tagline, 64, 290)

  // Botón y marca
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(64, 350, 250, 64, 32)
  ctx.fill()
  ctx.fillStyle = colors[0]
  ctx.font = `600 26px ${FONT_FAMILY}`
  ctx.fillText('Descúbrelo aquí', 92, 391)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.font = `500 22px ${FONT_FAMILY}`
  ctx.fillText(brand, 64, H - 48)

  return toTexture(canvas)
}

/** Esfera del reloj inteligente: fondo negro, hora y anillos de actividad. */
export function createWatchFaceTexture() {
  const S = 256
  const { canvas, ctx } = createCanvas(S, Math.round(S * 1.2))
  const H = canvas.height
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, S, H)

  // Anillos de actividad (porcentaje de avance distinto en cada uno)
  const rings = [
    { color: '#ff3b5c', radius: 92, progress: 0.78 },
    { color: '#9dff3b', radius: 72, progress: 0.55 },
    { color: '#3bd8ff', radius: 52, progress: 0.9 },
  ]
  ctx.lineWidth = 16
  ctx.lineCap = 'round'
  for (const ring of rings) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
    ctx.beginPath()
    ctx.arc(S / 2, H * 0.42, ring.radius, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = ring.color
    ctx.beginPath()
    ctx.arc(S / 2, H * 0.42, ring.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring.progress)
    ctx.stroke()
  }

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 34px ${FONT_FAMILY}`
  ctx.fillText('10:09', S / 2, H * 0.42)
  ctx.font = `500 22px ${FONT_FAMILY}`
  ctx.fillStyle = '#ff9f43'
  ctx.fillText('♥ 72 lpm', S / 2, H * 0.86)
  return toTexture(canvas)
}

/** Pantalla de la tablet: aplicación de dibujo con trazos de colores. */
export function createTabletScreenTexture() {
  const W = 640
  const H = 448
  const { canvas, ctx } = createCanvas(W, H)
  const random = seededRandom(7)

  ctx.fillStyle = '#f4f1ea'
  ctx.fillRect(0, 0, W, H)

  // Barra de herramientas
  ctx.fillStyle = '#20242c'
  ctx.fillRect(0, 0, W, 44)
  const palette = ['#ff5a5f', '#ffb547', '#3bd8ff', '#7b3fe4', '#2ec27e']
  palette.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(W - 40 - i * 34, 22, 11, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 18px ${FONT_FAMILY}`
  ctx.textBaseline = 'middle'
  ctx.fillText('Sketch', 18, 23)

  // Trazos curvos
  ctx.lineCap = 'round'
  palette.forEach((color, i) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 10 + random() * 10
    ctx.beginPath()
    const y = 110 + i * 62
    ctx.moveTo(60, y)
    ctx.bezierCurveTo(200, y - 80 + random() * 60, 380, y + 80 - random() * 60, W - 70, y - 20)
    ctx.stroke()
  })

  // Sol y montañas
  ctx.fillStyle = '#ffb547'
  ctx.beginPath()
  ctx.arc(520, 130, 40, 0, Math.PI * 2)
  ctx.fill()
  return toTexture(canvas)
}

/** Pantalla del teléfono: degradado, hora e íconos de aplicaciones. */
export function createPhoneScreenTexture() {
  const W = 256
  const H = 512
  const { canvas, ctx } = createCanvas(W, H)

  const gradient = ctx.createLinearGradient(0, 0, 0, H)
  gradient.addColorStop(0, '#3a1c8c')
  gradient.addColorStop(1, '#c2408f')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = '600 56px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.fillText('10:30', W / 2, 120)
  ctx.font = '400 18px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.fillText('Showroom 3D', W / 2, 150)

  // Cuadrícula de íconos
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.beginPath()
      ctx.roundRect(28 + col * 54, 250 + row * 64, 38, 38, 10)
      ctx.fill()
    }
  }
  return toTexture(canvas)
}

/**
 * Letrero del cabezal de las vitrinas (M3): categoría en mayúsculas sobre un
 * degradado horizontal, con una línea de acento. Proporción del panel del
 * modelo (2,24 × 0,10 m ≈ 22:1).
 */
export function createVitrineSignTexture({ label, colors }) {
  const W = 2048
  const H = 92
  const { canvas, ctx } = createCanvas(W, H)

  const gradient = ctx.createLinearGradient(0, 0, W, 0)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(0.5, colors[1])
  gradient.addColorStop(1, colors[0])
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.fillRect(0, H - 6, W, 2)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 46px ${FONT_FAMILY}`
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 8
  ctx.fillStyle = '#ffffff'
  ctx.fillText(label.toUpperCase().split('').join('\u2009'), W / 2, H / 2 - 2)
  return toTexture(canvas)
}

/**
 * Destello radial blanco con borde transparente (H9): flash de la cámara.
 * Se usa con mezcla aditiva, así el negro del borde no oscurece nada.
 */
export function createGlowTexture() {
  const S = 128
  const { canvas, ctx } = createCanvas(S, S)
  const gradient = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.18, 'rgba(255, 252, 240, 0.9)')
  gradient.addColorStop(0.45, 'rgba(200, 225, 255, 0.25)')
  gradient.addColorStop(1, 'rgba(200, 225, 255, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, S, S)
  return toTexture(canvas)
}

/**
 * Monitor del mostrador (M6): pantalla de bienvenida de 16:10 (0,44 × 0,275 m).
 * Provisional: en el S4c el quiosco HTML 3D se colocará sobre esta pantalla.
 */
export function createCounterScreenTexture() {
  const W = 640
  const H = 400
  const { canvas, ctx } = createCanvas(W, H)

  const gradient = ctx.createLinearGradient(0, 0, W, H)
  gradient.addColorStop(0, '#0b2a5c')
  gradient.addColorStop(1, '#1e8fd9')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.beginPath()
  ctx.arc(W * 0.86, H * 0.18, 150, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `600 30px ${FONT_FAMILY}`
  ctx.fillText('SHOWROOM 3D', 44, 78)
  ctx.font = `700 52px ${FONT_FAMILY}`
  ctx.fillText('Bienvenido', 44, 200)
  ctx.font = `400 26px ${FONT_FAMILY}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.fillText('Pregúntanos por cualquier producto', 44, 246)

  // Botones de la pantalla de inicio
  const labels = ['Catálogo', 'Ofertas', 'Ayuda']
  labels.forEach((label, index) => {
    const x = 44 + index * 186
    ctx.fillStyle = index === 0 ? '#ffb547' : 'rgba(255, 255, 255, 0.18)'
    ctx.beginPath()
    ctx.roundRect(x, 296, 168, 56, 14)
    ctx.fill()
    ctx.fillStyle = index === 0 ? '#1b1f27' : '#ffffff'
    ctx.font = `600 22px ${FONT_FAMILY}`
    ctx.textAlign = 'center'
    ctx.fillText(label, x + 84, 332)
    ctx.textAlign = 'left'
  })
  return toTexture(canvas)
}

/**
 * Catálogo del monitor del mostrador (corrección del S4c): la misma composición que el
 * quiosco HTML (CounterKiosk.css, a escala ×2: fondo, cabecera, 3 × 2 productos y pie),
 * con los íconos de los anuncios en lugar de las miniaturas. Se ve de lejos y cuando el
 * avatar tapa la pantalla (entonces el HTML se oculta): así el cambio apenas se nota y
 * la pantalla 3D sí queda detrás del avatar.
 * products: [{ type, name }]; width/height en px (la proporción de la pantalla).
 */
export function createKioskScreenTexture(products, width = 880, height = 538) {
  const { canvas, ctx } = createCanvas(width, height)
  const background = ctx.createRadialGradient(width * 0.2, 0, 0, width * 0.2, 0, width * 1.1)
  background.addColorStop(0, '#123566')
  background.addColorStop(0.55, '#0a1a33')
  background.addColorStop(1, '#070d18')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  const padX = 28
  const top = 24
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#4fd1ff'
  ctx.font = `700 22px ${FONT_FAMILY}`
  ctx.fillText('S H O W R O O M   3 D', padX, top + 24)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#eef3fb'
  ctx.font = `600 30px ${FONT_FAMILY}`
  ctx.fillText('Catálogo', width - padX, top + 26)

  const footer = 26
  const gridTop = top + 46
  const gridBottom = height - 20 - footer
  const gap = 12
  const cols = 3
  const rows = 2
  const cellW = (width - padX * 2 - gap * (cols - 1)) / cols
  const cellH = (gridBottom - gridTop - gap * (rows - 1)) / rows
  products.slice(0, cols * rows).forEach((product, index) => {
    const x = padX + (index % cols) * (cellW + gap)
    const y = gridTop + Math.floor(index / cols) * (cellH + gap)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'
    ctx.strokeStyle = 'rgba(79, 209, 255, 0.18)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x, y, cellW, cellH, 12)
    ctx.fill()
    ctx.stroke()
    drawProductIcon(ctx, product.type, x + cellW / 2, y + cellH * 0.42, cellH * 0.5)
    ctx.fillStyle = '#eef3fb'
    ctx.textAlign = 'center'
    ctx.font = `500 22px ${FONT_FAMILY}`
    ctx.fillText(product.name, x + cellW / 2, y + cellH - 18)
  })

  ctx.textAlign = 'center'
  ctx.fillStyle = '#93a4bf'
  ctx.font = `400 20px ${FONT_FAMILY}`
  ctx.fillText('Toca un producto para ver su ficha', width / 2, height - 20)
  return toTexture(canvas)
}

/** Terminal de pago del mostrador (M6): «Acerque su tarjeta» con el símbolo sin contacto. */
export function createPaymentScreenTexture() {
  const W = 192
  const H = 240
  const { canvas, ctx } = createCanvas(W, H)
  ctx.fillStyle = '#06343a'
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = '#2dd4bf'
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.arc(70, 100, 22 + i * 20, -Math.PI / 4, Math.PI / 4)
    ctx.stroke()
  }

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = `600 22px ${FONT_FAMILY}`
  ctx.fillText('Acerque su', W / 2, 186)
  ctx.fillText('tarjeta', W / 2, 212)
  return toTexture(canvas)
}
