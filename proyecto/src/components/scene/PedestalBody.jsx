import { Suspense, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { PEDESTAL_MODEL } from '../../config/sceneConfig.js'
import { modelUrl } from '../../utils/assets.js'
import ModelErrorBoundary from '../products/ModelErrorBoundary.jsx'

/**
 * Cuerpo del exhibidor (M6): nodo de pedestals.glb (blender/pedestals.py) según
 * el tipo ('standard' | 'compact', PEDESTALS en sceneConfig.js). Zócalo con LED,
 * tambor de superficie sólida, banda de acero y tapa de cuarzo cuya cara superior
 * está a la altura exacta del exhibidor y su borde en el radio: ahí Pedestal.jsx
 * sigue dibujando el aro y el halo con shaders propios.
 *
 * Los dos nodos están en el origen del GLB; cada exhibidor clona el suyo
 * (geometría y materiales compartidos entre los seis). La franja LED usa un
 * material emisivo sin mapeo de tonos, compartido.
 * Respaldo (mientras carga o si falla): el cilindro de los Sprint 1-3.
 */
const ledMaterial = new THREE.MeshStandardMaterial({
  name: 'LedStrip',
  color: '#4fd1ff',
  emissive: '#4fd1ff',
  emissiveIntensity: PEDESTAL_MODEL.ledIntensity,
  toneMapped: false,
})

function PedestalModel({ kind }) {
  const { nodes } = useGLTF(modelUrl(PEDESTAL_MODEL.name))
  const nodeName = PEDESTAL_MODEL.nodes[kind] ?? PEDESTAL_MODEL.nodes.standard

  const model = useMemo(() => {
    const source = nodes[nodeName]
    if (!source) throw new Error(`pedestals.glb sin el nodo ${nodeName}`)
    const copy = source.clone(true)
    copy.position.set(0, 0, 0)
    copy.traverse((object) => {
      if (!object.isMesh) return
      if (object.material.name === 'LedStrip') object.material = ledMaterial
      object.castShadow = true
      object.receiveShadow = true
    })
    return copy
  }, [nodes, nodeName])

  return <primitive object={model} />
}

function CylinderPedestal({ radius, height }) {
  return (
    <mesh position-y={height / 2} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius * 1.05, height, 48]} />
      <meshStandardMaterial color="#f2f4f7" roughness={0.25} metalness={0.05} />
    </mesh>
  )
}

export default function PedestalBody({ kind = 'standard', radius, height }) {
  const fallback = <CylinderPedestal radius={radius} height={height} />
  return (
    <ModelErrorBoundary name={`${PEDESTAL_MODEL.name}.glb`} fallback={fallback}>
      <Suspense fallback={fallback}>
        <PedestalModel kind={kind} />
      </Suspense>
    </ModelErrorBoundary>
  )
}

useGLTF.preload(modelUrl(PEDESTAL_MODEL.name))
