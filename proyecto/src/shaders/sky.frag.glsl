// Cielo: degradado del horizonte al cenit, resplandor del lado del sol y disco solar
// (uDisc negro = sin disco, de noche). uSun es la dirección unitaria hacia el sol.
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uDisc;
uniform vec3 uSun;
varying vec3 vDirection;

void main() {
  vec3 direction = normalize(vDirection);
  float height = max(direction.y, 0.0);
  float towardSun = max(dot(direction, uSun), 0.0);

  vec3 color = mix(uHorizon, uZenith, pow(height, 0.55));
  // El resplandor es más ancho junto al horizonte, como en un atardecer real.
  color = mix(color, uGlow, pow(towardSun, 9.0) * (1.0 - 0.7 * height) * 0.7);
  color += uGlow * pow(towardSun, 90.0) * 0.5;
  color += uDisc * smoothstep(0.9990, 0.9994, towardSun);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
