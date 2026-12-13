import { Suspense, useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useDisposableTexture } from '../../hooks/useDisposableTexture.js'
import { assetUrl, modelUrl } from '../../utils/assets.js'
import ModelErrorBoundary from './ModelErrorBoundary.jsx'

/**
 * Producto modelado en Blender (hitos M1-M2, ver proyecto/blender/).
 *
 * Los GLB traen geometría comprimida con Draco y materiales PBR con
 * texturas horneadas (oclusión ambiental, rugosidad y normales). El
 * decodificador de Draco se sirve desde public/draco/ (sin depender de
 * un CDN). Origen de cada modelo: centro de su base, frente hacia +Z.
 *
 * screens: { NombreDeMaterial: { texture, emissiveIntensity, roughness } }.
 *   Las pantallas conservan las texturas procedurales de la web
 *   (proceduralTextures.js): se sustituye el material del GLB con ese nombre.
 *   Debe ser una constante del módulo que lo usa (referencia estable).
 * fallback: versión procedural de los Sprint 1-2, mientras carga o si falla.
 */
useGLTF.setDecoderPath(assetUrl('draco/'))

// Las UV de glTF tienen el origen arriba a la izquierda (flipY = false).
function createScreenTextures(screens) {
  return Object.fromEntries(
    Object.entries(screens).map(([name, { texture }]) => {
      const map = texture()
      map.flipY = false
      return [name, map]
    }),
  )
}

const NO_SCREENS = {}

function GlbModel({ url, screens }) {
  const { scene } = useGLTF(url)
  const textures = useDisposableTexture(createScreenTextures, screens)

  const screenMaterials = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(screens).map(([name, { emissiveIntensity = 0.8, roughness = 0.1 }]) => [
          name,
          new THREE.MeshStandardMaterial({
            name,
            map: textures[name],
            emissiveMap: textures[name],
            emissive: '#ffffff',
            emissiveIntensity,
            roughness,
          }),
        ]),
      ),
    [screens, textures],
  )
  useEffect(() => () => Object.values(screenMaterials).forEach((material) => material.dispose()), [screenMaterials])

  // Copia de la escena en caché: geometrías y texturas se comparten.
  const model = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((object) => {
      if (!object.isMesh) return
      object.castShadow = true
      object.receiveShadow = true
      const screen = screenMaterials[object.material.name]
      if (screen) object.material = screen
    })
    return root
  }, [scene, screenMaterials])

  return <primitive object={model} />
}

export default function GlbProduct({ name, screens = NO_SCREENS, fallback }) {
  const url = modelUrl(name)
  return (
    <ModelErrorBoundary name={`${name}.glb`} fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbModel url={url} screens={screens} />
      </Suspense>
    </ModelErrorBoundary>
  )
}
