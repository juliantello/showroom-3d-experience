import { PEDESTAL } from '../../config/sceneConfig.js'

/**
 * Exhibidor cilíndrico con un anillo emisivo en el borde superior.
 */
export default function Pedestal() {
  const { radius, height } = PEDESTAL

  return (
    <group>
      <mesh position-y={height / 2} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.05, height, 48]} />
        <meshStandardMaterial color="#f2f4f7" roughness={0.25} metalness={0.05} />
      </mesh>

      <mesh position-y={height} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius, 0.012, 12, 64]} />
        <meshStandardMaterial color="#4fd1ff" emissive="#4fd1ff" emissiveIntensity={1.5} toneMapped={false} />
      </mesh>
    </group>
  )
}
