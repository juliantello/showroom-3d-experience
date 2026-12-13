import { useDisposableTexture } from '../../../hooks/useDisposableTexture.js'
import { createKeyboardTexture, createLaptopScreenTexture } from '../../../utils/proceduralTextures.js'

/**
 * Computador portátil construido con geometrías básicas (versión de los
 * Sprint 1-2). Se muestra mientras carga el modelo GLB o si su carga falla.
 * Material: aluminio (metálico, rugosidad media), teclado texturizado
 * y pantalla con textura emisiva (map + emissiveMap).
 * El origen del grupo está en la base, apoyado sobre el exhibidor.
 */
const BASE = { w: 0.9, h: 0.035, d: 0.6 }
const LID = { h: 0.58, d: 0.022 }
const LID_OPEN_ANGLE = -0.28 // inclinación hacia atrás (rad)

export default function LaptopProcedural() {
  const keyboardMap = useDisposableTexture(createKeyboardTexture)
  const screenMap = useDisposableTexture(createLaptopScreenTexture)

  return (
    <group>
      {/* Base */}
      <mesh position-y={BASE.h / 2} castShadow receiveShadow>
        <boxGeometry args={[BASE.w, BASE.h, BASE.d]} />
        <AluminiumMaterial />
      </mesh>

      {/* Zona del teclado */}
      <mesh position={[0, BASE.h + 0.001, -0.06]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[BASE.w * 0.86, BASE.d * 0.45]} />
        <meshStandardMaterial map={keyboardMap} roughness={0.7} />
      </mesh>

      {/* Touchpad */}
      <mesh position={[0, BASE.h + 0.001, 0.19]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.28, 0.16]} />
        <meshStandardMaterial color="#9aa0a8" roughness={0.3} metalness={0.8} />
      </mesh>

      {/* Tapa: pivota sobre la bisagra trasera */}
      <group position={[0, BASE.h, -BASE.d / 2]} rotation-x={LID_OPEN_ANGLE}>
        <mesh position={[0, LID.h / 2, 0]} castShadow>
          <boxGeometry args={[BASE.w, LID.h, LID.d]} />
          <AluminiumMaterial />
        </mesh>

        {/* Pantalla */}
        <mesh position={[0, LID.h / 2, LID.d / 2 + 0.001]}>
          <planeGeometry args={[BASE.w * 0.92, LID.h * 0.88]} />
          <meshStandardMaterial
            map={screenMap}
            emissiveMap={screenMap}
            emissive="#ffffff"
            emissiveIntensity={0.8}
            roughness={0.15}
          />
        </mesh>
      </group>
    </group>
  )
}

function AluminiumMaterial() {
  return <meshStandardMaterial color="#c3c8d0" metalness={0.9} roughness={0.32} />
}
