import { Html } from '@react-three/drei'
import './ProductLabel.css'

/**
 * Rótulo anclado a una posición 3D (HU12).
 * Se usa <Html> de drei: el texto es HTML nítido que sigue la posición
 * del objeto en pantalla. No requiere descargar fuentes externas.
 * pointerEvents="none" evita que el rótulo bloquee clics sobre la escena.
 */
export default function ProductLabel({ text, position }) {
  return (
    <Html position={position} center distanceFactor={7} pointerEvents="none" zIndexRange={[10, 0]}>
      <div className="product-label">{text}</div>
    </Html>
  )
}
