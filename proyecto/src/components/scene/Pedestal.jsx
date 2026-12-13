import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import ringVertex from '../../shaders/ring.vert.glsl?raw'
import ringFragment from '../../shaders/ring.frag.glsl?raw'
import auraVertex from '../../shaders/aura.vert.glsl?raw'
import auraFragment from '../../shaders/aura.frag.glsl?raw'
import { approach, AURA_VISIBLE_THRESHOLD, RING_STATES } from '../../utils/shaderUniforms.js'

/** Alto del halo de proximidad sobre la cara superior del exhibidor (m). */
const AURA_HEIGHT = 0.85
/** Rapidez (1/s) con que el aro y el halo pasan de un estado a otro. */
const BLEND_RATE = 8
const noRaycast = () => null

/**
 * Exhibidor cilíndrico con un aro luminoso en el borde superior.
 * - radius / height: dimensiones según el tipo de exhibidor (sceneConfig.PEDESTALS).
 * - highlight ('idle' | 'hover' | 'nearby' | 'selected', utils/shaderUniforms.js):
 *   el aro se intensifica con el puntero encima o con el producto al alcance del
 *   avatar, y cambia a ámbar al seleccionar; la cara superior se ilumina mientras
 *   el producto está seleccionado.
 *
 * Shaders propios (Sprint 4, src/shaders/):
 * - Aro: ShaderMaterial con ring.vert/frag.glsl. En reposo se ve como el aro de los
 *   Sprint 1-3; al alcance «respira» y lo recorre un destello (uPulse, uTime).
 * - Halo: cilindro abierto con aura.vert/frag.glsl y mezcla aditiva alrededor del
 *   producto, con una línea de escaneo que sube. Refuerza el aviso de proximidad
 *   (HU23). Solo se dibuja mientras tiene fuerza; no intercepta los clics.
 * Los uniforms se acercan a su objetivo con un suavizado exponencial: sin saltos.
 */
export default function Pedestal({ radius, height, highlight = 'idle' }) {
  const target = RING_STATES[highlight] ?? RING_STATES.idle
  const isSelected = highlight === 'selected'
  const aura = useRef(null)
  const color = useRef(new THREE.Color(target.color))
  const targetColor = useMemo(() => new THREE.Color(target.color), [target.color])

  const ringMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: 'PedestalRing',
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        uniforms: {
          uColor: { value: color.current },
          uIntensity: { value: RING_STATES.idle.intensity },
          uPulse: { value: 0 },
          uTime: { value: 0 },
        },
        toneMapped: false,
      }),
    [],
  )

  const auraMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: 'PedestalAura',
        vertexShader: auraVertex,
        fragmentShader: auraFragment,
        uniforms: {
          uColor: { value: color.current },
          uStrength: { value: 0 },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  )

  useEffect(
    () => () => {
      ringMaterial.dispose()
      auraMaterial.dispose()
    },
    [ringMaterial, auraMaterial],
  )

  useFrame(({ clock }, delta) => {
    const ring = ringMaterial.uniforms
    const halo = auraMaterial.uniforms
    const time = clock.elapsedTime
    ring.uTime.value = time
    halo.uTime.value = time
    ring.uIntensity.value = approach(ring.uIntensity.value, target.intensity, BLEND_RATE, delta)
    ring.uPulse.value = approach(ring.uPulse.value, target.pulse, BLEND_RATE, delta)
    halo.uStrength.value = approach(halo.uStrength.value, target.aura, BLEND_RATE, delta)
    color.current.lerp(targetColor, 1 - Math.exp(-BLEND_RATE * delta))
    if (aura.current) aura.current.visible = halo.uStrength.value > AURA_VISIBLE_THRESHOLD
  })

  return (
    <group>
      <mesh position-y={height / 2} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.05, height, 48]} />
        <meshStandardMaterial color="#f2f4f7" roughness={0.25} metalness={0.05} />
      </mesh>

      <mesh position-y={height} rotation-x={Math.PI / 2} material={ringMaterial}>
        <torusGeometry args={[radius, isSelected ? 0.02 : 0.012, 12, 64]} />
      </mesh>

      {/* Halo de proximidad (shader propio, mezcla aditiva) */}
      <mesh
        ref={aura}
        position-y={height + AURA_HEIGHT / 2}
        material={auraMaterial}
        visible={false}
        raycast={noRaycast}
        renderOrder={2}
      >
        <cylinderGeometry args={[radius * 0.98, radius * 0.98, AURA_HEIGHT, 48, 1, true]} />
      </mesh>

      {/* Disco luminoso en la cara superior (solo seleccionado) */}
      <mesh position-y={height + 0.002} rotation-x={-Math.PI / 2} visible={isSelected}>
        <circleGeometry args={[radius * 0.96, 48]} />
        <meshStandardMaterial color="#ffb547" emissive="#ffb547" emissiveIntensity={0.35} transparent opacity={0.6} />
      </mesh>
    </group>
  )
}
