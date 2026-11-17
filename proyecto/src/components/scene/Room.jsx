import { ROOM } from '../../config/sceneConfig.js'

const { width, depth, height, wallThickness: t } = ROOM

/**
 * Sala principal: piso, cuatro paredes, techo y una franja LED decorativa.
 * Las paredes son cajas (no planos) para facilitar las colisiones de la Fase 3.
 * Solo reciben sombras; no las proyectan para no oscurecer el interior.
 */
export default function Room() {
  return (
    <group>
      {/* Piso: superficie oscura semipulida */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#1f232b" roughness={0.35} metalness={0.2} />
      </mesh>

      {/* Paredes: acabado mate claro */}
      <Wall position={[0, height / 2, -depth / 2]} size={[width, height, t]} />
      <Wall position={[0, height / 2, depth / 2]} size={[width, height, t]} />
      <Wall position={[-width / 2, height / 2, 0]} size={[t, height, depth]} />
      <Wall position={[width / 2, height / 2, 0]} size={[t, height, depth]} />

      {/* Techo */}
      <mesh position={[0, height, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#e9ecf1" roughness={1} />
      </mesh>

      {/* Franja LED en la base de la pared del fondo (material emisivo) */}
      <mesh position={[0, 0.05, -depth / 2 + t / 2 + 0.02]}>
        <boxGeometry args={[width - t * 2, 0.04, 0.02]} />
        <meshStandardMaterial color="#4fd1ff" emissive="#4fd1ff" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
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
