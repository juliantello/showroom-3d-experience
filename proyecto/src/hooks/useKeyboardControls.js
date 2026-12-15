import { useEffect, useRef } from 'react'
import { MOVEMENT_KEYS, getMovementAction } from '../utils/keyboard.js'

const releaseAll = (state) => {
  Object.keys(state).forEach((key) => {
    state[key] = false
  })
}

/**
 * Registra qué teclas de movimiento están presionadas.
 * Se guarda en un ref (no en estado) para que leerlo en cada frame
 * no provoque re-renderizados de React.
 *
 * enabled: si es false (p. ej. con el diálogo de Configuración abierto),
 * se ignoran las pulsaciones y se sueltan las teclas activas, para que la
 * escena no se mueva por detrás de la interfaz HTML.
 */
export function useKeyboardControls(enabled = true) {
  const keys = useRef({ forward: false, backward: false, left: false, right: false })
  const enabledRef = useRef(enabled)

  useEffect(() => {
    enabledRef.current = enabled
    if (!enabled) releaseAll(keys.current)
  }, [enabled])

  useEffect(() => {
    const state = keys.current

    const onKeyDown = (event) => {
      if (!enabledRef.current) return
      const action = getMovementAction(event)
      if (!action) return
      event.preventDefault() // evita que las flechas desplacen la página
      state[action] = true
    }

    // Soltar siempre se procesa, aunque los controles estén desactivados.
    const onKeyUp = (event) => {
      const action = MOVEMENT_KEYS[event.code]
      if (action) state[action] = false
    }

    // Si la ventana pierde el foco con una tecla presionada, se suelta todo.
    const onBlur = () => releaseAll(state)

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  return keys
}
