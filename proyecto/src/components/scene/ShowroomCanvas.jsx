import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import Experience from './Experience.jsx'

/**
 * Contenedor WebGL de la escena.
 * - shadows: habilita el mapa de sombras del renderer.
 * - dpr: limita la densidad de píxeles para cuidar el rendimiento.
 * - onPointerMissed: un clic que no toca ningún producto limpia la selección.
 *   R3F solo lo dispara si el puntero casi no se movió, así que
 *   arrastrar para mirar no deselecciona.
 */
export default function ShowroomCanvas({ selectedId, onSelect, onClearSelection }) {
  return (
    <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }} onPointerMissed={onClearSelection}>
      <color attach="background" args={['#0b0e14']} />
      <Suspense fallback={null}>
        <Experience selectedId={selectedId} onSelect={onSelect} />
      </Suspense>
    </Canvas>
  )
}
