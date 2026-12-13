import { useGLTF } from '@react-three/drei'
import { AD_SCREENS, AD_SCREEN_SIZE } from '../../../data/storeLayout.js'
import { findProductById } from '../../../data/products.js'
import { modelUrl } from '../../../utils/assets.js'
import { createAdTexture } from '../../../utils/proceduralTextures.js'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'
import GlbProduct from '../../products/GlbProduct.jsx'

const BRAND = 'SHOWROOM 3D · Tech Experience'

const makeAdTexture = (screen) => {
  const product = findProductById(screen.productId)
  return createAdTexture({
    type: product?.type,
    title: product?.name ?? '',
    tagline: screen.tagline,
    colors: screen.colors,
    brand: BRAND,
  })
}

/** Anuncio de cada pantalla sobre el material "Screen" de tv.glb (constantes por id). */
const TV_SCREENS = Object.fromEntries(
  AD_SCREENS.map((screen) => [
    screen.id,
    { Screen: { texture: () => makeAdTexture(screen), emissiveIntensity: 1, roughness: 0.2 } },
  ]),
)

/**
 * Pantalla publicitaria de pared. screen.position es el centro de la caja
 * procedural, cuya cara trasera toca la pared.
 *
 * Desde el H7 es un televisor modelado en Blender (tv.glb: marco fino, carcasa,
 * soporte y LED de encendido; origen en el borde inferior de la imagen, sobre
 * la pared); el anuncio sigue siendo la textura procedural. Respaldo: la
 * versión de los Sprint 1-2 (caja metálica + imagen con MeshBasicMaterial).
 */
export default function AdScreen({ screen }) {
  const { height, depth } = AD_SCREEN_SIZE
  return (
    <group position={screen.position} rotation-y={screen.rotationY}>
      <group position={[0, -height / 2, -depth / 2]}>
        <GlbProduct
          name="tv"
          screens={TV_SCREENS[screen.id]}
          fallback={
            <group position={[0, height / 2, depth / 2]}>
              <ProceduralScreen screen={screen} />
            </group>
          }
        />
      </group>
    </group>
  )
}

function ProceduralScreen({ screen }) {
  const texture = useDisposableTexture(makeAdTexture, screen)
  const { width, height, bezel, depth } = AD_SCREEN_SIZE
  return (
    <>
      <mesh castShadow>
        <boxGeometry args={[width + bezel * 2, height + bezel * 2, depth]} />
        <meshStandardMaterial color="#14171d" roughness={0.35} metalness={0.7} />
      </mesh>
      <mesh position-z={depth / 2 + 0.001}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </>
  )
}

useGLTF.preload(modelUrl('tv'))
