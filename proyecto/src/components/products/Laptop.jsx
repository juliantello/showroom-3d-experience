import { useGLTF } from '@react-three/drei'
import { createLaptopScreenTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import LaptopProcedural from './procedural/LaptopProcedural.jsx'

/**
 * Computador portátil modelado en Blender (blender/laptop.py). Nodos: Base,
 * Keyboard, Lid (pivota en la bisagra, animable) y Screen (hija de Lid).
 */
const SCREENS = { Screen: { texture: createLaptopScreenTexture, emissiveIntensity: 0.8, roughness: 0.15 } }

export default function Laptop() {
  return <GlbProduct name="laptop" screens={SCREENS} fallback={<LaptopProcedural />} />
}

useGLTF.preload(modelUrl('laptop'))
