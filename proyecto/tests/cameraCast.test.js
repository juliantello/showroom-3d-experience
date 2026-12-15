import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { THIRD_PERSON } from '../src/config/sceneConfig.js'
import { STATIC_COLLIDERS } from '../src/physics/colliderLayout.js'
import { castCameraSphere } from '../src/physics/cameraCast.js'
import { colliderGroupProps, DEFAULT_GROUPS } from '../src/physics/collisionGroups.js'
import { orbitDirection, shapeCastDistance } from '../src/utils/thirdPersonCamera.js'

// La misma Rapier que ejecuta el navegador: la que resuelve @react-three/rapier
// (0.19), no la 0.12 que hay en la raíz de node_modules por otra dependencia.
const fromR3R = createRequire(createRequire(import.meta.url).resolve('@react-three/rapier'))
const rapierPath = fromR3R.resolve('@dimforge/rapier3d-compat')
const RAPIER = (await import(pathToFileURL(rapierPath).href)).default
await RAPIER.init()
const version = JSON.parse(
  (await import('node:fs')).readFileSync(rapierPath.replace(/[^\\/]+$/, 'package.json'), 'utf8'),
).version

/**
 * Mundo montado como StaticColliders.jsx: mismas formas, giro en Y y las MISMAS props
 * de grupos, aplicadas con la regla de @react-three/rapier (si la clave existe se llama
 * al setter, aunque el valor sea undefined).
 */
function buildWorld() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  for (const c of STATIC_COLLIDERS) {
    const desc =
      c.shape === 'cylinder'
        ? RAPIER.ColliderDesc.cylinder(c.halfHeight, c.radius)
        : RAPIER.ColliderDesc.cuboid(...c.halfExtents)
    desc.setTranslation(...c.position)
    const half = (c.rotationY ?? 0) / 2
    desc.setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) })
    const collider = world.createCollider(desc, body)
    const props = c.shape === 'cylinder' ? {} : colliderGroupProps(c)
    if ('collisionGroups' in props) collider.setCollisionGroups(props.collisionGroups)
    colliders.set(c.id, collider)
  }
  // Un sensor (como el de la puerta) en el camino del caso "camino libre": no debe frenar la cámara.
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.3, 0.3).setTranslation(0, 1.86, 1.41).setSensor(true), body)
  world.step()
  return world
}

const colliders = new Map()
const world = buildWorld()
const ball = new RAPIER.Ball(THIRD_PERSON.collisionRadius)
const cast = (origin, yaw, pitch) =>
  castCameraSphere(world, RAPIER, ball, origin, orbitDirection(yaw, pitch), THIRD_PERSON.distance)

test(`se prueba con la Rapier del navegador (${version})`, () => {
  assert.ok(Number(version.split('.')[1]) >= 19, `versión ${version}`)
})

test('shapeCastDistance acepta el nombre de la 0.19 y el de la 0.12', () => {
  assert.equal(shapeCastDistance(null), null)
  assert.equal(shapeCastDistance({ time_of_impact: 1.5 }), 1.5)
  assert.equal(shapeCastDistance({ toi: 2 }), 2)
  assert.equal(shapeCastDistance({}), null)
})

test('en el centro de la sala, con solo un sensor en el camino, no hay impacto', () => {
  assert.equal(cast({ x: 0, y: 1.35, z: 0 }, 0, 0.35), null)
})

test('la cámara choca con el cabezal de la puerta al mirar desde dentro hacia la entrada', () => {
  // Caso real del H9: avatar junto a la Cámara (z ≈ 2,3), cámara detrás hacia la puerta.
  const distance = cast({ x: 0, y: 1.35, z: 2.3 }, 0, 0.35)
  assert.ok(distance !== null && distance < THIRD_PERSON.distance, `distancia ${distance}`)
  assert.ok(distance > 3 && distance < 3.6, `debería frenar en el cabezal (≈3,4 m): ${distance}`)
})

test('la cámara choca con las paredes y el techo', () => {
  assert.ok(cast({ x: 0, y: 1.35, z: -4.5 }, Math.PI, 0.35) < 2, 'pared del fondo')
  assert.ok(cast({ x: 0, y: 3, z: 0 }, 0, 1.1) < 1.5, 'techo')
})

test('regresión 2026-12-14: las cajas sin grupo conservan los grupos por defecto', () => {
  // Trampa de Rapier que causó el fallo: undefined deja el collider en el grupo 0.
  const probe = world.createCollider(RAPIER.ColliderDesc.ball(0.1).setTranslation(50, 50, 50))
  probe.setCollisionGroups(undefined)
  assert.equal(probe.collisionGroups(), 0)
  world.removeCollider(probe, false)

  for (const c of STATIC_COLLIDERS) {
    const expected = c.group ? undefined : DEFAULT_GROUPS
    if (expected !== undefined) assert.equal(colliders.get(c.id).collisionGroups() >>> 0, expected, c.id)
    if (!c.group) assert.ok(!('collisionGroups' in colliderGroupProps(c)), c.id)
  }
})

test('regresión 2026-12-14: la cámara no atraviesa las paredes laterales ni la vitrina', () => {
  // Caso reproducido en Chrome: avatar junto a la pared izquierda, cámara girada hacia ella.
  const left = cast({ x: -4.7, y: 1.35, z: 1.9 }, -Math.PI / 2, 0.35)
  assert.ok(left !== null && left < 2.2, `pared izquierda: ${left}`)
  const right = cast({ x: 4.7, y: 1.35, z: 1.9 }, Math.PI / 2, 0.35)
  assert.ok(right !== null && right < 2.2, `pared derecha: ${right}`)
  // Vitrina de la pared del fondo: la cámara se queda delante de ella (≈2,0 m), no en la
  // pared que hay detrás (≈2,5 m).
  const vitrine = cast({ x: 4.3, y: 1.35, z: -3.2 }, Math.PI, 0.2)
  assert.ok(vitrine !== null && vitrine < 2.3, `vitrina del fondo: ${vitrine}`)
})
