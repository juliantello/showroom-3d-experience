import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import Experience from './Experience.jsx'

/**
 * Contenedor WebGL de la escena.
 * - shadows: habilita el mapa de sombras del renderer.
 * - dpr: limita la densidad de píxeles para cuidar el rendimiento.
 */
export default function ShowroomCanvas() {
  return (
    <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }}>
      <color attach="background" args={['#0b0e14']} />
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
    </Canvas>
  )
}
