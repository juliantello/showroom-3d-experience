import { lazy, Suspense, useEffect, useState } from 'react'
import WelcomeScreen from './components/ui/WelcomeScreen.jsx'
import { loadDecor, loadPhysics, loadShowroom, prefetchWhenIdle } from './loaders.js'

// La escena 3D (Three.js, R3F y los modelos) no hace falta para pintar la
// bienvenida: se carga aparte (H11).
const ShowroomLayout = lazy(loadShowroom)

/**
 * Componente raíz.
 * Controla la navegación de alto nivel entre la pantalla de bienvenida
 * y la vista principal del showroom.
 *
 * Carga (H11): la bienvenida se pinta solo con React. Mientras está en
 * pantalla, cuando el navegador queda libre, se descargan en segundo plano el
 * código de la escena (al evaluarse arrancan las descargas de los modelos con
 * useGLTF.preload, también el avatar), el motor de física y, al final, el
 * contenido de las vitrinas. Si el usuario pulsa Ingresar antes de que termine,
 * ve un aviso de carga mientras llega el código.
 */
export default function App() {
  const [hasEntered, setHasEntered] = useState(false)

  useEffect(() => prefetchWhenIdle([loadShowroom, loadPhysics, loadDecor]), [])

  if (!hasEntered) {
    return <WelcomeScreen onEnter={() => setHasEntered(true)} />
  }

  return (
    <Suspense
      fallback={
        <p className="app-loading" role="status">
          Cargando el showroom…
        </p>
      }
    >
      <ShowroomLayout onExit={() => setHasEntered(false)} />
    </Suspense>
  )
}
