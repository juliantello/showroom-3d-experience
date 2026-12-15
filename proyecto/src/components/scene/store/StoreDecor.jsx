import BrandSign from './BrandSign.jsx'
import AdScreen from './AdScreen.jsx'
import Counter from './Counter.jsx'
import Vitrine from './Vitrine.jsx'
import { AD_SCREENS, SHELVES } from '../../../data/storeLayout.js'

/**
 * Ambientación de tienda de tecnología: letrero de marca, pantallas
 * publicitarias, mostrador y vitrinas de vidrio (M3). La distribución está en
 * data/storeLayout.js y las colisiones del mobiliario en utils/collision.js
 * y physics/colliderLayout.js.
 *
 * S4c: selectedId / onSelect llegan al quiosco del mostrador; soundEnabled, a la
 * TV con el video promocional; avatarPositionRef, al quiosco (se oculta si el avatar
 * lo tapa).
 */
export default function StoreDecor({ selectedId = null, onSelect, soundEnabled = false, avatarPositionRef = null }) {
  return (
    <group>
      <BrandSign castShadow />
      <Counter selectedId={selectedId} onSelect={onSelect} avatarPositionRef={avatarPositionRef} />
      {SHELVES.map((shelf) => (
        <Vitrine key={shelf.id} position={shelf.position} rotationY={shelf.rotationY} theme={shelf.theme} />
      ))}
      {AD_SCREENS.map((screen) => (
        <AdScreen key={screen.id} screen={screen} soundEnabled={soundEnabled} />
      ))}
    </group>
  )
}
