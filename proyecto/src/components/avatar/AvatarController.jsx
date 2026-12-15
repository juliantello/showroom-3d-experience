import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleCollider, RigidBody, useRapier } from '@react-three/rapier'
import { AVATAR, AVATAR_MODEL, INSPECTION, NAVIGATION } from '../../config/sceneConfig.js'
import { useKeyboardControls } from '../../hooks/useKeyboardControls.js'
import { createStrideShape, strideClearance } from '../../physics/strideCast.js'
import { strideLimit } from '../../utils/avatarAnimation.js'
import {
  approachVelocity,
  dampAngle,
  facingDirection,
  hasFallen,
  inputToDirection,
  yawFromDirection,
} from '../../utils/avatarMotion.js'
import { applyAvatarOpacity, nextAvatarOpacity } from '../../utils/avatarFade.js'
import HumanAvatar from './HumanAvatar.jsx'
import { useThirdPersonCamera } from './useThirdPersonCamera.js'

// m/s: por debajo de minWanted el avatar conserva su orientación; por debajo de
// minActual (frenado por un obstáculo) mira hacia donde se le pide ir.
const FACING = { minActual: 0.3, minWanted: 0.05 }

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
 * Obstáculos: la animación usa la velocidad REAL (tras el choque), así no camina en
 * el sitio contra un mueble; y el paso se acorta según el espacio libre delante y
 * detrás (strideCast) para que los pies y las manos no lo atraviesen.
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
 *   del producto (H10) y el avatar se desvanece hasta ocultarse para no taparlo.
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
  // Lo que ve la animación: velocidad real y peso máximo del paso.
  const gait = useRef({ vx: 0, vz: 0, strideLimit: 1 })
  const strideShape = useMemo(() => createStrideShape(rapier), [rapier])
  const {
    orbit: cameraOrbit,
    reset: resetCamera,
    update: updateCamera,
    discardInput: discardCameraInput,
  } = useThirdPersonCamera(inputEnabled)
  const opacity = useRef(1)
  const appliedOpacity = useRef(1)
  // Al cargar el modelo se fuerza a aplicar la opacidad actual a sus materiales.
  const handleModelLoad = useCallback(() => {
    appliedOpacity.current = -1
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
    const actual = delta > 0 ? { x: corrected.x / delta, z: corrected.z / delta } : { x: 0, z: 0 }
    const facing = facingDirection(actual, { x: m.vx, z: m.vz }, FACING)
    if (facing) m.yaw = dampAngle(m.yaw, yawFromDirection(facing.x, facing.z), AVATAR.turnDamping, delta)
    if (visual.current) visual.current.rotation.y = m.yaw

    // Paso según la velocidad real y el espacio libre delante y detrás.
    const { reach } = AVATAR_MODEL
    const ahead = { x: -Math.sin(m.yaw), z: -Math.cos(m.yaw) }
    const behind = { x: -ahead.x, z: -ahead.z }
    const clearance = (side) => strideClearance(world, rapier, strideShape, next, side, reach.front, capsule)
    gait.current.vx = actual.x
    gait.current.vz = actual.z
    gait.current.strideLimit = Math.min(
      strideLimit(clearance(ahead), reach.idle, reach.front),
      strideLimit(clearance(behind), reach.idle, reach.back),
    )

    // Cámara en tercera persona y transparencia del avatar si la cámara está cerca.
    // Durante la inspección (H10) la cámara es de InspectionCamera y el avatar se oculta.
    const inspecting = Boolean(cameraLock?.current)
    if (inspecting) discardCameraInput()
    const target = inspecting ? 0 : updateCamera(camera, next, delta, capsule)
    opacity.current = nextAvatarOpacity(opacity.current, {
      hidden: inspecting,
      target,
      delta,
      duration: INSPECTION.avatarFade,
    })
    if (opacity.current !== appliedOpacity.current && visual.current) {
      applyAvatarOpacity(visual.current, opacity.current)
      appliedOpacity.current = opacity.current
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
        <HumanAvatar motion={gait} onLoad={handleModelLoad} />
      </group>
    </RigidBody>
  )
}
