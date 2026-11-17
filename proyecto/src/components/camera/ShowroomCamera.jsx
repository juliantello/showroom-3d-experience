import { useLayoutEffect, useRef } from 'react'
import { PerspectiveCamera } from '@react-three/drei'
import { CAMERA } from '../../config/sceneConfig.js'

/**
 * Cámara principal en perspectiva.
 * En la Fase 2 es fija y apunta a la zona de exhibición;
 * en la Fase 3 se le añadirá la navegación con teclado y mouse.
 */
export default function ShowroomCamera() {
  const cameraRef = useRef()

  useLayoutEffect(() => {
    cameraRef.current.lookAt(...CAMERA.target)
  }, [])

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      position={CAMERA.position}
      fov={CAMERA.fov}
      near={0.1}
      far={50}
    />
  )
}
