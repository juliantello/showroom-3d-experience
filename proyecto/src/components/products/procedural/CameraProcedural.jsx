import { RoundedBox } from '@react-three/drei'

/**
 * Cámara fotográfica sin espejo con el objetivo hacia el frente (+Z).
 * Materiales: cuerpo con recubrimiento de goma (negro, muy rugoso),
 * placa superior y anillos metálicos, y lente de vidrio
 * (MeshPhysicalMaterial con clearcoat y reflejo del entorno).
 */
const BODY = { w: 0.42, h: 0.26, d: 0.13 }
const LENS = { radius: 0.085, length: 0.17 }

export default function CameraProcedural() {
  const lensZ = BODY.d / 2

  return (
    <group position-y={BODY.h / 2}>
      {/* Cuerpo */}
      <RoundedBox args={[BODY.w, BODY.h, BODY.d]} radius={0.025} smoothness={4} castShadow receiveShadow>
        <RubberMaterial />
      </RoundedBox>

      {/* Empuñadura */}
      <RoundedBox args={[0.1, BODY.h * 0.95, 0.06]} radius={0.025} position={[-BODY.w / 2 + 0.06, 0, lensZ + 0.02]} castShadow>
        <RubberMaterial />
      </RoundedBox>

      {/* Placa superior metálica y visor */}
      <mesh position-y={BODY.h / 2 - 0.01} castShadow>
        <boxGeometry args={[BODY.w * 0.92, 0.025, BODY.d * 0.95]} />
        <MetalMaterial />
      </mesh>
      <RoundedBox args={[0.13, 0.07, 0.11]} radius={0.015} position={[0.03, BODY.h / 2 + 0.03, -0.005]} castShadow>
        <RubberMaterial />
      </RoundedBox>

      {/* Disparador y dial de modos */}
      <mesh position={[-BODY.w / 2 + 0.06, BODY.h / 2 + 0.012, 0.02]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 0.02, 20]} />
        <MetalMaterial />
      </mesh>
      <mesh position={[0.15, BODY.h / 2 + 0.014, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.025, 24]} />
        <meshStandardMaterial color="#2a2d33" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* Objetivo: montura, barril con anillos y vidrio frontal */}
      <group position={[0.03, -0.01, lensZ]} rotation-x={Math.PI / 2}>
        <mesh position-y={0.01} castShadow>
          <cylinderGeometry args={[LENS.radius * 1.08, LENS.radius * 1.08, 0.02, 40]} />
          <MetalMaterial />
        </mesh>
        <mesh position-y={LENS.length / 2 + 0.02} castShadow>
          <cylinderGeometry args={[LENS.radius, LENS.radius, LENS.length, 40]} />
          <meshStandardMaterial color="#141518" roughness={0.6} metalness={0.2} />
        </mesh>
        {/* Anillos de agarre: el toro se crea en el plano XY, se gira para rodear el eje Y del objetivo */}
        {[0.06, 0.1, 0.14].map((y) => (
          <mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
            <torusGeometry args={[LENS.radius, 0.006, 8, 40]} />
            <meshStandardMaterial color="#2c2f35" roughness={0.9} />
          </mesh>
        ))}
        <mesh position-y={LENS.length + 0.02} rotation-x={Math.PI / 2}>
          <torusGeometry args={[LENS.radius * 0.95, 0.009, 10, 40]} />
          <MetalMaterial />
        </mesh>
        {/* Vidrio frontal: azul profundo con clearcoat e iridiscencia (reflejos del entorno) */}
        <mesh position-y={LENS.length + 0.021} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[LENS.radius * 0.9, 40]} />
          <meshPhysicalMaterial
            color="#2a5d8f"
            metalness={0.5}
            roughness={0.05}
            clearcoat={1}
            clearcoatRoughness={0}
            iridescence={1}
            iridescenceIOR={1.6}
          />
        </mesh>
        <mesh position-y={LENS.length + 0.022} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[LENS.radius * 0.35, LENS.radius * 0.42, 40]} />
          <meshStandardMaterial color="#9fc4ff" metalness={0.8} roughness={0.1} />
        </mesh>
      </group>
    </group>
  )
}

function RubberMaterial() {
  return <meshStandardMaterial color="#1a1b1f" roughness={0.88} metalness={0} />
}

function MetalMaterial() {
  return <meshStandardMaterial color="#b8bec7" metalness={1} roughness={0.28} />
}
