# Shaders propios (Sprint 4): GLSL y evaluación de TSL / WebGPU

Este documento describe los shaders propios añadidos en el Sprint 4 y por qué se
escribieron en GLSL sobre el `WebGLRenderer` actual en lugar de migrar a TSL y WebGPU.

## 1. Qué se hizo

| Shader | Técnica | Archivos | Para qué sirve |
| --- | --- | --- | --- |
| Aro del exhibidor | `ShaderMaterial` con vertex y fragment shader propios | `src/shaders/ring.vert.glsl`, `ring.frag.glsl` | En reposo se ve igual que el aro de los Sprint 1-3. Con el producto al alcance del avatar (HU23) «respira» y lo recorre un destello; seleccionado, cambia a ámbar |
| Halo de proximidad | `ShaderMaterial` con mezcla aditiva sobre un cilindro abierto | `src/shaders/aura.vert.glsl`, `aura.frag.glsl` | Cortina de luz alrededor del producto al alcance, con una línea de escaneo que sube. Refuerza el aviso «Presiona E» |
| Cielo de Día y Noche | `ShaderMaterial` sobre una esfera que sigue el giro de la cámara y queda en el plano lejano | `src/shaders/sky.vert.glsl`, `sky.frag.glsl`, `scene/Sky.jsx` | De día, atardecer claro: degradado, resplandor y disco solar en la dirección de la luz del sol. De noche, degradado azul noche |
| Fresnel del vidrio | Inyección de GLSL en el shader estándar de Three.js (`onBeforeCompile`) | `src/shaders/glassFresnel.js`, `src/utils/glassMaterial.js` | Las vitrinas y la puerta reflejan más luz y se ven algo más opacas al mirarlas de canto, como el vidrio real |

`Pedestal.jsx` actualiza los uniforms. La lógica de estados vive en
`src/utils/shaderUniforms.js` (funciones puras) y decide cada estado así:

- **reposo:** aro fijo, sin halo;
- **puntero encima** (Vista libre);
- **al alcance** (modo avatar);
- **seleccionado.**

Los valores cambian con un suavizado exponencial independiente de los fps, así que no
hay saltos.

## 2. Conceptos aplicados

- **Pipeline programable.**
  - El vertex shader transforma cada vértice: `projectionMatrix * modelViewMatrix * position`.
  - El fragment shader decide el color de cada píxel.
- **Uniforms.** Son valores iguales para todos los píxeles de un dibujo: `uTime`,
  `uColor`, `uIntensity`, `uPulse`, `uStrength` y los `uFresnel*`. Se cambian desde
  JavaScript cada fotograma sin recompilar el shader.
- **Varyings.** Pasan datos del vertex al fragment, interpolados por el rasterizador:
  - `vUv`: posición sobre el aro o el cilindro;
  - `vNormalView` y `vViewDir`: normal y dirección hacia la cámara, para el brillo de
    borde.
- **Animación en el shader.**
  - `sin(uTime)` da la respiración del aro.
  - `fract(vUv.x - uTime * k)` desplaza el destello alrededor del aro.
  - `smoothstep` recorta bordes suaves (el destello y la línea de escaneo).
- **Efecto Fresnel.**
  - Fórmula: `pow(1 - |N·V|, p)`.
  - Vale casi 0 cuando la superficie mira a la cámara y crece al verla de canto.
  - Se usa en el borde del aro y en el vidrio.
- **Mezcla aditiva** (`AdditiveBlending`, `depthWrite: false`). El halo solo suma luz:
  nunca tapa ni oscurece el producto, y no escribe en el buffer de profundidad.
- **Espacio de color.**
  - Los colores (`THREE.Color`) están en espacio lineal.
  - `#include <colorspace_fragment>` convierte a sRGB al final, como los materiales de
    Three.js.
  - El aro no usa *tone mapping*, como el aro anterior.
- **Extender un material en vez de reescribirlo.**
  - `onBeforeCompile` añade los uniforms tras `#include <common>`.
  - El término de Fresnel va justo antes de `#include <opaque_fragment>`, cuando ya están
    calculadas la luz y la transparencia.
  - Se conservan las luces, sombras, reflejos del entorno y transparencia del material
    estándar.
  - `customProgramCacheKey` le da un programa propio en la caché de Three.js.
  - Si una versión futura de Three.js cambiara esos puntos de anclaje, la inyección lanza
    un error en lugar de desactivarse en silencio (está probado).

## 3. Verificación

- **`tests/shaders.test.js` (8 pruebas):**
  - Los `.glsl` declaran exactamente los uniforms que actualiza el componente.
  - Los varyings coinciden entre vertex y fragment.
  - La salida pasa a sRGB.
  - El Fresnel se inyecta en el código fuente real del shader estándar de Three.js
    0.187, en el orden correcto.
  - Están probados la prioridad de estados y el suavizado.
- **Navegador (Chrome, WebGL):** los shaders compilan sin errores ni avisos propios.
  - Los seis aros usan el `ShaderMaterial`.
  - En el exterior no se dibuja ningún halo.
  - Al llegar a la cámara fotográfica, solo su halo se enciende (fuerza 1) y su aro
    pulsa.
  - Con E el aro pasa a ámbar.
  - Las 8 piezas de vidrio usan el programa `glass-fresnel-v1`.
- **Efecto del Fresnel**, medido comparando capturas con la misma cámara, antes y
  después:
  - cambia el 2,5–5,9 % de los píxeles, todos en el vidrio y siempre aclarándolo;
  - es más visible en los paneles laterales, que se ven de canto;
  - es un efecto deliberadamente sutil.
- **Coste:**
  - **Programas compilados:** pasan de 26 a 28–29, según lo que haya en pantalla.
  - **Halo:** un draw call solo mientras está visible. En reposo no se dibuja.
  - **Uniforms:** actualizarlos no cuesta nada apreciable.

## 4. Evaluación de TSL y WebGPU

**Qué son.**

- **WebGPU** es la API gráfica sucesora de WebGL: más cercana a Vulkan, Metal y
  Direct3D 12, con *compute shaders* y menos sobrecarga por draw call. Su lenguaje de
  shaders es WGSL.
- **TSL** (*Three.js Shading Language*) escribe shaders como funciones de JavaScript
  encadenadas (`uniform`, `uv`, `sin`, `mix`, `Fn`…). El *node system* de Three.js los
  traduce a WGSL (WebGPU) o a GLSL (WebGL 2). Se usa con `WebGPURenderer`
  (`three/webgpu`), que cae a WebGL 2 si el navegador no tiene WebGPU.

**Boceto ilustrativo** del aro en TSL (no se ejecuta en el proyecto):

```js
import { Fn, color, uniform, uv, time, sin, fract, smoothstep, vec4 } from 'three/tsl'
import { MeshBasicNodeMaterial } from 'three/webgpu'

const uColor = uniform(color('#4fd1ff'))
const uIntensity = uniform(1.5)
const uPulse = uniform(0)

const ringColor = Fn(() => {
  const breath = sin(time.mul(4)).mul(0.5).add(0.5)
  const comet = smoothstep(0.78, 1, fract(uv().x.sub(time.mul(0.35))))
  const energy = uIntensity.mul(uPulse.mul(breath.mul(0.35).add(comet.mul(1.2))).add(1))
  return vec4(uColor.mul(energy), 1)
})

const material = new MeshBasicNodeMaterial()
material.colorNode = ringColor()
```

**Por qué no se migró:**

1. **Habría que cambiar el renderer de toda la escena.**
   - `WebGPURenderer` se inicializa de forma asíncrona y R3F lo admite pasando una
     función a la prop `gl` del `Canvas`.
   - Pero los materiales GLSL (`ShaderMaterial`) y `onBeforeCompile` no funcionan con él:
     el aro, el halo y el Fresnel habría que reescribirlos en TSL.
2. **Riesgo sobre lo que ya funciona.** Habría que volver a validar, con otro backend, lo
   que dan por hecho los Sprint 1-3:
   - las sombras PCF;
   - el mapa de entorno de Drei (`Environment`, `Lightformer`);
   - los GLB con Draco;
   - el vidrio transparente;
   - las mediciones del H11.
3. **Ganancia baja para esta escena.**
   - El cuello de botella medido en el H11 era la cantidad de triángulos (pase de sombras)
     y la densidad de píxeles, no la sobrecarga de la API.
   - Con unos 250 draw calls, WebGL va sobrado.
   - WebGPU brilla con miles de objetos o *compute shaders*, que aquí no se usan.
4. **Compatibilidad.**
   - WebGPU está en las versiones recientes de Chrome y Edge, y llega poco a poco a
     Safari y Firefox.
   - El respaldo a WebGL 2 existe, pero añade otra configuración más que probar en la
     entrega.

**Conclusión.**

- Se mantiene `WebGLRenderer` con shaders GLSL, que cumplen el objetivo del curso
  (vertex y fragment propios, uniforms, varyings, mezcla e inyección en materiales) sin
  riesgo para la versión principal.
- TSL y WebGPU quedan como trabajo futuro. El paso natural sería portar el aro con el
  boceto anterior en una rama aparte y comparar con `?perf`.
