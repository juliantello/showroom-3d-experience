import { useMemo, useRef, useState } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { KIOSK } from '../../../config/sceneConfig.js'
import { PRODUCTS } from '../../../data/products.js'
import { assetUrl } from '../../../utils/assets.js'
import { kioskDistanceFactor, screenFrame } from '../../../utils/media.js'
import './CounterKiosk.css'

const worldPosition = new THREE.Vector3()

/** Componentes de un atributo de la geometría como array plano (admite datos intercalados). */
function flatten(attribute) {
  const values = new Array(attribute.count * 3)
  for (let i = 0; i < attribute.count; i += 1) {
    values[i * 3] = attribute.getX(i)
    values[i * 3 + 1] = attribute.getY(i)
    values[i * 3 + 2] = attribute.getZ(i)
  }
  return values
}

// Los eventos del HTML no deben llegar al contenedor del Canvas: R3F los tomaría
// como clics en la escena (onPointerMissed cerraría el panel recién abierto).
const stop = (event) => event.stopPropagation()

/**
 * Quiosco HTML 3D (S4c): catálogo táctil en la pantalla del monitor del mostrador.
 *
 * - Se monta con createPortal DENTRO del nodo Screen de counter.glb, así sigue al
 *   monitor (posición e inclinación tomadas del GLB, no escritas a mano): el marco
 *   (centro, normal, ancho y alto) sale de la geometría con screenFrame().
 * - drei <Html transform>: HTML real con transformación CSS 3D; distanceFactor
 *   hace que KIOSK.cssWidth píxeles midan el ancho real de la pantalla.
 * - occlude con rayos solo contra el monitor y el mostrador (pocos triángulos):
 *   desde detrás del monitor el quiosco se oculta. No se usa occlude="blending":
 *   drei desactiva entonces los eventos del puntero y no se podría tocar.
 * - Más lejos de KIOSK.maxDistance no se monta: se ve la pantalla de bienvenida.
 * - zIndexRange bajo: el panel del producto y la ayuda quedan siempre encima.
 *
 * Tocar un producto equivale a seleccionarlo (abre su panel, como la E o el clic).
 */
export default function CounterKiosk({ screen, occluders, selectedId, onSelect }) {
  const near = useRef(false)
  const [visible, setVisible] = useState(false)

  const layout = useMemo(() => {
    const { position, normal } = screen.geometry.attributes
    const frame = screenFrame(flatten(position), flatten(normal))
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...frame.right),
      new THREE.Vector3(...frame.up),
      new THREE.Vector3(...frame.normal),
    )
    return {
      position: new THREE.Vector3(...frame.center).addScaledVector(new THREE.Vector3(...frame.normal), KIOSK.offset),
      quaternion: new THREE.Quaternion().setFromRotationMatrix(basis),
      distanceFactor: kioskDistanceFactor(frame.width, KIOSK.cssWidth),
      cssHeight: Math.round((KIOSK.cssWidth * frame.height) / frame.width),
    }
  }, [screen])

  const occluderRefs = useMemo(() => occluders.map((object) => ({ current: object })), [occluders])

  useFrame((state) => {
    screen.getWorldPosition(worldPosition)
    const isNear = state.camera.position.distanceTo(worldPosition) < KIOSK.maxDistance
    if (isNear !== near.current) {
      near.current = isNear
      setVisible(isNear)
    }
  })

  if (!visible) return null

  return createPortal(
    <group position={layout.position} quaternion={layout.quaternion}>
      <Html transform occlude={occluderRefs} distanceFactor={layout.distanceFactor} zIndexRange={[15, 10]}>
        <div
          className="kiosk"
          style={{ width: KIOSK.cssWidth, height: layout.cssHeight }}
          onPointerDown={stop}
          onPointerUp={stop}
          onPointerMove={stop}
          onClick={stop}
          onDoubleClick={stop}
          onWheel={stop}
          onContextMenu={stop}
        >
          <header className="kiosk__header">
            <span className="kiosk__brand">SHOWROOM 3D</span>
            <span className="kiosk__title">Catálogo</span>
          </header>
          <ul className="kiosk__grid">
            {PRODUCTS.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  className={`kiosk__item${product.id === selectedId ? ' kiosk__item--active' : ''}`}
                  aria-pressed={product.id === selectedId}
                  onClick={() => onSelect(product.id)}
                >
                  <img className="kiosk__thumb" src={assetUrl(product.image)} alt="" width="72" height="72" />
                  <span className="kiosk__name">{product.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <footer className="kiosk__footer">Toca un producto para ver su ficha</footer>
        </div>
      </Html>
    </group>,
    screen,
  )
}
