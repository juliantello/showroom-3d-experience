/**
 * Vista «Ver forma» de la inspección (Sprint 4, S4c): cambia temporalmente los
 * materiales de un modelo por un matcap y los restaura después.
 *
 * Un matcap («material capture») colorea cada punto según su normal vista desde
 * la cámara, con la imagen de una esfera ya iluminada (blender/matcap.py): sin
 * texturas ni luces de la escena, solo se ve el modelado.
 *
 * Funciona con cualquier objeto con traverse() (Object3D de Three.js), así se
 * prueba en node:test sin navegador.
 */

/**
 * Pone `material` en todas las mallas de `root` (no en sprites, líneas ni puntos)
 * y devuelve la función que restaura los originales. Llamarla dos veces no hace nada.
 */
export function applyMatcap(root, material) {
  const originals = new Map()
  root.traverse((object) => {
    if (!object.isMesh || !object.material || object.material === material) return
    originals.set(object, object.material)
    object.material = material
  })
  return () => {
    for (const [mesh, original] of originals) mesh.material = original
    originals.clear()
  }
}

/** Tecla M o botón: el matcap solo se puede activar durante la inspección. */
export const matcapToggle = (inspecting, active) => (inspecting ? !active : false)
