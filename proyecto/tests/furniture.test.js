import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveMovement, ROOM_LIMITS, OBSTACLES, BOX_OBSTACLES } from '../src/utils/collision.js'
import { NAVIGATION } from '../src/config/sceneConfig.js'
import { COUNTER, SHELVES } from '../src/data/storeLayout.js'

/** Pruebas de colisión con el mobiliario (mostrador y vitrinas). */
const EPS = 1e-9
const r = NAVIGATION.playerRadius

const insideBox = (p, b) =>
  Math.abs(p.x - b.x) < b.halfX + r - EPS && Math.abs(p.z - b.z) < b.halfZ + r - EPS

const isValid = (p) =>
  Math.abs(p.x) <= ROOM_LIMITS.x + EPS &&
  Math.abs(p.z) <= ROOM_LIMITS.z + EPS &&
  BOX_OBSTACLES.every((b) => !insideBox(p, b)) &&
  OBSTACLES.every((o) => Math.hypot(p.x - o.x, p.z - o.z) >= o.radius + r - EPS)

test('hay un obstáculo rectangular por mueble (mostrador + 3 vitrinas)', () => {
  assert.equal(SHELVES.length, 3)
  assert.equal(BOX_OBSTACLES.length, 1 + SHELVES.length)
})

test('no se puede entrar en el mostrador ni en las vitrinas', () => {
  for (const b of BOX_OBSTACLES) {
    for (const [dx, dz] of [[0, 0], [0.1, 0.05], [-b.halfX, 0], [0, b.halfZ]]) {
      const p = resolveMovement(b.x + dx, b.z + dz)
      assert.ok(isValid(p), `(${p.x.toFixed(2)}, ${p.z.toFixed(2)}) dentro de un obstáculo`)
    }
  }
})

test('el estrecho detrás del mostrador expulsa hacia la sala, no hacia la pared', () => {
  const p = resolveMovement(COUNTER.position[0], -ROOM_LIMITS.z)
  assert.ok(isValid(p))
})

test('caminar contra el frente del mostrador desliza a lo largo de él', () => {
  const front = COUNTER.position[2] + COUNTER.size.depth / 2 + r
  const p = resolveMovement(0.5, front - 0.05)
  assert.ok(Math.abs(p.z - front) < 1e-6)
  assert.ok(Math.abs(p.x - 0.5) < 1e-6)
})

test('recorridos aleatorios: la posición siempre es válida', () => {
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  let p = { x: 0, z: 4.5 }
  for (let i = 0; i < 20000; i++) {
    const angle = random() * Math.PI * 2
    const step = 0.02 + random() * 0.08
    p = resolveMovement(p.x + Math.cos(angle) * step, p.z + Math.sin(angle) * step)
    assert.ok(isValid(p), `paso ${i}: (${p.x}, ${p.z})`)
  }
})
