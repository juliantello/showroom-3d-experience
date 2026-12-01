import { COUNTER } from '../../../data/storeLayout.js'

/**
 * Mostrador de atención: cuerpo blanco brillante, cubierta oscura,
 * franja LED frontal y un pequeño monitor de caja.
 */
export default function Counter() {
  const { position, rotationY, size } = COUNTER
  const { width, height, depth } = size
  const TOP = 0.05

  return (
    <group position={position} rotation-y={rotationY}>
      {/* Cuerpo */}
      <mesh position-y={(height - TOP) / 2} castShadow receiveShadow>
        <boxGeometry args={[width, height - TOP, depth]} />
        <meshStandardMaterial color="#f2f4f7" roughness={0.25} metalness={0.05} />
      </mesh>

      {/* Cubierta con ligero voladizo */}
      <mesh position-y={height - TOP / 2} castShadow receiveShadow>
        <boxGeometry args={[width + 0.1, TOP, depth + 0.1]} />
        <meshStandardMaterial color="#1c2129" roughness={0.3} metalness={0.4} />
      </mesh>

      {/* Franja LED frontal */}
      <mesh position={[0, 0.25, depth / 2 + 0.006]}>
        <boxGeometry args={[width * 0.9, 0.03, 0.01]} />
        <meshStandardMaterial color="#4fd1ff" emissive="#4fd1ff" emissiveIntensity={2} toneMapped={false} />
      </mesh>

      {/* Monitor de caja */}
      <group position={[width * 0.3, height, -0.1]} rotation-y={Math.PI + 0.3}>
        <mesh position-y={0.12} castShadow>
          <boxGeometry args={[0.04, 0.24, 0.04]} />
          <meshStandardMaterial color="#8a9099" metalness={0.9} roughness={0.3} />
        </mesh>
        <mesh position-y={0.3} castShadow>
          <boxGeometry args={[0.45, 0.28, 0.03]} />
          <meshStandardMaterial color="#14171d" roughness={0.3} metalness={0.5} />
        </mesh>
      </group>
    </group>
  )
}
