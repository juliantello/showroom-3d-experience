import { useLayoutEffect, useRef } from 'react'
import { PerspectiveCamera } from '@react-three/drei'
import { CAMERA } from '../../config/sceneConfig.js'

/**
 * Cámara principal en perspectiva.
 * Define la posición y orientación iniciales (mirando a la zona de exhibición).
 * El movimiento posterior lo controla PlayerControls (navigation/).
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
