import { RoundedBox } from '@react-three/drei'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'
import { createWatchFaceTexture } from '../../../utils/proceduralTextures.js'

/**
 * Reloj inteligente exhibido de pie sobre un cojín.
 * Materiales: caja de aluminio pulido (metálico, baja rugosidad),
 * correa de silicona (mate, color) y esfera con textura emisiva.
 * Escala de exhibición aumentada (~3×) para que se aprecie a distancia.
 */
const CASE = { w: 0.15, h: 0.18, d: 0.045 }
const STRAP = { w: 0.12, length: 0.17, d: 0.018 }
const PILLOW = { w: 0.24, h: 0.06, d: 0.16 }
const TILT = -0.12

export default function SmartwatchProcedural() {
  const faceMap = useDisposableTexture(createWatchFaceTexture)
  const caseY = PILLOW.h + STRAP.length + CASE.h / 2 - 0.01

  return (
    <group>
      {/* Cojín de exhibición */}
      <RoundedBox args={[PILLOW.w, PILLOW.h, PILLOW.d]} radius={0.02} position-y={PILLOW.h / 2} castShadow receiveShadow>
        <meshStandardMaterial color="#e9ecf1" roughness={0.9} />
      </RoundedBox>

      <group position-y={caseY} rotation-x={TILT}>
        {/* Caja */}
        <RoundedBox args={[CASE.w, CASE.h, CASE.d]} radius={0.03} smoothness={4} castShadow>
          <meshStandardMaterial color="#d9dce1" metalness={1} roughness={0.18} />
        </RoundedBox>

        {/* Esfera */}
        <mesh position-z={CASE.d / 2 + 0.001}>
          <planeGeometry args={[CASE.w * 0.82, CASE.h * 0.82]} />
          <meshStandardMaterial
            map={faceMap}
            emissiveMap={faceMap}
            emissive="#ffffff"
            emissiveIntensity={0.9}
            roughness={0.05}
          />
        </mesh>

        {/* Corona */}
        <mesh position={[CASE.w / 2 + 0.008, 0.03, 0]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.018, 20]} />
          <meshStandardMaterial color="#ff7a45" metalness={0.6} roughness={0.3} />
        </mesh>

        {/* Correas superior e inferior */}
        {[1, -1].map((side) => (
          <RoundedBox
            key={side}
            args={[STRAP.w, STRAP.length, STRAP.d]}
            radius={0.008}
            position={[0, side * (CASE.h / 2 + STRAP.length / 2 - 0.02), -0.004]}
            castShadow
          >
            <meshStandardMaterial color="#ff7a45" roughness={0.85} metalness={0} />
          </RoundedBox>
        ))}
      </group>
    </group>
  )
}
