// Aro del exhibidor (Sprint 4). Fragment shader propio de un ShaderMaterial.
// - uColor: color en espacio lineal (THREE.Color ya lo convierte).
// - uIntensity: brillo base (1,5 en reposo, 4 con el producto al alcance o elegido).
// - uPulse: 0 = aro fijo como en los Sprint 1-3; 1 = respira y lo recorre un destello.
// - uTime: segundos, para animar.
uniform vec3 uColor;
uniform float uIntensity;
uniform float uPulse;
uniform float uTime;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  // Respiración: oscila entre 0 y 1 unas 0,6 veces por segundo.
  float breath = 0.5 + 0.5 * sin(uTime * 4.0);
  // Destello que da la vuelta al aro: una cola que se apaga con smoothstep.
  float sweep = fract(vUv.x - uTime * 0.35);
  float comet = smoothstep(0.78, 1.0, sweep);
  // Borde: más luz donde la superficie se ve de canto.
  float rim = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.0);

  float energy = uIntensity * (1.0 + uPulse * (0.35 * breath + 1.2 * comet)) + uPulse * rim * 0.8;
  gl_FragColor = vec4(uColor * energy, 1.0);
  // Sin tone mapping (como el aro anterior, toneMapped = false); sí la conversión a sRGB.
  #include <colorspace_fragment>
}
