/**
 * Convierte una ruta de /public en URL absoluta respetando la base de Vite
 * (necesario si la app se publica en una subcarpeta, p. ej. GitHub Pages).
 */
export const assetUrl = (path) => `${import.meta.env.BASE_URL}${path}`

/** URL de un modelo GLB exportado desde Blender (public/models/<name>.glb). */
export const modelUrl = (name) => assetUrl(`models/${name}.glb`)
