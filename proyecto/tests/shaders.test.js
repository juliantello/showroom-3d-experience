import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ShaderLib } from 'three'
import {
  approach,
  AURA_UNIFORMS,
  AURA_VISIBLE_THRESHOLD,
  RING_STATES,
  RING_UNIFORMS,
  ringState,
} from '../src/utils/shaderUniforms.js'
import {
  applyGlassFresnel,
  FRESNEL_ANCHOR,
  FRESNEL_GLSL,
  GLASS_FRESNEL,
  injectFresnel,
} from '../src/shaders/glassFresnel.js'
import { createGlassMaterial } from '../src/utils/glassMaterial.js'

/** Shaders propios en GLSL (Sprint 4): aro y halo de los exhibidores, Fresnel del vidrio. */

const glsl = (name) => readFileSync(new URL(`../src/shaders/${name}`, import.meta.url), 'utf8')
const declared = (source, qualifier) =>
  [...source.matchAll(new RegExp(`^\\s*${qualifier}\\s+\\w+\\s+(\\w+)\\s*;`, 'gm'))].map((match) => match[1])

test('estado del exhibidor: seleccionado > al alcance > puntero > reposo', () => {
  assert.equal(ringState(), 'idle')
  assert.equal(ringState({ hovered: true }), 'hover')
  assert.equal(ringState({ nearby: true, hovered: true }), 'nearby')
  assert.equal(ringState({ selected: true, nearby: true, hovered: true }), 'selected')
})

test('en reposo el aro conserva el aspecto de los Sprint 1-3 y el halo no se dibuja', () => {
  assert.deepEqual(RING_STATES.idle, { color: '#4fd1ff', intensity: 1.5, pulse: 0, aura: 0 })
  assert.equal(RING_STATES.selected.color, '#ffb547')
  assert.equal(RING_STATES.nearby.aura, 1, 'al alcance, el halo con toda su fuerza')
  assert.ok(RING_STATES.idle.aura < AURA_VISIBLE_THRESHOLD)
})

test('approach suaviza sin depender de los fps y llega exactamente al objetivo', () => {
  const oneStep = approach(0, 1, 8, 0.1)
  const twoSteps = approach(approach(0, 1, 8, 0.05), 1, 8, 0.05)
  assert.ok(Math.abs(oneStep - twoSteps) < 1e-12)
  assert.ok(oneStep > 0 && oneStep < 1)
  assert.equal(approach(0.3, 1, 8, 0), 0.3)
  assert.equal(approach(0.3, 1, 8, Number.NaN), 0.3)
  let value = 0
  for (let i = 0; i < 200; i++) value = approach(value, 1, 8, 1 / 60)
  assert.equal(value, 1)
})

for (const [name, uniforms] of [
  ['ring', RING_UNIFORMS],
  ['aura', AURA_UNIFORMS],
  ['sky', ['uZenith', 'uHorizon', 'uGlow', 'uDisc', 'uSun']],
]) {
  test(`${name}.*.glsl: uniforms, varyings y salida en sRGB`, () => {
    const vertex = glsl(`${name}.vert.glsl`)
    const fragment = glsl(`${name}.frag.glsl`)
    assert.match(vertex, /void main\(\)/)
    assert.match(vertex, /gl_Position\s*=/)
    assert.match(fragment, /void main\(\)/)
    assert.match(fragment, /gl_FragColor\s*=/)
    assert.deepEqual(declared(fragment, 'uniform').sort(), [...uniforms].sort(), 'uniforms que define su componente')
    assert.deepEqual(declared(fragment, 'varying').sort(), declared(vertex, 'varying').sort(), 'varyings del vertex al fragment')
    assert.match(fragment, /#include <colorspace_fragment>/)
  })
}

test('el Fresnel se inyecta en el shader estándar real de Three.js', () => {
  const source = ShaderLib.standard.fragmentShader
  assert.ok(source.includes(FRESNEL_ANCHOR), 'Three.js mantiene el anclaje')
  const shader = injectFresnel({ uniforms: {}, fragmentShader: source, vertexShader: ShaderLib.standard.vertexShader })
  const out = shader.fragmentShader
  assert.ok(out.indexOf('uniform float uFresnelPower;') > out.indexOf('#include <common>'), 'uniforms tras <common>')
  assert.ok(out.indexOf(FRESNEL_GLSL) < out.indexOf(FRESNEL_ANCHOR), 'el término va antes de la salida')
  assert.ok(out.indexOf(FRESNEL_GLSL) > out.indexOf('vec3 outgoingLight'), 'y después de calcular la luz')
  assert.ok(out.includes('#include <tonemapping_fragment>'), 'el resto del shader no cambia')
  assert.deepEqual(shader.uniforms.uFresnelColor.value, GLASS_FRESNEL.color)
  assert.equal(shader.uniforms.uFresnelPower.value, GLASS_FRESNEL.power)
  assert.equal(shader.uniforms.uFresnelStrength.value, GLASS_FRESNEL.strength)
  assert.equal(shader.uniforms.uFresnelOpacity.value, GLASS_FRESNEL.opacity)
})

test('si Three.js cambiara los anclajes, la inyección avisa en lugar de fallar en silencio', () => {
  assert.throws(() => injectFresnel({ uniforms: {}, fragmentShader: 'void main() {}' }), /anclaje/)
})

test('el vidrio de vitrinas y puerta usa el Fresnel con un programa propio', () => {
  const glass = createGlassMaterial()
  assert.equal(glass.customProgramCacheKey(), 'glass-fresnel-v1')
  assert.equal(typeof glass.onBeforeCompile, 'function')
  assert.equal(glass.transparent, true)
  const shader = { uniforms: {}, fragmentShader: ShaderLib.standard.fragmentShader }
  glass.onBeforeCompile(shader)
  assert.ok(shader.fragmentShader.includes('glassFresnel'))
  assert.equal(applyGlassFresnel(glass), glass)
})
