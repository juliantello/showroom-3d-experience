import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleCollider, RigidBody, useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { AVATAR, NAVIGATION } from '../../config/sceneConfig.js'
import { useKeyboardControls } from '../../hooks/useKeyboardControls.js'
import { approachVelocity, dampAngle, inputToDirection, yawFromDirection } from '../../utils/avatarMotion.js'
import AvatarPlaceholder from './AvatarPlaceholder.jsx'

const UP = new THREE.Vector3(0, 1, 0)
const cameraTarget = new THREE.Vector3()
const cameraGoal = new THREE.Vector3()
const cameraOffset = new THREE.Vector3()
const MIN_TURN_SPEED = 0.05 // m/s: por debajo, el avatar conserva su orientación

const spawnTranslation = () => {
  const [x, y, z] = AVATAR.spawn.position
  return { x, y, z }
}

/**
 * Avatar del modo de recorrido (Sprint 3, H4).
 *
 * Física: cuerpo cinemático (kinematicPosition) con collider de cápsula,
 * movido por el controlador de personaje de Rapier
 * (KinematicCharacterController). En cada frame:
 *   1. Las teclas dan una dirección relativa a la cámara (inputToDirection).
 *   2. La velocidad se acerca a la deseada con aceleración/frenado.
 *   3. Se suma la gravedad y el controlador corrige el desplazamiento:
 *      desliza contra paredes y obstáculos, sube escalones bajos y se pega
 *      al suelo. Los sensores (puerta, productos) no lo bloquean.
 *   4. El cuerpo se mueve a la posición corregida.
 * El avatar gira suavemente hacia donde camina.
 *
 * Cámara: seguimiento provisional desde atrás con un ángulo fijo; la cámara
 * en tercera persona completa (órbita y colisión) llega en el H5.
 *
 * inputEnabled: false mientras la interfaz HTML tiene el teclado.
 * resetToken: al cambiar, el avatar vuelve al punto de inicio exterior.
 */
export default function AvatarController({ inputEnabled = true, resetToken = 0 }) {
  const { world, rapier } = useRapier()
  const keys = useKeyboardControls(inputEnabled)
  const body = useRef(null)
  const collider = useRef(null)
  const visual = useRef(null)
  const controller = useRef(null)
  const motion = useRef({ vx: 0, vy: 0, vz: 0, yaw: AVATAR.spawn.yaw, cameraReady: false })

  // Controlador de personaje: se crea con el mundo y se libera al desmontar.
  useEffect(() => {
    const kcc = world.createCharacterController(AVATAR.skin)
    kcc.setSlideEnabled(true)
    kcc.enableAutostep(AVATAR.stepHeight, AVATAR.radius, false)
    kcc.enableSnapToGround(AVATAR.snapToGround)
    kcc.setMaxSlopeClimbAngle(AVATAR.maxSlope)
    kcc.setApplyImpulsesToDynamicBodies(false)
    controller.current = kcc
    return () => {
      controller.current = null
      world.removeCharacterController(kcc)
    }
  }, [world])

  // "Reiniciar recorrido": volver al exterior. El primer montaje se omite
  // porque el cuerpo ya nace en el punto de inicio.
  const isFirstReset = useRef(true)
  useEffect(() => {
    if (isFirstReset.current) {
      isFirstReset.current = false
      return
    }
    const rigidBody = body.current
    if (!rigidBody) return
    rigidBody.setTranslation(spawnTranslation(), true)
    rigidBody.setNextKinematicTranslation(spawnTranslation())
    Object.assign(motion.current, { vx: 0, vy: 0, vz: 0, yaw: AVATAR.spawn.yaw, cameraReady: false })
  }, [resetToken])

  useFrame(({ camera }, rawDelta) => {
    const rigidBody = body.current
    const capsule = collider.current
    const kcc = controller.current
    if (!rigidBody || !capsule || !kcc) return
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)
    const m = motion.current

    // 1-2. Velocidad horizontal deseada y suavizada.
    const direction = inputToDirection(keys.current, AVATAR.cameraYaw)
    const velocity = approachVelocity(
      { x: m.vx, z: m.vz },
      { x: direction.x * AVATAR.walkSpeed, z: direction.z * AVATAR.walkSpeed },
      AVATAR.acceleration,
      AVATAR.deceleration,
      delta,
    )
    m.vx = velocity.x
    m.vz = velocity.z

    // 3. Gravedad + corrección del controlador.
    m.vy = Math.max(m.vy - AVATAR.gravity * delta, -AVATAR.maxFallSpeed)
    kcc.computeColliderMovement(
      capsule,
      { x: m.vx * delta, y: m.vy * delta, z: m.vz * delta },
      rapier.QueryFilterFlags.EXCLUDE_SENSORS,
    )
    const corrected = kcc.computedMovement()
    if (kcc.computedGrounded()) m.vy = 0

    // 4. Mover el cuerpo.
    const current = rigidBody.translation()
    const next = { x: current.x + corrected.x, y: current.y + corrected.y, z: current.z + corrected.z }
    rigidBody.setNextKinematicTranslation(next)

    // Orientación hacia la dirección de avance.
    if (Math.hypot(m.vx, m.vz) > MIN_TURN_SPEED) {
      m.yaw = dampAngle(m.yaw, yawFromDirection(m.vx, m.vz), AVATAR.turnDamping, delta)
    }
    if (visual.current) visual.current.rotation.y = m.yaw

    // Cámara de seguimiento provisional.
    cameraTarget.set(next.x, next.y + AVATAR.cameraTargetHeight, next.z)
    cameraOffset.fromArray(AVATAR.cameraOffset).applyAxisAngle(UP, AVATAR.cameraYaw)
    cameraGoal.copy(cameraTarget).add(cameraOffset)
    if (m.cameraReady) {
      camera.position.lerp(cameraGoal, 1 - Math.exp(-AVATAR.cameraDamping * delta))
    } else {
      camera.position.copy(cameraGoal)
      m.cameraReady = true
    }
    camera.lookAt(cameraTarget)
  })

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={AVATAR.spawn.position}
      enabledRotations={[false, false, false]}
    >
      <CapsuleCollider
        ref={collider}
        name="avatar"
        args={[AVATAR.halfHeight, AVATAR.radius]}
        position={[0, AVATAR.halfHeight + AVATAR.radius, 0]}
      />
      <AvatarPlaceholder ref={visual} rotation-y={AVATAR.spawn.yaw} />
    </RigidBody>
  )
}
