// Halo de proximidad del exhibidor (Sprint 4). Se dibuja con mezcla aditiva:
// solo suma luz, así nunca oscurece el producto que rodea.
// - uStrength: 0 = invisible, 1 = producto al alcance del avatar.
// - uColor / uTime: color (lineal) y tiempo en segundos.
uniform vec3 uColor;
uniform float uStrength;
uniform float uTime;

varying vec2 vUv;

void main() {
  // Se desvanece hacia arriba.
  float fade = pow(1.0 - vUv.y, 2.2);
  // Línea de escaneo que sube y vuelve a empezar cada ~2 s.
  float scan = 1.0 - smoothstep(0.0, 0.06, abs(vUv.y - fract(uTime * 0.45)));
  // Franjas verticales suaves que giran despacio.
  float stripes = 0.8 + 0.2 * sin(vUv.x * 6.2831853 * 24.0 + uTime * 1.5);

  float alpha = uStrength * (0.42 * fade * stripes + 0.5 * scan * (1.0 - vUv.y));
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
