import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  CAMERA,
  DEFAULT_LIGHTING,
  DEFAULT_VIEWPOINT,
  EXTERIOR,
  LIGHTING_PRESETS,
  NAVIGATION,
  ROOM,
  VIEWPOINTS,
} from '../src/config/sceneConfig.js'
import { resolveMovement } from '../src/utils/collision.js'
import { interpolateView, lookAngles, shortestAngle } from '../src/utils/viewpoint.js'

/** Pruebas de perspectivas de cámara (HU11) y opciones de configuración (Wireframe 4). */
const EPS = 1e-9
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps

/** Dirección hacia la que mira una cámara de Three.js con esos ángulos. */
function viewDirection({ yaw, pitch }) {
  const camera = new THREE.Object3D()
  camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))
  return new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
}

test('lookAngles orienta la cámara hacia el objetivo (igual que lookAt de Three.js)', () => {
  for (const viewpoint of Object.values(VIEWPOINTS)) {
    const expected = new THREE.Vector3(...viewpoint.target).sub(new THREE.Vector3(...viewpoint.position)).normalize()
    const actual = viewDirection(lookAngles(viewpoint.position, viewpoint.target))
    assert.ok(actual.distanceTo(expected) < 1e-6, `${viewpoint.label}: ${actual.toArray()} vs ${expected.toArray()}`)
  }
})

test('la entrada coincide con la cámara inicial (destino de "Reiniciar recorrido")', () => {
  assert.ok(VIEWPOINTS[DEFAULT_VIEWPOINT].walkable)
  assert.deepEqual(VIEWPOINTS[DEFAULT_VIEWPOINT].position, CAMERA.position)
  assert.deepEqual(VIEWPOINTS[DEFAULT_VIEWPOINT].target, CAMERA.target)
})

test('los puntos de vista transitables están en zona libre a la altura de los ojos', () => {
  for (const viewpoint of Object.values(VIEWPOINTS).filter((v) => v.walkable)) {
    const [x, y, z] = viewpoint.position
    const p = resolveMovement(x, z)
    assert.ok(Math.abs(p.x - x) < EPS && Math.abs(p.z - z) < EPS, `${viewpoint.label} choca con un obstáculo`)
    assert.equal(y, CAMERA.position[1])
  }
})

// Los puntos de vista interiores quedan dentro de la sala y bajo el techo.
// Desde el H2 puede haber vistas exteriores de solo mirar (no transitables):
// deben estar sobre el suelo exterior y no dentro del edificio.
test('los puntos de vista quedan dentro de la sala o, si son exteriores, sobre el suelo exterior', () => {
  for (const viewpoint of Object.values(VIEWPOINTS)) {
    const [x, y, z] = viewpoint.position
    const inside = Math.abs(x) < ROOM.width / 2 && Math.abs(z) < ROOM.depth / 2
    if (inside) {
      assert.ok(y > 0 && y < ROOM.height, viewpoint.label)
    } else {
      assert.equal(viewpoint.walkable, false, `${viewpoint.label}: una vista exterior no puede ser transitable`)
      assert.ok(Math.abs(x) < EXTERIOR.groundSize / 2 && Math.abs(z) < EXTERIOR.groundSize / 2, viewpoint.label)
      assert.ok(y > 0, viewpoint.label)
    }
    assert.ok(Math.abs(lookAngles(viewpoint.position, viewpoint.target).pitch) <= NAVIGATION.pitchLimit)
  }
})

test('shortestAngle toma el camino más corto al girar', () => {
  assert.ok(near(shortestAngle(0, Math.PI / 2), Math.PI / 2))
  assert.ok(near(shortestAngle(3, -3), 2 * Math.PI - 6)) // cruza ±π en vez de girar casi una vuelta
  assert.ok(near(shortestAngle(0, 4 * Math.PI), 0))
})

test('interpolateView parte del origen, llega al destino y no se pasa', () => {
  const from = { position: [0, 1.7, 5], yaw: 3, pitch: 0 }
  const to = { position: [4, 3, -1], yaw: -3, pitch: -0.5 }
  const start = interpolateView(from, to, 0)
  const end = interpolateView(from, to, 1)
  const after = interpolateView(from, to, 1.5)
  assert.deepEqual(start.position, from.position)
  assert.ok(end.position.every((v, i) => near(v, to.position[i])))
  assert.ok(near(Math.cos(end.yaw), Math.cos(to.yaw)) && near(Math.sin(end.yaw), Math.sin(to.yaw)))
  assert.ok(near(end.pitch, to.pitch))
  assert.deepEqual(after, end)
})

test('hay al menos tres ambientes de iluminación válidos', () => {
  assert.ok(LIGHTING_PRESETS[DEFAULT_LIGHTING])
  assert.ok(Object.keys(LIGHTING_PRESETS).length >= 3)
  for (const preset of Object.values(LIGHTING_PRESETS)) {
    assert.ok(preset.label)
    assert.equal(preset.hemisphere.length, 3)
    assert.ok(preset.directional.intensity > 0 && preset.environment > 0)
  }
})
