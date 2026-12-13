import { AVATAR } from '../../config/sceneConfig.js'

/** El avatar no participa en el raycasting: no bloquea los clics a los productos. */
const ignoreRaycast = () => null

const BODY_LENGTH = AVATAR.halfHeight * 2
const CENTER_Y = AVATAR.halfHeight + AVATAR.radius

/**
 * Avatar provisional (H4): cápsula con un visor que indica hacia dónde mira
 * (frente = -Z local). Tiene las mismas medidas que su collider. Desde el H6
 * es el respaldo del avatar humano (HumanAvatar) mientras carga o si falla.
 * ref (prop normal en React 19): grupo opcional.
 */
export default function AvatarPlaceholder({ ref, ...props }) {
  return (
    <group ref={ref} {...props}>
      <mesh position-y={CENTER_Y} castShadow raycast={ignoreRaycast}>
        <capsuleGeometry args={[AVATAR.radius, BODY_LENGTH, 8, 24]} />
        <meshStandardMaterial color="#e8ecf3" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, CENTER_Y + BODY_LENGTH * 0.35, -AVATAR.radius * 0.85]} raycast={ignoreRaycast}>
        <boxGeometry args={[AVATAR.radius * 1.1, 0.1, 0.12]} />
        <meshStandardMaterial color="#4fd1ff" emissive="#4fd1ff" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
  )
}
