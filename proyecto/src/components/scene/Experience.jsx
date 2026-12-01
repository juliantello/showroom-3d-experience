import ShowroomCamera from '../camera/ShowroomCamera.jsx'
import PlayerControls from '../navigation/PlayerControls.jsx'
import Lights from './Lights.jsx'
import Room from './Room.jsx'
import Exterior from './Exterior.jsx'
import ProductDisplay from './ProductDisplay.jsx'
import StoreDecor from './store/StoreDecor.jsx'
import { PRODUCTS } from '../../data/products.js'
import { DEFAULT_MODE, EXPERIENCE_MODES } from '../../config/sceneConfig.js'

/**
 * Composición de la escena: cámara, navegación, luces, sala, exterior y exhibidores.
 * viewpoint / resetToken / lighting provienen de la Configuración (Wireframe 4).
 * mode: modo de recorrido; decide qué controlador mueve la cámara, para que
 *   nunca haya dos componentes moviéndola a la vez.
 * controlsEnabled: false mientras la interfaz HTML tiene el control del teclado.
 */
export default function Experience({
  selectedId,
  onSelect,
  viewpoint,
  resetToken,
  lighting,
  mode = DEFAULT_MODE,
  controlsEnabled = true,
}) {
  return (
    <>
      <ShowroomCamera />
      {mode === EXPERIENCE_MODES.free && (
        <PlayerControls viewpoint={viewpoint} resetToken={resetToken} inputEnabled={controlsEnabled} />
      )}
      <Lights preset={lighting} />
      <Room />
      <Exterior />
      <StoreDecor />
      {PRODUCTS.map((product, index) => (
        <ProductDisplay
          key={product.id}
          product={product}
          isSelected={product.id === selectedId}
          onSelect={onSelect}
          animationPhase={index * 2.1}
        />
      ))}
    </>
  )
}
