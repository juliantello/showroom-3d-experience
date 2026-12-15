import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { INTERACTION } from '../../config/sceneConfig.js'
import { getPedestal, PRODUCTS } from '../../data/products.js'
import { buildInteractionZones, findInteractionTarget } from '../../utils/productProximity.js'

/**
 * Detección del producto cercano al avatar (Sprint 4, H8, HU23).
 *
 * Lee en cada frame la posición de los pies del avatar (positionRef, la escribe
 * AvatarController) y calcula el producto activo con findInteractionTarget.
 * Solo avisa a React (onChange) cuando cambia, así no hay re-renderizados por
 * frame. Al desmontarse (cambio a Vista libre) avisa que ya no hay producto.
 * No dibuja nada.
 */
export default function ProductProximity({ positionRef, onChange }) {
  const zones = useMemo(() => buildInteractionZones(PRODUCTS, getPedestal, INTERACTION), [])
  const current = useRef(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(
    () => () => {
      if (current.current !== null) onChangeRef.current?.(null)
    },
    [],
  )

  useFrame(() => {
    const position = positionRef.current
    if (!position) return
    const next = findInteractionTarget(position, zones, current.current, INTERACTION)
    if (next === current.current) return
    current.current = next
    onChangeRef.current?.(next)
  })

  return null
}
