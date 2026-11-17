import { useCallback, useState } from 'react'
import { APP_INFO } from '../../data/appInfo.js'
import { findProductById } from '../../data/products.js'
import ShowroomCanvas from '../scene/ShowroomCanvas.jsx'
import ControlsHelp from './ControlsHelp.jsx'
import ProductPanel from './ProductPanel.jsx'
import './ShowroomLayout.css'

/**
 * Vista principal (Wireframes 2 y 3).
 * Encabezado con nombre y botón "Salir"; el área central aloja el Canvas 3D
 * y las capas HTML (ayuda de controles y panel del producto).
 *
 * Es dueña del estado de selección porque lo comparten la escena 3D
 * (resaltado) y la interfaz 2D (panel).
 */
export default function ShowroomLayout({ onExit }) {
  const [selectedId, setSelectedId] = useState(null)
  const selectedProduct = findProductById(selectedId)

  const clearSelection = useCallback(() => setSelectedId(null), [])

  return (
    <div className="showroom">
      <header className="showroom__header">
        <h1 className="showroom__title">{APP_INFO.title}</h1>
        <button type="button" className="btn btn--ghost" onClick={onExit}>
          Salir
        </button>
      </header>

      <main className="showroom__stage">
        <ShowroomCanvas
          selectedId={selectedId}
          onSelect={setSelectedId}
          onClearSelection={clearSelection}
        />
        <ControlsHelp />
        <ProductPanel product={selectedProduct} onClose={clearSelection} />
      </main>
    </div>
  )
}
