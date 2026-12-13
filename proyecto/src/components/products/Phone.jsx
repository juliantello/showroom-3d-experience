import { useGLTF } from '@react-three/drei'
import { createPhoneScreenTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import PhoneProcedural from './procedural/PhoneProcedural.jsx'

/**
 * Teléfono modelado en Blender (blender/phone.py): marco de titanio cepillado,
 * vidrio trasero esmerilado, módulo de tres cámaras y soporte de acrílico.
 */
const SCREENS = { Screen: { texture: createPhoneScreenTexture, emissiveIntensity: 0.8, roughness: 0.05 } }

export default function Phone() {
  return <GlbProduct name="phone" screens={SCREENS} fallback={<PhoneProcedural />} />
}

useGLTF.preload(modelUrl('phone'))
