import { useCallback, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import GlbProduct from '../../products/GlbProduct.jsx'
import { DOOR } from '../../../data/buildingLayout.js'
import { DOOR_TIMING } from '../../../config/sceneConfig.js'
import { modelUrl } from '../../../utils/assets.js'
import { isInsideZone, leafOffset, updateDoor } from '../../../utils/automaticDoor.js'
import { createGlassMaterial } from '../../../utils/glassMaterial.js'
import ProceduralDoor from './ProceduralDoor.jsx'

const MATERIALS = { Glass: createGlassMaterial }

/**
 * Puerta corrediza automática de la entrada (H7, blender/door.py → door.glb).
 *
 * En cada cuadro decide si hay alguien en la zona del sensor (DOOR.zone),
 * avanza la apertura (utils/automaticDoor.js) y desliza los nodos de las hojas.
 * - sensor="physics" (modo avatar): cuenta quién está en la zona el sensor de
 *   Rapier de DoorColliders, que además mueve los colliders de las hojas.
 * - sensor="camera" (Vista libre): basta con que la cámara entre en la zona.
 * state: ref creada con createDoorState() (la comparte con DoorColliders).
 * Respaldo: ProceduralDoor (mismos nombres de nodo).
 *
 * No proyecta sombra: la luz direccional viene de fuera (+Z) y el edificio no
 * proyecta sombras, así que la del cabezal caía suelta en el suelo de la sala,
 * a metro y medio de la entrada (ver Lights.jsx).
 */
export default function AutomaticDoor({ state, sensor = 'camera' }) {
  const leaves = useRef([])

  const handleLoad = useCallback((model) => {
    leaves.current = DOOR.leaves
      .map(({ name, side }) => {
        const node = model?.getObjectByName(name)
        return node && { node, side, baseX: node.position.x }
      })
      .filter(Boolean)
  }, [])

  useFrame(({ camera }, delta) => {
    const door = state.current
    const occupied = sensor === 'camera' ? isInsideZone(camera.position, DOOR.zone) : door.occupants > 0
    Object.assign(door, updateDoor(door, occupied, delta, DOOR_TIMING))
    door.offset = leafOffset(door.openness, DOOR.slide)
    for (const leaf of leaves.current) leaf.node.position.x = leaf.baseX + leaf.side * door.offset
  })

  return (
    <group position={DOOR.position} name="Puerta automática">
      <GlbProduct
        name="door"
        materials={MATERIALS}
        onLoad={handleLoad}
        castShadow={false}
        fallback={<ProceduralDoor onLoad={handleLoad} />}
      />
    </group>
  )
}

useGLTF.preload(modelUrl('door'))
