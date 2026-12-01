import ShowroomCamera from '../camera/ShowroomCamera.jsx'
import PlayerControls from '../navigation/PlayerControls.jsx'
import Lights from './Lights.jsx'
import Room from './Room.jsx'
import ProductDisplay from './ProductDisplay.jsx'
import StoreDecor from './store/StoreDecor.jsx'
import { PRODUCTS } from '../../data/products.js'

/**
 * Composición de la escena: cámara, navegación, luces, sala y exhibidores.
 * viewpoint / resetToken / lighting provienen de la Configuración (Wireframe 4).
 */
export default function Experience({ selectedId, onSelect, viewpoint, resetToken, lighting }) {
  return (
    <>
      <ShowroomCamera />
      <PlayerControls viewpoint={viewpoint} resetToken={resetToken} />
      <Lights preset={lighting} />
      <Room />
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
