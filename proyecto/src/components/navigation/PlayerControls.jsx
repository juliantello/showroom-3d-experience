import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NAVIGATION, VIEW_TRANSITION_DURATION } from '../../config/sceneConfig.js'
import { useKeyboardControls } from '../../hooks/useKeyboardControls.js'
import { useMouseDrag } from '../../hooks/useMouseDrag.js'
import { resolveMovement } from '../../utils/collision.js'
import { interpolateView, lookAngles } from '../../utils/viewpoint.js'

const UP = new THREE.Vector3(0, 1, 0)
const euler = new THREE.Euler(0, 0, 0, 'YXZ') // yaw (Y) primero, luego pitch (X)
const move = new THREE.Vector3()

/**
 * Navegación en primera persona (HU03, HU04, HU11, HU13).
 * - Mouse: arrastrar para girar (yaw) e inclinar (pitch) la cámara.
 * - Teclado: WASD / flechas, relativo a hacia dónde se mira.
 * - El movimiento se normaliza (la diagonal no es más rápida) y se
 *   escala por delta (independiente de los FPS).
 * - La posición final pasa por resolveMovement() para respetar paredes y exhibidores.
 * - viewpoint / resetToken: al cambiar, la cámara viaja suavemente al punto
 *   de vista indicado (perspectivas y "Reiniciar recorrido"). Durante el
 *   viaje se ignora la entrada del usuario. Si el punto de vista no es
 *   `walkable` (vista aérea), el teclado no mueve la cámara.
 * - inputEnabled: si es false (interfaz HTML con el foco, p. ej. Configuración),
 *   el teclado no mueve la cámara.
 * - travelOnMount: viajar al punto de vista al montarse. Se usa al pasar del
 *   modo avatar a Vista libre, cuando la cámara no está en la entrada.
 * - cameraLock: ref; mientras es true la cámara la mueve la inspección del
 *   producto (H10): aquí no se procesa nada y se descarta el arrastre.
 */
export default function PlayerControls({
  viewpoint,
  resetToken = 0,
  inputEnabled = true,
  travelOnMount = false,
  cameraLock,
}) {
  const domElement = useThree((state) => state.gl.domElement)
  const keys = useKeyboardControls(inputEnabled)
  const drag = useMouseDrag(domElement)
  const look = useRef(null)
  const pendingView = useRef(null)
  const transition = useRef(null)

  // Cada cambio de punto de vista (o reinicio) solicita un viaje de cámara.
  // El primer montaje se omite: ShowroomCamera ya ubica la cámara en la entrada
  // (salvo con travelOnMount).
  const isFirstRequest = useRef(!travelOnMount)
  useEffect(() => {
    if (isFirstRequest.current) {
      isFirstRequest.current = false
      return
    }
    pendingView.current = viewpoint
  }, [viewpoint, resetToken])

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)
    const pointer = drag.current
    if (cameraLock?.current) {
      pointer.dx = 0
      pointer.dy = 0
      return
    }

    // Primer frame: tomar la orientación inicial definida por ShowroomCamera.
    if (!look.current) {
      euler.setFromQuaternion(camera.quaternion, 'YXZ')
      look.current = { yaw: euler.y, pitch: euler.x }
    }
    const view = look.current

    // --- Inicio de un viaje hacia otro punto de vista ---
    if (pendingView.current) {
      const target = pendingView.current
      pendingView.current = null
      transition.current = {
        elapsed: 0,
        from: { position: camera.position.toArray(), yaw: view.yaw, pitch: view.pitch },
        to: { position: [...target.position], ...lookAngles(target.position, target.target) },
      }
    }

    // --- Viaje en curso: interpolar y descartar la entrada del usuario ---
    if (transition.current) {
      const trip = transition.current
      trip.elapsed += delta
      const state = interpolateView(trip.from, trip.to, trip.elapsed / VIEW_TRANSITION_DURATION)
      camera.position.fromArray(state.position)
      view.yaw = state.yaw
      view.pitch = state.pitch
      euler.set(view.pitch, view.yaw, 0, 'YXZ')
      camera.quaternion.setFromEuler(euler)
      pointer.dx = 0
      pointer.dy = 0
      if (trip.elapsed >= VIEW_TRANSITION_DURATION) transition.current = null
      return
    }

    // --- Orientación con el mouse ---
    if (pointer.dx !== 0 || pointer.dy !== 0) {
      view.yaw -= pointer.dx * NAVIGATION.lookSensitivity
      view.pitch -= pointer.dy * NAVIGATION.lookSensitivity
      view.pitch = THREE.MathUtils.clamp(view.pitch, -NAVIGATION.pitchLimit, NAVIGATION.pitchLimit)
      pointer.dx = 0
      pointer.dy = 0
    }
    euler.set(view.pitch, view.yaw, 0, 'YXZ')
    camera.quaternion.setFromEuler(euler)

    // --- Desplazamiento con el teclado ---
    if (viewpoint && !viewpoint.walkable) return
    const input = keys.current
    const forward = Number(input.forward) - Number(input.backward)
    const strafe = Number(input.right) - Number(input.left)
    if (forward === 0 && strafe === 0) return

    // En espacio local la cámara mira hacia -Z; se rota solo por el yaw
    // para que mirar arriba/abajo no cambie la altura del visitante.
    move
      .set(strafe, 0, -forward)
      .normalize()
      .multiplyScalar(NAVIGATION.moveSpeed * delta)
      .applyAxisAngle(UP, view.yaw)

    const next = resolveMovement(camera.position.x + move.x, camera.position.z + move.z)
    camera.position.x = next.x
    camera.position.z = next.z
  })

  return null
}
