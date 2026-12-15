import { useEffect, useRef } from 'react'

/**
 * Acumula el desplazamiento del puntero mientras se arrastra sobre `element`.
 * El consumidor (PlayerControls) lee dx/dy en cada frame y los reinicia.
 *
 * Se usa arrastre en lugar de Pointer Lock para que el cursor siga visible
 * y los clics puedan seleccionar productos en la Fase 4.
 */
export function useMouseDrag(element) {
  const drag = useRef({ dx: 0, dy: 0, dragging: false })

  useEffect(() => {
    if (!element) return undefined
    const state = drag.current
    let lastX = 0
    let lastY = 0

    const onPointerDown = (event) => {
      // Solo botón izquierdo del mouse (o toque / lápiz).
      if (event.pointerType === 'mouse' && event.button !== 0) return
      state.dragging = true
      lastX = event.clientX
      lastY = event.clientY
      element.setPointerCapture(event.pointerId)
      element.classList.add('is-dragging')
    }

    const onPointerMove = (event) => {
      if (!state.dragging) return
      state.dx += event.clientX - lastX
      state.dy += event.clientY - lastY
      lastX = event.clientX
      lastY = event.clientY
    }

    const onPointerUp = (event) => {
      if (!state.dragging) return
      state.dragging = false
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
      element.classList.remove('is-dragging')
    }

    element.addEventListener('pointerdown', onPointerDown)
    element.addEventListener('pointermove', onPointerMove)
    element.addEventListener('pointerup', onPointerUp)
    element.addEventListener('pointercancel', onPointerUp)
    return () => {
      element.removeEventListener('pointerdown', onPointerDown)
      element.removeEventListener('pointermove', onPointerMove)
      element.removeEventListener('pointerup', onPointerUp)
      element.removeEventListener('pointercancel', onPointerUp)
    }
  }, [element])

  return drag
}
