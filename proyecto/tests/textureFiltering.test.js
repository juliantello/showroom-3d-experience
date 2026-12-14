import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyAnisotropy } from '../src/utils/textureFiltering.js'

/** Escena mínima: objetos con traverse, como los de Three.js. */
function scene(meshes) {
  return { traverse: (visit) => meshes.forEach(visit) }
}
const texture = (anisotropy = 1) => ({ anisotropy, needsUpdate: false })
const mesh = (name, maps) => ({ isMesh: true, material: { name, ...maps } })

test('applyAnisotropy: solo los materiales pedidos y sus tres mapas', () => {
  const pavers = mesh('Pavers', { map: texture(), roughnessMap: texture(), normalMap: texture() })
  const other = mesh('Concrete', { map: texture() })
  const changed = applyAnisotropy(scene([pavers, other, { isMesh: false }]), ['Pavers'], 8)
  assert.equal(changed, 3)
  for (const key of ['map', 'roughnessMap', 'normalMap']) {
    assert.equal(pavers.material[key].anisotropy, 8)
    assert.equal(pavers.material[key].needsUpdate, true)
  }
  assert.equal(other.material.map.anisotropy, 1, 'los demás materiales no cambian')
})

test('applyAnisotropy: no vuelve a subir texturas que ya tienen el valor ni falla sin mapas', () => {
  const done = mesh('Asphalt', { map: texture(8) })
  const bare = mesh('Asphalt', {})
  assert.equal(applyAnisotropy(scene([done, bare]), ['Asphalt'], 8), 0)
  assert.equal(done.material.map.needsUpdate, false)
})
