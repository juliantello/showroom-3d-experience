import { RoundedBox } from '@react-three/drei'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'
import { createPhoneScreenTexture } from '../../../utils/proceduralTextures.js'

/**
 * Teléfono inteligente sobre un soporte translúcido.
 * Material: vidrio negro brillante (MeshPhysicalMaterial con clearcoat),
 * pantalla con textura emisiva y módulo de cámara metálico.
 */
const BODY = { w: 0.32, h: 0.64, d: 0.035 }
const STAND_HEIGHT = 0.06
const TILT = -0.18

export default function PhoneProcedural() {
  const screenMap = useDisposableTexture(createPhoneScreenTexture)

  return (
    <group>
      {/* Soporte acrílico */}
      <mesh position-y={STAND_HEIGHT / 2} castShadow receiveShadow>
        <boxGeometry args={[0.4, STAND_HEIGHT, 0.22]} />
        <meshStandardMaterial color="#cfe9ff" transparent opacity={0.35} roughness={0.1} />
      </mesh>

      <group position-y={STAND_HEIGHT + BODY.h / 2} rotation-x={TILT}>
        {/* Cuerpo */}
        <RoundedBox args={[BODY.w, BODY.h, BODY.d]} radius={0.015} smoothness={4} castShadow>
          <meshPhysicalMaterial color="#0d0f12" metalness={0.3} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
        </RoundedBox>

        {/* Pantalla (frontal) */}
        <mesh position-z={BODY.d / 2 + 0.001}>
          <planeGeometry args={[BODY.w * 0.9, BODY.h * 0.93]} />
          <meshStandardMaterial
            map={screenMap}
            emissiveMap={screenMap}
            emissive="#ffffff"
            emissiveIntensity={0.8}
            roughness={0.05}
          />
        </mesh>

        {/* Módulo de cámara (trasero) */}
        <mesh position={[-0.08, 0.22, -BODY.d / 2 - 0.006]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.04, 0.04, 0.012, 32]} />
          <meshStandardMaterial color="#8a9099" metalness={1} roughness={0.2} />
        </mesh>
      </group>
    </group>
  )
}
