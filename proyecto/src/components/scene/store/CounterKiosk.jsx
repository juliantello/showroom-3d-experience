import { useMemo, useRef, useState } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { AVATAR, KIOSK } from '../../../config/sceneConfig.js'
import { PRODUCTS } from '../../../data/products.js'
import { assetUrl } from '../../../utils/assets.js'
import { avatarCoversKiosk, kioskDistanceFactor, screenFrame, screenRect } from '../../../utils/media.js'
import './CounterKiosk.css'

const worldPosition = new THREE.Vector3()
const scratch = new THREE.Vector3()

// Silueta del avatar: caja alrededor de la cápsula (un poco más estrecha que su
// diámetro: los brazos y el torso no llenan las esquinas de la caja).
const AVATAR_HALF_WIDTH = AVATAR.radius * 0.85
const AVATAR_HEIGHT = 2 * (AVATAR.halfHeight + AVATAR.radius)
const AVATAR_BOX = [-1, 1].flatMap((sx) =>
  [0, 1].flatMap((sy) => [-1, 1].map((sz) => [sx * AVATAR_HALF_WIDTH, sy * AVATAR_HEIGHT, sz * AVATAR_HALF_WIDTH])),
)

/**
 * Proyecta puntos de mundo a pantalla (coordenadas normalizadas). Descarta los que
 * quedan detrás de la cámara (proyectarlos daría coordenadas invertidas).
 */
function projectAll(points, camera) {
  const projected = []
  for (const point of points) {
    scratch.copy(point).applyMatrix4(camera.matrixWorldInverse)
    if (scratch.z > -camera.near) continue
    scratch.applyMatrix4(camera.projectionMatrix)
    projected.push({ x: scratch.x, y: scratch.y })
  }
  return projected
}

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
 *   drei pone pointer-events: none en el PROPIO lienzo (y no lo restaura), así que
 *   ni el quiosco ni la escena se podrían tocar.
 * - El HTML no tiene profundidad: se pintaría encima del avatar. Si el avatar
 *   (avatarPositionRef, sus pies) está más cerca que la pantalla y su silueta se
 *   solapa con la del quiosco, el HTML se oculta (avatarCoversKiosk) y se ve la
 *   textura del monitor, que dibuja el mismo catálogo y sí queda detrás del avatar.
 * - Más lejos de KIOSK.maxDistance no se monta: se ve esa misma textura.
 * - zIndexRange bajo: el panel del producto y la ayuda quedan siempre encima.
 *
 * Tocar un producto equivale a seleccionarlo (abre su panel, como la E o el clic).
 */
export default function CounterKiosk({ screen, occluders, selectedId, onSelect, avatarPositionRef = null }) {
  const near = useRef(false)
  const [visible, setVisible] = useState(false)
  // Ocultación por rayos (drei, onOcclude) o por el avatar; el HTML se ve si ninguna lo oculta.
  const hiddenByRays = useRef(false)
  const hiddenByAvatar = useRef(false)
  const content = useRef(null)
  const applyVisibility = () => {
    if (content.current) {
      content.current.style.visibility = hiddenByRays.current || hiddenByAvatar.current ? 'hidden' : 'visible'
    }
  }

  const layout = useMemo(() => {
    const { position, normal } = screen.geometry.attributes
    const frame = screenFrame(flatten(position), flatten(normal))
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...frame.right),
      new THREE.Vector3(...frame.up),
      new THREE.Vector3(...frame.normal),
    )
    const center = new THREE.Vector3(...frame.center)
    const right = new THREE.Vector3(...frame.right).multiplyScalar(frame.width / 2)
    const up = new THREE.Vector3(...frame.up).multiplyScalar(frame.height / 2)
    return {
      // Esquinas de la pantalla en coordenadas del nodo Screen (para proyectarlas).
      corners: [-1, 1].flatMap((sx) => [-1, 1].map((sy) => center.clone().addScaledVector(right, sx).addScaledVector(up, sy))),
      center,
      position: center.clone().addScaledVector(new THREE.Vector3(...frame.normal), KIOSK.offset),
      quaternion: new THREE.Quaternion().setFromRotationMatrix(basis),
      distanceFactor: kioskDistanceFactor(frame.width, KIOSK.cssWidth),
      cssHeight: Math.round((KIOSK.cssWidth * frame.height) / frame.width),
    }
  }, [screen])

  const occluderRefs = useMemo(() => occluders.map((object) => ({ current: object })), [occluders])

  useFrame(({ camera }) => {
    worldPosition.copy(layout.center).applyMatrix4(screen.matrixWorld)
    const kioskDistance = camera.position.distanceTo(worldPosition)
    const isNear = kioskDistance < KIOSK.maxDistance
    if (isNear !== near.current) {
      near.current = isNear
      setVisible(isNear)
    }
    if (!isNear) return

    let covered = false
    const feet = avatarPositionRef?.current
    if (feet) {
      const kioskPoints = layout.corners.map((corner) => corner.clone().applyMatrix4(screen.matrixWorld))
      const avatarPoints = AVATAR_BOX.map(([x, y, z]) => new THREE.Vector3(feet.x + x, feet.y + y, feet.z + z))
      const avatarCenter = new THREE.Vector3(feet.x, feet.y + AVATAR_HEIGHT / 2, feet.z)
      covered = avatarCoversKiosk(
        { rect: screenRect(projectAll(kioskPoints, camera)), distance: kioskDistance },
        { rect: screenRect(projectAll(avatarPoints, camera)), distance: camera.position.distanceTo(avatarCenter) },
      )
    }
    if (covered !== hiddenByAvatar.current) {
      hiddenByAvatar.current = covered
      applyVisibility()
    }
  })

  if (!visible) return null

  return createPortal(
    <group position={layout.position} quaternion={layout.quaternion}>
      <Html
        transform
        occlude={occluderRefs}
        onOcclude={(hidden) => {
          hiddenByRays.current = hidden
          applyVisibility()
        }}
        distanceFactor={layout.distanceFactor}
        zIndexRange={[15, 10]}
      >
        <div
          ref={(element) => {
            content.current = element
            applyVisibility()
          }}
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
