import { useGLTF } from '@react-three/drei'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import HeadphonesProcedural from './procedural/HeadphonesProcedural.jsx'

/**
 * Audífonos de diadema modelados en Blender (blender/headphones.py),
 * colgados en un soporte de exhibición.
 */
export default function Headphones() {
  return <GlbProduct name="headphones" fallback={<HeadphonesProcedural />} />
}

useGLTF.preload(modelUrl('headphones'))
