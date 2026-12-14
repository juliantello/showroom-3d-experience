import { useEffect, useState } from 'react'
import { useThree } from '@react-three/fiber'
import Pedestal from './Pedestal.jsx'
import ProductLabel from './ProductLabel.jsx'
import AnimatedProduct from './AnimatedProduct.jsx'
import { PRODUCT_COMPONENTS } from '../products/index.js'
import { getPedestal } from '../../data/products.js'
import { SHOW_PRODUCT_LABELS } from '../../config/sceneConfig.js'
import { ringState } from '../../utils/shaderUniforms.js'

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
 */
export default function ProductDisplay({
  product,
  isSelected,
  onSelect,
  animationPhase = 0,
  spinOnSelect = true,
  reactionToken = 0,
  isNearby = false,
}) {
  const ProductModel = PRODUCT_COMPONENTS[product.type]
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
    setHovered(true)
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

      <group position-y={pedestal.height}>
        <AnimatedProduct baseRotationY={product.rotationY} isSelected={isSelected && spinOnSelect} phase={animationPhase}>
          {ProductModel && <ProductModel reactionToken={reactionToken} />}
        </AnimatedProduct>
      </group>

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
