import { useGLTF } from '@react-three/drei'
import GlbProduct from '../../products/GlbProduct.jsx'
import { modelUrl } from '../../../utils/assets.js'
import { createGlassMaterial } from '../../../utils/glassMaterial.js'
import { createVitrineSignTexture } from '../../../utils/proceduralTextures.js'
import { SHELF_THEMES } from '../../../data/storeLayout.js'
import Shelf from './Shelf.jsx'

/**
 * Vitrina de pared con puertas corredizas de vidrio (hito M3, blender/vitrine.py).
 * Los productos quedan dentro, sin poder manipularse, como en una tienda real.
 *
 * - Vidrio: material transparente compartido con la puerta (utils/glassMaterial.js).
 * - Letrero: textura procedural con la categoría de cada vitrina.
 * - Contenido (M4, blender/stock.py): productos de catálogo y cajas con marcas
 *   ficticias, unidos por material en un GLB por tema (stock-<tema>.glb). Se
 *   carga solo cuando la vitrina ya está (children de GlbProduct). No proyecta
 *   sombra (H11): el mueble ya lo sombrea y la oclusión viene horneada; así el
 *   pase de sombras dibuja 84 000 triángulos y 21 draw calls menos por fotograma.
 * - El mueble tampoco proyecta sombra: va contra la pared y la luz direccional
 *   entra por la derecha y por delante (el edificio no proyecta sombras), así que
 *   la de la vitrina de audio caía en el suelo de la sala (ver Lights.jsx).
 * - Respaldo: la estantería procedural de los Sprint 1-2 (Shelf.jsx).
 */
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
      <GlbProduct
        name="vitrine"
        screens={SIGN_SCREENS[theme]}
        materials={MATERIALS}
        castShadow={false}
        fallback={<Shelf castShadow={false} />}
      >
        <GlbProduct name={`stock-${theme}`} fallback={null} castShadow={false} />
      </GlbProduct>
    </group>
  )
}

useGLTF.preload(modelUrl('vitrine'))
// El contenido (stock-<tema>) se precarga al final, desde la bienvenida (H11, preloads.js).
