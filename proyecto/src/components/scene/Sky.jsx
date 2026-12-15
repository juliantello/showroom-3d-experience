import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import skyVertex from '../../shaders/sky.vert.glsl?raw'
import skyFragment from '../../shaders/sky.frag.glsl?raw'
import { DEFAULT_LIGHTING, LIGHT_POSITIONS, LIGHTING_PRESETS } from '../../config/sceneConfig.js'

const noRaycast = () => null

/**
 * Cielo con degradado (shader propio, src/shaders/sky.*.glsl) de los ambientes que lo
 * definen: atardecer con sol en Día y azul noche, sin disco, en Noche. El disco solar está en la misma dirección que la luz del sol
 * (LIGHT_POSITIONS.sun). Sin cielo se ve el fondo oscuro del Canvas.
 */
export default function Sky({ preset = DEFAULT_LIGHTING }) {
  const sky = (LIGHTING_PRESETS[preset] ?? LIGHTING_PRESETS[DEFAULT_LIGHTING]).sky

  const material = useMemo(
    () =>
      sky &&
      new THREE.ShaderMaterial({
        name: 'Sky',
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: {
          uZenith: { value: new THREE.Color(sky.zenith) },
          uHorizon: { value: new THREE.Color(sky.horizon) },
          uGlow: { value: new THREE.Color(sky.glow) },
          uDisc: { value: new THREE.Color(sky.disc) },
          uSun: { value: new THREE.Vector3(...LIGHT_POSITIONS.sun).normalize() },
        },
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
      }),
    [sky],
  )
  useEffect(() => () => material?.dispose(), [material])

  if (!material) return null
  return (
    <mesh name="Cielo" material={material} raycast={noRaycast} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  )
}
