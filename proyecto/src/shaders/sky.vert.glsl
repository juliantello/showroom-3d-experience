// Cielo del ambiente Día: esfera alrededor de la cámara.
// Solo se aplica el giro de la cámara (no su posición) y la profundidad queda en el
// plano lejano: el cielo no se acerca al caminar y se dibuja detrás de todo.
varying vec3 vDirection;

void main() {
  vDirection = position;
  vec4 clip = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
  gl_Position = clip.xyww;
}
