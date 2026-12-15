import { EXTERIOR } from '../../config/sceneConfig.js'
import { SIDEWALK } from '../../data/buildingLayout.js'

/**
 * Suelo exterior de primitivas (Sprint 3, H2): asfalto de 60 m y acera frente a
 * la fachada. Desde el M6 es el respaldo de exterior.glb (Exterior.jsx).
 * El suelo queda 1 cm por debajo del piso interior para evitar z-fighting
 * donde se superponen.
 */
export default function ProceduralExterior() {
  return (
    <group name="Exterior (procedural)">
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
        <planeGeometry args={[EXTERIOR.groundSize, EXTERIOR.groundSize]} />
        <meshStandardMaterial color="#1d2128" roughness={0.95} metalness={0} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={SIDEWALK.position} receiveShadow>
        <planeGeometry args={SIDEWALK.size} />
        <meshStandardMaterial color="#7d828b" roughness={0.9} metalness={0} />
      </mesh>
    </group>
  )
}
