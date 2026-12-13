import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import Experience from './Experience.jsx'

/**
 * Contenedor WebGL de la escena.
 * - shadows="percentage": sombras PCF. (PCFSoftShadowMap, el valor por
 *   defecto de R3F, fue eliminado en Three.js r18x y generaba un aviso).
 * - dpr: limita la densidad de píxeles para cuidar el rendimiento.
 * - onPointerMissed: un clic que no toca ningún producto limpia la selección.
 *   R3F solo lo dispara si el puntero casi no se movió, así que
 *   arrastrar para mirar no deselecciona.
 * - viewpoint / resetToken / lighting: opciones de Configuración que se
 *   reenvían a la escena.
 * - mode / controlsEnabled: modo de recorrido y bloqueo del teclado (ver Experience).
 * - movementLocked / onNearbyChange: interacción con productos en el modo avatar (H8).
 * - selectionToken: cuenta las selecciones; dispara la respuesta animada (H9).
 * - inspectedId: producto en inspección (H10) o null.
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
}) {
  return (
    <Canvas shadows="percentage" dpr={[1, 2]} gl={{ antialias: true }} onPointerMissed={onClearSelection}>
      <color attach="background" args={['#0b0e14']} />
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
        />
      </Suspense>
    </Canvas>
  )
}
