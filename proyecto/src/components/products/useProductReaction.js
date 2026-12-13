import { useCallback, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { reactionAt } from '../../utils/productReactions.js'

/**
 * Respuesta animada de un producto modelado (Sprint 4, H9, HU26).
 *
 * useProductReaction(type, token, setup) devuelve el `onLoad` que se pasa a
 * GlbProduct. Cuando el GLB está montado se llama a setup(model), que busca
 * los nodos y materiales a animar y devuelve { apply(pose), dispose? }.
 * Cada vez que `token` cambia a un valor positivo (nueva interacción con la
 * tecla E o un clic en el modo avatar) la reacción se reproduce una vez:
 * en cada frame se calcula la pose pura (utils/productReactions.js) y se aplica.
 *
 * `setup` debe ser una constante del módulo (referencia estable). Con el
 * modelo de respaldo (procedural) no hay reacción: setup no llega a ejecutarse.
 */
export function useProductReaction(type, token, setup) {
  const target = useRef(null)
  const playback = useRef({ pending: false, start: null })

  // El cambio de token se registra en un efecto (no en useFrame): así la
  // reacción se reproduce aunque la selección se cancele antes del siguiente
  // frame. El token 0 (deselección) no interrumpe una reacción en curso.
  useEffect(() => {
    if (token > 0) playback.current.pending = true
  }, [token])

  const onLoad = useCallback(
    (model) => {
      target.current?.dispose?.()
      target.current = setup(model)
    },
    [setup],
  )

  useEffect(
    () => () => {
      target.current?.dispose?.()
      target.current = null
    },
    [],
  )

  useFrame(({ clock }) => {
    const state = playback.current
    if (state.pending) {
      state.pending = false
      state.start = clock.elapsedTime
    }
    if (state.start === null || !target.current) return
    const frame = reactionAt(type, clock.elapsedTime - state.start)
    target.current.apply(frame.pose)
    if (frame.done) state.start = null
  })

  return onLoad
}

/** Nodo del modelo con su transformación de reposo (null si no existe). */
export function restNode(model, name) {
  const node = model.getObjectByName(name)
  if (!node) return null
  return { node, position: node.position.clone(), quaternion: node.quaternion.clone() }
}

const tmpOffset = new THREE.Vector3()

/**
 * Coloca un nodo girado `rotation` (cuaternión, en el espacio del padre)
 * alrededor de `pivot` y desplazado `translation`, a partir de su reposo:
 *   posición = pivot + rotation · (reposo − pivot) + translation
 *   orientación = rotation · orientaciónDeReposo
 * Con pivot = posición de reposo el nodo gira sobre su propio origen.
 */
export function poseNode(rest, rotation, translation, pivot = rest.position) {
  const { node } = rest
  tmpOffset.copy(rest.position).sub(pivot).applyQuaternion(rotation)
  node.position.copy(pivot).add(tmpOffset).add(translation)
  node.quaternion.copy(rotation).multiply(rest.quaternion)
}

/**
 * Caja de un nodo (con sus hijos) expresada en el espacio de `ancestor`
 * (por defecto, su padre). Sirve de pivote para nodos con el origen en 0.
 */
export function boxIn(node, ancestor = node.parent) {
  const box = new THREE.Box3()
  node.traverse((child) => {
    if (!child.isMesh) return
    child.geometry.computeBoundingBox()
    const childBox = child.geometry.boundingBox.clone()
    const matrix = new THREE.Matrix4()
    for (let o = child; o && o !== ancestor; o = o.parent) {
      o.updateMatrix()
      matrix.premultiply(o.matrix)
    }
    box.union(childBox.applyMatrix4(matrix))
  })
  return box
}

/**
 * Brillo de las pantallas: guarda la intensidad emisiva de reposo de los
 * materiales `name` del modelo y devuelve set(boost) → intensidad · (1 + boost).
 * (Los materiales de pantalla son propios de cada copia del modelo, GlbProduct.)
 */
export function screenGlow(model, name = 'Screen') {
  const materials = new Set()
  model.traverse((object) => {
    if (object.isMesh && object.material.name === name) materials.add(object.material)
  })
  const base = new Map([...materials].map((material) => [material, material.emissiveIntensity]))
  return (boost) => {
    for (const [material, intensity] of base) material.emissiveIntensity = intensity * Math.max(1 + boost, 0)
  }
}

/** Objeto decorativo de la reacción: sin sombras ni raycast (no intercepta clics). */
export function decoration(object) {
  object.castShadow = false
  object.receiveShadow = false
  object.raycast = () => {}
  object.visible = false
  return object
}
