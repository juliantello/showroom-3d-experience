# Showroom 3D Experience

Es una tienda de tecnología en 3D que se recorre desde el navegador. El visitante entra con un avatar en tercera persona (o en una vista libre en primera persona) y explora seis productos: portátil, teléfono, audífonos, tableta, cámara fotográfica y reloj inteligente. Al acercarse puede ver la información de cada uno, verlo animarse e inspeccionarlo de cerca.

Todo lo que se ve en la escena se modeló en Blender con scripts de Python: el edificio, el exterior, los muebles, los productos, el avatar, el video de la TV y el matcap.

## Funcionalidades

- **Dos modos de recorrido** (se cambian en Configuración):
  - Avatar humano en tercera persona, con física Rapier y una cámara que orbita y no atraviesa las paredes.
  - Vista libre en primera persona.
- **Interacción por proximidad**: aviso «Presiona E» cerca de un producto, panel de información y una respuesta animada distinta para cada producto.
- **Inspección**: la cámara orbita alrededor del producto, con zoom limitado y una vista solo de la forma (matcap).
- **Entorno**: puerta corrediza automática, vitrinas de vidrio con productos de catálogo de marcas ficticias, mostrador con un quiosco HTML 3D, TV con un video promocional y plaza exterior con límites.
- **Shaders propios en GLSL**: el aro y el halo de proximidad de los exhibidores, y el reflejo Fresnel del vidrio.
- **Configuración**: iluminación, perspectivas de cámara, música de ambiente y reinicio del recorrido.
- **Optimización medida**: carga diferida con precarga durante la bienvenida, compresión Draco, miniaturas WebP y resolución adaptable. Los detalles están en [docs/OPTIMIZACION.md](docs/OPTIMIZACION.md).

## Requisitos

- Node.js **18.18+** (ver `.nvmrc`). `npm test` usa `node --test`, que no existe en Node 16.
- Un navegador con WebGL 2: Chrome, Edge, Firefox o Safari recientes.
- Blender 4.5 hace falta **solo** para regenerar los modelos; los GLB ya están en `public/models/`.

```bash
npm ci
npm run dev       # http://localhost:5173
```

## Scripts

| Script | Descripción |
| ------ | ----------- |
| `npm run dev` | Servidor de desarrollo (Vite) |
| `npm run build` | Compilación de producción en `dist/` |
| `npm run preview` | Sirve la compilación de producción |
| `npm run lint` | Análisis estático con ESLint |
| `npm test` | Pruebas automatizadas con `node:test`: lógica, física con Rapier, modelos GLB, shaders, audio y medios |
| `npm run models` | Regenera con Blender todos los modelos GLB |
| `npm run model:<nombre>` | Regenera un modelo: `laptop`, `avatar`, `entrance`, `building`, `counter`, `pedestals`, `exterior` o `thumbnails` |
| `npm run media` | Regenera el video promocional, el matcap y la música de ambiente |

El pipeline de Blender está documentado en [blender/README.md](blender/README.md). Si Blender no está en la ruta por defecto, defina la variable `BLENDER_PATH`.

## Controles

| Acción | Control |
| ------ | ------- |
| Caminar o moverse | `W` `A` `S` `D` o flechas |
| Girar la cámara o mirar | Arrastrar con el mouse |
| Interactuar con un producto cercano (avatar) | `E` |
| Seleccionar un producto | Clic sobre el producto, su exhibidor o el quiosco del mostrador |
| Inspeccionar el producto abierto | `I` o botón **Inspeccionar** |
| Acercar o alejar (inspección) | Rueda del mouse |
| Ver solo la forma (inspección) | `M` o botón **Ver forma** |
| Salir de la inspección o cerrar el panel | `Esc` |
| Modo, iluminación, perspectiva y sonido | Botón **Configuración** |
| Volver al inicio | Botón **Reiniciar recorrido** |

## Parámetros de depuración

Se agregan a la URL, por ejemplo `http://localhost:5173/?perf`.

| Parámetro | Muestra |
| --------- | ------- |
| `?miniaturas` | Publica `__productThumbnail(id)` en la consola, para regenerar las miniaturas (ver [blender/README.md](blender/README.md)) |
| `?perf` | Panel de rendimiento: fps, ms, draw calls, triángulos y memoria |
| `?fisica` | Colliders de Rapier |
| `?helpers` | Ejes, rejilla, colliders, zonas de interacción, sensor de la puerta y ayudantes de luz y sombra |

## Stack

React 19 · Vite 6 · Three.js 0.187 · @react-three/fiber 9 · @react-three/drei 10 · @react-three/rapier 2 · Blender 4.5 (bpy)

## Estructura

```
src/
  App.jsx, loaders.js     # Bienvenida ↔ showroom; carga diferida y precarga
  components/
    ui/                   # Interfaz 2D: bienvenida, panel, configuración, ayuda, aviso de interacción
    scene/                # Canvas, edificio, exterior, luces, exhibidores
      store/              # Vitrinas, mostrador y quiosco HTML 3D, TV con video, letreros
      door/               # Puerta corrediza automática
    avatar/               # Avatar, controlador cinemático, cámara en tercera persona, proximidad
    products/             # Productos GLB con sus reacciones (respaldo procedural en procedural/)
    camera/               # Cámara inicial e inspección
    navigation/           # Vista libre en primera persona
    physics/              # Colliders de Rapier (fijos y de la puerta)
    debug/                # Panel ?perf y ayudantes ?helpers
  shaders/                # GLSL propios (aro, halo) e inyección del Fresnel del vidrio
  physics/                # Colliders generados desde datos, grupos de colisión, colisión de cámara
  config/                 # Parámetros de escena, cámara, avatar, medios y depuración
  data/                   # Productos, distribución de la tienda y del edificio
  hooks/                  # Teclado, acciones, arrastre, sonido y texturas
  utils/                  # Lógica pura y testeable: movimiento, cámara, puerta, proximidad, audio…
public/
  models/                 # Modelos GLB exportados desde Blender (comprimidos con Draco)
  media/                  # Video promocional (WebM/MP4) y música de ambiente
  images/                 # Miniaturas de productos, matcap y vista previa
  draco/                  # Decodificador Draco
blender/                  # Scripts bpy, pipeline (lib/), fuentes y archivos .blend
tests/                    # Pruebas automatizadas (node --test)
docs/                     # Entrega Sprint 1–2, optimización y shaders
```

## Documentación
- [docs/OPTIMIZACION.md](docs/OPTIMIZACION.md): método y mediciones de rendimiento, antes y después.
- [docs/SHADERS.md](docs/SHADERS.md): shaders GLSL y evaluación de TSL y WebGPU.
- [blender/README.md](blender/README.md): pipeline de modelado (topología, UV, PBR, horneado, exportación GLB).

## Créditos

- Música de ambiente: «Friday Routine», de Michael Ramir C. ([Mixkit](https://mixkit.co/free-stock-music/), licencia gratuita de Mixkit).
- Avatar generado con MPFB2 a partir de recursos CC0 de MakeHuman.
- Tipografía Inter (SIL Open Font License).
- Las marcas de los productos (Nubra, Vexo, Kairo, Orbik) son ficticias.
