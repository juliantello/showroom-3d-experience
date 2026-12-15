import { ShaderChunk } from 'three'

/**
 * Ajustes del material de las hojas (setos y copas, blender/lib/foliage.py).
 *
 * - Normales: cada tarjeta lleva la normal del volumen del arbusto, no la del
 *   rectángulo. Three.js invierte la normal en las caras vistas por detrás
 *   (material de doble cara) y esas tarjetas quedaban como manchas oscuras;
 *   aquí se usa siempre la normal del volumen.
 * - Bordes: alphaToCoverage reparte el recorte entre las muestras del
 *   antialiasing, así las hojas no se ven dentadas.
 * - Filtrado anisótropo: muchas tarjetas se ven de canto.
 */
export const NORMAL_ANCHOR = '#include <normal_fragment_begin>'
export const FACE_DIRECTION = 'gl_FrontFacing ? 1.0 : - 1.0'

/** Modifica el shader que recibe onBeforeCompile. Error si Three.js cambió los anclajes. */
export function keepVolumeNormal(shader, chunk = ShaderChunk.normal_fragment_begin) {
  if (!shader.fragmentShader.includes(NORMAL_ANCHOR) || !chunk.includes(FACE_DIRECTION)) {
    throw new Error('foliageMaterial: el shader de Three.js no tiene los puntos de anclaje esperados')
  }
  shader.fragmentShader = shader.fragmentShader.replace(NORMAL_ANCHOR, chunk.replace(FACE_DIRECTION, '1.0'))
  return shader
}

/** Se puede llamar varias veces sobre el mismo material (está en la caché de useGLTF). */
export function tuneFoliage(material, anisotropy = 1) {
  if (material.userData.foliage) return material
  material.userData.foliage = true
  material.alphaToCoverage = true
  material.onBeforeCompile = (shader) => keepVolumeNormal(shader)
  material.customProgramCacheKey = () => 'foliage-v1'
  if (material.map) {
    material.map.anisotropy = anisotropy
    material.map.needsUpdate = true
  }
  material.needsUpdate = true
  return material
}
