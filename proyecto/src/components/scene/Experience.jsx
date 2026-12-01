import { lazy, Suspense } from 'react'
import ShowroomCamera from '../camera/ShowroomCamera.jsx'
import PlayerControls from '../navigation/PlayerControls.jsx'
import Lights from './Lights.jsx'
import Room from './Room.jsx'
import Exterior from './Exterior.jsx'
import ProductDisplay from './ProductDisplay.jsx'
import StoreDecor from './store/StoreDecor.jsx'
import { PRODUCTS } from '../../data/products.js'
import { DEFAULT_MODE, EXPERIENCE_MODES } from '../../config/sceneConfig.js'
import { PHYSICS_DEBUG } from '../../config/debug.js'

// Rapier (WASM) se descarga solo cuando se usa la física.
const PhysicsLayer = lazy(() => import('../physics/PhysicsLayer.jsx'))

/**
 * Composición de la escena: cámara, navegación, luces, sala, exterior y exhibidores.
 * viewpoint / resetToken / lighting provienen de la Configuración (Wireframe 4).
 * mode: modo de recorrido; decide qué controlador mueve la cámara, para que
 *   nunca haya dos componentes moviéndola a la vez.
 * controlsEnabled: false mientras la interfaz HTML tiene el control del teclado.
 *
 * La física (Rapier) se monta solo en el modo avatar, o con ?fisica en la URL
 * para ver los colliders. Tiene su propio Suspense: mientras se descarga el
 * motor, el resto de la escena sigue visible.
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
  const physicsEnabled = mode === EXPERIENCE_MODES.avatar || PHYSICS_DEBUG

  return (
    <>
      <ShowroomCamera />
      {mode === EXPERIENCE_MODES.free && (
        <PlayerControls viewpoint={viewpoint} resetToken={resetToken} inputEnabled={controlsEnabled} />
      )}
      <Lights preset={lighting} />
      <Room />
      <Exterior />
      {physicsEnabled && (
        <Suspense fallback={null}>
          <PhysicsLayer debug={PHYSICS_DEBUG} />
        </Suspense>
      )}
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
