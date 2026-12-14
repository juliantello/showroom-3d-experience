import { assetUrl } from '../../utils/assets.js'
import './ProductPanel.css'

/**
 * Panel informativo del producto seleccionado (Wireframe 3 / HU06).
 * Es HTML normal superpuesto al Canvas: sus clics no llegan a la escena,
 * porque R3F escucha eventos solo en el contenedor del Canvas.
 * closeHint (opcional): recordatorio de las teclas para cerrar (H8).
 * inspecting / onToggleInspection (opcional): botón «Inspeccionar» (H10, HU27).
 * matcap / onToggleMatcap (opcional): botón «Ver forma» durante la inspección (S4c).
 */
export default function ProductPanel({
  product,
  onClose,
  closeHint,
  inspecting = false,
  onToggleInspection,
  matcap = false,
  onToggleMatcap,
}) {
  if (!product) return null

  return (
    <aside className="product-panel" aria-labelledby="product-panel-title">
      <header className="product-panel__header">
        <div>
          <p className="product-panel__eyebrow">Producto seleccionado</p>
          <h2 id="product-panel-title" className="product-panel__title">
            {product.name}
          </h2>
        </div>
        <button
          type="button"
          className="product-panel__close"
          onClick={onClose}
          aria-label="Cerrar panel"
        >
          ×
        </button>
      </header>

      {product.image && (
        <img
          className="product-panel__image"
          src={assetUrl(product.image)}
          alt=""
          width="360"
          height="360"
        />
      )}

      <p className="product-panel__description">{product.description}</p>

      <h3 className="product-panel__subtitle">Características</h3>
      <ul className="product-panel__features">
        {product.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>

      {onToggleInspection && (
        <button
          type="button"
          className={`btn ${inspecting ? 'btn--ghost' : 'btn--primary'} product-panel__inspect`}
          onClick={onToggleInspection}
          aria-pressed={inspecting}
        >
          {inspecting ? 'Volver al recorrido' : 'Inspeccionar'}
          <kbd className="product-panel__inspect-key">I</kbd>
        </button>
      )}

      {inspecting && onToggleMatcap && (
        <button
          type="button"
          className="btn btn--ghost product-panel__inspect"
          onClick={onToggleMatcap}
          aria-pressed={matcap}
        >
          {matcap ? 'Ver materiales' : 'Ver forma'}
          <kbd className="product-panel__inspect-key">M</kbd>
        </button>
      )}

      {closeHint && <p className="product-panel__hint">{closeHint}</p>}
    </aside>
  )
}
