import { PerformanceMonitor } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { RENDER_QUALITY } from '../../config/sceneConfig.js'
import { adjustDpr } from '../../utils/renderQuality.js'

/**
 * Resolución adaptable (H11). PerformanceMonitor mide los fps y avisa si sobran
 * (onIncline) o faltan (onDecline); aquí se ajusta la densidad de píxeles del
 * Canvas con setDpr del store de R3F, sin volver a renderizar la escena de React.
 * Si oscila demasiado (onFallback), se fija en la mínima.
 */
export default function AdaptiveResolution() {
  const setDpr = useThree((state) => state.setDpr)
  const getDpr = useThree((state) => state.get)

  const change = (direction) => {
    const current = getDpr().viewport.dpr
    const next = adjustDpr(current, direction, window.devicePixelRatio)
    if (next !== current) setDpr(next)
  }

  return (
    <PerformanceMonitor
      flipflops={RENDER_QUALITY.flipflops}
      onDecline={() => change('decline')}
      onIncline={() => change('incline')}
      onFallback={() => setDpr(RENDER_QUALITY.minDpr)}
    />
  )
}
