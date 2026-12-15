import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { STATIC_COLLIDERS } from '../../physics/colliderLayout.js'
import { colliderGroupProps } from '../../physics/collisionGroups.js'

/**
 * Colliders fijos de la escena: suelo, paredes, marco de la entrada,
 * marquesina, exhibidores, mostrador, estanterías y límites de la plaza
 * (estos con su grupo de colisión: la cámara los ignora). Los demás NO reciben la
 * prop collisionGroups (ver colliderGroupProps: undefined los dejaría en el grupo 0).
 * Un solo RigidBody "fixed" agrupa todos los colliders (no se mueven nunca).
 * Son invisibles: la geometría visible la dibujan Room, Exterior, StoreDecor
 * y ProductDisplay a partir de los mismos datos.
 */
export default function StaticColliders() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {STATIC_COLLIDERS.map((collider) =>
        collider.shape === 'cylinder' ? (
          <CylinderCollider
            key={collider.id}
            name={collider.id}
            position={collider.position}
            args={[collider.halfHeight, collider.radius]}
          />
        ) : (
          <CuboidCollider
            key={collider.id}
            name={collider.id}
            position={collider.position}
            rotation={[0, collider.rotationY, 0]}
            args={collider.halfExtents}
            {...colliderGroupProps(collider)}
          />
        ),
      )}
    </RigidBody>
  )
}
