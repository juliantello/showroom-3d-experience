import Pedestal from './Pedestal.jsx'
import ProductLabel from './ProductLabel.jsx'
import { PRODUCT_COMPONENTS } from '../products/index.js'
import { DISPLAY_HEIGHT } from '../../data/products.js'

const LABEL_OFFSET_Y = 1.05

/**
 * Agrupa un exhibidor, el producto que se apoya sobre él y su rótulo.
 */
export default function ProductDisplay({ product }) {
  const ProductModel = PRODUCT_COMPONENTS[product.type]

  return (
    <group position={product.position}>
      <Pedestal />

      <group position-y={DISPLAY_HEIGHT} rotation-y={product.rotationY}>
        {ProductModel && <ProductModel />}
      </group>

      <ProductLabel text={product.name} position={[0, DISPLAY_HEIGHT + LABEL_OFFSET_Y, 0]} />
    </group>
  )
}
