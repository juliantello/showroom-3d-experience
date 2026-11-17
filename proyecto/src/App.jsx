import { useState } from 'react'
import WelcomeScreen from './components/ui/WelcomeScreen.jsx'
import ShowroomLayout from './components/ui/ShowroomLayout.jsx'

/**
 * Componente raíz.
 * Controla la navegación de alto nivel entre la pantalla de bienvenida
 * y la vista principal del showroom.
 */
export default function App() {
  const [hasEntered, setHasEntered] = useState(false)

  if (!hasEntered) {
    return <WelcomeScreen onEnter={() => setHasEntered(true)} />
  }

  return <ShowroomLayout onExit={() => setHasEntered(false)} />
}
