// Aro del exhibidor (Sprint 4). Vertex shader propio de un ShaderMaterial.
// Three.js antepone projectionMatrix, modelViewMatrix, normalMatrix, position,
// normal y uv. Se pasan al fragment, interpolados por el rasterizador:
// - vUv: x recorre el aro (0 → 1), y rodea el tubo.
// - vNormalView / vViewDir: normal y dirección hacia la cámara en espacio de vista
//   (para el brillo de borde, tipo Fresnel).
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-viewPosition.xyz);
  gl_Position = projectionMatrix * viewPosition;
}
