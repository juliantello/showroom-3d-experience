import BrandSign from './BrandSign.jsx'
import AdScreen from './AdScreen.jsx'
import Counter from './Counter.jsx'
import Shelf from './Shelf.jsx'
import { AD_SCREENS, SHELVES } from '../../../data/storeLayout.js'

/**
 * Ambientación de tienda de tecnología: letrero de marca, pantallas
 * publicitarias, mostrador y estanterías. La distribución está en
 * data/storeLayout.js y las colisiones del mobiliario en utils/collision.js.
 */
export default function StoreDecor() {
  return (
    <group>
      <BrandSign />
      <Counter />
      {SHELVES.map((shelf) => (
        <Shelf key={shelf.id} position={shelf.position} rotationY={shelf.rotationY} />
      ))}
      {AD_SCREENS.map((screen) => (
        <AdScreen key={screen.id} screen={screen} />
      ))}
    </group>
  )
}
