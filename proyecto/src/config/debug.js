/**
 * Opciones de depuración activadas desde la URL.
 * - ?fisica: carga el mundo de física en cualquier modo y dibuja los colliders.
 *   Ejemplo: http://localhost:5173/?fisica
 * Se comprueba `window` para que el módulo también pueda importarse en node:test.
 */
const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)

export const PHYSICS_DEBUG = params.has('fisica')
