import { useGLTF } from '@react-three/drei'
import { createWatchFaceTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import SmartwatchProcedural from './procedural/SmartwatchProcedural.jsx'

/**
 * Reloj inteligente modelado en Blender (blender/smartwatch.py), con la
 * correa deportiva enrollada en un cojín de exhibición.
 */
const SCREENS = { Screen: { texture: createWatchFaceTexture, emissiveIntensity: 0.9, roughness: 0.05 } }

export default function Smartwatch() {
  return <GlbProduct name="smartwatch" screens={SCREENS} fallback={<SmartwatchProcedural />} />
}

useGLTF.preload(modelUrl('smartwatch'))
