import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ANIMATION, NAVIGATION } from '../../config/sceneConfig.js'

const FULL_TURN = Math.PI * 2

/**
 * Animación de los productos (HU09), calculada en cada frame con useFrame:
 * - Flotación: oscilación senoidal continua sobre el exhibidor. `phase`
 *   desfasa cada producto para que no se muevan al unísono.
 * - Giro: mientras el producto está seleccionado rota sobre su eje Y.
 *   Al deseleccionarlo vuelve suavemente (damp) a su orientación original
 *   por el camino más corto (la vuelta completa más cercana).
 */
export default function AnimatedProduct({ children, baseRotationY = 0, isSelected = false, phase = 0 }) {
  const groupRef = useRef()
  const spin = useRef(0)

  useFrame((state, rawDelta) => {
    const group = groupRef.current
    if (!group) return
    const delta = Math.min(rawDelta, NAVIGATION.maxFrameDelta)

    const time = state.clock.elapsedTime
    group.position.y = ANIMATION.baseLift + Math.sin(time * ANIMATION.floatSpeed + phase) * ANIMATION.floatAmplitude

    if (isSelected) {
      spin.current += ANIMATION.spinSpeed * delta
    } else {
      const target = Math.round(spin.current / FULL_TURN) * FULL_TURN
      spin.current = THREE.MathUtils.damp(spin.current, target, ANIMATION.returnDamping, delta)
    }
    group.rotation.y = baseRotationY + spin.current
  })

  return (
    <group ref={groupRef} position-y={ANIMATION.baseLift} rotation-y={baseRotationY}>
      {children}
    </group>
  )
}
