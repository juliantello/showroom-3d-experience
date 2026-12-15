/**
 * Multimedia 3D y quiosco HTML (Sprint 4, S4c).
 * Funciones puras (sin Three.js, React ni DOM) para probarlas con node:test.
 */

/**
 * Primera fuente de video que el navegador puede reproducir, o null.
 * sources: [{ src, type }] en orden de preferencia (WebM VP9 + Opus, luego MP4 H.264).
 * canPlayType(type) → '' | 'maybe' | 'probably' (HTMLMediaElement.canPlayType).
 */
export function pickVideoSource(sources, canPlayType) {
  return sources.find((source) => canPlayType(source.type) !== '')?.src ?? null
}

/**
 * distanceFactor de drei <Html transform> para que un elemento de cssWidth px
 * mida worldWidth metros: drei escala 1 px a distanceFactor / 400 unidades.
 */
export const kioskDistanceFactor = (worldWidth, cssWidth) => (400 * worldWidth) / cssWidth

/**
 * Rectángulo en pantalla (coordenadas normalizadas, −1..1) que cubren unos puntos
 * proyectados [{ x, y }], o null si no hay puntos (todos quedaron detrás de la cámara).
 */
export function screenRect(points) {
  if (points.length === 0) return null
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

export const rectsOverlap = (a, b) =>
  Boolean(a && b) && a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY

/**
 * ¿El avatar tapa el quiosco? (corrección del S4c). El quiosco es HTML superpuesto
 * al lienzo: no tiene profundidad y se pintaría encima del avatar. Si el avatar está
 * más cerca de la cámara que la pantalla y su silueta (rectángulo proyectado) se
 * solapa con la del quiosco, se oculta el HTML y se ve la pantalla 3D de debajo, que
 * sí queda detrás del avatar.
 * kiosk / avatar: { rect, distance } (rect de screenRect; distance a la cámara).
 */
export function avatarCoversKiosk(kiosk, avatar) {
  return avatar.distance < kiosk.distance && rectsOverlap(kiosk.rect, avatar.rect)
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (...vectors) => vectors.reduce((sum, v) => [sum[0] + v[0], sum[1] + v[1], sum[2] + v[2]], [0, 0, 0])
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const normalize = (a) => scale(a, 1 / Math.hypot(...a))

/**
 * Marco de una pantalla plana a partir de su geometría (posiciones y normales
 * en coordenadas locales, arrays planos [x, y, z, x, y, z, …]).
 *
 * - normal: promedio de las normales (la cara que mira al espectador).
 * - right: el eje X local proyectado sobre el plano (las pantallas se modelan con
 *   el ancho en X); up = normal × right, así (right, up, normal) es una base
 *   directa: la que necesita Matrix4.makeBasis.
 * - width / height: extensión de los vértices a lo largo de right y up.
 * - center: centro del rectángulo sobre el plano de la pantalla.
 *
 * Así el quiosco se coloca sobre el nodo Screen del GLB sin medidas escritas a
 * mano: si se cambia el monitor en Blender, el quiosco lo sigue.
 */
export function screenFrame(positions, normals) {
  const count = positions.length / 3
  let normalSum = [0, 0, 0]
  for (let i = 0; i < normals.length; i += 3) normalSum = add(normalSum, [normals[i], normals[i + 1], normals[i + 2]])
  const normal = normalize(normalSum)
  const xAxis = [1, 0, 0]
  const right = normalize(sub(xAxis, scale(normal, dot(normal, xAxis))))
  const up = cross(normal, right)

  const range = (axis) => {
    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < count; i += 1) {
      const value = dot([positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]], axis)
      min = Math.min(min, value)
      max = Math.max(max, value)
    }
    return { min, max, mid: (min + max) / 2, size: max - min }
  }
  const across = range(right)
  const vertical = range(up)
  const depth = range(normal)
  return {
    center: add(scale(right, across.mid), scale(up, vertical.mid), scale(normal, depth.max)),
    right,
    up,
    normal,
    width: across.size,
    height: vertical.size,
  }
}
