import * as THREE from 'three'
import { applyGlassFresnel } from '../shaders/glassFresnel.js'

/**
 * Vidrio de vitrinas (M3) y de la puerta automática (H7): material transparente
 * con reflejos del mapa de entorno (Environment de Lights.jsx). Es más barato
 * que la transmisión física, que obligaría a dibujar la escena otra vez por cuadro.
 * Sprint 4: Fresnel inyectado en el shader estándar (shaders/glassFresnel.js):
 * los bordes y las vistas de canto reflejan más, como el vidrio real.
 */
export function createGlassMaterial() {
  const material = new THREE.MeshStandardMaterial({
    name: 'Glass',
    color: '#dff1f5',
    metalness: 0.15,
    roughness: 0.04,
    transparent: true,
    opacity: 0.16,
    envMapIntensity: 2.5,
    depthWrite: false, // lo que hay detrás del vidrio siempre se ve
  })
  return applyGlassFresnel(material)
}
