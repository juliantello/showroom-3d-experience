/**
 * Opciones de depuración activadas desde la URL.
 * - ?fisica: carga el mundo de física en cualquier modo y dibuja los colliders.
 *   Ejemplo: http://localhost:5173/?fisica
 * Se comprueba `window` para que el módulo también pueda importarse en node:test.
 */
const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)

export const PHYSICS_DEBUG = params.has('fisica')

/**
 * - ?perf: panel con fps, tiempo por fotograma, draw calls, triángulos y memoria
 *   de la GPU (H11). También publica los datos en `window.__showroomPerf`.
 */
export const PERF_DEBUG = params.has('perf')

/**
 * - ?helpers: ayudantes de Three.js (S4c): ejes, cuadrícula, cajas de los colliders,
 *   límites de la plaza, alcance de la E, sensor de la puerta, luz principal y la
 *   cámara de su mapa de sombras. Se combina con los demás: ?helpers&perf.
 */
export const HELPERS_DEBUG = params.has('helpers')

/**
 * - ?miniaturas: publica `window.__productThumbnail(id)`, que dibuja la miniatura de un
 *   producto tal como se ve en la escena (ver components/debug/ThumbnailStudio.jsx).
 */
export const THUMBNAILS_DEBUG = params.has('miniaturas')
