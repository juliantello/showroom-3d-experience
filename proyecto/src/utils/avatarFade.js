/**
 * Desvanecido del avatar (inspección del producto y cámara muy cerca).
 * Sin React, para probarlo con node:test.
 *
 * La mezcla alfa normal no sirve para el modelo humano: al no escribir
 * profundidad se ven los ojos y la boca por dentro de la cabeza, y los
 * materiales con alphaTest (pelo, cejas) desaparecen de golpe en cuanto la
 * opacidad baja de su umbral. Por eso se usa alphaHash (tramado): cada píxel se
 * dibuja entero o no se dibuja, con profundidad correcta, y el umbral se
 * escala con la opacidad.
 */

const OPAQUE = 0.999

/**
 * Opacidad del siguiente fotograma. Durante la inspección baja hasta 0 en
 * `duration` segundos; al volver sube igual de despacio hasta `target`
 * (la que pide la cámara en tercera persona). Si la cámara se acerca de golpe,
 * baja a `target` de inmediato para no tapar la vista.
 */
export function nextAvatarOpacity(current, { hidden, target, delta, duration }) {
  const step = duration > 0 ? delta / duration : 1
  if (hidden) return Math.max(0, current - step)
  return Math.min(target, current + step)
}

/** Aplica la opacidad a todas las mallas de `root`; con 0 deja de dibujarse (también su sombra). */
export function applyAvatarOpacity(root, opacity) {
  root.visible = opacity > 0
  const faded = opacity < OPAQUE
  root.traverse((object) => {
    if (!object.isMesh) return
    const { material } = object
    // Umbral original (pelo, cejas y pestañas): se guarda la primera vez.
    material.userData.alphaTest ??= material.alphaTest
    material.opacity = faded ? opacity : 1
    if (opacity > 0) material.alphaTest = material.userData.alphaTest * material.opacity
    if (material.alphaHash !== faded) {
      material.alphaHash = faded
      material.needsUpdate = true
    }
  })
}
