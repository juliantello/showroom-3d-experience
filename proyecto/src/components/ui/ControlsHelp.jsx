import './ControlsHelp.css'

const MOVE_ITEM = { keys: ['W', 'A', 'S', 'D'], label: 'o flechas para moverse' }
const WALK_ITEM = { keys: ['W', 'A', 'S', 'D'], label: 'o flechas para caminar con el avatar' }
const LOOK_ITEM = { keys: ['Arrastrar'], label: 'con el mouse para mirar' }
const CLICK_ITEM = { keys: ['Clic'], label: 'en un producto para ver su información' }
const ORBIT_ITEM = { keys: ['Arrastrar'], label: 'con el mouse para girar la cámara' }
const INTERACT_ITEM = { keys: ['E'], label: 'cerca de un producto para interactuar' }
const INSPECT_ORBIT_ITEM = { keys: ['Arrastrar'], label: 'para girar alrededor del producto' }
const INSPECT_ZOOM_ITEM = { keys: ['Rueda'], label: 'para acercar o alejar' }
const INSPECT_SHAPE_ITEM = { keys: ['M'], label: 'para ver solo la forma (matcap)' }
const INSPECT_EXIT_ITEM = { keys: ['Esc', 'I'], label: 'para volver al recorrido' }

/**
 * Ayuda de controles (Wireframe 2: "ayudas de teclado/mouse").
 * Con una perspectiva no transitable (vista aérea, vista exterior) se avisa
 * que el teclado está desactivado; viewLabel es el nombre de esa perspectiva.
 * En el modo avatar (avatarMode) se muestran sus controles, incluida la órbita
 * de la cámara en tercera persona (H5) y la tecla E (H8). Durante la inspección
 * (H10) solo se muestran sus controles.
 * No captura eventos del puntero para no interferir con la escena.
 */
export default function ControlsHelp({ walkable = true, viewLabel = 'Esta vista', avatarMode = false, inspecting = false }) {
  let items = walkable ? [MOVE_ITEM, LOOK_ITEM, CLICK_ITEM] : [LOOK_ITEM, CLICK_ITEM]
  if (avatarMode) items = [WALK_ITEM, ORBIT_ITEM, INTERACT_ITEM, CLICK_ITEM]
  if (inspecting) items = [INSPECT_ORBIT_ITEM, INSPECT_ZOOM_ITEM, INSPECT_SHAPE_ITEM, INSPECT_EXIT_ITEM]

  return (
    <aside className="controls-help" aria-label="Controles">
      {!inspecting && !avatarMode && !walkable && (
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
