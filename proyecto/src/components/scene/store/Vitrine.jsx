import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import GlbProduct from '../../products/GlbProduct.jsx'
import { modelUrl } from '../../../utils/assets.js'
import { createVitrineSignTexture } from '../../../utils/proceduralTextures.js'
import { SHELF_THEMES } from '../../../data/storeLayout.js'
import Shelf from './Shelf.jsx'

/**
 * Vitrina de pared con puertas corredizas de vidrio (hito M3, blender/vitrine.py).
 * Los productos quedan dentro, sin poder manipularse, como en una tienda real.
 *
 * - Vidrio: material transparente con reflejos del mapa de entorno
 *   (Environment de Lights.jsx). Es más barato que la transmisión física,
 *   que obligaría a dibujar la escena una vez más en cada cuadro.
 * - Letrero: textura procedural con la categoría de cada vitrina.
 * - Contenido (M4, blender/stock.py): productos de catálogo y cajas con marcas
 *   ficticias, unidos por material en un GLB por tema (stock-<tema>.glb). Se
 *   carga solo cuando la vitrina ya está (children de GlbProduct).
 * - Respaldo: la estantería procedural de los Sprint 1-2 (Shelf.jsx).
 */
function createGlassMaterial() {
  return new THREE.MeshStandardMaterial({
    name: 'Glass',
    color: '#dff1f5',
    metalness: 0.15,
    roughness: 0.04,
    transparent: true,
    opacity: 0.16,
    envMapIntensity: 2.5,
    depthWrite: false, // lo que hay detrás del vidrio siempre se ve
  })
}

const MATERIALS = { Glass: createGlassMaterial }

/** Pantallas por tema (constantes: GlbProduct necesita referencias estables). */
const SIGN_SCREENS = Object.fromEntries(
  Object.entries(SHELF_THEMES).map(([key, theme]) => [
    key,
    { Sign: { texture: () => createVitrineSignTexture(theme), emissiveIntensity: 0.9, roughness: 0.35 } },
  ]),
)

export default function Vitrine({ position, rotationY, theme }) {
  return (
    <group position={position} rotation-y={rotationY}>
      <GlbProduct name="vitrine" screens={SIGN_SCREENS[theme]} materials={MATERIALS} fallback={<Shelf />}>
        <GlbProduct name={`stock-${theme}`} fallback={null} />
      </GlbProduct>
    </group>
  )
}

useGLTF.preload(modelUrl('vitrine'))
for (const theme of Object.keys(SHELF_THEMES)) useGLTF.preload(modelUrl(`stock-${theme}`))
