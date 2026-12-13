/**
 * Carga diferida del código (H11). Cada función devuelve la misma promesa de
 * import() que usan los lazy() de la aplicación, así que precargar y montar
 * comparten la descarga: el navegador nunca baja dos veces un fragmento.
 */

/** Vista principal: Three.js, R3F, la escena y (por useGLTF.preload) los modelos. */
export const loadShowroom = () => import('./components/ui/ShowroomLayout.jsx')

/** Motor de física (Rapier, ~840 KB comprimido) y el avatar, solo del modo avatar. */
export const loadPhysics = () =>
  Promise.all([
    import('./components/physics/PhysicsLayer.jsx'),
    import('./components/avatar/AvatarController.jsx'),
    import('./components/physics/DoorColliders.jsx'),
  ])

/** Contenido de las vitrinas: decorado, lo último que se precarga (components/scene/preloads.js). */
export const loadDecor = () => import('./components/scene/preloads.js').then((module) => module.preloadStock())

export const loadPhysicsLayer = () => import('./components/physics/PhysicsLayer.jsx')
export const loadAvatarController = () => import('./components/avatar/AvatarController.jsx')
export const loadDoorColliders = () => import('./components/physics/DoorColliders.jsx')

/**
 * Ejecuta las cargas cuando el navegador queda libre (requestIdleCallback, con
 * un tope de `timeout` ms), una detrás de otra para no competir entre sí.
 * Un fallo se ignora aquí: el lazy() correspondiente lo reintenta y lo muestra.
 * Devuelve una función que cancela lo que aún no empezó (limpieza de useEffect).
 */
export function prefetchWhenIdle(loaders, { timeout = 1500, schedule } = {}) {
  let cancelled = false
  const idle =
    schedule ??
    ((callback) => {
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        const id = window.requestIdleCallback(callback, { timeout })
        return () => window.cancelIdleCallback(id)
      }
      const id = setTimeout(callback, 200)
      return () => clearTimeout(id)
    })

  const cancel = idle(async () => {
    for (const load of loaders) {
      if (cancelled) return
      try {
        await load()
      } catch {
        // El componente que lo necesite volverá a intentarlo.
      }
    }
  })
  return () => {
    cancelled = true
    cancel?.()
  }
}
