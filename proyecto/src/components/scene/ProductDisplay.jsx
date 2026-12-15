import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import Pedestal from './Pedestal.jsx'
import ProductLabel from './ProductLabel.jsx'
import AnimatedProduct from './AnimatedProduct.jsx'
import { PRODUCT_COMPONENTS } from '../products/index.js'
import { getPedestal } from '../../data/products.js'
import { MATCAP, SHOW_PRODUCT_LABELS } from '../../config/sceneConfig.js'
import { ringState } from '../../utils/shaderUniforms.js'
import { assetUrl } from '../../utils/assets.js'
import { applyMatcap } from '../../utils/matcapSwap.js'

/**
 * Píxeles que puede moverse el puntero entre pointerdown y pointerup
 * para que cuente como clic. Si se movió más, fue un arrastre para mirar
 * (PlayerControls) y no se selecciona nada.
 */
const CLICK_DRAG_TOLERANCE = 4

/**
 * Agrupa un exhibidor, el producto que se apoya sobre él y su rótulo (opcional,
 * SHOW_PRODUCT_LABELS).
 * Gestiona la interacción (HU05): hover (cursor y resaltado) y clic (selección).
 * Los eventos son de React Three Fiber, que hace el raycasting internamente.
 *
 * Respuesta a la selección:
 * - spinOnSelect (Vista libre, Sprint 1-2): el producto gira mientras está seleccionado.
 * - reactionToken (modo avatar, H9): al cambiar a un valor positivo el modelo
 *   reproduce su respuesta animada propia (ver components/products/).
 * - isNearby (modo avatar, Sprint 4): el producto está al alcance; el aro y el
 *   halo del exhibidor (shaders propios) lo señalan junto al aviso de la E.
 * - matcap (S4c): vista «Ver forma» de la inspección; el producto (no el
 *   exhibidor) se dibuja con el matcap de arcilla hasta que se desactiva.
 * canInteract(): false con el visitante fuera de la tienda; el producto no se resalta
 *   (onSelect aplica la misma regla, ver Experience).
 */

// El matcap pesa 3 KB: se precarga para que la tecla M responda al instante.
useTexture.preload(assetUrl(MATCAP.texture))

/** Pone el matcap en las mallas del producto mientras está montado (applyMatcap) y restaura al salir. */
function MatcapView({ target }) {
  const texture = useTexture(assetUrl(MATCAP.texture))
  useLayoutEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.MeshMatcapMaterial({ name: 'Matcap', matcap: texture, side: THREE.DoubleSide })
    const restore = applyMatcap(target.current, material)
    return () => {
      restore()
      material.dispose()
    }
  }, [texture, target])
  return null
}
export default function ProductDisplay({
  product,
  isSelected,
  onSelect,
  animationPhase = 0,
  spinOnSelect = true,
  reactionToken = 0,
  isNearby = false,
  matcap = false,
  canInteract = () => true,
}) {
  const ProductModel = PRODUCT_COMPONENTS[product.type]
  const productRef = useRef(null)
  const pedestal = getPedestal(product)
  const [hovered, setHovered] = useState(false)
  const canvas = useThree((state) => state.gl.domElement)

  // Cursor de "mano" mientras el puntero está sobre el producto.
  useEffect(() => {
    if (!hovered) return undefined
    canvas.classList.add('is-pointing')
    return () => canvas.classList.remove('is-pointing')
  }, [hovered, canvas])

  const handleClick = (event) => {
    event.stopPropagation() // solo el objeto más cercano procesa el clic
    if (event.delta > CLICK_DRAG_TOLERANCE) return
    onSelect(product.id)
  }

  const handlePointerOver = (event) => {
    event.stopPropagation()
    if (canInteract()) setHovered(true)
  }

  const highlight = ringState({ selected: isSelected, nearby: isNearby, hovered })

  return (
    <group
      position={product.position}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={() => setHovered(false)}
    >
      <Pedestal
        kind={product.pedestal}
        radius={pedestal.radius}
        height={pedestal.height}
        highlight={highlight}
      />

      <group ref={productRef} name={`Producto-${product.id}`} position-y={pedestal.height}>
        <AnimatedProduct baseRotationY={product.rotationY} isSelected={isSelected && spinOnSelect} phase={animationPhase}>
          {ProductModel && <ProductModel reactionToken={reactionToken} />}
        </AnimatedProduct>
      </group>
      {matcap && (
        <Suspense fallback={null}>
          <MatcapView target={productRef} />
        </Suspense>
      )}

      {SHOW_PRODUCT_LABELS && (
        <ProductLabel
          text={product.name}
          active={isSelected}
          position={[0, pedestal.height + (product.labelOffset ?? pedestal.labelOffset), 0]}
        />
      )}
    </group>
  )
}
