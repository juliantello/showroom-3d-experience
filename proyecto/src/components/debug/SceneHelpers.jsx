import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { INTERACTION } from '../../config/sceneConfig.js'
import { DOOR } from '../../data/buildingLayout.js'
import { getPedestal, PRODUCTS } from '../../data/products.js'
import { STATIC_COLLIDERS } from '../../physics/colliderLayout.js'
import { buildInteractionZones } from '../../utils/productProximity.js'
import { buildHelperShapes } from '../../utils/sceneHelpers.js'

const SHAPES = buildHelperShapes({
  colliders: STATIC_COLLIDERS,
  zones: buildInteractionZones(PRODUCTS, getPedestal, INTERACTION),
  doorZone: DOOR.zone,
})

// Ayudantes de depuración: nunca tapan ni reciben clics ni proyectan sombras.
const noRaycast = () => null

function Outline({ shape }) {
  const geometry = useMemo(() => {
    if (shape.kind === 'box') return new THREE.EdgesGeometry(new THREE.BoxGeometry(...shape.size))
    if (shape.kind === 'cylinder') {
      return new THREE.EdgesGeometry(new THREE.CylinderGeometry(shape.radius, shape.radius, shape.height, 24), 1)
    }
    const points = Array.from({ length: 64 }, (_, i) => {
      const angle = (i / 64) * Math.PI * 2
      return new THREE.Vector3(Math.cos(angle) * shape.radius, 0, Math.sin(angle) * shape.radius)
    })
    return new THREE.BufferGeometry().setFromPoints(points)
  }, [shape])
  useEffect(() => () => geometry.dispose(), [geometry])

  const Line = shape.kind === 'ring' ? 'lineLoop' : 'lineSegments'
  return (
    <Line
      geometry={geometry}
      position={shape.position}
      rotation-y={shape.rotationY ?? 0}
      raycast={noRaycast}
      renderOrder={10}
    >
      <lineBasicMaterial color={shape.color} transparent opacity={0.85} depthTest={false} toneMapped={false} />
    </Line>
  )
}

/**
 * Luces con sombra (Lights.jsx): DirectionalLightHelper / SpotLightHelper y CameraHelper de su cámara
 * de sombras, que muestra el volumen que cubre el mapa de sombras (SHADOW_EXTENT).
 */
function LightHelpers() {
  const scene = useThree((state) => state.scene)
  const helpers = useRef([])

  // En un efecto: durante el render la luz aún no está en la escena.
  useEffect(() => {
    const lights = []
    scene.traverse((object) => {
      if (object.isLight && object.castShadow) lights.push(object)
    })
    const created = lights.flatMap((light) => [
      light.isSpotLight
        ? new THREE.SpotLightHelper(light, '#ffd166')
        : new THREE.DirectionalLightHelper(light, 1, '#ffd166'),
      new THREE.CameraHelper(light.shadow.camera),
    ])
    created.forEach((helper) => {
      helper.raycast = noRaycast
      scene.add(helper)
    })
    helpers.current = created
    return () => {
      created.forEach((helper) => {
        scene.remove(helper)
        helper.dispose()
      })
      helpers.current = []
    }
  }, [scene])

  useFrame(() => helpers.current.forEach((helper) => helper.update()))
  return null
}

/**
 * Vista ?helpers (S4c): ayudantes de Three.js para entender la escena.
 * - AxesHelper (X rojo, Y verde, Z azul) en el origen y GridHelper de 60 m (1 m por celda).
 * - Colliders fijos de Rapier (celeste) y límites invisibles de la plaza (naranja),
 *   generados desde STATIC_COLLIDERS: los mismos datos que usa la física.
 * - Alcance de la tecla E de cada producto (verde) y sensor de la puerta (amarillo).
 * - Luz principal y cámara de su mapa de sombras.
 * Funciona en los dos modos y sin cargar Rapier (no depende de ?fisica).
 */
export default function SceneHelpers() {
  return (
    <group name="Ayudantes">
      <axesHelper args={[2]} position-y={0.02} raycast={noRaycast} />
      <gridHelper args={[60, 60, '#4fd1ff', '#2a3444']} position-y={0.006} raycast={noRaycast} />
      {SHAPES.map((shape) => (
        <Outline key={shape.id} shape={shape} />
      ))}
      <LightHelpers />
    </group>
  )
}
