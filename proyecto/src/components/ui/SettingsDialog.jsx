import { useEffect, useRef } from 'react'
import { EXPERIENCE_MODES, LIGHTING_PRESETS, MODE_OPTIONS, VIEWPOINTS } from '../../config/sceneConfig.js'
import './SettingsDialog.css'

/**
 * Configuración (Wireframe 4): modo de recorrido, iluminación, perspectiva,
 * sonido y reinicio. Las perspectivas solo se aplican en Vista libre.
 * Usa <dialog> nativo en modo modal: atrapa el foco, se cierra con Esc
 * y deja ver la escena detrás, así los cambios se aprecian al instante.
 *
 * settings: { mode, lighting, viewpoint, sound }
 * onChange(partialSettings): aplica un cambio.
 */
export default function SettingsDialog({ open, settings, onChange, onRestart, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const isFreeMode = settings.mode === EXPERIENCE_MODES.free

  // Clic en el fondo (fuera del contenido) cierra el diálogo.
  const handleClick = (event) => {
    if (event.target === dialogRef.current) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="settings"
      aria-labelledby="settings-title"
      onClose={onClose}
      onClick={handleClick}
    >
      <div className="settings__content">
        <header className="settings__header">
          <h2 id="settings-title" className="settings__title">
            Configuración
          </h2>
          <button type="button" className="settings__close" onClick={onClose} aria-label="Cerrar configuración">
            ×
          </button>
        </header>

        <fieldset className="settings__group">
          <legend className="settings__legend">Modo de recorrido</legend>
          <div className="settings__options settings__options--stacked">
            {Object.entries(MODE_OPTIONS).map(([id, option]) => (
              <label key={id} className="settings__option">
                <input
                  type="radio"
                  name="mode"
                  value={id}
                  checked={settings.mode === id}
                  onChange={() => onChange({ mode: id })}
                />
                <span>
                  {option.label}
                  <small className="settings__hint">{option.description}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="settings__group">
          <legend className="settings__legend">Iluminación</legend>
          <div className="settings__options">
            {Object.entries(LIGHTING_PRESETS).map(([id, preset]) => (
              <label key={id} className="settings__option">
                <input
                  type="radio"
                  name="lighting"
                  value={id}
                  checked={settings.lighting === id}
                  onChange={() => onChange({ lighting: id })}
                />
                <span>{preset.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="settings__group" disabled={!isFreeMode}>
          <legend className="settings__legend">Perspectiva de cámara</legend>
          {!isFreeMode && <p className="settings__hint">Disponible en el modo Vista libre.</p>}
          <div className="settings__options settings__options--stacked">
            {Object.entries(VIEWPOINTS).map(([id, viewpoint]) => (
              <label key={id} className="settings__option">
                <input
                  type="radio"
                  name="viewpoint"
                  value={id}
                  checked={settings.viewpoint === id}
                  onChange={() => onChange({ viewpoint: id })}
                />
                <span>
                  {viewpoint.label}
                  <small className="settings__hint">{viewpoint.description}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="settings__group">
          <legend className="settings__legend">Sonido</legend>
          <label className="settings__switch">
            <input
              type="checkbox"
              role="switch"
              aria-label="Sonido"
              checked={settings.sound}
              onChange={(event) => onChange({ sound: event.target.checked })}
            />
            <span>{settings.sound ? 'Activado' : 'Desactivado'}</span>
          </label>
        </fieldset>

        <footer className="settings__footer">
          <button type="button" className="btn btn--ghost" onClick={onRestart}>
            Reiniciar recorrido
          </button>
          <button type="button" className="btn btn--primary settings__done" onClick={onClose}>
            Listo
          </button>
        </footer>
      </div>
    </dialog>
  )
}
