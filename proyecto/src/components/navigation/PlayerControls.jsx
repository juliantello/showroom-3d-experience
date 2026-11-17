import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NAVIGATION } from '../../config/sceneConfig.js'
import { useKeyboardControls } from '../../hooks/useKeyboardControls.js'
import { useMouseDrag } from '../../hooks/useMouseDrag.js'
import { resolveMovement } from '../../utils/collision.js'

const UP = new THREE.Vector3(0, 1, 0)
const euler = new THREE.Euler(0, 0, 0, 'YXZ') // yaw (Y) primero, luego pitch (X)
const move = new THREE.Vector3()

/**
 * Navegación en primera persona (HU03, HU04, HU13).
 * - Mouse: arrastrar para girar (yaw) e inclinar (pitch) la cámara.
 * - Teclado: WASD / flechas, relativo a hacia dónde se mira.
 * - El movimiento se normaliza (la diagonal no es más rápida) y se
 *   escala por delta (independiente de los FPS).
 * - La posición final pasa por resolveMovement() para respetar paredes y exhibidores.
 */
export default function PlayerControls() {
  const domElement = useThree((state) => state.gl.domElement)
  const keys = useKeyboardControls()
  const drag = useMouseDrag(domElement)
  const look = useRef(null)

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)

    // Primer frame: tomar la orientación inicial definida por ShowroomCamera.
    if (!look.current) {
      euler.setFromQuaternion(camera.quaternion, 'YXZ')
      look.current = { yaw: euler.y, pitch: euler.x }
    }

    // --- Orientación con el mouse ---
    const view = look.current
    const pointer = drag.current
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
