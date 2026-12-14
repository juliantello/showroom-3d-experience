import { useGLTF } from '@react-three/drei'
import { APP_INFO } from '../../../data/appInfo.js'
import { BRAND_SIGN } from '../../../data/storeLayout.js'
import { modelUrl } from '../../../utils/assets.js'
import { createBrandSignTexture } from '../../../utils/proceduralTextures.js'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'
import GlbProduct from '../../products/GlbProduct.jsx'

const SIGN_TEXT = { title: 'Showroom 3D', subtitle: 'Tech Experience' }
const makeSignTexture = () => createBrandSignTexture(SIGN_TEXT)

/** Medidas de la placa de sign.glb (blender/sign.py); origen en su borde inferior. */
const SIGN_MODEL = { width: 4.7, height: 1.15 }
const PLATE_MARGIN = { x: 0.3, y: 0.2 } // la placa procedural sobresale del texto
const PLATE_BACK = -0.01 // cara trasera de la placa respecto a `position`

/**
 * Letrero luminoso de la tienda. Por defecto, en la pared del fondo (BRAND_SIGN);
 * position (centro) / width / height permiten reutilizarlo en la fachada.
 *
 * Desde el H7 es un modelo de Blender (sign.glb: placa, letras con canto y cara
 * emisiva, línea LED), escalado para que la placa mida lo mismo que la
 * procedural (width + 0.3). Respaldo: la versión de los Sprint 1-2, un panel
 * oscuro y el texto con MeshBasicMaterial (no le afecta la iluminación).
 * Sin sombra por defecto: va pegado a una pared (o a la fachada) y la luz
 * direccional atraviesa el edificio, que no proyecta sombras (ver Lights.jsx).
 */
export default function BrandSign({
  position = BRAND_SIGN.position,
  width = BRAND_SIGN.width,
  height = BRAND_SIGN.height,
  castShadow = false,
}) {
  const scale = (width + PLATE_MARGIN.x) / SIGN_MODEL.width
  return (
    <group position={position} name={`Letrero ${APP_INFO.title}`}>
      <group position={[0, (-SIGN_MODEL.height * scale) / 2, PLATE_BACK]} scale={scale}>
        <GlbProduct
          name="sign"
          castShadow={castShadow}
          fallback={
            // Deshace la transformación del modelo: el respaldo se dibuja centrado.
            <group position={[0, SIGN_MODEL.height / 2, -PLATE_BACK / scale]} scale={1 / scale}>
              <ProceduralSign width={width} height={height} />
            </group>
          }
        />
      </group>
    </group>
  )
}

function ProceduralSign({ width, height }) {
  const texture = useDisposableTexture(makeSignTexture)
  return (
    <>
      <mesh position-z={0.01}>
        <boxGeometry args={[width + PLATE_MARGIN.x, height + PLATE_MARGIN.y, 0.04]} />
        <meshStandardMaterial color="#10141c" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position-z={0.035}>
        <planeGeometry args={[width, height * 0.92]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </>
  )
}

useGLTF.preload(modelUrl('sign'))
