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
