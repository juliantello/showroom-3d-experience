import { useCallback, useState } from 'react'
import { APP_INFO } from '../../data/appInfo.js'
import { findProductById } from '../../data/products.js'
import { DEFAULT_LIGHTING, DEFAULT_MODE, DEFAULT_VIEWPOINT, EXPERIENCE_MODES, VIEWPOINTS } from '../../config/sceneConfig.js'
import { useShowroomSound } from '../../hooks/useShowroomSound.js'
import { useActionKeys } from '../../hooks/useActionKeys.js'
import { interactAction } from '../../utils/productProximity.js'
import { cancelAction, inspectAction } from '../../utils/inspectionCamera.js'
import { matcapToggle } from '../../utils/matcapSwap.js'
import ShowroomCanvas from '../scene/ShowroomCanvas.jsx'
import ControlsHelp from './ControlsHelp.jsx'
import InteractionPrompt from './InteractionPrompt.jsx'
import ProductPanel from './ProductPanel.jsx'
import SettingsDialog from './SettingsDialog.jsx'
import './ShowroomLayout.css'

const DEFAULT_SETTINGS = {
  lighting: DEFAULT_LIGHTING,
  viewpoint: DEFAULT_VIEWPOINT,
  // S4c: activado por defecto. Los navegadores exigen un gesto del usuario antes de
  // reproducir audio: el clic en «Entrar» de la bienvenida ya lo es.
  sound: true,
  mode: DEFAULT_MODE, // modo de recorrido (ver sceneConfig.EXPERIENCE_MODES)
}

/**
 * Vista principal (Wireframes 2, 3 y 4).
 * Encabezado con nombre, "Reiniciar recorrido", "Configuración" y "Salir";
 * el área central aloja el Canvas 3D y las capas HTML (ayuda de controles,
 * panel del producto y diálogo de configuración).
 *
 * Es dueña del estado de selección y de la configuración porque los
 * comparten la escena 3D y la interfaz 2D.
 */
export default function ShowroomLayout({ onExit }) {
  const [selectedId, setSelectedId] = useState(null)
  // Producto al alcance del avatar (H8); null en Vista libre.
  const [nearbyId, setNearbyId] = useState(null)
  // Cuenta las selecciones: cada una dispara la respuesta animada del producto (H9).
  const [selectionToken, setSelectionToken] = useState(0)
  // Inspección del producto seleccionado (H10): solo tiene efecto con el panel abierto.
  const [inspectRequested, setInspectRequested] = useState(false)
  // Vista «Ver forma» (matcap, S4c): solo durante la inspección; se apaga al salir de ella.
  const [matcapRequested, setMatcapRequested] = useState(false)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Se incrementa en cada reinicio para que la cámara vuelva a la entrada
  // aunque el punto de vista elegido ya sea "entrada".
  const [resetToken, setResetToken] = useState(0)

  const selectedProduct = findProductById(selectedId)
  const viewpoint = VIEWPOINTS[settings.viewpoint]
  const playChime = useShowroomSound(settings.sound)
  // Con el diálogo de Configuración abierto, el teclado pertenece a la
  // interfaz HTML: la escena no se mueve ni procesa teclas de acción.
  const controlsEnabled = !settingsOpen
  const avatarMode = settings.mode === EXPERIENCE_MODES.avatar
  // Con el panel abierto el avatar se detiene hasta cerrarlo (Esc, E o ×):
  // así las teclas no mueven al personaje mientras se lee la información.
  const movementLocked = avatarMode && selectedId !== null
  const inspecting = inspectRequested && selectedId !== null
  const matcapActive = inspecting && matcapRequested

  const clearSelection = useCallback(() => {
    setSelectedId(null)
    setInspectRequested(false)
    setMatcapRequested(false)
  }, [])

  // Tecla I o botón del panel: empieza o termina la inspección.
  const toggleInspection = () => {
    const action = inspectAction(inspecting, selectedId)
    if (action) setInspectRequested(action === 'start')
    if (action === 'stop') setMatcapRequested(false)
  }

  // Tecla M o botón del panel: «Ver forma» durante la inspección.
  const toggleMatcap = () => setMatcapRequested(matcapToggle(inspecting, matcapActive))

  // Esc: primero vuelve de la inspección; si no se inspecciona, cierra el panel.
  const cancel = () => {
    const action = cancelAction(inspecting, selectedId)
    if (action === 'stop-inspection') {
      setInspectRequested(false)
      setMatcapRequested(false)
    }
    else if (action === 'close-panel') clearSelection()
  }

  const selectProduct = useCallback(
    (id) => {
      setSelectedId(id)
      setSelectionToken((token) => token + 1)
      playChime()
    },
    [playChime],
  )

  // E (solo en el modo avatar): abre el panel del producto cercano o cierra el
  // que esté abierto. Esc: ver cancel.
  const interact = () => {
    if (!avatarMode) return
    const action = interactAction(nearbyId, selectedId)
    if (action === 'open') selectProduct(nearbyId)
    else if (action === 'close') clearSelection()
  }
  useActionKeys({ interact, inspect: toggleInspection, matcap: toggleMatcap, cancel }, controlsEnabled)

  const updateSettings = useCallback((changes) => {
    // Cambiar de modo termina la inspección (la cámara pasa a otro controlador).
    if ('mode' in changes) {
      setInspectRequested(false)
      setMatcapRequested(false)
    }
    setSettings((current) => ({ ...current, ...changes }))
  }, [])

  const restartTour = useCallback(() => {
    setSelectedId(null)
    setInspectRequested(false)
    setMatcapRequested(false)
    setSettings((current) => ({ ...current, viewpoint: DEFAULT_VIEWPOINT }))
    setResetToken((token) => token + 1)
    setSettingsOpen(false)
  }, [])

  return (
    <div className="showroom">
      <header className="showroom__header">
        <h1 className="showroom__title">{APP_INFO.title}</h1>
        <nav className="showroom__actions" aria-label="Acciones del recorrido">
          <button type="button" className="btn btn--ghost" onClick={restartTour}>
            Reiniciar recorrido
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setSettingsOpen(true)}
            aria-haspopup="dialog"
          >
            Configuración
          </button>
          <button type="button" className="btn btn--ghost" onClick={onExit}>
            Salir
          </button>
        </nav>
      </header>

      <main className="showroom__stage">
        <ShowroomCanvas
          selectedId={selectedId}
          onSelect={selectProduct}
          onClearSelection={clearSelection}
          viewpoint={viewpoint}
          resetToken={resetToken}
          lighting={settings.lighting}
          mode={settings.mode}
          controlsEnabled={controlsEnabled}
          movementLocked={movementLocked}
          onNearbyChange={setNearbyId}
          nearbyId={avatarMode ? nearbyId : null}
          selectionToken={selectionToken}
          inspectedId={inspecting ? selectedId : null}
          soundEnabled={settings.sound}
          matcapId={matcapActive ? selectedId : null}
        />
        <ControlsHelp
          walkable={viewpoint.walkable}
          viewLabel={viewpoint.label}
          avatarMode={avatarMode}
          inspecting={inspecting}
        />
        <InteractionPrompt product={avatarMode && !selectedId && !settingsOpen ? findProductById(nearbyId) : null} />
        <ProductPanel
          product={selectedProduct}
          onClose={clearSelection}
          inspecting={inspecting}
          onToggleInspection={toggleInspection}
          matcap={matcapActive}
          onToggleMatcap={toggleMatcap}
          closeHint={
            inspecting
              ? 'M para ver la forma · Esc o I para volver al recorrido'
              : avatarMode
                ? 'I para inspeccionar · Esc o E para cerrar y seguir el recorrido'
                : 'I para inspeccionar · Esc para cerrar'
          }
        />
      </main>

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onRestart={restartTour}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}
