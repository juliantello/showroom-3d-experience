import { Physics } from '@react-three/rapier'
import StaticColliders from './StaticColliders.jsx'

/**
 * Mundo de física (React Three Rapier) del modo avatar.
 * Se carga de forma diferida desde Experience: el motor (WASM) solo se
 * descarga cuando hace falta, así el modo libre de los Sprint 1 y 2 no
 * paga su coste.
 * - debug: dibuja el contorno de todos los colliders.
 * - children: cuerpos que viven dentro del mundo (avatar, puerta, sensores).
 */
export default function PhysicsLayer({ debug = false, children }) {
  return (
    <Physics debug={debug}>
      <StaticColliders />
      {children}
    </Physics>
  )
}
