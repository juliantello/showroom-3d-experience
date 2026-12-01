import { assetUrl } from '../../utils/assets.js'
import './ProductPanel.css'

/**
 * Panel informativo del producto seleccionado (Wireframe 3 / HU06).
 * Es HTML normal superpuesto al Canvas: sus clics no llegan a la escena,
 * porque R3F escucha eventos solo en el contenedor del Canvas.
 */
export default function ProductPanel({ product, onClose }) {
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
          width="640"
          height="640"
        />
      )}

      <p className="product-panel__description">{product.description}</p>

      <h3 className="product-panel__subtitle">Características</h3>
      <ul className="product-panel__features">
        {product.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
    </aside>
  )
}
