import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { createPhoneScreenTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import PhoneProcedural from './procedural/PhoneProcedural.jsx'
import { poseNode, restNode, screenGlow, useProductReaction } from './useProductReaction.js'

/**
 * Teléfono modelado en Blender (blender/phone.py): marco de titanio cepillado,
 * vidrio trasero esmerilado, módulo de tres cámaras y soporte de acrílico.
 * Nodos: Phone (origen en su base, inclinado) con Screen como hija, y Stand.
 *
 * Reacción (H9): el teléfono sube por encima del soporte, da una vuelta
 * completa sobre el eje vertical (muestra la parte trasera) y, al bajar,
 * la pantalla se enciende.
 */
const SCREENS = { Screen: { texture: createPhoneScreenTexture, emissiveIntensity: 0.8, roughness: 0.05 } }
const UP = new THREE.Vector3(0, 1, 0)

function setupPhone(model) {
  const phone = restNode(model, 'Phone')
  const glow = screenGlow(model)
  const spin = new THREE.Quaternion()
  const lift = new THREE.Vector3()
  return {
    apply(pose) {
      if (phone) poseNode(phone, spin.setFromAxisAngle(UP, pose.spin), lift.set(0, pose.lift, 0))
      glow(pose.screen)
    },
  }
}

export default function Phone({ reactionToken = 0 }) {
  const onLoad = useProductReaction('phone', reactionToken, setupPhone)
  return <GlbProduct name="phone" screens={SCREENS} fallback={<PhoneProcedural />} onLoad={onLoad} />
}

useGLTF.preload(modelUrl('phone'))
