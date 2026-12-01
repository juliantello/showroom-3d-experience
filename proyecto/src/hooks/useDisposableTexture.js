import { useEffect, useMemo } from 'react'

function disposeAll(value) {
  if (value?.isTexture) value.dispose()
  else if (value && typeof value === 'object') Object.values(value).forEach(disposeAll)
}

/**
 * Crea una o varias texturas y las libera de la GPU al desmontar.
 * - `factory` debe ser una función estable (definida fuera del componente).
 * - `arg` (opcional) se pasa a la factory; debe ser un valor primitivo o un
 *   objeto estable (p. ej. una constante del módulo de datos), porque la
 *   textura se recrea cuando cambia su referencia.
 */
export function useDisposableTexture(factory, arg) {
  const texture = useMemo(() => factory(arg), [factory, arg])
  useEffect(() => () => disposeAll(texture), [texture])
  return texture
}
