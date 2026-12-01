import './ControlsHelp.css'

const MOVE_ITEM = { keys: ['W', 'A', 'S', 'D'], label: 'o flechas para moverse' }
const LOOK_ITEM = { keys: ['Arrastrar'], label: 'con el mouse para mirar' }
const CLICK_ITEM = { keys: ['Clic'], label: 'en un producto para ver su información' }

/**
 * Ayuda de controles (Wireframe 2: "ayudas de teclado/mouse").
 * Con una perspectiva no transitable (vista aérea, vista exterior) se avisa
 * que el teclado está desactivado; viewLabel es el nombre de esa perspectiva.
 * No captura eventos del puntero para no interferir con la escena.
 */
export default function ControlsHelp({ walkable = true, viewLabel = 'Esta vista' }) {
  const items = walkable ? [MOVE_ITEM, LOOK_ITEM, CLICK_ITEM] : [LOOK_ITEM, CLICK_ITEM]

  return (
    <aside className="controls-help" aria-label="Controles">
      {!walkable && (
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
