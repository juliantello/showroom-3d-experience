import './InteractionPrompt.css'

/**
 * Indicación contextual del modo avatar (Sprint 4, H8, HU23):
 * «Presiona E para interactuar» con el nombre del producto cercano.
 * Es solo informativa (aria-live para lectores de pantalla) y no captura el
 * puntero, para no interferir con la órbita de la cámara.
 */
export default function InteractionPrompt({ product }) {
  return (
    <div className="interaction-prompt" aria-live="polite">
      {product && (
        <p className="interaction-prompt__box" key={product.id}>
          Presiona <kbd className="interaction-prompt__key">E</kbd> para interactuar
          <span className="interaction-prompt__name">{product.name}</span>
        </p>
      )}
    </div>
  )
}
