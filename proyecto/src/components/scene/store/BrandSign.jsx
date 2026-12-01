import { APP_INFO } from '../../../data/appInfo.js'
import { BRAND_SIGN } from '../../../data/storeLayout.js'
import { createBrandSignTexture } from '../../../utils/proceduralTextures.js'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'

const SIGN_TEXT = { title: 'Showroom 3D', subtitle: 'Tech Experience' }
const makeSignTexture = () => createBrandSignTexture(SIGN_TEXT)

/**
 * Letrero luminoso de la tienda. Por defecto, en la pared del fondo (BRAND_SIGN);
 * position / width / height permiten reutilizarlo en la fachada.
 * Panel oscuro de soporte + texto con MeshBasicMaterial (no le afecta la
 * iluminación, por eso parece emitir luz) y toneMapped=false para un blanco intenso.
 */
export default function BrandSign({
  position = BRAND_SIGN.position,
  width = BRAND_SIGN.width,
  height = BRAND_SIGN.height,
}) {
  const texture = useDisposableTexture(makeSignTexture)

  return (
    <group position={position} name={`Letrero ${APP_INFO.title}`}>
      <mesh position-z={0.01}>
        <boxGeometry args={[width + 0.3, height + 0.2, 0.04]} />
        <meshStandardMaterial color="#10141c" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position-z={0.035}>
        <planeGeometry args={[width, height * 0.92]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}
