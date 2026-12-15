/**
 * Estadísticas de rendimiento (H11). Funciones puras: las usa el panel ?perf
 * (components/debug/PerfOverlay.jsx) y se prueban en tests/perf.test.js.
 */

/**
 * Ventana deslizante de duraciones de fotograma (en milisegundos).
 * Guarda como mucho `size` muestras; las más antiguas se descartan.
 */
export function createFrameWindow(size = 240) {
  const samples = new Float64Array(size)
  let count = 0
  let next = 0
  return {
    push(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return
      samples[next] = ms
      next = (next + 1) % size
      count = Math.min(count + 1, size)
    },
    values() {
      return Array.from(samples.subarray(0, count))
    },
    get count() {
      return count
    },
  }
}

/** Percentil `p` (0–1) de una lista de números, por el método del rango más cercano. */
export function percentile(values, p) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const rank = Math.ceil(Math.min(Math.max(p, 0), 1) * sorted.length)
  return sorted[Math.max(rank - 1, 0)]
}

/**
 * Resumen de una lista de duraciones de fotograma (ms):
 * fps medios, tiempo medio, percentil 95 (los tirones) y el peor fotograma.
 */
export function summarizeFrames(values) {
  if (values.length === 0) return { fps: 0, avgMs: 0, p95Ms: 0, maxMs: 0 }
  const total = values.reduce((sum, ms) => sum + ms, 0)
  const avgMs = total / values.length
  return {
    fps: 1000 / avgMs,
    avgMs,
    p95Ms: percentile(values, 0.95),
    maxMs: Math.max(...values),
  }
}

/**
 * Lo que dibujó el renderer en el último fotograma (incluye el pase de sombras)
 * y lo que tiene en memoria la GPU. `info` es `WebGLRenderer.info`.
 */
export function rendererSnapshot(info) {
  return {
    calls: info.render.calls,
    triangles: info.render.triangles,
    geometries: info.memory.geometries,
    textures: info.memory.textures,
    programs: info.programs?.length ?? 0,
  }
}

/** Texto de una línea del panel ?perf. */
export function formatPerfLine(frames, renderer, dpr = 1) {
  return [
    `${frames.fps.toFixed(0)} fps · dpr ${dpr}`,
    `${frames.avgMs.toFixed(1)} ms (p95 ${frames.p95Ms.toFixed(1)})`,
    `${renderer.calls} draw calls`,
    `${(renderer.triangles / 1000).toFixed(1)}k triángulos`,
    `${renderer.geometries} geometrías · ${renderer.textures} texturas · ${renderer.programs} shaders`,
  ].join('\n')
}
