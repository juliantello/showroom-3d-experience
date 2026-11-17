import { APP_INFO } from '../../data/appInfo.js'
import './WelcomeScreen.css'

/**
 * Pantalla de bienvenida (Wireframe 1 / HU01).
 * Muestra nombre, descripción breve, una vista previa y el botón "Ingresar".
 */
export default function WelcomeScreen({ onEnter }) {
  return (
    <main className="welcome">
      <section className="welcome__card">
        <p className="welcome__eyebrow">{APP_INFO.tagline}</p>
        <h1 className="welcome__title">{APP_INFO.title}</h1>
        <p className="welcome__description">{APP_INFO.description}</p>

        {/* Vista previa provisional: se reemplazará por una captura real del showroom. */}
        <div className="welcome__preview" aria-hidden="true">
          <div className="welcome__preview-floor" />
          <span className="welcome__preview-item" />
          <span className="welcome__preview-item" />
          <span className="welcome__preview-item" />
        </div>

        <button type="button" className="btn btn--primary" onClick={onEnter} autoFocus>
          Ingresar
        </button>

        <p className="welcome__footer">{APP_INFO.course}</p>
      </section>
    </main>
  )
}
