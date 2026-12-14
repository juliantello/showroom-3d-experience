import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import Experience from './Experience.jsx'
import AdaptiveResolution from './AdaptiveResolution.jsx'
import { initialDpr } from '../../utils/renderQuality.js'

/**
 * Contenedor WebGL de la escena.
 * - shadows="percentage": sombras PCF. (PCFSoftShadowMap, el valor por
 *   defecto de R3F, fue eliminado en Three.js r18x y generaba un aviso).
 * - dpr: densidad de píxeles adaptable (H11): arranca en 1,5 (o la del
 *   dispositivo) y AdaptiveResolution la ajusta entre 1 y 2 según los fps.
 * - onPointerMissed: un clic que no toca ningún producto limpia la selección.
 *   R3F solo lo dispara si el puntero casi no se movió, así que
 *   arrastrar para mirar no deselecciona.
 * - viewpoint / resetToken / lighting: opciones de Configuración que se
 *   reenvían a la escena.
 * - mode / controlsEnabled: modo de recorrido y bloqueo del teclado (ver Experience).
 * - movementLocked / onNearbyChange: interacción con productos en el modo avatar (H8).
 * - selectionToken: cuenta las selecciones; dispara la respuesta animada (H9).
 * - inspectedId: producto en inspección (H10) o null.
 * - nearbyId: producto al alcance del avatar (resalta su exhibidor, Sprint 4).
 * - soundEnabled: «Sonido» de Configuración (audio 3D de la TV, S4c).
 * - matcapId: producto inspeccionado con la vista «Ver forma» (S4c) o null.
 */
export default function ShowroomCanvas({
  selectedId,
  onSelect,
  onClearSelection,
  viewpoint,
  resetToken,
  lighting,
  mode,
  controlsEnabled,
  movementLocked,
  onNearbyChange,
  selectionToken,
  inspectedId,
  nearbyId,
  soundEnabled,
  matcapId,
}) {
  return (
    <Canvas
      shadows="percentage"
      dpr={initialDpr(window.devicePixelRatio)}
      gl={{ antialias: true }}
      onPointerMissed={onClearSelection}
    >
      <color attach="background" args={['#0b0e14']} />
      <AdaptiveResolution />
      <Suspense fallback={null}>
        <Experience
          selectedId={selectedId}
          onSelect={onSelect}
          viewpoint={viewpoint}
          resetToken={resetToken}
          lighting={lighting}
          mode={mode}
          controlsEnabled={controlsEnabled}
          movementLocked={movementLocked}
          onNearbyChange={onNearbyChange}
          selectionToken={selectionToken}
          inspectedId={inspectedId}
          nearbyId={nearbyId}
          soundEnabled={soundEnabled}
          matcapId={matcapId}
        />
      </Suspense>
    </Canvas>
  )
}
