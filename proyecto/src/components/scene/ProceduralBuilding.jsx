import { ROOM } from '../../config/sceneConfig.js'
import { PRODUCTS } from '../../data/products.js'
import { CANOPY, ENTRANCE_FRAME, THRESHOLD, WALLS } from '../../data/buildingLayout.js'
import { createFloorTextures } from '../../utils/proceduralTextures.js'
import { useDisposableTexture } from '../../hooks/useDisposableTexture.js'

const { width, depth, height, wallThickness: t } = ROOM
const FRAME_COLOR = '#1b1f27'

// Una baldosa por metro cuadrado.
const makeFloorTextures = () => createFloorTextures({ tilesX: width, tilesZ: depth })

/**
 * Edificio de los Sprint 1-3 hecho con primitivas (antes Room.jsx y parte de
 * Exterior.jsx). Desde el M5 es el respaldo de building.glb: se ve mientras
 * carga el modelo o si falla. Piso, paredes (cajas que coinciden con los
 * colliders), techo, paneles de luz, franja LED, umbral, marco de la entrada
 * y marquesina. Las paredes solo reciben sombras: no oscurecen el interior.
 */
export default function ProceduralBuilding() {
  return (
    <group name="Edificio (procedural)">
      <Floor />

      {WALLS.map((wall) => (
        <mesh key={wall.id} position={wall.position} receiveShadow>
          <boxGeometry args={wall.size} />
          <meshStandardMaterial color="#d5d9e0" roughness={0.9} metalness={0} />
        </mesh>
      ))}

      {/* Techo: su cara mira hacia abajo y no recibe la luz principal,
          por eso tiene una leve emisión para no verse negro. */}
      <mesh position={[0, height, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#3a404c" emissive="#2a303b" roughness={1} />
      </mesh>

      {/* Paneles de luz del techo sobre cada exhibidor (emisivos, sin coste de luces) */}
      {PRODUCTS.map((product) => (
        <mesh
          key={product.id}
          position={[product.position[0], height - 0.01, product.position[2]]}
          rotation-x={Math.PI / 2}
        >
          <circleGeometry args={[0.7, 48]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.2} toneMapped={false} />
        </mesh>
      ))}

      {/* Franja LED en la base de la pared del fondo */}
      <mesh position={[0, 0.05, -depth / 2 + t / 2 + 0.02]}>
        <boxGeometry args={[width - t * 2, 0.04, 0.02]} />
        <meshStandardMaterial color="#4fd1ff" emissive="#4fd1ff" emissiveIntensity={2} toneMapped={false} />
      </mesh>

      {/* Umbral metálico bajo la entrada */}
      <mesh position={THRESHOLD.position} receiveShadow>
        <boxGeometry args={THRESHOLD.size} />
        <meshStandardMaterial color="#9aa0a8" roughness={0.35} metalness={0.8} />
      </mesh>

      {/* Marco de aluminio oscuro alrededor del hueco (jambas + cabezal) */}
      {ENTRANCE_FRAME.map((part) => (
        <mesh key={part.id} position={part.position} castShadow>
          <boxGeometry args={part.size} />
          <meshStandardMaterial color={FRAME_COLOR} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}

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
    </group>
  )
}

/**
 * Piso PBR: mapa de color (baldosas) + mapa de rugosidad
 * (baldosas semipulidas que reflejan el entorno, juntas mate).
 */
function Floor() {
  const { map, roughnessMap } = useDisposableTexture(makeFloorTextures)

  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={map} roughnessMap={roughnessMap} roughness={1} metalness={0.15} />
    </mesh>
  )
}
