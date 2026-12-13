import { RENDER_QUALITY } from '../config/sceneConfig.js'

/**
 * Resolución adaptable (H11): funciones puras, probadas en tests/perf.test.js.
 * La usa components/scene/AdaptiveResolution.jsx.
 */

/** Densidad máxima útil: no tiene sentido superar la del dispositivo. */
export function maxDprFor(deviceRatio, quality = RENDER_QUALITY) {
  const device = Number.isFinite(deviceRatio) && deviceRatio > 0 ? deviceRatio : 1
  return Math.max(quality.minDpr, Math.min(quality.maxDpr, device))
}

/** Densidad con la que arranca el Canvas. */
export function initialDpr(deviceRatio, quality = RENDER_QUALITY) {
  return Math.min(Math.max(quality.startDpr, quality.minDpr), maxDprFor(deviceRatio, quality))
}

/**
 * Siguiente densidad tras un aviso de PerformanceMonitor:
 * 'decline' (pocos fps) baja un paso, 'incline' (fps de sobra) sube uno.
 */
export function adjustDpr(current, change, deviceRatio, quality = RENDER_QUALITY) {
  const delta = change === 'decline' ? -quality.step : change === 'incline' ? quality.step : 0
  const next = Math.round((current + delta) / quality.step) * quality.step
  return Math.min(Math.max(next, quality.minDpr), maxDprFor(deviceRatio, quality))
}
