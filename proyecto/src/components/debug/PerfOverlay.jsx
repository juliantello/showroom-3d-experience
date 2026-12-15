import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { createFrameWindow, formatPerfLine, rendererSnapshot, summarizeFrames } from '../../utils/perfStats.js'

const REFRESH_MS = 500

/**
 * Panel de rendimiento (H11), solo con ?perf en la URL.
 * - Mide la duración de cada fotograma y, cada medio segundo, escribe en un
 *   <div> propio (sin estado de React: no provoca renders) los fps, el tiempo
 *   por fotograma, los draw calls y triángulos del último fotograma (con el
 *   pase de sombras) y la memoria de la GPU.
 * - Publica lo mismo en `window.__showroomPerf` para medir desde DevTools o
 *   con un script, junto con `canvasMs` (montaje del Canvas) y `readyMs`
 *   (todos los modelos cargados), ambos en ms desde la carga de la página;
 *   y la escena en `window.__showroomScene` para inspeccionarla.
 * - useFrame con prioridad 0: una prioridad positiva desactivaría el render
 *   automático de R3F.
 */
export default function PerfOverlay() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const { active, loaded, total } = useProgress()
  const frames = useRef(createFrameWindow())
  const box = useRef(null)
  const last = useRef({ frame: 0, refresh: 0 })
  const timing = useRef({ canvasMs: null, readyMs: null })

  useEffect(() => {
    timing.current.canvasMs = performance.now()
    const element = document.createElement('pre')
    element.className = 'perf-overlay'
    Object.assign(element.style, {
      position: 'fixed', left: '12px', top: '80px', zIndex: 50, margin: 0, padding: '8px 10px',
      font: '12px/1.4 ui-monospace, monospace', color: '#d7f7ff', background: 'rgba(8, 12, 20, 0.8)',
      borderRadius: '8px', pointerEvents: 'none', whiteSpace: 'pre',
    })
    document.body.appendChild(element)
    box.current = element
    window.__showroomScene = scene
    return () => {
      element.remove()
      delete window.__showroomPerf
      delete window.__showroomScene
    }
  }, [scene])

  useEffect(() => {
    if (!active && total > 0 && loaded === total && timing.current.readyMs === null) {
      timing.current.readyMs = performance.now()
    }
  }, [active, loaded, total])

  useFrame(() => {
    const now = performance.now()
    if (last.current.frame) frames.current.push(now - last.current.frame)
    last.current.frame = now
    if (now - last.current.refresh < REFRESH_MS) return
    last.current.refresh = now
    const summary = summarizeFrames(frames.current.values())
    const renderer = rendererSnapshot(gl.info)
    const dpr = gl.getPixelRatio()
    window.__showroomPerf = { ...summary, ...renderer, ...timing.current, dpr }
    if (box.current) box.current.textContent = formatPerfLine(summary, renderer, dpr)
  })

  return null
}
