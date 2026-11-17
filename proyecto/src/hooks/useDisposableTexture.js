import { useEffect, useMemo } from 'react'

function disposeAll(value) {
  if (value?.isTexture) value.dispose()
  else if (value && typeof value === 'object') Object.values(value).forEach(disposeAll)
}

/**
 * Crea una o varias texturas una sola vez y las libera de la GPU al desmontar.
 * `factory` debe ser una función estable (definida fuera del componente).
 */
export function useDisposableTexture(factory) {
  const texture = useMemo(() => factory(), [factory])
  useEffect(() => () => disposeAll(texture), [texture])
  return texture
}
