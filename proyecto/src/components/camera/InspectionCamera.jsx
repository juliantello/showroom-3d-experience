import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ANIMATION, INSPECTION, NAVIGATION } from '../../config/sceneConfig.js'
import { getPedestal } from '../../data/products.js'
import { useMouseDrag } from '../../hooks/useMouseDrag.js'
import {
  applyZoom,
  inspectionLimits,
  inspectionTarget,
  transitionProgress,
  yawFrom,
} from '../../utils/inspectionCamera.js'
import { applyOrbitDrag, orbitPosition } from '../../utils/thirdPersonCamera.js'

const UP = new THREE.Vector3(0, 1, 0)
const lookMatrix = new THREE.Matrix4()
const toPosition = new THREE.Vector3()
const toQuaternion = new THREE.Quaternion()
const targetVector = new THREE.Vector3()

const capture = (camera) => ({ position: camera.position.clone(), quaternion: camera.quaternion.clone() })

/** Pose de la órbita: posición y orientación mirando al target. */
function orbitPose(orbit) {
  const { x, y, z } = orbitPosition(orbit.target, orbit.yaw, orbit.pitch, orbit.distance)
  toPosition.set(x, y, z)
  targetVector.set(orbit.target.x, orbit.target.y, orbit.target.z)
  lookMatrix.lookAt(toPosition, targetVector, UP)
  toQuaternion.setFromRotationMatrix(lookMatrix)
}

function blend(camera, from, k) {
  camera.position.lerpVectors(from.position, toPosition, k)
  camera.quaternion.slerpQuaternions(from.quaternion, toQuaternion, k)
}

/**
 * Inspección del producto (Sprint 4, H10, HU27).
 *
 * Siempre montada; actúa solo cuando `product` no es null. Fases:
 * - entering: guarda la pose de la cámara del recorrido ("home"), toma el control
 *   (lock.current = true) y viaja suavemente hasta la órbita del producto.
 * - orbit: arrastrar gira alrededor del producto; la rueda acerca y aleja dentro
 *   de los límites del producto (INSPECTION.zoomRange).
 * - leaving: al terminar, vuelve exactamente a "home" y suelta el control. Como el
 *   avatar no se mueve con el panel abierto (y la Vista libre queda en pausa), el
 *   controlador del recorrido retoma la cámara sin saltos.
 * Si se elige otro producto durante la inspección, viaja a su órbita conservando "home".
 *
 * lock: ref compartida con AvatarController y PlayerControls; mientras es true,
 *   ellos no mueven la cámara. inputEnabled: false con la interfaz HTML activa.
 */
export default function InspectionCamera({ product, lock, inputEnabled = true }) {
  const domElement = useThree((state) => state.gl.domElement)
  const drag = useMouseDrag(domElement)
  const wheel = useRef(0)
  const active = useRef(false)
  const enabled = useRef(inputEnabled)
  const view = useRef({ phase: 'idle', productId: null, elapsed: 0, from: null, home: null, orbit: null })

  useEffect(() => {
    enabled.current = inputEnabled
  }, [inputEnabled])

  // Rueda: solo durante la inspección (si no, la página conserva su comportamiento).
  useEffect(() => {
    const onWheel = (event) => {
      if (!active.current) return
      event.preventDefault()
      if (enabled.current) wheel.current += event.deltaY
    }
    domElement.addEventListener('wheel', onWheel, { passive: false })
    return () => domElement.removeEventListener('wheel', onWheel)
  }, [domElement])

  // Si se desmonta a mitad de una inspección, devolver el control.
  useEffect(
    () => () => {
      lock.current = false
    },
    [lock],
  )

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)
    const v = view.current
    const pointer = drag.current
    const wantedId = product?.id ?? null

    // --- Cambios pedidos desde la interfaz ---
    if (wantedId !== v.productId) {
      if (wantedId) {
        if (v.phase === 'idle') v.home = capture(camera)
        const target = inspectionTarget(product, getPedestal(product), ANIMATION.baseLift)
        const limits = inspectionLimits(product, INSPECTION)
        v.orbit = {
          target,
          limits,
          yaw: yawFrom(camera.position, target),
          pitch: INSPECTION.initialPitch,
          distance: limits.distance,
        }
        v.phase = 'entering'
        lock.current = true
      } else if (v.phase !== 'idle') {
        v.phase = 'leaving'
      }
      v.from = capture(camera)
      v.elapsed = 0
      v.productId = wantedId
    }

    active.current = v.phase === 'entering' || v.phase === 'orbit'
    const dx = pointer.dx
    const dy = pointer.dy
    const zoom = wheel.current
    pointer.dx = 0
    pointer.dy = 0
    wheel.current = 0
    if (v.phase === 'idle') return

    // --- Vuelta al recorrido ---
    if (v.phase === 'leaving') {
      v.elapsed += delta
      const k = transitionProgress(v.elapsed, INSPECTION.transition)
      toPosition.copy(v.home.position)
      toQuaternion.copy(v.home.quaternion)
      blend(camera, v.from, k)
      if (k >= 1) {
        v.phase = 'idle'
        v.home = null
        lock.current = false
      }
      return
    }

    // --- Órbita (el usuario solo la controla cuando la cámara ya llegó) ---
    const orbit = v.orbit
    if (v.phase === 'orbit' && enabled.current) {
      if (dx !== 0 || dy !== 0) {
        Object.assign(orbit, applyOrbitDrag(orbit, dx, dy, NAVIGATION.lookSensitivity, INSPECTION))
      }
      if (zoom !== 0) orbit.distance = applyZoom(orbit.distance, zoom, INSPECTION.zoomSensitivity, orbit.limits)
    }
    orbitPose(orbit)

    if (v.phase === 'entering') {
      v.elapsed += delta
      const k = transitionProgress(v.elapsed, INSPECTION.transition)
      blend(camera, v.from, k)
      if (k >= 1) v.phase = 'orbit'
      return
    }
    camera.position.copy(toPosition)
    camera.quaternion.copy(toQuaternion)
  })

  return null
}
