import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { NAVIGATION, THIRD_PERSON } from '../../config/sceneConfig.js'
import { useMouseDrag } from '../../hooks/useMouseDrag.js'
import {
  applyOrbitDrag,
  avatarOpacity,
  orbitDirection,
  orbitPosition,
  resolveCameraDistance,
  smoothCameraDistance,
} from '../../utils/thirdPersonCamera.js'

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 }
// En rapier3d-compat 0.12, castShape no aplica EXCLUDE_SENSORS (comprobado con un
// sensor de prueba): se filtran también con un predicado.
const isSolid = (collider) => !collider.isSensor()

const initialOrbit = () => ({
  yaw: THIRD_PERSON.initialYaw,
  pitch: THIRD_PERSON.initialPitch,
  distance: THIRD_PERSON.distance,
  ready: false,
})

/**
 * Cámara en tercera persona (H5, HU17).
 *
 * - Órbita: arrastrar con el mouse gira la cámara alrededor del avatar
 *   (mismo arrastre que la Vista libre, así los clics siguen seleccionando).
 * - Colisión: en cada frame se lanza una esfera (Rapier castShape) desde el
 *   punto que se mira hacia la posición deseada de la cámara. Si choca con una
 *   pared, vitrina, mostrador, techo o el suelo, la cámara se queda delante del
 *   obstáculo. Se ignoran los sensores y la cápsula del propio avatar.
 * - Suavizado asimétrico: acercarse es inmediato, alejarse es gradual.
 *
 * update(camera, feet, delta, avatarCollider) coloca la cámara y devuelve la
 * opacidad que debe tener el avatar (semitransparente si la cámara está cerca).
 * orbit.current.yaw orienta el movimiento (W = hacia donde mira la cámara).
 */
export function useThirdPersonCamera(inputEnabled = true) {
  const domElement = useThree((state) => state.gl.domElement)
  const drag = useMouseDrag(domElement)
  const { world, rapier } = useRapier()
  const orbit = useRef(initialOrbit())
  const ball = useMemo(() => new rapier.Ball(THIRD_PERSON.collisionRadius), [rapier])

  const enabled = useRef(inputEnabled)
  useEffect(() => {
    enabled.current = inputEnabled
  }, [inputEnabled])

  const reset = useCallback(() => {
    orbit.current = initialOrbit()
  }, [])

  const update = useCallback(
    (camera, feet, delta, avatarCollider) => {
      const o = orbit.current
      const pointer = drag.current
      if (enabled.current && (pointer.dx !== 0 || pointer.dy !== 0)) {
        Object.assign(o, applyOrbitDrag(o, pointer.dx, pointer.dy, NAVIGATION.lookSensitivity, THIRD_PERSON))
      }
      pointer.dx = 0
      pointer.dy = 0

      const target = { x: feet.x, y: feet.y + THIRD_PERSON.targetHeight, z: feet.z }
      const direction = orbitDirection(o.yaw, o.pitch)
      const hit = world.castShape(
        target,
        IDENTITY,
        direction,
        ball,
        THIRD_PERSON.distance,
        true,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        avatarCollider,
        undefined,
        isSolid,
      )
      const allowed = resolveCameraDistance(THIRD_PERSON.distance, hit ? hit.toi : null, THIRD_PERSON.minDistance)
      o.distance = o.ready ? smoothCameraDistance(o.distance, allowed, THIRD_PERSON.releaseDamping, delta) : allowed
      o.ready = true

      const position = orbitPosition(target, o.yaw, o.pitch, o.distance)
      camera.position.set(position.x, position.y, position.z)
      camera.lookAt(target.x, target.y, target.z)
      return avatarOpacity(o.distance, THIRD_PERSON.fade)
    },
    [world, rapier, ball, drag],
  )

  return { orbit, reset, update }
}
