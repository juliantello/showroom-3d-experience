import * as THREE from 'three'

/**
 * Vidrio de vitrinas (M3) y de la puerta automática (H7): material transparente
 * con reflejos del mapa de entorno (Environment de Lights.jsx). Es más barato
 * que la transmisión física, que obligaría a dibujar la escena otra vez por cuadro.
 */
export function createGlassMaterial() {
  return new THREE.MeshStandardMaterial({
    name: 'Glass',
    color: '#dff1f5',
    metalness: 0.15,
    roughness: 0.04,
    transparent: true,
    opacity: 0.16,
    envMapIntensity: 2.5,
    depthWrite: false, // lo que hay detrás del vidrio siempre se ve
  })
}
