import { RoundedBox } from '@react-three/drei'
import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'
import { createTabletScreenTexture } from '../../../utils/proceduralTextures.js'

/**
 * Tablet horizontal sobre un atril, con lápiz digital.
 * Materiales: cuerpo de aluminio satinado, marco frontal negro,
 * pantalla con textura emisiva (app de dibujo) y lápiz plástico blanco.
 */
const BODY = { w: 0.64, h: 0.45, d: 0.022 }
const TILT = -0.42 // inclinada hacia atrás, como en un atril

export default function TabletProcedural() {
  const screenMap = useDisposableTexture(createTabletScreenTexture)
  const centerY = Math.cos(TILT) * (BODY.h / 2) + 0.03

  return (
    <group>
      {/* Atril: base y apoyo trasero */}
      <mesh position={[0, 0.012, 0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.024, 0.26]} />
        <meshStandardMaterial color="#3a404c" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.15, -0.035]} rotation-x={TILT} castShadow>
        <boxGeometry args={[0.3, 0.28, 0.02]} />
        <meshStandardMaterial color="#3a404c" metalness={0.7} roughness={0.35} />
      </mesh>

      <group position={[0, centerY, 0]} rotation-x={TILT}>
        {/* Cuerpo */}
        <RoundedBox args={[BODY.w, BODY.h, BODY.d]} radius={0.01} smoothness={4} castShadow>
          <meshStandardMaterial color="#c9ccd2" metalness={0.85} roughness={0.38} />
        </RoundedBox>

        {/* Marco frontal */}
        <mesh position-z={BODY.d / 2 + 0.0005}>
          <planeGeometry args={[BODY.w * 0.97, BODY.h * 0.96]} />
          <meshStandardMaterial color="#0a0b0d" roughness={0.1} />
        </mesh>

        {/* Pantalla */}
        <mesh position-z={BODY.d / 2 + 0.001}>
          <planeGeometry args={[BODY.w * 0.9, BODY.h * 0.86]} />
          <meshStandardMaterial
            map={screenMap}
            emissiveMap={screenMap}
            emissive="#ffffff"
            emissiveIntensity={0.55}
            roughness={0.08}
          />
        </mesh>
      </group>

      {/* Lápiz digital apoyado delante */}
      <mesh position={[0.05, 0.035, 0.2]} rotation={[0, 0.25, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.36, 16]} />
        <meshStandardMaterial color="#f5f6f8" roughness={0.4} />
      </mesh>
    </group>
  )
}
