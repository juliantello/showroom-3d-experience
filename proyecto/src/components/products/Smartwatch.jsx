import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { createWatchFaceTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import SmartwatchProcedural from './procedural/SmartwatchProcedural.jsx'
import { boxIn, poseNode, restNode, screenGlow, useProductReaction } from './useProductReaction.js'

/**
 * Reloj inteligente modelado en Blender (blender/smartwatch.py), con la
 * correa deportiva enrollada en un cojín de exhibición. Nodos: Watch (caja,
 * con Screen como hija; origen en 0) y Display (cojín y correa).
 *
 * Reacción (H9): la caja se eleva y se adelanta del cojín, gira dos veces a
 * cada lado sobre su centro y la esfera se ilumina y late (pulso cardíaco).
 */
const SCREENS = { Screen: { texture: createWatchFaceTexture, emissiveIntensity: 0.9, roughness: 0.05 } }
const UP = new THREE.Vector3(0, 1, 0)
const LIFT = new THREE.Vector3(0, 0.07, 0.09) // hacia arriba y hacia el frente (m)

function setupSmartwatch(model) {
  const watch = restNode(model, 'Watch')
  const glow = screenGlow(model)
  const pivot = watch ? boxIn(watch.node).getCenter(new THREE.Vector3()) : null
  const rotation = new THREE.Quaternion()
  const translation = new THREE.Vector3()
  return {
    apply({ lift, swing, screen }) {
      if (watch) poseNode(watch, rotation.setFromAxisAngle(UP, swing), translation.copy(LIFT).multiplyScalar(lift), pivot)
      glow(screen)
    },
  }
}

export default function Smartwatch({ reactionToken = 0 }) {
  const onLoad = useProductReaction('smartwatch', reactionToken, setupSmartwatch)
  return <GlbProduct name="smartwatch" screens={SCREENS} fallback={<SmartwatchProcedural />} onLoad={onLoad} />
}

useGLTF.preload(modelUrl('smartwatch'))
