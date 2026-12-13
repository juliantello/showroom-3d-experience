import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { modelUrl } from '../../utils/assets.js'
import GlbProduct from './GlbProduct.jsx'
import HeadphonesProcedural from './procedural/HeadphonesProcedural.jsx'
import { decoration, poseNode, restNode, useProductReaction } from './useProductReaction.js'

/**
 * Audífonos de diadema modelados en Blender (blender/headphones.py),
 * colgados en un soporte de exhibición. Nodos: Headphones y Stand.
 *
 * Reacción (H9): los audífonos se elevan del soporte, se balancean y de cada
 * copa salen tres ondas de sonido (anillos con mezcla aditiva que crecen y se
 * desvanecen). Los anillos son hijos de los audífonos y los acompañan.
 */
const CUP = { x: 0.35, y: 0.197 } // cara exterior y altura del centro de las copas (blender/headphones.py)
const WAVE = { inner: 0.07, outer: 0.082, growth: 2.2, travel: 0.12, color: '#4cd3ff' }
const UP = new THREE.Vector3(0, 1, 0)

function setupHeadphones(model) {
  const headphones = restNode(model, 'Headphones')
  const parent = headphones?.node ?? model
  const geometry = new THREE.RingGeometry(WAVE.inner, WAVE.outer, 48)
  const materials = [0, 1, 2].map(
    () =>
      new THREE.MeshBasicMaterial({
        color: WAVE.color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
  )
  // Una onda por material y lado (izquierdo −1, derecho +1); el anillo mira hacia fuera (eje X).
  const rings = materials.flatMap((material, index) =>
    [-1, 1].map((side) => {
      const ring = decoration(new THREE.Mesh(geometry, material))
      ring.rotation.y = Math.PI / 2
      ring.userData = { index, side }
      parent.add(ring)
      return ring
    }),
  )

  const rotation = new THREE.Quaternion()
  const lift = new THREE.Vector3()
  return {
    apply(pose) {
      if (headphones) poseNode(headphones, rotation.setFromAxisAngle(UP, pose.swing), lift.set(0, pose.lift, 0))
      pose.waves.forEach(({ opacity }, index) => {
        materials[index].opacity = opacity
      })
      for (const ring of rings) {
        const { progress, opacity } = pose.waves[ring.userData.index]
        ring.visible = opacity > 0.001
        ring.position.set(ring.userData.side * (CUP.x + WAVE.travel * progress), CUP.y, 0)
        ring.scale.setScalar(1 + WAVE.growth * progress)
      }
    },
    dispose() {
      rings.forEach((ring) => ring.removeFromParent())
      geometry.dispose()
      materials.forEach((material) => material.dispose())
    },
  }
}

export default function Headphones({ reactionToken = 0 }) {
  const onLoad = useProductReaction('headphones', reactionToken, setupHeadphones)
  return <GlbProduct name="headphones" fallback={<HeadphonesProcedural />} onLoad={onLoad} />
}

useGLTF.preload(modelUrl('headphones'))
