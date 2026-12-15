import { Environment, Lightformer } from '@react-three/drei'
import { DEFAULT_LIGHTING, EXTERIOR, LIGHT_POSITIONS, LIGHTING_PRESETS, PANEL_LIGHT, ROOM } from '../../config/sceneConfig.js'

// Cubre la sala y la acera exterior (H2). Al ampliar el área, cada texel del
// mapa de sombras abarca más superficie: las sombras son algo menos nítidas.
const SHADOW_EXTENT = Math.max(ROOM.width / 2, ROOM.depth / 2 + EXTERIOR.sidewalkDepth) + 1

/**
 * Iluminación del showroom.
 * - hemisphereLight: luz de relleno suave (cielo/suelo).
 * - Paneles: un foco (spotLight) en el centro del techo representa los seis paneles,
 *   encendidos en los tres ambientes: un solo mapa de sombras en vez de seis. Sin
 *   atenuación con la distancia (decay 0): toda la sala recibe luz pareja.
 * - Sol: solo de día. Viene de fuera, por delante; el edificio lo tapa y entra por
 *   la fachada de vidrio (los materiales transparentes no proyectan sombra).
 * - Proyectan sombra el edificio, los muebles, los productos, las TV, la puerta y el
 *   avatar; no, el contenido de las vitrinas (H11) ni el exterior.
 * - Environment con Lightformers: mapa de entorno generado localmente
 *   (sin descargar HDRIs) para que los materiales metálicos y brillantes
 *   tengan reflejos. Se renderiza una sola vez (frames=1) por rendimiento.
 * - preset: ambiente elegido en Configuración (sceneConfig.LIGHTING_PRESETS). El sol
 *   se monta solo de día: los otros ambientes no pagan su mapa de sombras, a cambio
 *   de recompilar los materiales al entrar o salir de ese ambiente.
 */
export default function Lights({ preset = DEFAULT_LIGHTING }) {
  const lighting = LIGHTING_PRESETS[preset] ?? LIGHTING_PRESETS[DEFAULT_LIGHTING]
  const [skyColor, groundColor, hemisphereIntensity] = lighting.hemisphere

  return (
    <>
      <hemisphereLight color={skyColor} groundColor={groundColor} intensity={hemisphereIntensity} />

      <spotLight
        name="LuzPaneles"
        position={LIGHT_POSITIONS.panels}
        color={lighting.panels.color}
        intensity={lighting.panels.intensity}
        angle={PANEL_LIGHT.angle}
        penumbra={PANEL_LIGHT.penumbra}
        decay={0}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-camera-near={0.1}
        shadow-camera-far={20}
      />
      {lighting.sun && (
        <directionalLight
          name="Sol"
          position={LIGHT_POSITIONS.sun}
          color={lighting.sun.color}
          intensity={lighting.sun.intensity}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0005}
          shadow-camera-left={-SHADOW_EXTENT}
          shadow-camera-right={SHADOW_EXTENT}
          shadow-camera-top={SHADOW_EXTENT}
          shadow-camera-bottom={-SHADOW_EXTENT}
          shadow-camera-near={0.5}
          shadow-camera-far={32}
        />
      )}

      <Environment resolution={256} frames={1} environmentIntensity={lighting.environment}>
        <Lightformer form="rect" intensity={2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={1} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#4fd1ff" position={[0, 2, 6]} scale={[10, 1, 1]} />
      </Environment>
    </>
  )
}
