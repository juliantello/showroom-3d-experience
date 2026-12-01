import { AD_SCREEN_SIZE } from '../../../data/storeLayout.js'
import { findProductById } from '../../../data/products.js'
import { createAdTexture } from '../../../utils/proceduralTextures.js'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'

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

/**
 * Pantalla publicitaria de pared: marco metálico + imagen del anuncio.
 * La imagen usa MeshBasicMaterial porque una pantalla emite su propia luz.
 */
export default function AdScreen({ screen }) {
  const texture = useDisposableTexture(makeAdTexture, screen)
  const { width, height, bezel, depth } = AD_SCREEN_SIZE

  return (
    <group position={screen.position} rotation-y={screen.rotationY}>
      <mesh castShadow>
        <boxGeometry args={[width + bezel * 2, height + bezel * 2, depth]} />
        <meshStandardMaterial color="#14171d" roughness={0.35} metalness={0.7} />
      </mesh>
      <mesh position-z={depth / 2 + 0.001}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}
