import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { COUNTER_MODEL } from '../../../config/sceneConfig.js'
import { COUNTER } from '../../../data/storeLayout.js'
import { modelUrl } from '../../../utils/assets.js'
import { createCounterScreenTexture, createPaymentScreenTexture } from '../../../utils/proceduralTextures.js'
import GlbProduct from '../../products/GlbProduct.jsx'
import ProceduralCounter from './ProceduralCounter.jsx'

/**
 * Mostrador de atención (M6): counter.glb, modelado en Blender (blender/counter.py).
 * Superficie sólida con listones de madera, cubierta de cuarzo, zócalo con LED,
 * hueco del personal, monitor y terminal de pago. El cuerpo ocupa la caja del
 * collider (COUNTER), así que la física no cambia.
 *
 * Pantallas (texturas procedurales de la web):
 * - Screen: bienvenida del monitor, que mira a los clientes. Provisional: en el
 *   S4c el quiosco HTML 3D se colocará sobre ella.
 * - TerminalScreen: «Acerque su tarjeta».
 * LedStrip: emisivo sin mapeo de tonos, como el resto de franjas LED.
 * Respaldo: el mostrador de primitivas de los Sprint 1-3 (ProceduralCounter).
 */
const SCREENS = {
  Screen: { texture: createCounterScreenTexture, emissiveIntensity: 0.9, roughness: 0.2 },
  TerminalScreen: { texture: createPaymentScreenTexture, emissiveIntensity: 0.8, roughness: 0.2 },
}

const MATERIALS = {
  LedStrip: () =>
    new THREE.MeshStandardMaterial({
      name: 'LedStrip',
      color: '#4fd1ff',
      emissive: '#4fd1ff',
      emissiveIntensity: COUNTER_MODEL.ledIntensity,
      toneMapped: false,
    }),
}

export default function Counter() {
  return (
    <group name="Mostrador" position={COUNTER.position} rotation-y={COUNTER.rotationY}>
      <GlbProduct name={COUNTER_MODEL.name} screens={SCREENS} materials={MATERIALS} fallback={<ProceduralCounter />} />
    </group>
  )
}

useGLTF.preload(modelUrl(COUNTER_MODEL.name))
