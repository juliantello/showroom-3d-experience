import { useCallback, useEffect, useRef } from 'react'
import { AMBIENT_MUSIC } from '../config/sceneConfig.js'
import { PERF_DEBUG } from '../config/debug.js'
import { assetUrl } from '../utils/assets.js'
import { createShowroomAudio } from '../utils/showroomAudio.js'

/**
 * Activa o desactiva la música de ambiente según `enabled` (HU14) y
 * devuelve `playChime` para el aviso de selección de productos.
 * El audio se libera al desmontar (por ejemplo, al pulsar "Salir").
 */
export function useShowroomSound(enabled) {
  const audio = useRef(null)

  useEffect(() => {
    audio.current = createShowroomAudio({ music: { ...AMBIENT_MUSIC, url: assetUrl(AMBIENT_MUSIC.src) } })
    if (PERF_DEBUG) window.__showroomAudio = audio.current
    return () => {
      if (PERF_DEBUG) delete window.__showroomAudio
      audio.current.dispose()
      audio.current = null
    }
  }, [])

  useEffect(() => {
    if (!audio.current) return
    if (enabled) audio.current.start()
    else audio.current.stop()
  }, [enabled])

  return useCallback(() => {
    if (enabled) audio.current?.chime()
  }, [enabled])
}
