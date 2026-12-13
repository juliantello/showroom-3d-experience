import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { createGlowTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import CameraProcedural from './procedural/CameraProcedural.jsx'
import { decoration, poseNode, restNode, useProductReaction } from './useProductReaction.js'

/**
 * Cámara sin espejo modelada en Blender (blender/camera.py): cuero texturizado,
 * placa superior metálica, diales moleteados y objetivo con anillos estriados.
 * Un solo nodo (Camera), con el origen en el centro de la base y el frente hacia +Z.
 *
 * Reacción (H9): un pequeño cabeceo (el "clic") y el destello del flash en la
 * esquina superior delantera, con brillo en el cristal del objetivo.
 * El destello es un sprite con mezcla aditiva y no una luz: añadir o quitar
 * una luz obliga a Three.js a recompilar los shaders de todos los materiales,
 * lo que provocaría un tirón justo en el momento del flash.
 */
const FLASH_POSITION = [-0.13, 0.3, 0.075] // esquina superior izquierda del frente del cuerpo
const FLASH_SIZE = { rest: 0.2, peak: 0.55 }
const RECOIL_ANGLE = 0.05 // rad: la parte superior cabecea hacia delante
const LENS_GLOW = 2.5
const PITCH_AXIS = new THREE.Vector3(1, 0, 0)

function setupCamera(model) {
  const camera = restNode(model, 'Camera')
  const texture = createGlowTexture()
  const flashMaterial = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const flash = decoration(new THREE.Sprite(flashMaterial))
  flash.position.set(...FLASH_POSITION)
  ;(camera?.node ?? model).add(flash)

  // Cristal del objetivo: copia propia del material (el del GLB está en la caché de useGLTF).
  const lenses = []
  model.traverse((object) => {
    if (!object.isMesh || object.material.name !== 'LensGlass') return
    const original = object.material
    object.material = original.clone()
    object.material.emissive = new THREE.Color('#dff1ff')
    object.material.emissiveIntensity = 0
    lenses.push({ mesh: object, original })
  })

  const rotation = new THREE.Quaternion()
  const still = new THREE.Vector3()
  return {
    apply({ recoil, flash: intensity }) {
      if (camera) poseNode(camera, rotation.setFromAxisAngle(PITCH_AXIS, RECOIL_ANGLE * recoil), still)
      flash.visible = intensity > 0.001
      flashMaterial.opacity = intensity
      flash.scale.setScalar(FLASH_SIZE.rest + (FLASH_SIZE.peak - FLASH_SIZE.rest) * intensity)
      for (const { mesh } of lenses) mesh.material.emissiveIntensity = LENS_GLOW * intensity
    },
    dispose() {
      flash.removeFromParent()
      flashMaterial.dispose()
      texture.dispose()
      for (const { mesh, original } of lenses) {
        mesh.material.dispose()
        mesh.material = original
      }
    },
  }
}

export default function Camera({ reactionToken = 0 }) {
  const onLoad = useProductReaction('camera', reactionToken, setupCamera)
  return <GlbProduct name="camera" fallback={<CameraProcedural />} onLoad={onLoad} />
}

useGLTF.preload(modelUrl('camera'))
