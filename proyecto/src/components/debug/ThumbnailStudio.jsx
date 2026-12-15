import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'

const LAYER = 5 // capa auxiliar: solo el producto y las luces
const FOV = 33.4 // equivale a la lente de 60 mm de los renders de Blender
const MARGIN = 0.94 // fracción de la imagen que ocupa el producto

/** Dirección de la cámara respecto al frente del producto (+Z). */
const DIRECTIONS = {
  laptop: [-0.6, 0.55, 1],
  phone: [-0.5, 0.25, 1],
  tablet: [-0.55, 0.5, 1],
  smartwatch: [-0.5, 0.3, 1],
  camera: [-0.65, 0.4, 1],
  headphones: [-0.5, 0.3, 1],
}

/** Vértices visibles del producto en coordenadas del mundo. */
function visiblePoints(root) {
  const points = []
  root.traverseVisible((object) => {
    const position = object.isMesh && object.geometry.attributes.position
    if (!position) return
    for (let i = 0; i < position.count; i++) {
      points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld))
    }
  })
  return points
}

/** Centra el producto y ajusta la distancia para que llene la imagen. */
function frame(camera, points, direction) {
  const target = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3())
  const right = new THREE.Vector3()
  const up = new THREE.Vector3()
  const p = new THREE.Vector3()
  let distance = 2
  for (let pass = 0; pass < 12; pass++) {
    camera.position.copy(target).addScaledVector(direction, distance)
    camera.lookAt(target)
    camera.updateMatrixWorld(true)
    const min = new THREE.Vector2(Infinity, Infinity)
    const max = new THREE.Vector2(-Infinity, -Infinity)
    for (const point of points) {
      p.copy(point).project(camera)
      min.min(p)
      max.max(p)
    }
    const halfView = distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    up.setFromMatrixColumn(camera.matrixWorld, 1)
    target.addScaledVector(right, ((min.x + max.x) / 2) * halfView)
    target.addScaledVector(up, ((min.y + max.y) / 2) * halfView)
    distance *= Math.max(max.x - min.x, max.y - min.y) / 2 / MARGIN
  }
}

/**
 * Estudio de miniaturas (?miniaturas). Publica `window.__productThumbnail(id, size)`,
 * que dibuja un producto con los mismos materiales, pantallas y luces del showroom
 * sobre fondo transparente y devuelve un PNG (data URL). Así la imagen del panel y
 * de la bienvenida coincide con el producto exhibido. El original se guarda en
 * blender/renders/<id>_miniatura.png y `npm run model:thumbnails` crea la copia WebP.
 */
export default function ThumbnailStudio() {
  const get = useThree((state) => state.get)

  useEffect(() => {
    window.__productThumbnail = (id, size = 640) => {
      const { gl, scene } = get()
      const product = scene.getObjectByName(`Producto-${id}`)
      if (!product) return null
      scene.updateMatrixWorld(true)

      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 20)
      camera.layers.set(LAYER)
      // El giro del producto está en un grupo interior: se toma de su primera malla raíz.
      const model = product.getObjectByProperty('isMesh', true)?.parent ?? product
      const quaternion = model.getWorldQuaternion(new THREE.Quaternion())
      const heading = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion)
      const direction = new THREE.Vector3(...DIRECTIONS[id])
        .normalize()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(heading.x, heading.z))
      frame(camera, visiblePoints(product), direction)

      const touched = []
      const enable = (object) => {
        touched.push(object)
        object.layers.enable(LAYER)
      }
      product.traverse(enable)
      scene.traverse((object) => object.isLight && enable(object))

      const previous = {
        background: scene.background,
        size: gl.getSize(new THREE.Vector2()),
        ratio: gl.getPixelRatio(),
        alpha: gl.getClearAlpha(),
      }
      scene.background = null
      gl.setClearAlpha(0)
      gl.setPixelRatio(1)
      gl.setSize(size, size, false)
      gl.render(scene, camera)
      const image = gl.domElement.toDataURL('image/png')

      scene.background = previous.background
      gl.setClearAlpha(previous.alpha)
      gl.setPixelRatio(previous.ratio)
      gl.setSize(previous.size.x, previous.size.y, false)
      for (const object of touched) object.layers.disable(LAYER)
      return image
    }
    return () => {
      delete window.__productThumbnail
    }
  }, [get])

  return null
}
