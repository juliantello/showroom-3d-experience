import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import GlbProduct from '../../products/GlbProduct.jsx'
import { modelUrl } from '../../../utils/assets.js'
import { createVitrineSignTexture } from '../../../utils/proceduralTextures.js'
import { SHELF_THEMES, VITRINE_INTERIOR } from '../../../data/storeLayout.js'
import Shelf from './Shelf.jsx'

/**
 * Vitrina de pared con puertas corredizas de vidrio (hito M3, blender/vitrine.py).
 * Los productos quedan dentro, sin poder manipularse, como en una tienda real.
 *
 * - Vidrio: material transparente con reflejos del mapa de entorno
 *   (Environment de Lights.jsx). Es más barato que la transmisión física,
 *   que obligaría a dibujar la escena una vez más en cada cuadro.
 * - Letrero: textura procedural con la categoría de cada vitrina.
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
        <PlaceholderStock />
      </GlbProduct>
    </group>
  )
}

/** Cajas provisionales: el M4 las sustituye por los productos de catálogo. */
const BOX_STYLES = [
  { color: '#f5f6f8', size: [0.34, 0.24, 0.26] },
  { color: '#1e6fd9', size: [0.26, 0.3, 0.22] },
  { color: '#1b1d21', size: [0.38, 0.18, 0.28] },
  { color: '#d6453d', size: [0.24, 0.26, 0.2] },
  { color: '#7b3fe4', size: [0.3, 0.22, 0.24] },
]
const BOXES_PER_LEVEL = 4

function PlaceholderStock() {
  const { levels, halfWidth, back, front } = VITRINE_INTERIOR
  const slot = (2 * halfWidth) / BOXES_PER_LEVEL
  const z = (back + front) / 2

  return levels.flatMap((y, level) =>
    Array.from({ length: BOXES_PER_LEVEL }, (_, i) => {
      const style = BOX_STYLES[(i + level * 2) % BOX_STYLES.length]
      const [w, h, d] = style.size
      return (
        <mesh
          key={`${level}-${i}`}
          position={[-halfWidth + slot * (i + 0.5), y + h / 2, z]}
          rotation-y={((i + level) % 3 - 1) * 0.08}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={style.color} roughness={0.55} />
        </mesh>
      )
    }),
  )
}

useGLTF.preload(modelUrl('vitrine'))
