import { ROOM } from '../../config/sceneConfig.js'
import { PRODUCTS } from '../../data/products.js'
import { createFloorTextures } from '../../utils/proceduralTextures.js'
import { useDisposableTexture } from '../../hooks/useDisposableTexture.js'

const { width, depth, height, wallThickness: t } = ROOM

// Una baldosa por metro cuadrado.
const makeFloorTextures = () => createFloorTextures({ tilesX: width, tilesZ: depth })

/**
 * Sala principal: piso, cuatro paredes, techo, paneles de luz y franja LED.
 * Las paredes son cajas (no planos) y coinciden con los límites de navegación.
 * Solo reciben sombras; no las proyectan para no oscurecer el interior.
 */
export default function Room() {
  return (
    <group>
      <Floor />

      {/* Paredes: acabado mate claro */}
      <Wall position={[0, height / 2, -depth / 2]} size={[width, height, t]} />
      <Wall position={[0, height / 2, depth / 2]} size={[width, height, t]} />
      <Wall position={[-width / 2, height / 2, 0]} size={[t, height, depth]} />
      <Wall position={[width / 2, height / 2, 0]} size={[t, height, depth]} />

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

function Wall({ position, size }) {
  return (
    <mesh position={position} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#d5d9e0" roughness={0.9} metalness={0} />
    </mesh>
  )
}
