/** Apariencia del aro emisivo según el estado de interacción. */
const RING_STYLES = {
  idle: { color: '#4fd1ff', intensity: 1.5 },
  hover: { color: '#4fd1ff', intensity: 4 },
  selected: { color: '#ffb547', intensity: 4 },
}

/**
 * Exhibidor cilíndrico con un aro emisivo en el borde superior.
 * - radius / height: dimensiones según el tipo de exhibidor (sceneConfig.PEDESTALS).
 * - highlight ('idle' | 'hover' | 'selected'): el aro se intensifica al pasar
 *   el puntero y cambia a ámbar al seleccionar; la cara superior se ilumina
 *   mientras el producto está seleccionado.
 */
export default function Pedestal({ radius, height, highlight = 'idle' }) {
  const ring = RING_STYLES[highlight]
  const isSelected = highlight === 'selected'

  return (
    <group>
      <mesh position-y={height / 2} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.05, height, 48]} />
        <meshStandardMaterial color="#f2f4f7" roughness={0.25} metalness={0.05} />
      </mesh>

      <mesh position-y={height} rotation-x={Math.PI / 2}>
        <torusGeometry args={[radius, isSelected ? 0.02 : 0.012, 12, 64]} />
        <meshStandardMaterial color={ring.color} emissive={ring.color} emissiveIntensity={ring.intensity} toneMapped={false} />
      </mesh>

      {/* Disco luminoso en la cara superior (solo seleccionado) */}
      <mesh position-y={height + 0.002} rotation-x={-Math.PI / 2} visible={isSelected}>
        <circleGeometry args={[radius * 0.96, 48]} />
        <meshStandardMaterial color="#ffb547" emissive="#ffb547" emissiveIntensity={0.35} transparent opacity={0.6} />
      </mesh>
    </group>
  )
}
