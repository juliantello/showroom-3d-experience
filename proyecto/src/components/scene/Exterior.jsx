import { useCallback } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EXTERIOR_MODEL } from '../../config/sceneConfig.js'
import { EXTERIOR_SIGN } from '../../data/buildingLayout.js'
import { modelUrl } from '../../utils/assets.js'
import { applyAnisotropy } from '../../utils/textureFiltering.js'
import { tuneFoliage } from '../../utils/foliageMaterial.js'
import GlbProduct from '../products/GlbProduct.jsx'
import BrandSign from './store/BrandSign.jsx'
import ProceduralExterior from './ProceduralExterior.jsx'

/**
 * Exterior del local (M6): exterior.glb, modelado en Blender (blender/exterior.py).
 * Plaza de losetas (exactamente PLAZA), franja con bolardos, baranda y farolas,
 * bordillos, calzada con paso de cebra, jardineras con setos y árboles en los
 * límites laterales y terreno alrededor. Hace visibles los límites invisibles
 * de la plaza (PLAZA_BOUNDARIES, solo física): el avatar se detiene en la cara
 * de las jardineras y ante la baranda. Lo comprueba tests/models.test.js.
 *
 * - LampLight: emisivo sin mapeo de tonos (la luminaria se ve encendida). Sin
 *   luces reales: añadir luces recompila todos los shaders de la escena.
 * - Losetas y asfalto: filtrado anisótropo (se ven muy de canto).
 * - Losetas oscurecidas con EXTERIOR_MODEL.paversTint: con la luz de la web la
 *   plaza se veía mucho más clara que en los renders de Blender.
 * - Hojas de setos y árboles: tarjetas con recorte de alfa (utils/foliageMaterial.js).
 * - No proyecta sombras: la luz direccional cubre la sala, no la plaza.
 * El letrero de la fachada sigue aquí (sign.glb, también sin sombra).
 * Respaldo: ProceduralExterior.
 */
const MATERIALS = {
  LampLight: () =>
    new THREE.MeshStandardMaterial({
      name: 'LampLight',
      color: '#ffffff',
      emissive: EXTERIOR_MODEL.lampColor,
      emissiveIntensity: EXTERIOR_MODEL.lampIntensity,
      toneMapped: false,
    }),
}

export default function Exterior() {
  const gl = useThree((state) => state.gl)

  const handleLoad = useCallback(
    (model) => {
      const anisotropy = Math.min(EXTERIOR_MODEL.anisotropy, gl.capabilities.getMaxAnisotropy())
      applyAnisotropy(model, EXTERIOR_MODEL.anisotropic, anisotropy)
      // setScalar (no multiplicar): el material está en la caché de useGLTF y se
      // vuelve a pasar por aquí en cada montaje.
      model.traverse((object) => {
        if (!object.isMesh) return
        if (object.material.name === 'Pavers') object.material.color.setScalar(EXTERIOR_MODEL.paversTint)
        if (object.material.name === 'Leaves') tuneFoliage(object.material, anisotropy)
      })
    },
    [gl],
  )

  return (
    <group name="Exterior">
      <GlbProduct
        name={EXTERIOR_MODEL.name}
        materials={MATERIALS}
        castShadow={false}
        onLoad={handleLoad}
        fallback={<ProceduralExterior />}
      />
      <BrandSign
        position={EXTERIOR_SIGN.position}
        width={EXTERIOR_SIGN.width}
        height={EXTERIOR_SIGN.height}
      />
    </group>
  )
}

useGLTF.preload(modelUrl(EXTERIOR_MODEL.name))
