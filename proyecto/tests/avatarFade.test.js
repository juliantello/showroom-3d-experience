import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { INSPECTION } from '../src/config/sceneConfig.js'
import { applyAvatarOpacity, nextAvatarOpacity } from '../src/utils/avatarFade.js'

const build = () => {
  const root = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial())
  const hair = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ alphaTest: 0.5 }))
  root.add(body, hair)
  return { root, body, hair }
}

test('en la inspección el avatar se desvanece hasta ocultarse y al volver reaparece', () => {
  const options = { target: 1, delta: 0.05, duration: INSPECTION.avatarFade }
  let opacity = 1
  let frames = 0
  while (opacity > 0 && frames < 100) {
    const next = nextAvatarOpacity(opacity, { ...options, hidden: true })
    assert.ok(next < opacity)
    opacity = next
    frames++
  }
  assert.equal(opacity, 0)
  assert.ok(frames * 0.05 < INSPECTION.transition, 'se oculta antes de que llegue la cámara')
  for (let i = 0; i < 20; i++) opacity = nextAvatarOpacity(opacity, { ...options, hidden: false })
  assert.equal(opacity, 1)
})

test('si la cámara se acerca de golpe, la opacidad baja de inmediato', () => {
  assert.equal(nextAvatarOpacity(1, { hidden: false, target: 0.25, delta: 0.016, duration: 0.3 }), 0.25)
})

test('el pelo conserva su forma a medio desvanecer y el avatar vuelve a su estado original', () => {
  const { root, body, hair } = build()
  applyAvatarOpacity(root, 0.25)
  assert.ok(hair.material.alphaTest > 0 && hair.material.alphaTest < 0.25, 'el umbral queda bajo la opacidad')
  for (const mesh of [body, hair]) {
    assert.equal(mesh.material.alphaHash, true)
    assert.equal(mesh.material.transparent, false)
    assert.equal(mesh.material.depthWrite, true, 'sin profundidad se vería el interior de la cabeza')
  }
  applyAvatarOpacity(root, 0)
  assert.equal(root.visible, false)
  applyAvatarOpacity(root, 1)
  assert.equal(root.visible, true)
  assert.equal(hair.material.alphaTest, 0.5)
  assert.equal(hair.material.alphaHash, false)
  assert.equal(body.material.opacity, 1)
})
