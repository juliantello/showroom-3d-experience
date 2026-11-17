import './ControlsHelp.css'

const HELP_ITEMS = [
  { keys: ['W', 'A', 'S', 'D'], label: 'o flechas para moverse' },
  { keys: ['Arrastrar'], label: 'con el mouse para mirar' },
  { keys: ['Clic'], label: 'en un producto para ver su información' },
]

/**
 * Ayuda de controles (Wireframe 2: "ayudas de teclado/mouse").
 * No captura eventos del puntero para no interferir con la escena.
 */
export default function ControlsHelp() {
  return (
    <aside className="controls-help" aria-label="Controles">
      {HELP_ITEMS.map((item) => (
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
