import { useEffect, useMemo, useRef } from 'react'
import { DOOR } from '../../../data/buildingLayout.js'
import { createGlassMaterial } from '../../../utils/glassMaterial.js'

const RAIL = { height: 0.06, depth: 0.04 }
const TOP_RAIL = 0.1

/**
 * Respaldo de la puerta automática mientras carga door.glb o si falla:
 * dos hojas de vidrio con perfiles de aluminio, con los mismos nombres de
 * nodo que el GLB (DOOR.leaves) para que AutomaticDoor las mueva igual.
 */
export default function ProceduralDoor({ onLoad }) {
  const root = useRef(null)
  const glass = useMemo(createGlassMaterial, [])
  useEffect(() => () => glass.dispose(), [glass])
  useEffect(() => {
    onLoad?.(root.current)
  }, [onLoad])

  const { leafWidth: w, leafHeight: h, floorGap } = DOOR
  return (
    <group ref={root}>
      {DOOR.leaves.map(({ name, side }) => (
        <group key={name} name={name} position={[(side * w) / 2, 0, DOOR.leafZ]}>
          <mesh position-y={floorGap + h / 2} material={glass}>
            <boxGeometry args={[w - 0.02, h, 0.01]} />
          </mesh>
          <mesh position-y={floorGap + RAIL.height / 2} castShadow>
            <boxGeometry args={[w, RAIL.height, RAIL.depth]} />
            <meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position-y={floorGap + h - TOP_RAIL / 2} castShadow>
            <boxGeometry args={[w, TOP_RAIL, RAIL.depth]} />
            <meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
