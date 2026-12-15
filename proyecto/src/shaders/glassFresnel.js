/**
 * Fresnel para el vidrio de vitrinas y puerta (Sprint 4).
 *
 * Técnica: inyectar GLSL en el shader que Three.js genera para
 * MeshStandardMaterial (onBeforeCompile). Así se conserva todo lo que ya hace
 * (luces, sombras, reflejos del Environment, transparencia) y solo se añade un
 * término: el vidrio refleja más luz y se vuelve algo más opaco cuando se mira
 * de canto (efecto Fresnel), como el vidrio real.
 *
 * Sin dependencias de React: se prueba en tests/shaders.test.js con el código
 * fuente real de los shaders de Three.js.
 */

/** Punto de anclaje del fragment shader de MeshStandardMaterial (Three.js r15x–r187). */
export const FRESNEL_ANCHOR = '#include <opaque_fragment>'
export const UNIFORMS_ANCHOR = '#include <common>'

export const FRESNEL_UNIFORMS_GLSL = /* glsl */ `
uniform vec3 uFresnelColor;
uniform float uFresnelPower;
uniform float uFresnelStrength;
uniform float uFresnelOpacity;`

// normal: normal de sombreado en espacio de vista; vViewPosition: de la superficie
// a la cámara (ambas las define el shader estándar antes de este punto).
export const FRESNEL_GLSL = /* glsl */ `
  // Fresnel (Sprint 4): más reflejo y opacidad en ángulos rasantes.
  float glassFacing = abs(dot(normalize(normal), normalize(vViewPosition)));
  float glassFresnel = pow(1.0 - glassFacing, uFresnelPower);
  outgoingLight += uFresnelColor * glassFresnel * uFresnelStrength;
  diffuseColor.a = clamp(diffuseColor.a + glassFresnel * uFresnelOpacity, 0.0, 1.0);`

export const GLASS_FRESNEL = {
  color: [0.78, 0.93, 1.0], // lineal, azul muy claro
  power: 2.5,
  strength: 0.55,
  opacity: 0.4,
}

/**
 * Modifica el shader (el objeto que recibe onBeforeCompile): añade los uniforms
 * y el término de Fresnel. Lanza un error si Three.js cambió los anclajes, para
 * que una actualización no desactive el efecto en silencio.
 */
export function injectFresnel(shader, settings = GLASS_FRESNEL) {
  if (!shader.fragmentShader.includes(FRESNEL_ANCHOR) || !shader.fragmentShader.includes(UNIFORMS_ANCHOR)) {
    throw new Error('glassFresnel: el shader de Three.js no tiene los puntos de anclaje esperados')
  }
  shader.uniforms.uFresnelColor = { value: [...settings.color] } // vec3 desde un array [r, g, b]
  shader.uniforms.uFresnelPower = { value: settings.power }
  shader.uniforms.uFresnelStrength = { value: settings.strength }
  shader.uniforms.uFresnelOpacity = { value: settings.opacity }
  shader.fragmentShader = shader.fragmentShader
    .replace(UNIFORMS_ANCHOR, `${UNIFORMS_ANCHOR}\n${FRESNEL_UNIFORMS_GLSL}`)
    .replace(FRESNEL_ANCHOR, `${FRESNEL_GLSL}\n  ${FRESNEL_ANCHOR}`)
  return shader
}

/** Aplica el Fresnel a un material estándar de Three.js. */
export function applyGlassFresnel(material, settings = GLASS_FRESNEL) {
  material.onBeforeCompile = (shader) => injectFresnel(shader, settings)
  // Programa propio en la caché de Three.js (si no, podría reutilizar el estándar).
  material.customProgramCacheKey = () => 'glass-fresnel-v1'
  return material
}
