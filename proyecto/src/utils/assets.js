/**
 * Convierte una ruta de /public en URL absoluta respetando la base de Vite
 * (necesario si la app se publica en una subcarpeta, p. ej. GitHub Pages).
 */
export const assetUrl = (path) => `${import.meta.env.BASE_URL}${path}`
