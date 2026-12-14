import { useCallback, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { COUNTER_MODEL } from '../../../config/sceneConfig.js'
import { COUNTER } from '../../../data/storeLayout.js'
import { modelUrl } from '../../../utils/assets.js'
import { PRODUCTS } from '../../../data/products.js'
import { createKioskScreenTexture, createPaymentScreenTexture } from '../../../utils/proceduralTextures.js'
import GlbProduct from '../../products/GlbProduct.jsx'
import CounterKiosk from './CounterKiosk.jsx'
import ProceduralCounter from './ProceduralCounter.jsx'

/**
 * Mostrador de atención (M6): counter.glb, modelado en Blender (blender/counter.py).
 * Superficie sólida con listones de madera, cubierta de cuarzo, zócalo con LED,
 * hueco del personal, monitor y terminal de pago. El cuerpo ocupa la caja del
 * collider (COUNTER), así que la física no cambia.
 *
 * Pantallas (texturas procedurales de la web):
 * - Screen: monitor que mira a los clientes. Muestra el catálogo dibujado como
 *   textura (createKioskScreenTexture); al acercarse, el quiosco HTML 3D
 *   (CounterKiosk), con la misma composición, se monta encima y se puede tocar.
 *   Si el avatar tapa la pantalla, el HTML se oculta y queda la textura (que sí
 *   respeta la profundidad). avatarPositionRef: pies del avatar (modo avatar) o null.
 * - TerminalScreen: «Acerque su tarjeta».
 * LedStrip: emisivo sin mapeo de tonos, como el resto de franjas LED.
 * Respaldo: el mostrador de primitivas de los Sprint 1-3 (ProceduralCounter).
 */
const SCREENS = {
  Screen: { texture: () => createKioskScreenTexture(PRODUCTS), emissiveIntensity: 0.9, roughness: 0.2 },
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

export default function Counter({ selectedId = null, onSelect, avatarPositionRef = null }) {
  // Nodos del GLB que necesita el quiosco (solo existen si el GLB cargó, no con el respaldo).
  const [kiosk, setKiosk] = useState(null)
  const handleLoad = useCallback((model) => {
    const screen = model.getObjectByName('Screen')
    if (!screen?.isMesh) return
    const occluders = ['Monitor', 'Counter'].map((name) => model.getObjectByName(name)).filter(Boolean)
    setKiosk({ screen, occluders })
  }, [])

  return (
    <group name="Mostrador" position={COUNTER.position} rotation-y={COUNTER.rotationY}>
      <GlbProduct
        name={COUNTER_MODEL.name}
        screens={SCREENS}
        materials={MATERIALS}
        fallback={<ProceduralCounter />}
        onLoad={handleLoad}
      />
      {kiosk && onSelect && (
        <CounterKiosk
          screen={kiosk.screen}
          occluders={kiosk.occluders}
          selectedId={selectedId}
          onSelect={onSelect}
          avatarPositionRef={avatarPositionRef}
        />
      )}
    </group>
  )
}

useGLTF.preload(modelUrl(COUNTER_MODEL.name))
