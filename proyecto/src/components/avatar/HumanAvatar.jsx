import { Suspense, useEffect, useRef } from 'react'
import { useAnimations, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { LoopRepeat } from 'three'
import { AVATAR_MODEL, NAVIGATION } from '../../config/sceneConfig.js'
import { applyAvatarOpacity } from '../../utils/avatarFade.js'
import { damp, walkTimeScale, walkWeight } from '../../utils/avatarAnimation.js'
import { assetUrl, modelUrl } from '../../utils/assets.js'
import ModelErrorBoundary from '../products/ModelErrorBoundary.jsx'
import AvatarPlaceholder from './AvatarPlaceholder.jsx'

const AVATAR_URL = modelUrl(AVATAR_MODEL.name)

/** El avatar no participa en el raycasting: no bloquea los clics a los productos. */
const ignoreRaycast = () => null

/**
 * Modelo del avatar humano (H6). Origen en los pies, frente hacia -Z.
 * Hay un solo avatar, así que se usa la escena del GLB tal cual (una copia
 * de una malla con piel necesitaría SkeletonUtils.clone).
 *
 * Idle y Walk se reproducen siempre a la vez; cada frame se ajustan sus
 * pesos según la velocidad (walkWeight, suavizado) y Walk se acelera o frena
 * en proporción a la velocidad real (walkTimeScale) para que los pies no patinen.
 */
function AvatarModel({ motion, onLoad }) {
  const { scene, animations } = useGLTF(AVATAR_URL)
  const { actions } = useAnimations(animations, scene)
  const weight = useRef(0)

  useEffect(() => {
    scene.traverse((object) => {
      if (!object.isMesh) return
      object.castShadow = true
      object.receiveShadow = true
      object.raycast = ignoreRaycast
      // La caja de la malla es la de la pose de reposo; los brazos se salen al caminar.
      object.frustumCulled = false
    })
    // Los materiales están en la caché del GLB: se restauran por si quedaron
    // semitransparentes al desmontar (cambio de modo con la cámara cerca).
    applyAvatarOpacity(scene, 1)
    onLoad?.()
  }, [scene, onLoad])

  useEffect(() => {
    const idle = actions[AVATAR_MODEL.clips.idle]
    const walk = actions[AVATAR_MODEL.clips.walk]
    if (!idle || !walk) return undefined
    for (const action of [idle, walk]) {
      action.reset().setLoop(LoopRepeat, Infinity).play()
    }
    idle.setEffectiveWeight(1)
    walk.setEffectiveWeight(0)
    weight.current = 0
    return () => {
      idle.stop()
      walk.stop()
    }
  }, [actions])

  useFrame((_, rawDelta) => {
    const idle = actions[AVATAR_MODEL.clips.idle]
    const walk = actions[AVATAR_MODEL.clips.walk]
    if (!idle || !walk) return
    const { blend, walkCycleSpeed, minWalkTimeScale } = AVATAR_MODEL
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)
    const speed = Math.hypot(motion.current.vx, motion.current.vz)
    // El límite del paso se aplica sin suavizar: el pie no debe llegar al obstáculo.
    const smoothed = damp(weight.current, walkWeight(speed, blend), blend.damping, delta)
    weight.current = Math.min(smoothed, motion.current.strideLimit)
    walk.setEffectiveWeight(weight.current)
    idle.setEffectiveWeight(1 - weight.current)
    walk.setEffectiveTimeScale(walkTimeScale(speed, walkCycleSpeed, minWalkTimeScale))
  })

  return <primitive object={scene} />
}

/**
 * Avatar del modo recorrido. motion: ref del controlador con la
 * velocidad real { vx, vz } (m/s) y strideLimit (peso máximo de Walk, 0..1).
 * Mientras carga, o si el GLB falla, se ve la cápsula provisional del H4.
 * onLoad: se llama cuando el modelo está listo (debe ser estable).
 */
export default function HumanAvatar({ motion, onLoad }) {
  const fallback = <AvatarPlaceholder />
  return (
    <ModelErrorBoundary name={`${AVATAR_MODEL.name}.glb`} fallback={fallback}>
      <Suspense fallback={fallback}>
        <AvatarModel motion={motion} onLoad={onLoad} />
      </Suspense>
    </ModelErrorBoundary>
  )
}

// Igual que GlbProduct: decodificador de Draco local (idempotente).
useGLTF.setDecoderPath(assetUrl('draco/'))
useGLTF.preload(AVATAR_URL)
