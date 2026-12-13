import { useCallback, useState } from 'react'
import { APP_INFO } from '../../data/appInfo.js'
import { findProductById } from '../../data/products.js'
import { DEFAULT_LIGHTING, DEFAULT_MODE, DEFAULT_VIEWPOINT, EXPERIENCE_MODES, VIEWPOINTS } from '../../config/sceneConfig.js'
import { useShowroomSound } from '../../hooks/useShowroomSound.js'
import { useActionKeys } from '../../hooks/useActionKeys.js'
import ShowroomCanvas from '../scene/ShowroomCanvas.jsx'
import ControlsHelp from './ControlsHelp.jsx'
import ProductPanel from './ProductPanel.jsx'
import SettingsDialog from './SettingsDialog.jsx'
import './ShowroomLayout.css'

const DEFAULT_SETTINGS = {
  lighting: DEFAULT_LIGHTING,
  viewpoint: DEFAULT_VIEWPOINT,
  sound: false, // los navegadores no permiten audio sin un gesto del usuario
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

  const clearSelection = useCallback(() => setSelectedId(null), [])

  // Esc cierra el panel del producto.
  useActionKeys({ cancel: clearSelection }, controlsEnabled)

  const selectProduct = useCallback(
    (id) => {
      setSelectedId(id)
      playChime()
    },
    [playChime],
  )

  const updateSettings = useCallback((changes) => {
    setSettings((current) => ({ ...current, ...changes }))
  }, [])

  const restartTour = useCallback(() => {
    setSelectedId(null)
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
        />
        <ControlsHelp
          walkable={viewpoint.walkable}
          viewLabel={viewpoint.label}
          avatarMode={settings.mode === EXPERIENCE_MODES.avatar}
        />
        <ProductPanel product={selectedProduct} onClose={clearSelection} />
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
