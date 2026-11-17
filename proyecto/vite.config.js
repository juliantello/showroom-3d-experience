import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        // Separa las librerías en archivos propios: el navegador las guarda
        // en caché aunque cambie el código de la aplicación.
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
        },
      },
    },
    // Three.js minificado ocupa ~700 kB por sí solo; es esperado.
    chunkSizeWarningLimit: 800,
  },
})
