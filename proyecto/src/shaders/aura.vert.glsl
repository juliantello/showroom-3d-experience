// Halo de proximidad del exhibidor (Sprint 4): cilindro abierto alrededor del producto.
// vUv.x rodea el cilindro y vUv.y va de la base (0) a la parte de arriba (1).
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
