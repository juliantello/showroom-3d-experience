import { Environment, Lightformer } from '@react-three/drei'
import { DEFAULT_LIGHTING, EXTERIOR, LIGHTING_PRESETS, ROOM } from '../../config/sceneConfig.js'

// Cubre la sala y la acera exterior (H2). Al ampliar el área, cada texel del
// mapa de sombras abarca más superficie: las sombras son algo menos nítidas.
const SHADOW_EXTENT = Math.max(ROOM.width / 2, ROOM.depth / 2 + EXTERIOR.sidewalkDepth) + 1

/**
 * Iluminación del showroom.
 * - hemisphereLight: luz de relleno suave (cielo/suelo).
 * - directionalLight: luz principal que proyecta sombras. Viene de fuera (+X,
 *   +Z) y el edificio no proyecta sombras (las atravesaría): solo proyectan los
 *   objetos sueltos (exhibidores, productos, mostrador, avatar). Lo pegado a una
 *   pared o a la fachada (TV, vitrinas, letreros, puerta) va con castShadow
 *   false; si no, su sombra cae suelta en el suelo (tests/shadows.test.js).
 * - Environment con Lightformers: mapa de entorno generado localmente
 *   (sin descargar HDRIs) para que los materiales metálicos y brillantes
 *   tengan reflejos. Se renderiza una sola vez (frames=1) por rendimiento.
 * - preset: ambiente elegido en Configuración (sceneConfig.LIGHTING_PRESETS).
 *   Solo cambian colores e intensidades, así que no se recompilan materiales.
 */
export default function Lights({ preset = DEFAULT_LIGHTING }) {
  const lighting = LIGHTING_PRESETS[preset] ?? LIGHTING_PRESETS[DEFAULT_LIGHTING]
  const [skyColor, groundColor, hemisphereIntensity] = lighting.hemisphere

  return (
    <>
      <hemisphereLight color={skyColor} groundColor={groundColor} intensity={hemisphereIntensity} />

      <directionalLight
        position={[4, 8, 5]}
        color={lighting.directional.color}
        intensity={lighting.directional.intensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={0.5}
        shadow-camera-far={25}
      />

      <Environment resolution={256} frames={1} environmentIntensity={lighting.environment}>
        <Lightformer form="rect" intensity={2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={1} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#4fd1ff" position={[0, 2, 6]} scale={[10, 1, 1]} />
      </Environment>
    </>
  )
}
