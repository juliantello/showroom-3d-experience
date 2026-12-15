import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ShaderLib } from 'three'
import { FACE_DIRECTION, NORMAL_ANCHOR, keepVolumeNormal, tuneFoliage } from '../src/utils/foliageMaterial.js'

test('follaje: el shader estándar deja de invertir la normal en las caras traseras', () => {
  const shader = keepVolumeNormal({ fragmentShader: ShaderLib.standard.fragmentShader })
  assert.ok(!shader.fragmentShader.includes(NORMAL_ANCHOR))
  assert.ok(!shader.fragmentShader.includes(FACE_DIRECTION))
  assert.match(shader.fragmentShader, /float faceDirection = 1\.0;/)
})

test('follaje: si Three.js cambia los anclajes, falla en vez de desactivarse en silencio', () => {
  assert.throws(() => keepVolumeNormal({ fragmentShader: 'void main() {}' }), /anclaje/)
  assert.throws(() => keepVolumeNormal({ fragmentShader: NORMAL_ANCHOR }, 'otro código'), /anclaje/)
})

test('follaje: el material se ajusta una sola vez (está en la caché de useGLTF)', () => {
  const material = { userData: {}, map: { anisotropy: 1, needsUpdate: false } }
  tuneFoliage(material, 8)
  assert.equal(material.alphaToCoverage, true)
  assert.equal(material.map.anisotropy, 8)
  material.map.needsUpdate = false
  tuneFoliage(material, 8)
  assert.equal(material.map.needsUpdate, false, 'la textura no se vuelve a subir')
})
