import { useCallback } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BUILDING_MODEL } from '../../config/sceneConfig.js'
import { createGlassMaterial } from '../../utils/glassMaterial.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from '../products/GlbProduct.jsx'
import ProceduralBuilding from './ProceduralBuilding.jsx'

/**
 * Edificio de la tienda (M5): building.glb, modelado en Blender (blender/building.py).
 * Paredes con zócalo y revestimiento exterior, fachada de vidrio a cada lado de
 * la puerta, techo con paneles LED, marquesina y piso de porcelanato con
 * texturas horneadas que se repiten. Respaldo: el edificio de primitivas de
 * los Sprint 1-3 (ProceduralBuilding).
 *
 * Sustituciones de materiales (constantes del módulo, como pide GlbProduct):
 * - Glass: el vidrio de la web con Fresnel (el mismo de vitrinas y puerta).
 * - LightPanel / LedStrip: emisivos sin mapeo de tonos, como los paneles anteriores.
 * Los colliders no cambian: salen de WALLS y ENTRANCE_FRAME (buildingLayout.js),
 * y tests/models.test.js comprueba que el modelo coincide con esos datos.
 * El edificio no proyecta sombras (como antes): la luz principal está dentro
 * de la sala y el techo oscurecería todo.
 */
const MATERIALS = {
  Glass: createGlassMaterial,
  LightPanel: () =>
    new THREE.MeshStandardMaterial({
      name: 'LightPanel',
      color: '#ffffff',
      emissive: BUILDING_MODEL.panelColor,
      emissiveIntensity: BUILDING_MODEL.panelIntensity,
      toneMapped: false,
    }),
  LedStrip: () =>
    new THREE.MeshStandardMaterial({
      name: 'LedStrip',
      color: '#4fd1ff',
      emissive: '#4fd1ff',
      emissiveIntensity: BUILDING_MODEL.ledIntensity,
      toneMapped: false,
    }),
}

export default function Room() {
  const gl = useThree((state) => state.gl)

  // El piso se ve muy de canto: con filtrado anisótropo las juntas no se emborronan a lo lejos.
  const handleLoad = useCallback(
    (model) => {
      const anisotropy = Math.min(BUILDING_MODEL.floorAnisotropy, gl.capabilities.getMaxAnisotropy())
      model.traverse((object) => {
        if (!object.isMesh || object.material.name !== 'Porcelain') return
        for (const texture of [object.material.map, object.material.roughnessMap, object.material.normalMap]) {
          if (texture && texture.anisotropy !== anisotropy) {
            texture.anisotropy = anisotropy
            texture.needsUpdate = true
          }
        }
      })
    },
    [gl],
  )

  return (
    <group name="Edificio">
      <GlbProduct
        name={BUILDING_MODEL.name}
        materials={MATERIALS}
        castShadow={false}
        onLoad={handleLoad}
        fallback={<ProceduralBuilding />}
      />
    </group>
  )
}

useGLTF.preload(modelUrl(BUILDING_MODEL.name))
