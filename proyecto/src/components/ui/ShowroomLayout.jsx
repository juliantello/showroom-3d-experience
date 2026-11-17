import { APP_INFO } from '../../data/appInfo.js'
import ShowroomCanvas from '../scene/ShowroomCanvas.jsx'
import ControlsHelp from './ControlsHelp.jsx'
import './ShowroomLayout.css'

/**
 * Estructura de la vista principal (Wireframe 2).
 * Encabezado con nombre y botón "Salir"; el área central aloja el Canvas 3D.
 */
export default function ShowroomLayout({ onExit }) {
  return (
    <div className="showroom">
      <header className="showroom__header">
        <h1 className="showroom__title">{APP_INFO.title}</h1>
        <button type="button" className="btn btn--ghost" onClick={onExit}>
          Salir
        </button>
      </header>

      <main className="showroom__stage">
        <ShowroomCanvas />
        <ControlsHelp />
      </main>
    </div>
  )
}
