import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/**
 * Sombras (corrección 2026-12-14): la luz direccional (Lights.jsx) viene de fuera,
 * por delante y por la derecha, y el edificio no proyecta sombras, así que la luz
 * atraviesa techo y paredes. Lo que va pegado a una pared o a la fachada no debe
 * proyectar sombra: la de la TV del video y la de la vitrina de audio (pared
 * derecha) y la del cabezal de la puerta caían sueltas en el suelo de la sala.
 */
const source = (file) => readFileSync(new URL(`../src/components/scene/${file}`, import.meta.url), 'utf8')

test('la luz principal viene de fuera: por eso el edificio no puede sombrear', () => {
  const [x, , z] = source('Lights.jsx').match(/position=\{\[([^\]]+)\]\}/)[1].split(',').map(Number)
  assert.ok(x > 0 && z > 0, 'si cambia la dirección, revisar qué objetos de pared quedan a contraluz')
  assert.match(source('Room.jsx'), /castShadow=\{false\}/, 'building.glb no proyecta sombra')
})

test('TV, vitrinas, puerta y letreros (pegados a pared o fachada) no proyectan sombra', () => {
  for (const file of ['store/AdScreen.jsx', 'store/PromoTv.jsx', 'store/Vitrine.jsx', 'door/AutomaticDoor.jsx']) {
    const text = source(file)
    const models = text.match(/<GlbProduct\b[^>]*?(?:\/>|>)/gs)
    assert.ok(models?.length, file)
    for (const tag of models) assert.match(tag, /castShadow=\{false\}/, `${file}: ${tag.replace(/\s+/g, ' ')}`)
  }
  assert.match(source('store/BrandSign.jsx'), /castShadow = false,/, 'el letrero no proyecta sombra por defecto')
  assert.match(source('store/Vitrine.jsx'), /<Shelf castShadow=\{false\} \/>/, 'ni el respaldo de la vitrina')
  assert.doesNotMatch(source('door/ProceduralDoor.jsx'), /castShadow/, 'ni el respaldo de la puerta')
  assert.doesNotMatch(source('store/AdScreen.jsx'), /<mesh castShadow/, 'ni el respaldo de la TV')
})
