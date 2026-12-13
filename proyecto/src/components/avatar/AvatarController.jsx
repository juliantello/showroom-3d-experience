import { useCallback, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleCollider, RigidBody, useRapier } from '@react-three/rapier'
import { AVATAR, INSPECTION, NAVIGATION } from '../../config/sceneConfig.js'
import { useKeyboardControls } from '../../hooks/useKeyboardControls.js'
import { approachVelocity, dampAngle, hasFallen, inputToDirection, yawFromDirection } from '../../utils/avatarMotion.js'
import HumanAvatar from './HumanAvatar.jsx'
import { useThirdPersonCamera } from './useThirdPersonCamera.js'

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
 * Cámara: tercera persona con órbita y colisión (H5, useThirdPersonCamera).
 * El movimiento es relativo a su orientación: W avanza hacia donde mira.
 *
 * Aspecto: persona realista con animaciones de reposo y caminar (H6,
 * HumanAvatar); la cápsula provisional se ve mientras carga o si falla.
 *
 * inputEnabled: false mientras la interfaz HTML tiene el teclado.
 * movementLocked: true con el panel de un producto abierto (H8): el avatar no
 *   camina, pero la cámara sigue pudiendo orbitar para mirar el producto.
 * resetToken: al cambiar, el avatar vuelve al punto de inicio exterior.
 * positionRef (opcional): recibe en cada frame la posición de los pies
 *   ({x, y, z}); la usa la detección de productos cercanos (ProductProximity).
 * cameraLock (opcional): ref; mientras es true la cámara la mueve la inspección
 *   del producto (H10) y el avatar se vuelve semitransparente para no taparlo.
 */
export default function AvatarController({
  inputEnabled = true,
  movementLocked = false,
  resetToken = 0,
  positionRef,
  cameraLock,
}) {
  const { world, rapier } = useRapier()
  const keys = useKeyboardControls(inputEnabled && !movementLocked)
  const body = useRef(null)
  const collider = useRef(null)
  const visual = useRef(null)
  const controller = useRef(null)
  const motion = useRef({ vx: 0, vy: 0, vz: 0, yaw: AVATAR.spawn.yaw })
  const {
    orbit: cameraOrbit,
    reset: resetCamera,
    update: updateCamera,
    discardInput: discardCameraInput,
  } = useThirdPersonCamera(inputEnabled)
  const opacity = useRef(1)
  // Al cargar el modelo se fuerza a aplicar la opacidad actual a sus materiales.
  const handleModelLoad = useCallback(() => {
    opacity.current = -1
  }, [])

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

  // Vuelta al punto de inicio, en el exterior: la usan "Reiniciar recorrido" y la
  // red de seguridad (si el avatar cayera por debajo del suelo).
  const respawn = useCallback(() => {
    const rigidBody = body.current
    if (!rigidBody) return false
    rigidBody.setTranslation(spawnTranslation(), true)
    rigidBody.setNextKinematicTranslation(spawnTranslation())
    Object.assign(motion.current, { vx: 0, vy: 0, vz: 0, yaw: AVATAR.spawn.yaw })
    resetCamera()
    return true
  }, [resetCamera])

  // "Reiniciar recorrido". El primer montaje se omite porque el cuerpo ya nace
  // en el punto de inicio.
  const isFirstReset = useRef(true)
  useEffect(() => {
    if (isFirstReset.current) {
      isFirstReset.current = false
      return
    }
    respawn()
  }, [resetToken, respawn])

  useFrame(({ camera }, rawDelta) => {
    const rigidBody = body.current
    const capsule = collider.current
    const kcc = controller.current
    if (!rigidBody || !capsule || !kcc) return
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)
    const m = motion.current

    // 1-2. Velocidad horizontal deseada y suavizada.
    const direction = inputToDirection(keys.current, cameraOrbit.current.yaw)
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

    // 4. Mover el cuerpo. Si hubiera caído por debajo del suelo, vuelve al inicio.
    const current = rigidBody.translation()
    const next = { x: current.x + corrected.x, y: current.y + corrected.y, z: current.z + corrected.z }
    if (hasFallen(next.y, AVATAR.fallLimit) && respawn()) return
    rigidBody.setNextKinematicTranslation(next)
    if (positionRef) positionRef.current = next

    // Orientación hacia la dirección de avance.
    if (Math.hypot(m.vx, m.vz) > MIN_TURN_SPEED) {
      m.yaw = dampAngle(m.yaw, yawFromDirection(m.vx, m.vz), AVATAR.turnDamping, delta)
    }
    if (visual.current) visual.current.rotation.y = m.yaw

    // Cámara en tercera persona y transparencia del avatar si la cámara está cerca.
    // Durante la inspección (H10) la cámara es de InspectionCamera.
    const inspecting = Boolean(cameraLock?.current)
    if (inspecting) discardCameraInput()
    const nextOpacity = inspecting ? INSPECTION.avatarOpacity : updateCamera(camera, next, delta, capsule)
    if (Math.abs(nextOpacity - opacity.current) > 0.01 && visual.current) {
      setGroupOpacity(visual.current, nextOpacity)
      opacity.current = nextOpacity
    }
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
      <group ref={visual} rotation-y={AVATAR.spawn.yaw}>
        <HumanAvatar motion={motion} onLoad={handleModelLoad} />
      </group>
    </RigidBody>
  )
}

/** Opacidad de todas las mallas del avatar (transparente solo cuando hace falta). */
function setGroupOpacity(group, opacity) {
  const transparent = opacity < 0.999
  group.traverse((object) => {
    if (!object.isMesh) return
    const material = object.material
    material.opacity = opacity
    if (material.transparent !== transparent) {
      material.transparent = transparent
      material.depthWrite = !transparent
      material.needsUpdate = true
    }
  })
}
