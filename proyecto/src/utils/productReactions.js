/**
 * Respuestas animadas de los productos (Sprint 4, H9, HU26).
 * Funciones puras (sin Three.js ni React) para probarlas con node:test.
 *
 * Cada reacción tiene una duración (s) y una función pose(t), con t de 0 a 1,
 * que devuelve los parámetros de la animación en ese instante. Convención:
 * en t = 0 y t = 1 todo vale 0 (posición de reposo), así la animación nunca
 * deja el modelo desplazado. Las claves listadas en `periodic` son ángulos que
 * terminan en una vuelta completa (2π ≡ 0).
 *
 * Unidades: metros y radianes. `screen` es un incremento relativo del brillo
 * de la pantalla (0 = normal, -0,75 = casi apagada, 1,5 = 2,5 veces más).
 */

const TAU = Math.PI * 2

export const clamp01 = (x) => Math.min(Math.max(x, 0), 1)

/** Suavizado smoothstep de 0 a 1 (pendiente nula en los extremos). */
export const smooth = (x) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

/** Sube suavemente de 0 a 1 entre a y b. */
export const ramp = (t, a, b) => smooth((t - a) / (b - a))

/** Meseta: sube de 0 a 1 entre a y b, y baja a 0 entre c y d (a ≤ b ≤ c ≤ d). */
export const plateau = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d))

/** Onda que nace en `start`, dura `life` y se desvanece (progress 0→1, opacity 0→pico→0). */
const wave = (t, start, life, peak) => {
  const progress = clamp01((t - start) / life)
  return { progress, opacity: peak * Math.sin(Math.PI * progress) }
}

/** Latidos: `beats` pulsos cortos entre start y end (0 fuera de ese tramo). */
const heartbeat = (t, start, end, beats) => {
  const progress = clamp01((t - start) / (end - start))
  return 1.5 * Math.sin(Math.PI * beats * progress) ** 4
}

export const REACTIONS = {
  /** Portátil: la tapa casi se cierra (la pantalla se atenúa) y al reabrirse la pantalla "despierta". */
  laptop: {
    duration: 2.6,
    pose: (t) => ({
      lid: 1.05 * plateau(t, 0, 0.28, 0.45, 0.8),
      screen: -0.75 * plateau(t, 0, 0.25, 0.42, 0.6) + 1.5 * plateau(t, 0.55, 0.68, 0.75, 1),
    }),
  },

  /** Teléfono: sube del soporte, da una vuelta completa mostrando la parte trasera y la pantalla se enciende. */
  phone: {
    duration: 2.8,
    periodic: ['spin'],
    pose: (t) => ({
      lift: 0.1 * plateau(t, 0, 0.18, 0.8, 1),
      spin: TAU * ramp(t, 0.18, 0.8),
      screen: 1.2 * plateau(t, 0.65, 0.78, 0.85, 1),
    }),
  },

  /** Tableta: el lápiz sale de la bandeja, dibuja un ocho sobre la pantalla y vuelve. */
  tablet: {
    duration: 3.4,
    periodic: ['drawAngle'],
    pose: (t) => ({
      travel: plateau(t, 0, 0.25, 0.75, 1),
      draw: plateau(t, 0.27, 0.35, 0.65, 0.73),
      drawAngle: 2 * TAU * ramp(t, 0.27, 0.73),
      screen: 0.6 * plateau(t, 0.3, 0.4, 0.7, 0.85),
    }),
  },

  /**
   * Reloj: se eleva y adelanta del cojín, gira dos veces a cada lado y la esfera
   * se ilumina y late como un pulso cardíaco (cuatro latidos). Antes era sutil:
   * el reloj es pequeño y un solo giro de 0,55 rad apenas se notaba.
   */
  smartwatch: {
    duration: 3.2,
    pose: (t) => ({
      lift: plateau(t, 0, 0.2, 0.8, 1),
      swing: 0.8 * Math.sin(2 * TAU * ramp(t, 0.2, 0.8)),
      screen: 1.4 * plateau(t, 0.1, 0.25, 0.75, 0.95) + heartbeat(t, 0.3, 0.7, 4),
    }),
  },

  /** Cámara: pequeño "clic" (cabeceo) y destello del flash con brillo en la lente. */
  camera: {
    duration: 1.8,
    pose: (t) => ({
      recoil: plateau(t, 0.1, 0.16, 0.2, 0.4),
      flash: plateau(t, 0.15, 0.18, 0.22, 0.55),
    }),
  },

  /** Audífonos: se elevan del soporte, se balancean y emiten ondas de sonido desde las copas. */
  headphones: {
    duration: 3.0,
    pose: (t) => ({
      lift: 0.06 * plateau(t, 0, 0.2, 0.8, 1),
      swing: 0.35 * Math.sin(TAU * ramp(t, 0.15, 0.85)),
      waves: [wave(t, 0.2, 0.4, 0.8), wave(t, 0.35, 0.4, 0.8), wave(t, 0.5, 0.4, 0.8)],
    }),
  },
}

/** Pose de una reacción para el tiempo transcurrido (s); `done` indica si terminó. */
export function reactionAt(type, elapsed) {
  const reaction = REACTIONS[type]
  if (!reaction) return null
  const t = clamp01(elapsed / reaction.duration)
  return { pose: reaction.pose(t), done: t >= 1 }
}
