import { useGLTF } from '@react-three/drei'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import CameraProcedural from './procedural/CameraProcedural.jsx'

/**
 * Cámara sin espejo modelada en Blender (blender/camera.py): cuero texturizado,
 * placa superior metálica, diales moleteados y objetivo con anillos estriados.
 */
export default function Camera() {
  return <GlbProduct name="camera" fallback={<CameraProcedural />} />
}

useGLTF.preload(modelUrl('camera'))
