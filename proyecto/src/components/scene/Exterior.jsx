import { EXTERIOR } from '../../config/sceneConfig.js'
import { CANOPY, ENTRANCE_FRAME, EXTERIOR_SIGN, SIDEWALK, THRESHOLD } from '../../data/buildingLayout.js'
import BrandSign from './store/BrandSign.jsx'

const FRAME_COLOR = '#1b1f27'

/**
 * Zona exterior y fachada (Sprint 3, H2): suelo, acera, umbral, marco de la
 * entrada, marquesina y letrero exterior. Las medidas están en data/buildingLayout.js.
 * El suelo queda 1 cm por debajo del piso interior para evitar z-fighting
 * donde se superponen.
 */
export default function Exterior() {
  return (
    <group name="Exterior">
      {/* Suelo exterior (asfalto) */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
        <planeGeometry args={[EXTERIOR.groundSize, EXTERIOR.groundSize]} />
        <meshStandardMaterial color="#1d2128" roughness={0.95} metalness={0} />
      </mesh>

      {/* Acera frente a la fachada, a nivel del piso interior */}
      <mesh rotation-x={-Math.PI / 2} position={SIDEWALK.position} receiveShadow>
        <planeGeometry args={SIDEWALK.size} />
        <meshStandardMaterial color="#7d828b" roughness={0.9} metalness={0} />
      </mesh>

      {/* Umbral metálico bajo la entrada */}
      <mesh position={THRESHOLD.position} receiveShadow>
        <boxGeometry args={THRESHOLD.size} />
        <meshStandardMaterial color="#9aa0a8" roughness={0.35} metalness={0.8} />
      </mesh>

      <EntranceFrame />

      {/* Marquesina con panel de luz inferior */}
      <group position={CANOPY.position}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={CANOPY.size} />
          <meshStandardMaterial color={FRAME_COLOR} roughness={0.4} metalness={0.6} />
        </mesh>
        <mesh position-y={-CANOPY.size[1] / 2 - 0.001} rotation-x={Math.PI / 2}>
          <planeGeometry args={[CANOPY.size[0] - 0.3, CANOPY.size[2] - 0.3]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.9} toneMapped={false} />
        </mesh>
      </group>

      <BrandSign position={EXTERIOR_SIGN.position} width={EXTERIOR_SIGN.width} height={EXTERIOR_SIGN.height} />
    </group>
  )
}

/** Marco de aluminio oscuro alrededor del hueco (jambas + cabezal). */
function EntranceFrame() {
  return (
    <group>
      {ENTRANCE_FRAME.map((part) => (
        <mesh key={part.id} position={part.position} castShadow>
          <boxGeometry args={part.size} />
          <meshStandardMaterial color={FRAME_COLOR} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
    </group>
  )
}
