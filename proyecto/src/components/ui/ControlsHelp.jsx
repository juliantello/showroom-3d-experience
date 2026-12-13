import './ControlsHelp.css'

const MOVE_ITEM = { keys: ['W', 'A', 'S', 'D'], label: 'o flechas para moverse' }
const WALK_ITEM = { keys: ['W', 'A', 'S', 'D'], label: 'o flechas para caminar con el avatar' }
const LOOK_ITEM = { keys: ['Arrastrar'], label: 'con el mouse para mirar' }
const CLICK_ITEM = { keys: ['Clic'], label: 'en un producto para ver su información' }
const ORBIT_ITEM = { keys: ['Arrastrar'], label: 'con el mouse para girar la cámara' }

/**
 * Ayuda de controles (Wireframe 2: "ayudas de teclado/mouse").
 * Con una perspectiva no transitable (vista aérea, vista exterior) se avisa
 * que el teclado está desactivado; viewLabel es el nombre de esa perspectiva.
 * En el modo avatar (avatarMode) se muestran sus controles, incluida la órbita
 * de la cámara en tercera persona (H5).
 * No captura eventos del puntero para no interferir con la escena.
 */
export default function ControlsHelp({ walkable = true, viewLabel = 'Esta vista', avatarMode = false }) {
  let items = walkable ? [MOVE_ITEM, LOOK_ITEM, CLICK_ITEM] : [LOOK_ITEM, CLICK_ITEM]
  if (avatarMode) items = [WALK_ITEM, ORBIT_ITEM, CLICK_ITEM]

  return (
    <aside className="controls-help" aria-label="Controles">
      {!avatarMode && !walkable && (
        <p className="controls-help__notice">
          {viewLabel}: para caminar elige otra perspectiva en Configuración.
        </p>
      )}
      {items.map((item) => (
        <p key={item.label} className="controls-help__row">
          {item.keys.map((key) => (
            <kbd key={key} className="controls-help__key">
              {key}
            </kbd>
          ))}
          <span>{item.label}</span>
        </p>
      ))}
    </aside>
  )
}
