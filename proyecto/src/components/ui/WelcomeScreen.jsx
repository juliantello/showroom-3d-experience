import { APP_INFO } from '../../data/appInfo.js'
import { FEATURED_PRODUCTS } from '../../data/products.js'
import { assetUrl } from '../../utils/assets.js'
import './WelcomeScreen.css'

/**
 * Pantalla de bienvenida (Wireframe 1 / HU01).
 * Fondo: captura real del showroom. Vista previa: tres productos de muestra
 * (`featured` en products.js), renders de los mismos modelos 3D de la escena.
 */
export default function WelcomeScreen({ onEnter }) {
  return (
    <main
      className="welcome"
      style={{ '--welcome-bg': `url("${assetUrl('images/showroom-preview.jpg')}")` }}
    >
      <section className="welcome__card">
        <p className="welcome__eyebrow">{APP_INFO.tagline}</p>
        <h1 className="welcome__title">{APP_INFO.title}</h1>
        <p className="welcome__description">{APP_INFO.description}</p>

        <ul className="welcome__products" aria-label="Productos de muestra">
          {FEATURED_PRODUCTS.map((product) => (
            <li key={product.id} className="welcome__product">
              <img
                className="welcome__product-image"
                src={assetUrl(product.image)}
                alt={product.name}
                width="360"
                height="360"
              />
              <span className="welcome__product-name">{product.name}</span>
            </li>
          ))}
        </ul>

        <button type="button" className="btn btn--primary" onClick={onEnter} autoFocus>
          Ingresar
        </button>

        <p className="welcome__footer">{APP_INFO.course}</p>
      </section>
    </main>
  )
}
