import ShowroomCamera from '../camera/ShowroomCamera.jsx'
import Lights from './Lights.jsx'
import Room from './Room.jsx'
import ProductDisplay from './ProductDisplay.jsx'
import { PRODUCTS } from '../../data/products.js'

/**
 * Composición de la escena: cámara, luces, sala y exhibidores.
 */
export default function Experience() {
  return (
    <>
      <ShowroomCamera />
      <Lights />
      <Room />
      {PRODUCTS.map((product) => (
        <ProductDisplay key={product.id} product={product} />
      ))}
    </>
  )
}
