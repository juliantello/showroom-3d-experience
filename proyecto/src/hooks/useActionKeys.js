import { useEffect, useRef } from 'react'
import { getKeyAction } from '../utils/keyboard.js'

/**
 * Ejecuta un manejador por cada pulsación de una tecla de acción
 * (ver ACTION_KEYS en utils/keyboard.js).
 *
 * handlers: { interact?: fn, cancel?: fn } — solo se procesan las acciones
 *   que tengan manejador.
 * enabled: si es false no se procesa ninguna acción (p. ej. con un diálogo
 *   modal abierto, que gestiona sus propias teclas como Esc).
 *
 * Los manejadores y `enabled` se leen desde refs, así el listener se registra
 * una sola vez y no hace falta memorizar los manejadores.
 */
export function useActionKeys(handlers, enabled = true) {
  const handlersRef = useRef(handlers)
  const enabledRef = useRef(enabled)

  useEffect(() => {
    handlersRef.current = handlers
    enabledRef.current = enabled
  })

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!enabledRef.current) return
      const action = getKeyAction(event)
      const handler = action && handlersRef.current[action]
      if (!handler) return
      event.preventDefault()
      handler(event)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
