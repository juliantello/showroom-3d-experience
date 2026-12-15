import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVATAR, DOOR_TIMING, ENTRANCE, ROOM, VIEWPOINTS } from '../src/config/sceneConfig.js'
import { DOOR, DOOR_REACH, ENTRANCE_CLEAR_WIDTH, FRONT_WALL_Z } from '../src/data/buildingLayout.js'
import {
  CLOSED_DOOR,
  createDoorState,
  easeDoor,
  isInsideZone,
  leafOffset,
  updateDoor,
} from '../src/utils/automaticDoor.js'

const run = (state, occupied, seconds, step = 1 / 60) => {
  let s = state
  for (let t = 0; t < seconds - 1e-9; t += step) s = updateDoor(s, occupied, step, DOOR_TIMING)
  return s
}

test('la puerta arranca cerrada y se abre del todo en openDuration', () => {
  assert.deepEqual(createDoorState(), { openness: 0, hold: 0, occupants: 0, offset: 0 })
  const half = run(CLOSED_DOOR, true, DOOR_TIMING.openDuration / 2)
  assert.ok(half.openness > 0.45 && half.openness < 0.55, `a medio camino: ${half.openness}`)
  assert.equal(run(CLOSED_DOOR, true, DOOR_TIMING.openDuration + 0.05).openness, 1)
})

test('libre, sigue abierta holdOpen segundos y luego se cierra en closeDuration', () => {
  const open = run(CLOSED_DOOR, true, 2)
  const waiting = run(open, false, DOOR_TIMING.holdOpen - 0.1)
  assert.equal(waiting.openness, 1)
  const closing = run(waiting, false, 0.1 + DOOR_TIMING.closeDuration / 2)
  assert.ok(closing.openness > 0.4 && closing.openness < 0.6, `cerrándose: ${closing.openness}`)
  assert.equal(run(closing, false, DOOR_TIMING.closeDuration).openness, 0)
})

test('si alguien llega mientras se cierra, se reabre desde donde estaba (sin saltos)', () => {
  const closing = run(run(CLOSED_DOOR, true, 2), false, DOOR_TIMING.holdOpen + DOOR_TIMING.closeDuration / 2)
  const next = updateDoor(closing, true, 1 / 60, DOOR_TIMING)
  assert.ok(next.openness > closing.openness && next.openness - closing.openness < 0.05)
  assert.equal(next.hold, DOOR_TIMING.holdOpen)
})

test('una visita corta deja la puerta abrirse del todo antes de cerrarse', () => {
  const brief = run(CLOSED_DOOR, true, 0.2)
  const after = run(brief, false, DOOR_TIMING.openDuration)
  assert.equal(after.openness, 1)
})

test('delta negativo o enorme no saca la apertura de [0, 1]', () => {
  assert.equal(updateDoor(CLOSED_DOOR, true, -1, DOOR_TIMING).openness, 0)
  assert.equal(updateDoor(CLOSED_DOOR, true, 100, DOOR_TIMING).openness, 1)
  assert.equal(updateDoor({ openness: 1, hold: 0 }, false, 100, DOOR_TIMING).openness, 0)
})

test('el desplazamiento de las hojas es suave y va de 0 a slide', () => {
  assert.equal(leafOffset(0, DOOR.slide), 0)
  assert.equal(leafOffset(1, DOOR.slide), DOOR.slide)
  assert.equal(easeDoor(0.5), 0.5)
  assert.ok(easeDoor(0.02) < 0.001, 'arranca despacio')
  for (let x = 0; x < 1; x += 0.05) assert.ok(easeDoor(x + 0.05) >= easeDoor(x), 'creciente')
})

test('isInsideZone acepta arreglos u objetos y un margen', () => {
  const zone = { center: [0, 1, 0], halfSize: [1, 1, 1] }
  assert.ok(isInsideZone([0.9, 0, -0.9], zone))
  assert.ok(isInsideZone({ x: 0, y: 1, z: 0 }, zone))
  assert.ok(!isInsideZone([1.2, 1, 0], zone))
  assert.ok(isInsideZone([1.2, 1, 0], zone, 0.3))
})

test('cerradas, las hojas tapan el hueco; abiertas, dejan libre todo el paso entre las jambas', () => {
  assert.ok(2 * DOOR.leafWidth >= ENTRANCE.width, 'las hojas cubren el hueco')
  const innerEdge = leafOffset(1, DOOR.slide) // borde central de cada hoja abierta
  assert.ok(innerEdge >= ENTRANCE_CLEAR_WIDTH / 2, `abiertas dejan ${2 * innerEdge} m de ${ENTRANCE_CLEAR_WIDTH}`)
  assert.ok(near(DOOR_REACH, DOOR.leafWidth + DOOR.slide))
})

test('las hojas corren por dentro de la sala, pegadas a la pared frontal', () => {
  const leafPlane = DOOR.position[2] + DOOR.leafZ
  const wallFace = FRONT_WALL_Z - ROOM.wallThickness / 2
  assert.ok(leafPlane + DOOR.leafDepth / 2 < wallFace, 'no se meten en la pared')
  assert.ok(wallFace - leafPlane < 0.15, 'van junto a la pared')
})

test('el sensor cubre el recorrido de las hojas y la entrada; el inicio del avatar queda fuera', () => {
  const { center, halfSize } = DOOR.zone
  assert.ok(Math.abs(center[0]) + halfSize[0] >= DOOR_REACH + AVATAR.radius, 'cubre las hojas abiertas')
  // A un paso de la puerta, por fuera y por dentro, ya se abre.
  const step = 1.5
  for (const z of [FRONT_WALL_Z + step, FRONT_WALL_Z - step]) assert.ok(isInsideZone([0, 1, z], DOOR.zone))
  // La cápsula del avatar en el punto de inicio no toca la zona: la puerta empieza cerrada.
  const [sx, sy, sz] = AVATAR.spawn.position
  assert.ok(!isInsideZone([sx, sy + AVATAR.halfHeight + AVATAR.radius, sz], DOOR.zone, AVATAR.radius))
})

test('Vista libre: solo la perspectiva Entrada, de espaldas a la puerta, la abre', () => {
  for (const [name, view] of Object.entries(VIEWPOINTS)) {
    const inside = isInsideZone(view.position, DOOR.zone)
    if (name === 'entrance') {
      // A 0,7 m de la puerta, como un cliente recién entrado: se abre detrás de la cámara.
      assert.ok(inside && view.target[2] < view.position[2], 'Entrada mira hacia el interior')
    } else {
      assert.ok(!inside, `${name} abre la puerta`)
    }
  }
})

function near(a, b, eps = 1e-9) {
  return Math.abs(a - b) < eps
}
