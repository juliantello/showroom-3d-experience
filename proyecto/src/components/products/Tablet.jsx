import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { createTabletScreenTexture } from '../../utils/proceduralTextures.js'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import TabletProcedural from './procedural/TabletProcedural.jsx'
import { boxIn, poseNode, restNode, screenGlow, useProductReaction } from './useProductReaction.js'

/**
 * Tablet modelada en Blender (blender/tablet.py) sobre su atril, con lápiz digital.
 * Nodos: Tablet (inclinada, con Screen como hija), Stand y Pencil (en la bandeja
 * del atril, a lo largo de X con la punta hacia −X; origen en 0).
 *
 * Reacción (H9): el lápiz sale de la bandeja describiendo un arco, se apoya
 * casi tocando el centro de la pantalla, dibuja un ocho (la pantalla se
 * ilumina) y vuelve a su sitio. La pose del lápiz se calcula a partir de la
 * geometría real de la pantalla, así sigue valiendo si se regenera el modelo.
 */
const SCREENS = { Screen: { texture: createTabletScreenTexture, emissiveIntensity: 0.55, roughness: 0.08 } }
const TIP_GAP = 0.02 // separación entre la punta y el vidrio (m)
const ARC = 0.08 // cuánto se adelanta el lápiz a mitad de camino (m)
const DRAW_SIZE = { x: 0.05, y: 0.03 } // semiejes del ocho (m)
// Orientación al dibujar: punta (−X) hacia la pantalla (−Z) e inclinada hacia abajo.
const DRAW_ROTATION = new THREE.Quaternion()
  .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.5)
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2))

function setupTablet(model) {
  const pencil = restNode(model, 'Pencil')
  const tablet = model.getObjectByName('Tablet')
  const screen = model.getObjectByName('Screen')
  const glow = screenGlow(model)
  if (!pencil || !tablet || !screen) return { apply: ({ screen: boost }) => glow(boost) }

  // Pivote: centro del lápiz; medio largo, a lo largo de X.
  const pencilBox = boxIn(pencil.node)
  const pivot = pencilBox.getCenter(new THREE.Vector3())
  const halfLength = (pencilBox.max.x - pencilBox.min.x) / 2

  // Centro y ejes de la pantalla en el espacio del modelo.
  const screenCenter = boxIn(screen, model).getCenter(new THREE.Vector3())
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(tablet.quaternion)
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(tablet.quaternion)
  const right = new THREE.Vector3(1, 0, 0)

  // Centro del lápiz al dibujar: punta a TIP_GAP del vidrio.
  const tipDirection = new THREE.Vector3(-1, 0, 0).applyQuaternion(DRAW_ROTATION)
  const tip = screenCenter.clone().addScaledVector(normal, TIP_GAP)
  const drawTranslation = tip.addScaledVector(tipDirection, -halfLength).sub(pivot)

  const identity = new THREE.Quaternion()
  const rotation = new THREE.Quaternion()
  const translation = new THREE.Vector3()
  return {
    apply({ travel, draw, drawAngle, screen: boost }) {
      rotation.slerpQuaternions(identity, DRAW_ROTATION, travel)
      translation
        .copy(drawTranslation)
        .multiplyScalar(travel)
        .addScaledVector(normal, ARC * Math.sin(Math.PI * travel))
        .addScaledVector(right, DRAW_SIZE.x * Math.sin(drawAngle) * draw)
        .addScaledVector(up, DRAW_SIZE.y * Math.sin(2 * drawAngle) * draw)
      poseNode(pencil, rotation, translation, pivot)
      glow(boost)
    },
  }
}

export default function Tablet({ reactionToken = 0 }) {
  const onLoad = useProductReaction('tablet', reactionToken, setupTablet)
  return <GlbProduct name="tablet" screens={SCREENS} fallback={<TabletProcedural />} onLoad={onLoad} />
}

useGLTF.preload(modelUrl('tablet'))
