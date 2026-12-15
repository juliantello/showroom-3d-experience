import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AVATAR, LIGHT_POSITIONS, LIGHTING_PRESETS, PANEL_LIGHT, ROOM } from '../src/config/sceneConfig.js'
import { getPedestal, PRODUCTS } from '../src/data/products.js'

/**
 * Sombras: los paneles del techo alumbran siempre, desde un foco en el centro de la
 * sala, y de día se suma el sol de la tarde, que entra por la fachada de vidrio.
 */
const source = (file) => readFileSync(new URL(`../src/components/scene/${file}`, import.meta.url), 'utf8')

test('los paneles alumbran en los tres ambientes; el sol, solo de día', () => {
  for (const [id, preset] of Object.entries(LIGHTING_PRESETS)) {
    assert.ok(preset.panels.intensity > 0, `${id}: paneles encendidos`)
    assert.equal(Boolean(preset.sun), id === 'day', `${id}: sol`)
  }
})

test('cielo: de día con disco solar; de noche, sin él', () => {
  const { showroom, day, night } = LIGHTING_PRESETS
  assert.equal(showroom.sky, null)
  assert.notEqual(day.sky.disc, '#000000')
  assert.equal(night.sky.disc, '#000000')
})

test('de noche los paneles siguen encendidos pero atenuados frente a Exhibición', () => {
  const { showroom, night } = LIGHTING_PRESETS
  assert.ok(night.panels.intensity > 0 && night.panels.intensity < showroom.panels.intensity / 2)
  assert.ok(night.panels.glow > 0 && night.panels.glow < showroom.panels.glow)
})

test('paneles: el foco está bajo el techo y las sombras se ven al lado de los objetos', () => {
  const [x, y, z] = LIGHT_POSITIONS.panels
  assert.ok(y < ROOM.height && y > 2 * (AVATAR.halfHeight + AVATAR.radius) + 1, 'entre el techo y el avatar')
  for (const product of PRODUCTS) {
    const { radius, height } = getPedestal(product)
    const distance = Math.hypot(product.position[0] - x, product.position[2] - z)
    // Hasta dónde llega en el piso la sombra del borde superior del exhibidor.
    const shadow = ((distance + radius) * y) / (y - height) - (distance + radius)
    assert.ok(shadow > 0.3, `${product.id}: sombra de ${shadow.toFixed(2)} m`)
  }
  // El cono llega a las esquinas de la sala a la altura de una mesa.
  const corner = Math.hypot(ROOM.width / 2, ROOM.depth / 2 + Math.abs(z))
  assert.ok(Math.atan2(corner, y - 1) < PANEL_LIGHT.angle)
})

test('sol de atardecer: bajo, de frente a la fachada, y solo entra por los vidrios', () => {
  const [x, y, z] = LIGHT_POSITIONS.sun
  assert.ok(z > ROOM.depth / 2 && z > Math.abs(x), 'de frente a la fachada')
  const elevation = (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI
  assert.ok(elevation > 10 && elevation < 30, `altura ${elevation.toFixed(0)}°`)
  assert.doesNotMatch(source('Room.jsx'), /castShadow=\{false\}/, 'building.glb proyecta sombra')
})

test('los muebles, las TV y la puerta proyectan sombra; el contenido de las vitrinas, no (H11)', () => {
  for (const file of ['store/AdScreen.jsx', 'store/PromoTv.jsx', 'store/Counter.jsx', 'door/AutomaticDoor.jsx']) {
    assert.doesNotMatch(source(file), /castShadow=\{false\}/, file)
  }
  assert.deepEqual(source('store/Vitrine.jsx').match(/<GlbProduct name=\{`stock-.*castShadow=\{false\}/g)?.length, 1)
  assert.match(source('store/StoreDecor.jsx'), /<BrandSign castShadow \/>/)
})
