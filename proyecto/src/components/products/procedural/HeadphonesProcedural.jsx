/**
 * Audífonos de diadema.
 * Material: plástico mate de color (alta rugosidad, sin metal)
 * + almohadillas de tela oscura + detalles metálicos en los brazos.
 */
const BAND_RADIUS = 0.3
const CUP = { radius: 0.13, depth: 0.08 }

export default function HeadphonesProcedural() {
  const cupY = CUP.radius + 0.02

  return (
    <group position-y={cupY}>
      {/* Diadema: medio toroide */}
      <mesh castShadow>
        <torusGeometry args={[BAND_RADIUS, 0.03, 16, 48, Math.PI]} />
        <PlasticMaterial />
      </mesh>

      {[-1, 1].map((side) => (
        <group key={side} position-x={side * BAND_RADIUS}>
          {/* Brazo metálico */}
          <mesh position-y={0.09}>
            <boxGeometry args={[0.02, 0.1, 0.04]} />
            <meshStandardMaterial color="#b8bec7" metalness={1} roughness={0.25} />
          </mesh>

          {/* Copa */}
          <mesh rotation-z={Math.PI / 2} castShadow receiveShadow>
            <cylinderGeometry args={[CUP.radius, CUP.radius, CUP.depth, 40]} />
            <PlasticMaterial />
          </mesh>

          {/* Almohadilla (hacia el interior) */}
          <mesh position-x={-side * (CUP.depth / 2 + 0.015)} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[CUP.radius * 0.95, CUP.radius * 0.95, 0.03, 40]} />
            <meshStandardMaterial color="#1b1d21" roughness={1} metalness={0} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function PlasticMaterial() {
  return <meshStandardMaterial color="#d6453d" roughness={0.75} metalness={0} />
}
