import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { applyMatcap, matcapToggle } from '../src/utils/matcapSwap.js'
import { ACTION_KEYS, getKeyAction } from '../src/utils/keyboard.js'

/** Producto de prueba: dos mallas con materiales propios, una anidada, y un sprite. */
function sampleModel() {
  const root = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'Body' }))
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial({ name: 'Screen' }))
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ name: 'Glow' }))
  body.add(screen)
  root.add(body, glow)
  return { root, body, screen, glow }
}

test('applyMatcap cambia todas las mallas y deja los sprites', () => {
  const { root, body, screen, glow } = sampleModel()
  const matcap = new THREE.MeshMatcapMaterial()
  applyMatcap(root, matcap)
  assert.equal(body.material, matcap)
  assert.equal(screen.material, matcap)
  assert.equal(glow.material.name, 'Glow')
})

test('la función devuelta restaura exactamente los materiales originales', () => {
  const { root, body, screen } = sampleModel()
  const originals = [body.material, screen.material]
  const restore = applyMatcap(root, new THREE.MeshMatcapMaterial())
  restore()
  assert.deepEqual([body.material, screen.material], originals)
  restore() // segunda llamada: no hace nada
  assert.deepEqual([body.material, screen.material], originals)
})

test('aplicar dos veces el mismo matcap no pierde los originales', () => {
  const { root, body } = sampleModel()
  const original = body.material
  const matcap = new THREE.MeshMatcapMaterial()
  const restoreFirst = applyMatcap(root, matcap)
  const restoreSecond = applyMatcap(root, matcap) // ya lo tienen: no guarda el matcap como "original"
  restoreSecond()
  assert.equal(body.material, matcap)
  restoreFirst()
  assert.equal(body.material, original)
})

test('el matcap solo se activa durante la inspección', () => {
  assert.equal(matcapToggle(true, false), true)
  assert.equal(matcapToggle(true, true), false)
  assert.equal(matcapToggle(false, false), false)
  assert.equal(matcapToggle(false, true), false)
})

test('la tecla M es la acción matcap', () => {
  assert.equal(ACTION_KEYS.KeyM, 'matcap')
  assert.equal(getKeyAction({ code: 'KeyM', repeat: false, target: { tagName: 'CANVAS' } }), 'matcap')
  assert.equal(getKeyAction({ code: 'KeyM', repeat: false, target: { tagName: 'INPUT' } }), null)
})
