import { useEffect, useRef } from 'react'

/** Teclas físicas (KeyboardEvent.code) → acción. Independiente del idioma del teclado. */
const KEY_MAP = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'backward',
  ArrowDown: 'backward',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
}

const isTypingTarget = (target) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/**
 * Registra qué teclas de movimiento están presionadas.
 * Se guarda en un ref (no en estado) para que leerlo en cada frame
 * no provoque re-renderizados de React.
 */
export function useKeyboardControls() {
  const keys = useRef({ forward: false, backward: false, left: false, right: false })

  useEffect(() => {
    const state = keys.current

    const onKeyDown = (event) => {
      const action = KEY_MAP[event.code]
      if (!action || isTypingTarget(event.target)) return
      event.preventDefault() // evita que las flechas desplacen la página
      state[action] = true
    }

    const onKeyUp = (event) => {
      const action = KEY_MAP[event.code]
      if (action) state[action] = false
    }

    // Si la ventana pierde el foco con una tecla presionada, se suelta todo.
    const releaseAll = () => {
      Object.keys(state).forEach((key) => {
        state[key] = false
      })
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseAll)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseAll)
    }
  }, [])

  return keys
}
