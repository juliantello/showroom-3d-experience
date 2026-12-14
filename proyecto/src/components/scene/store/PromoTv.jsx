import { useEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PROMO_VIDEO } from '../../../config/sceneConfig.js'
import { AD_SCREEN_SIZE } from '../../../data/storeLayout.js'
import { assetUrl } from '../../../utils/assets.js'
import { pickVideoSource } from '../../../utils/media.js'
import GlbProduct from '../../products/GlbProduct.jsx'

// Un <video> solo admite un MediaElementAudioSourceNode en toda su vida: se
// reutiliza si el efecto se vuelve a ejecutar (StrictMode lo hace al montar).
const mediaSources = new WeakMap()
function mediaSourceFor(context, element) {
  let node = mediaSources.get(element)
  if (!node) {
    node = context.createMediaElementSource(element)
    mediaSources.set(element, node)
  }
  return node
}

// Las UV de glTF tienen el origen arriba a la izquierda (flipY = false).
function prepareTexture(texture) {
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = false
  return texture
}

/**
 * <video> en bucle → póster mientras carga y VideoTexture en cuanto se reproduce.
 * Arranca silenciado (los navegadores permiten reproducir así sin gesto); el
 * sonido lo controla PromoAudio. Se pausa con la pestaña oculta.
 */
function usePromoVideo(material) {
  // Elemento creado una sola vez (sin src): el efecto lo configura y lo libera.
  const [video] = useState(() => document.createElement('video'))

  useEffect(() => {
    let disposed = false
    const show = (texture) => {
      if (disposed) return
      material.map = texture
      material.color.set('#ffffff')
      material.needsUpdate = true
    }
    const poster = prepareTexture(
      new THREE.TextureLoader().load(assetUrl(PROMO_VIDEO.poster), (texture) => {
        if (!material.map) show(texture)
      }),
    )

    const src = pickVideoSource(PROMO_VIDEO.sources, (type) => video.canPlayType(type))
    const texture = prepareTexture(new THREE.VideoTexture(video))
    const onPlaying = () => show(texture)
    const onVisibility = () => {
      if (document.hidden) video.pause()
      else video.play().catch(() => {})
    }
    if (src) {
      video.loop = true
      video.muted = true
      video.playsInline = true
      video.preload = 'auto'
      video.addEventListener('playing', onPlaying)
      document.addEventListener('visibilitychange', onVisibility)
      video.src = assetUrl(src)
      video.play().catch(() => {})
    }

    return () => {
      disposed = true
      video.removeEventListener('playing', onPlaying)
      document.removeEventListener('visibilitychange', onVisibility)
      video.pause()
      video.removeAttribute('src')
      video.load()
      material.map = null
      material.color.set('#05070a')
      texture.dispose()
      poster.dispose()
    }
  }, [video, material])

  return video
}

/**
 * Sonido 3D de la TV: THREE.PositionalAudio alimentado por el propio <video>
 * (un solo archivo, sincronizado con la imagen). El AudioListener va en la
 * cámara: al acercarse suena más fuerte y se oye del lado donde está la TV.
 */
function PromoAudio({ video }) {
  const camera = useThree((state) => state.camera)
  const group = useRef(null)

  useEffect(() => {
    const listener = new THREE.AudioListener()
    camera.add(listener)
    const sound = new THREE.PositionalAudio(listener)
    const { volume, refDistance, rolloffFactor, maxDistance } = PROMO_VIDEO.audio
    sound.setDistanceModel('inverse')
    sound.setRefDistance(refDistance)
    sound.setRolloffFactor(rolloffFactor)
    sound.setMaxDistance(maxDistance)
    sound.setVolume(volume)
    sound.setNodeSource(mediaSourceFor(listener.context, video))
    const holder = group.current
    holder.add(sound)
    return () => {
      sound.disconnect()
      holder.remove(sound)
      camera.remove(listener)
      listener.gain.disconnect()
    }
  }, [camera, video])

  return <group ref={group} name="SonidoTV" />
}

/**
 * «Sonido» de Configuración: el <video> silenciado entrega silencio al grafo de
 * audio. Va en PromoTv, DESPUÉS de usePromoVideo: los efectos de un componente se
 * ejecutan en orden y después de los de sus hijos, así este gana al montar (si
 * estuviera en PromoAudio, el efecto del video lo volvería a silenciar).
 */
function useVideoSound(video, enabled) {
  useEffect(() => {
    if (!enabled) {
      video.muted = true
      return
    }
    THREE.AudioContext.getContext().resume()
    video.muted = false
    // Sin un gesto previo del usuario el navegador puede negarse a reproducir con
    // sonido: en ese caso el video sigue, silenciado.
    video.play().catch(() => {
      video.muted = true
      video.play().catch(() => {})
    })
  }, [enabled, video])
}

/**
 * TV de pared con el video promocional (S4c). Mismo modelo que las demás
 * (tv.glb); el material Screen se sustituye por uno sin iluminación cuyo mapa es
 * el póster y luego el video. Origen: centro de la imagen, como AdScreen.
 * Con PROMO_VIDEO.sound = false (desde el 2026-12-14) el video va siempre en
 * silencio y no se crea el audio 3D: chocaba con la música de ambiente.
 */
export default function PromoTv({ soundEnabled, fallback }) {
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ name: 'Screen', color: '#05070a', toneMapped: false }),
    [],
  )
  const materials = useMemo(() => ({ Screen: () => material }), [material])
  const video = usePromoVideo(material)
  useVideoSound(video, PROMO_VIDEO.sound && soundEnabled)
  const { height, depth } = AD_SCREEN_SIZE

  return (
    <>
      <group position={[0, -height / 2, -depth / 2]}>
        <GlbProduct name="tv" materials={materials} castShadow={false} fallback={fallback} />
      </group>
      {PROMO_VIDEO.sound && <PromoAudio video={video} />}
    </>
  )
}
