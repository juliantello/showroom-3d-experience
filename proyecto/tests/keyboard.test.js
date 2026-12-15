import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_MODE, EXPERIENCE_MODES, MODE_OPTIONS } from '../src/config/sceneConfig.js'
import { getKeyAction, getMovementAction, isTypingTarget } from '../src/utils/keyboard.js'

// Eventos simulados: solo las propiedades que leen las funciones.
const key = (code, extra = {}) => ({ code, target: { tagName: 'CANVAS' }, ...extra })

test('WASD y flechas se traducen a la misma dirección', () => {
  assert.equal(getMovementAction(key('KeyW')), 'forward')
  assert.equal(getMovementAction(key('ArrowUp')), 'forward')
  assert.equal(getMovementAction(key('KeyA')), 'left')
  assert.equal(getMovementAction(key('ArrowRight')), 'right')
  assert.equal(getMovementAction(key('KeyS')), 'backward')
  assert.equal(getMovementAction(key('KeyQ')), null)
})

test('no se mueve mientras se escribe en un formulario', () => {
  assert.equal(isTypingTarget({ tagName: 'INPUT' }), true)
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isTypingTarget({ tagName: 'BUTTON' }), false)
  assert.equal(isTypingTarget(null), false)
  assert.equal(getMovementAction(key('KeyW', { target: { tagName: 'TEXTAREA' } })), null)
})

test('los atajos con Ctrl/Cmd/Alt no mueven la escena', () => {
  assert.equal(getMovementAction(key('KeyW', { ctrlKey: true })), null)
  assert.equal(getMovementAction(key('KeyD', { metaKey: true })), null)
  assert.equal(getKeyAction(key('KeyE', { altKey: true })), null)
})

test('E y Esc son acciones; la repetición automática se ignora', () => {
  assert.equal(getKeyAction(key('KeyE')), 'interact')
  assert.equal(getKeyAction(key('Escape')), 'cancel')
  assert.equal(getKeyAction(key('KeyE', { repeat: true })), null)
  assert.equal(getKeyAction(key('KeyW')), null)
  assert.equal(getKeyAction(key('KeyE', { target: { tagName: 'INPUT' } })), null)
})

test('el modo por defecto es el recorrido con avatar y la Vista libre sigue disponible', () => {
  assert.equal(DEFAULT_MODE, EXPERIENCE_MODES.avatar)
  assert.ok(Object.values(EXPERIENCE_MODES).includes(EXPERIENCE_MODES.free))
  assert.ok(MODE_OPTIONS[EXPERIENCE_MODES.free] && MODE_OPTIONS[EXPERIENCE_MODES.avatar])
})
