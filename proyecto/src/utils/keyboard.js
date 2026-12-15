/**
 * Mapeo y filtrado de eventos de teclado.
 * Funciones puras (sin DOM ni React) para poder probarlas con node:test.
 * Se usa KeyboardEvent.code (tecla física), independiente del idioma del teclado.
 */

/** Teclas de desplazamiento → dirección. Se mantienen presionadas. */
export const MOVEMENT_KEYS = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'backward',
  ArrowDown: 'backward',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
}

/**
 * Teclas de acción → acción. Se disparan una vez por pulsación.
 * - interact: interactuar con el producto cercano (Sprint 4).
 * - inspect: empezar o terminar la inspección del producto seleccionado (H10).
 * - matcap: durante la inspección, alternar la vista «Ver forma» (S4c).
 * - cancel: cerrar el panel o salir de la inspección.
 */
export const ACTION_KEYS = {
  KeyE: 'interact',
  KeyI: 'inspect',
  KeyM: 'matcap',
  Escape: 'cancel',
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** ¿El evento ocurre mientras se escribe o se usa un control de formulario? */
export function isTypingTarget(target) {
  return Boolean(target) && (target.isContentEditable === true || TYPING_TAGS.has(target.tagName))
}

/** Ctrl/Cmd/Alt indican un atajo del navegador o del sistema, no un control de la escena. */
export const hasModifier = (event) => Boolean(event.ctrlKey || event.metaKey || event.altKey)

/** Dirección de movimiento del evento, o null si debe ignorarse. */
export function getMovementAction(event) {
  const action = MOVEMENT_KEYS[event.code]
  if (!action || isTypingTarget(event.target) || hasModifier(event)) return null
  return action
}

/**
 * Acción del evento, o null si debe ignorarse.
 * Las repeticiones automáticas (tecla mantenida) se descartan para evitar
 * activaciones accidentales.
 */
export function getKeyAction(event) {
  const action = ACTION_KEYS[event.code]
  if (!action || event.repeat || isTypingTarget(event.target) || hasModifier(event)) return null
  return action
}
