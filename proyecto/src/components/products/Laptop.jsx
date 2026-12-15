import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { createLaptopScreenTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import LaptopProcedural from './procedural/LaptopProcedural.jsx'
import { restNode, screenGlow, useProductReaction } from './useProductReaction.js'

/**
 * Computador portátil modelado en Blender (blender/laptop.py). Nodos: Base,
 * Keyboard, Lid (pivota en la bisagra, animable) y Screen (hija de Lid).
 *
 * Reacción (H9): la tapa gira sobre la bisagra hasta casi cerrarse (la pantalla
 * se atenúa) y al volver a abrirse la pantalla "despierta" con un brillo.
 */
const SCREENS = { Screen: { texture: createLaptopScreenTexture, emissiveIntensity: 0.8, roughness: 0.15 } }
const HINGE_AXIS = new THREE.Vector3(1, 0, 0) // eje X local de la tapa: + cierra hacia el teclado

function setupLaptop(model) {
  const lid = restNode(model, 'Lid')
  const glow = screenGlow(model)
  const turn = new THREE.Quaternion()
  return {
    apply({ lid: angle, screen }) {
      if (lid) lid.node.quaternion.copy(lid.quaternion).multiply(turn.setFromAxisAngle(HINGE_AXIS, angle))
      glow(screen)
    },
  }
}

export default function Laptop({ reactionToken = 0 }) {
  const onLoad = useProductReaction('laptop', reactionToken, setupLaptop)
  return <GlbProduct name="laptop" screens={SCREENS} fallback={<LaptopProcedural />} onLoad={onLoad} />
}

useGLTF.preload(modelUrl('laptop'))
