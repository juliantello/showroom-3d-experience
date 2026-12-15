import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Fragmentos de las librerías (H11). Cada uno queda en caché del navegador
// aunque cambie el código de la aplicación.
// - react: lo único que necesita la bienvenida, que se pinta sin esperar a
//   Three.js ni a R3F (la vista principal se carga aparte, ver src/loaders.js).
// - three / r3f: la escena. r3f reúne R3F, Drei y sus dependencias.
// - Rapier no se nombra: queda en su propio fragmento diferido (modo avatar).
const PACKAGE = /[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/
function manualChunks(id) {
  // Utilidades internas de Vite/Rollup que también usa la entrada: si cayeran
  // en r3f, la bienvenida tendría que descargar ese fragmento.
  if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'react'
  const name = id.match(PACKAGE)?.[1].replace('\\', '/')
  if (!name) return undefined
  if (['react', 'react-dom', 'scheduler'].includes(name)) return 'react'
  if (name === 'three') return 'three'
  if (name === '@react-three/rapier' || name.startsWith('@dimforge/')) return undefined
  return 'r3f'
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: { manualChunks },
    },
    // Three.js minificado ocupa ~750 kB por sí solo; es esperado. El aviso
    // restante es Rapier (~2,2 MB con el WASM incrustado), diferido y precargado.
    chunkSizeWarningLimit: 800,
  },
})
