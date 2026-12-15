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
 * materials: { NombreDeMaterial: () => THREE.Material } (opcional, constante
 *   del módulo). Sustituye materiales del GLB por otros creados en la web, p. ej.
 *   el vidrio de las vitrinas (M3). Los materiales transparentes no proyectan sombra.
 * fallback: versión procedural de los Sprint 1-2, mientras carga o si falla.
 * children: se dibujan junto al modelo solo cuando el GLB ha cargado (no con el respaldo).
 * onLoad(model): recibe la copia de la escena ya montada (p. ej. para animar nodos).
 * castShadow: false para modelos cuya sombra no se ve (H11: el contenido de las
 *   vitrinas, que ya queda a la sombra del mueble y trae la oclusión horneada).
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
const NO_MATERIALS = {}

function GlbModel({ url, screens, materials, onLoad, castShadow }) {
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

  const customMaterials = useMemo(
    () => Object.fromEntries(Object.entries(materials).map(([name, create]) => [name, create()])),
    [materials],
  )
  useEffect(() => () => Object.values(customMaterials).forEach((material) => material.dispose()), [customMaterials])

  // Copia de la escena en caché: geometrías y texturas se comparten.
  const model = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((object) => {
      if (!object.isMesh) return
      const name = object.material.name
      object.material = screenMaterials[name] ?? customMaterials[name] ?? object.material
      object.castShadow = castShadow && !object.material.transparent
      object.receiveShadow = true
    })
    return root
  }, [scene, screenMaterials, customMaterials, castShadow])

  useEffect(() => {
    onLoad?.(model)
  }, [model, onLoad])

  return <primitive object={model} />
}

export default function GlbProduct({
  name,
  screens = NO_SCREENS,
  materials = NO_MATERIALS,
  fallback,
  onLoad,
  castShadow = true,
  children,
}) {
  const url = modelUrl(name)
  return (
    <ModelErrorBoundary name={`${name}.glb`} fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbModel url={url} screens={screens} materials={materials} onLoad={onLoad} castShadow={castShadow} />
        {children}
      </Suspense>
    </ModelErrorBoundary>
  )
}
