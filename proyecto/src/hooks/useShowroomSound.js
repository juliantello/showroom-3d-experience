import { useCallback, useEffect, useRef } from 'react'
import { createShowroomAudio } from '../utils/showroomAudio.js'

/**
 * Activa o desactiva el sonido ambiental según `enabled` (HU14) y
 * devuelve `playChime` para el aviso de selección de productos.
 * El audio se libera al desmontar (por ejemplo, al pulsar "Salir").
 */
export function useShowroomSound(enabled) {
  const audio = useRef(null)

  useEffect(() => {
    audio.current = createShowroomAudio()
    return () => {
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
