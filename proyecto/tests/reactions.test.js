import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PRODUCTS } from '../src/data/products.js'
import { plateau, ramp, reactionAt, REACTIONS, smooth } from '../src/utils/productReactions.js'

const TAU = Math.PI * 2
const SAMPLES = 480
const EPS = 1e-9

/** Valores numéricos de una pose: claves simples y opacidad/progreso de las ondas. */
function flatten(pose) {
  const out = {}
  for (const [key, value] of Object.entries(pose)) {
    if (typeof value === 'number') out[key] = value
    else if (Array.isArray(value)) value.forEach((item, i) => Object.entries(item).forEach(([k, v]) => (out[`${key}${i}.${k}`] = v)))
  }
  return out
}

/** ¿Es la pose de reposo? Ángulos periódicos módulo 2π; las ondas, invisibles. */
function isRest(type, pose) {
  const periodic = REACTIONS[type].periodic ?? []
  return Object.entries(flatten(pose)).every(([key, value]) => {
    if (key.includes('.progress')) return true
    if (periodic.includes(key)) return Math.abs(Math.sin(value / 2)) < 1e-6
    return Math.abs(value) < EPS
  })
}

test('cada producto del showroom tiene su reacción y su componente la usa', () => {
  for (const product of PRODUCTS) {
    assert.ok(REACTIONS[product.type], `falta la reacción de ${product.type}`)
    const file = { laptop: 'Laptop', phone: 'Phone', tablet: 'Tablet', camera: 'Camera', smartwatch: 'Smartwatch', headphones: 'Headphones' }[product.type]
    const source = fs.readFileSync(new URL(`../src/components/products/${file}.jsx`, import.meta.url), 'utf8')
    assert.match(source, new RegExp(`useProductReaction\\('${product.type}'`), `${file}.jsx no usa su reacción`)
  }
})

test('las curvas base: smooth, ramp y plateau', () => {
  assert.equal(smooth(-1), 0)
  assert.equal(smooth(0.5), 0.5)
  assert.equal(smooth(2), 1)
  assert.ok(Math.abs(ramp(0.3, 0.2, 0.4) - 0.5) < 1e-9)
  assert.equal(plateau(0.5, 0, 0.2, 0.8, 1), 1)
  assert.equal(plateau(0, 0, 0.2, 0.8, 1), 0)
  assert.equal(plateau(1, 0, 0.2, 0.8, 1), 0)
})

for (const [type, reaction] of Object.entries(REACTIONS)) {
  test(`${type}: empieza y termina en reposo`, () => {
    assert.ok(isRest(type, reaction.pose(0)), `t=0 ${JSON.stringify(reaction.pose(0))}`)
    assert.ok(isRest(type, reaction.pose(1)), `t=1 ${JSON.stringify(reaction.pose(1))}`)
  })

  test(`${type}: se mueve de verdad y sin saltos entre frames`, () => {
    let previous = flatten(reaction.pose(0))
    let maxAmplitude = 0
    for (let i = 1; i <= SAMPLES; i++) {
      const current = flatten(reaction.pose(i / SAMPLES))
      for (const [key, value] of Object.entries(current)) {
        assert.ok(Number.isFinite(value), `${key} no es finito`)
        // Salto máximo por muestra (≈ un frame a 60 fps en las reacciones más largas).
        assert.ok(Math.abs(value - previous[key]) < 0.3, `${key} salta en t=${i / SAMPLES}`)
        if (!key.includes('.progress')) maxAmplitude = Math.max(maxAmplitude, Math.abs(value))
      }
      previous = current
    }
    assert.ok(maxAmplitude > 0.05, 'la reacción apenas mueve nada')
  })

  test(`${type}: duración razonable (1-4 s)`, () => {
    assert.ok(reaction.duration >= 1 && reaction.duration <= 4)
  })
}

test('rangos físicos: la tapa no atraviesa el teclado y las opacidades están en [0, 1]', () => {
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES
    // La tapa abierta está a ~106° de la base: cerrarla 1,05 rad (60°) la deja a ~46°.
    assert.ok(REACTIONS.laptop.pose(t).lid <= 1.2)
    for (const wave of REACTIONS.headphones.pose(t).waves) assert.ok(wave.opacity >= 0 && wave.opacity <= 1)
    const { flash } = REACTIONS.camera.pose(t)
    assert.ok(flash >= 0 && flash <= 1)
    assert.ok(REACTIONS.laptop.pose(t).screen >= -1, 'el brillo nunca es negativo')
  }
  // El teléfono gira una vuelta completa y solo cuando ya está por encima del soporte.
  assert.ok(Math.abs(REACTIONS.phone.pose(1).spin - TAU) < 1e-9)
  for (let i = 0; i <= SAMPLES; i++) {
    const pose = REACTIONS.phone.pose(i / SAMPLES)
    if (pose.spin > 0.05 && pose.spin < TAU - 0.05) assert.ok(pose.lift > 0.08, `gira sin haber subido (t=${i / SAMPLES})`)
  }
})

test('reactionAt: limita el tiempo y avisa al terminar', () => {
  assert.equal(reactionAt('desconocido', 1), null)
  assert.equal(reactionAt('camera', 0.1).done, false)
  const end = reactionAt('camera', 99)
  assert.equal(end.done, true)
  assert.ok(isRest('camera', end.pose))
})

test('reloj: la reacción se nota (antes era sutil) y la esfera late', () => {
  let swing = 0
  let lift = 0
  let beats = 0
  let previous = 0
  let rising = false
  for (let i = 0; i <= SAMPLES; i++) {
    const pose = REACTIONS.smartwatch.pose(i / SAMPLES)
    swing = Math.max(swing, Math.abs(pose.swing))
    lift = Math.max(lift, pose.lift)
    if (pose.screen < previous && rising) beats += 1
    rising = pose.screen > previous
    previous = pose.screen
  }
  assert.ok(swing >= 0.75, `giro de ${swing} rad`)
  assert.equal(lift, 1)
  assert.ok(beats >= 4, `${beats} máximos de brillo`)
})
