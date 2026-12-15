import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody, useRapier } from '@react-three/rapier'
import { DOOR } from '../../data/buildingLayout.js'

const AVATAR_COLLIDER = 'avatar'
const [originX, , originZ] = DOOR.position
const half = [DOOR.leafWidth / 2, DOOR.leafHeight / 2, DOOR.leafDepth / 2]
const leafY = DOOR.floorGap + half[1]
const leafZ = originZ + DOOR.leafZ
const leafX = (side, offset) => originX + side * (half[0] + offset)

const isAvatar = ({ other }) => other.colliderObject?.name === AVATAR_COLLIDER

/**
 * Física de la puerta automática (H7, modo avatar).
 *
 * - Sensor: caja DOOR.zone en un cuerpo fijo. Rapier no comprueba por defecto
 *   los pares cinemático-fijo, y el avatar es cinemático: por eso el sensor
 *   activa KINEMATIC_FIXED. Cuenta las entradas y salidas del collider "avatar"
 *   en state.current.occupants; AutomaticDoor decide con eso.
 * - Hojas: dos cuerpos cinemáticos con un collider del tamaño de la hoja,
 *   movidos cada cuadro al desplazamiento que calcula AutomaticDoor. Cerradas,
 *   bloquean el hueco; el controlador del avatar las trata como una pared más.
 */
export default function DoorColliders({ state }) {
  const { rapier } = useRapier()
  const bodies = useRef([])
  const activeTypes = rapier.ActiveCollisionTypes.DEFAULT | rapier.ActiveCollisionTypes.KINEMATIC_FIXED

  // Al montar o desmontar la física nadie está dentro: el contador vuelve a 0.
  useEffect(() => {
    const door = state.current
    door.occupants = 0
    return () => {
      door.occupants = 0
    }
  }, [state])

  useFrame(() => {
    const { offset } = state.current
    DOOR.leaves.forEach(({ side }, index) => {
      bodies.current[index]?.setNextKinematicTranslation({ x: leafX(side, offset), y: leafY, z: leafZ })
    })
  })

  const handleEnter = (payload) => {
    if (isAvatar(payload)) state.current.occupants += 1
  }
  const handleExit = (payload) => {
    if (isAvatar(payload)) state.current.occupants = Math.max(0, state.current.occupants - 1)
  }

  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          name="door-sensor"
          sensor
          args={DOOR.zone.halfSize}
          position={DOOR.zone.center}
          activeCollisionTypes={activeTypes}
          onIntersectionEnter={handleEnter}
          onIntersectionExit={handleExit}
        />
      </RigidBody>
      {DOOR.leaves.map(({ name, side }, index) => (
        <RigidBody
          key={name}
          ref={(body) => {
            bodies.current[index] = body
          }}
          type="kinematicPosition"
          colliders={false}
          position={[leafX(side, 0), leafY, leafZ]}
        >
          <CuboidCollider name={`door-${name}`} args={half} />
        </RigidBody>
      ))}
    </>
  )
}
