import { useGLTF } from '@react-three/drei'
import { createTabletScreenTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import TabletProcedural from './procedural/TabletProcedural.jsx'

/** Tablet modelada en Blender (blender/tablet.py) sobre su atril, con lápiz digital. */
const SCREENS = { Screen: { texture: createTabletScreenTexture, emissiveIntensity: 0.55, roughness: 0.08 } }

export default function Tablet() {
  return <GlbProduct name="tablet" screens={SCREENS} fallback={<TabletProcedural />} />
}

useGLTF.preload(modelUrl('tablet'))
