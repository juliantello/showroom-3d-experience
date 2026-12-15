import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import ShowroomCamera from '../camera/ShowroomCamera.jsx'
import PlayerControls from '../navigation/PlayerControls.jsx'
import Lights from './Lights.jsx'
import Sky from './Sky.jsx'
import Room from './Room.jsx'
import Exterior from './Exterior.jsx'
import ProductDisplay from './ProductDisplay.jsx'
import StoreDecor from './store/StoreDecor.jsx'
import AutomaticDoor from './door/AutomaticDoor.jsx'
import ProductProximity from '../avatar/ProductProximity.jsx'
import InspectionCamera from '../camera/InspectionCamera.jsx'
import { isInsideStore } from '../../data/buildingLayout.js'
import { findProductById, PRODUCTS } from '../../data/products.js'
import { DEFAULT_MODE, DEFAULT_VIEWPOINT, EXPERIENCE_MODES, VIEWPOINTS } from '../../config/sceneConfig.js'
import { HELPERS_DEBUG, PERF_DEBUG, PHYSICS_DEBUG, THUMBNAILS_DEBUG } from '../../config/debug.js'
import { createDoorState } from '../../utils/automaticDoor.js'
import { loadAvatarController, loadDoorColliders, loadPhysicsLayer } from '../../loaders.js'
import { preloadAvatar } from './preloads.js'

// Rapier (WASM) va en un fragmento aparte; la bienvenida lo precarga (H11, loaders.js).
const PhysicsLayer = lazy(loadPhysicsLayer)
const AvatarController = lazy(loadAvatarController)
const DoorColliders = lazy(loadDoorColliders)
// Panel de rendimiento (?perf, H11): fuera del paquete normal.
const PerfOverlay = lazy(() => import('../debug/PerfOverlay.jsx'))
// Ayudantes de Three.js (?helpers, S4c): también fuera del paquete normal.
const SceneHelpers = lazy(() => import('../debug/SceneHelpers.jsx'))
// Miniaturas de los productos (?miniaturas).
const ThumbnailStudio = lazy(() => import('../debug/ThumbnailStudio.jsx'))

// El GLB del avatar empieza a bajar con la escena, en paralelo con Rapier (H11).
preloadAvatar()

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
 *
 * Si el usuario cambia a Vista libre durante la sesión, la cámara está donde
 * la dejó el avatar (quizá fuera de la sala): PlayerControls viaja entonces
 * a la perspectiva elegida (travelOnMount). También al entrar con una perspectiva
 * guardada distinta de la Entrada (settingsStorage.js).
 *
 * Puerta automática (H7): la parte visible está siempre montada; en el modo
 * avatar la abre el sensor de Rapier (DoorColliders, que también mueve los
 * colliders de las hojas) y en Vista libre, la cercanía de la cámara.
 *
 * Interacción (H8): en el modo avatar, ProductProximity avisa con
 * onNearbyChange qué producto está al alcance; movementLocked detiene al
 * avatar mientras el panel del producto está abierto.
 *
 * Respuesta animada (H9): en el modo avatar, cada selección (selectionToken)
 * hace que el producto seleccionado reproduzca su reacción; en Vista libre se
 * conserva el giro de los Sprint 1-2.
 *
 * Inspección (H10): con inspectedId, InspectionCamera toma la cámara (cameraLock)
 * y la hace orbitar alrededor del producto; el producto deja de girar.
 *
 * Shaders (Sprint 4): nearbyId (producto al alcance) enciende el aro y el halo
 * de su exhibidor (Pedestal.jsx).
 *
 * S4c: soundEnabled llega a la TV con el video promocional (sonido 3D); onSelect
 * y selectedId, al quiosco HTML del mostrador; matcapId es el producto que se
 * dibuja con el matcap «Ver forma» durante la inspección. ?helpers monta SceneHelpers.
 *
 * Los productos (y el quiosco) solo responden al puntero con el visitante dentro de
 * la tienda: la fachada es de vidrio y desde la plaza se ven, pero no se seleccionan.
 */
export default function Experience({
  selectedId,
  onSelect,
  viewpoint,
  resetToken,
  lighting,
  mode = DEFAULT_MODE,
  controlsEnabled = true,
  movementLocked = false,
  onNearbyChange,
  selectionToken = 0,
  inspectedId = null,
  nearbyId = null,
  soundEnabled = false,
  matcapId = null,
}) {
  const isAvatarMode = mode === EXPERIENCE_MODES.avatar
  const physicsEnabled = isAvatarMode || PHYSICS_DEBUG

  // ¿Ha cambiado el modo desde el montaje? (patrón de React para derivar
  // estado de un cambio de props, sin efectos).
  const [previousMode, setPreviousMode] = useState(mode)
  const [modeChanged, setModeChanged] = useState(false)
  const doorState = useRef(createDoorState())
  const avatarPosition = useRef(null)
  const cameraLock = useRef(false)
  if (mode !== previousMode) {
    setPreviousMode(mode)
    setModeChanged(true)
  }

  // El visitante es el avatar o, en Vista libre, la cámara.
  const getState = useThree((state) => state.get)
  const canInteract = useCallback(
    () => isInsideStore(isAvatarMode ? avatarPosition.current : getState().camera.position),
    [isAvatarMode, getState],
  )
  const selectFromInside = useCallback(
    (id) => {
      if (canInteract()) onSelect(id)
    },
    [canInteract, onSelect],
  )

  return (
    <>
      <ShowroomCamera />
      {PERF_DEBUG && (
        <Suspense fallback={null}>
          <PerfOverlay />
        </Suspense>
      )}
      {HELPERS_DEBUG && (
        <Suspense fallback={null}>
          {/* key: el ambiente Día añade la luz del sol */}
          <SceneHelpers key={lighting} />
        </Suspense>
      )}
      {THUMBNAILS_DEBUG && (
        <Suspense fallback={null}>
          <ThumbnailStudio />
        </Suspense>
      )}
      {mode === EXPERIENCE_MODES.free && (
        <PlayerControls
          viewpoint={viewpoint}
          resetToken={resetToken}
          inputEnabled={controlsEnabled}
          travelOnMount={modeChanged || viewpoint !== VIEWPOINTS[DEFAULT_VIEWPOINT]}
          cameraLock={cameraLock}
        />
      )}
      <InspectionCamera product={findProductById(inspectedId)} lock={cameraLock} inputEnabled={controlsEnabled} />
      <Lights preset={lighting} />
      <Sky preset={lighting} />
      <Room lighting={lighting} />
      <Exterior />
      <AutomaticDoor state={doorState} sensor={isAvatarMode ? 'physics' : 'camera'} />
      {physicsEnabled && (
        <Suspense fallback={null}>
          <PhysicsLayer debug={PHYSICS_DEBUG}>
            {isAvatarMode && (
              <AvatarController
                inputEnabled={controlsEnabled}
                movementLocked={movementLocked}
                resetToken={resetToken}
                positionRef={avatarPosition}
                cameraLock={cameraLock}
              />
            )}
            {isAvatarMode && <DoorColliders state={doorState} />}
            {isAvatarMode && <ProductProximity positionRef={avatarPosition} onChange={onNearbyChange} />}
          </PhysicsLayer>
        </Suspense>
      )}
      <StoreDecor
        selectedId={selectedId}
        onSelect={selectFromInside}
        soundEnabled={soundEnabled}
        avatarPositionRef={isAvatarMode ? avatarPosition : null}
      />
      {PRODUCTS.map((product, index) => (
        <ProductDisplay
          key={product.id}
          product={product}
          isSelected={product.id === selectedId}
          onSelect={selectFromInside}
          canInteract={canInteract}
          animationPhase={index * 2.1}
          spinOnSelect={!isAvatarMode && !inspectedId}
          reactionToken={isAvatarMode && product.id === selectedId ? selectionToken : 0}
          isNearby={isAvatarMode && product.id === nearbyId}
          matcap={product.id === matcapId}
        />
      ))}
    </>
  )
}
