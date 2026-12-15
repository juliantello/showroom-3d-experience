/**
 * Filtrado anisótropo para los suelos con texturas que se repiten (M5, M6).
 * Un suelo visto muy de canto emborrona sus juntas a lo lejos; con filtrado
 * anisótropo se mantienen nítidas. Se aplica a los mapas de color, rugosidad y
 * normales de los materiales cuyo nombre está en `materialNames`.
 *
 * Devuelve cuántas texturas cambió (las que ya tenían ese valor no se tocan,
 * así no se vuelven a subir a la GPU).
 */
export function applyAnisotropy(root, materialNames, anisotropy) {
  const names = new Set(materialNames)
  let changed = 0
  root.traverse((object) => {
    if (!object.isMesh || !names.has(object.material?.name)) return
    const { map, roughnessMap, normalMap } = object.material
    for (const texture of [map, roughnessMap, normalMap]) {
      if (texture && texture.anisotropy !== anisotropy) {
        texture.anisotropy = anisotropy
        texture.needsUpdate = true
        changed += 1
      }
    }
  })
  return changed
}
