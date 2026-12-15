import { useGLTF } from '@react-three/drei'
import { AVATAR_MODEL } from '../../config/sceneConfig.js'
import { SHELF_THEMES } from '../../data/storeLayout.js'
import { modelUrl } from '../../utils/assets.js'

/**
 * Precargas de modelos que no dependen de un componente concreto (H11).
 */

/**
 * Avatar: se pide junto con la escena. Su componente (HumanAvatar) vive en el
 * fragmento de la física, que espera a Rapier (~840 KB); si el GLB se pidiera
 * desde allí, empezaría a bajar solo cuando hubiera llegado el motor.
 */
export function preloadAvatar() {
  useGLTF.preload(modelUrl(AVATAR_MODEL.name))
}

/**
 * Contenido de las vitrinas (2,6 MB, decorado): lo último de la precarga de la
 * bienvenida, para no quitar ancho de banda a la escena, el avatar y la física.
 * Si el usuario entra antes, cada vitrina lo pide al terminar de cargar.
 */
export function preloadStock() {
  for (const theme of Object.keys(SHELF_THEMES)) useGLTF.preload(modelUrl(`stock-${theme}`))
}
