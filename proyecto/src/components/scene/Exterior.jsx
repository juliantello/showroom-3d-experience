import { EXTERIOR } from '../../config/sceneConfig.js'
import { EXTERIOR_SIGN, SIDEWALK } from '../../data/buildingLayout.js'
import BrandSign from './store/BrandSign.jsx'

/**
 * Zona exterior (Sprint 3, H2): suelo, acera y letrero de la fachada. Las
 * medidas están en data/buildingLayout.js. Desde el M5 el umbral, el marco de
 * la entrada y la marquesina forman parte de building.glb (Room.jsx); su
 * versión de primitivas sigue en ProceduralBuilding como respaldo.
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

      <BrandSign position={EXTERIOR_SIGN.position} width={EXTERIOR_SIGN.width} height={EXTERIOR_SIGN.height} />
    </group>
  )
}
