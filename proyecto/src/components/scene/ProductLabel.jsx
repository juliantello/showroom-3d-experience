import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

const LABEL_HEIGHT = 0.22 // altura del rótulo en metros
const FONT_SIZE = 64 // resolución del texto en la textura (px)
const PADDING_X = 40
const PADDING_Y = 24
const FONT = `600 ${FONT_SIZE}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`

/**
 * Dibuja el texto en un <canvas> 2D y lo convierte en textura de Three.js.
 * Devuelve la textura y su relación de aspecto para escalar el sprite.
 */
function createLabelTexture(text, active) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  ctx.font = FONT
  const textWidth = Math.ceil(ctx.measureText(text).width)
  canvas.width = textWidth + PADDING_X * 2
  canvas.height = FONT_SIZE + PADDING_Y * 2

  // Cambiar el tamaño del canvas reinicia el contexto: se vuelve a definir la fuente.
  ctx.font = FONT
  const radius = canvas.height / 2

  // Fondo tipo "píldora" con borde de acento (ámbar si el producto está seleccionado)
  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)'
  ctx.strokeStyle = active ? 'rgba(255, 181, 71, 0.95)' : 'rgba(79, 209, 255, 0.75)'
  ctx.lineWidth = active ? 6 : 4
  ctx.beginPath()
  ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, radius - 2)
  ctx.fill()
  ctx.stroke()

  // Texto centrado
  ctx.fillStyle = '#e8ecf3'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4

  return { texture, aspect: canvas.width / canvas.height }
}

/** Los rótulos no participan en el raycasting: no bloquean clics (Fase 4). */
const ignoreRaycast = () => null

/**
 * Rótulo 3D anclado a una posición de la escena (HU12).
 * Un Sprite siempre mira hacia la cámara (billboard), así el texto
 * se lee desde cualquier ángulo. Es 100% Three.js: no crea nodos HTML
 * ni descarga fuentes externas.
 */
export default function ProductLabel({ text, position, active = false }) {
  const { texture, aspect } = useMemo(() => createLabelTexture(text, active), [text, active])

  // Libera la textura de la GPU al desmontar o cambiar el texto.
  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite position={position} scale={[LABEL_HEIGHT * aspect, LABEL_HEIGHT, 1]} raycast={ignoreRaycast}>
      <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  )
}
