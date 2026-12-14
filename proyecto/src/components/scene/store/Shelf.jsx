import { SHELF_SIZE } from '../../../data/storeLayout.js'

const LEVELS = 4 // número de repisas (incluida la base)
const BOARD = 0.03

/** Colores de las cajas de producto (se repiten en cada repisa). */
const BOX_STYLES = [
  { color: '#f5f6f8', size: [0.38, 0.28, 0.3] },
  { color: '#1e6fd9', size: [0.3, 0.36, 0.26] },
  { color: '#1b1d21', size: [0.42, 0.22, 0.32] },
  { color: '#d6453d', size: [0.28, 0.3, 0.24] },
  { color: '#7b3fe4', size: [0.34, 0.26, 0.28] },
]

/**
 * Estantería de pared con cajas de producto (Sprint 1-2).
 * Desde el M3 es el respaldo de Vitrine.jsx mientras carga el GLB o si falla.
 * Geometría local: ancho en X (a lo largo de la pared), fondo en Z,
 * abierta hacia +Z. La rotación de `SHELVES` la orienta hacia la sala.
 */
export default function Shelf({ position, rotationY, castShadow = true }) {
  const { width, height, depth } = SHELF_SIZE
  const spacing = (height - BOARD) / (LEVELS - 1)

  return (
    <group position={position} rotation-y={rotationY}>
      {/* Panel trasero */}
      <mesh position={[0, height / 2, -depth / 2 + 0.01]} receiveShadow>
        <boxGeometry args={[width, height, 0.02]} />
        <meshStandardMaterial color="#e3e6eb" roughness={0.8} />
      </mesh>

      {/* Laterales metálicos */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (width / 2 - 0.02), height / 2, 0]} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[0.04, height, depth]} />
          <ShelfFrameMaterial />
        </mesh>
      ))}

      {/* Repisas y cajas */}
      {Array.from({ length: LEVELS }, (_, level) => {
        const y = BOARD / 2 + level * spacing
        return (
          <group key={level}>
            <mesh position-y={y} castShadow={castShadow} receiveShadow>
              <boxGeometry args={[width - 0.04, BOARD, depth]} />
              <ShelfFrameMaterial />
            </mesh>
            {level < LEVELS - 1 && <ProductBoxes y={y + BOARD / 2} level={level} width={width} />}
          </group>
        )
      })}
    </group>
  )
}

/** Fila de cajas sobre una repisa; el desfase por nivel evita que se vean iguales. */
function ProductBoxes({ y, level, width }) {
  const count = 4
  const slot = (width - 0.2) / count

  return Array.from({ length: count }, (_, i) => {
    const style = BOX_STYLES[(i + level * 2) % BOX_STYLES.length]
    const [w, h, d] = style.size
    return (
      <mesh
        key={i}
        position={[-width / 2 + 0.1 + slot * (i + 0.5), y + h / 2, 0.02]}
        rotation-y={((i + level) % 3 - 1) * 0.08}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={style.color} roughness={0.55} />
      </mesh>
    )
  })
}

function ShelfFrameMaterial() {
  return <meshStandardMaterial color="#3a404c" metalness={0.6} roughness={0.4} />
}
