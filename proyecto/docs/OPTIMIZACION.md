# Optimización medida (H11 · HU28)

Este documento recoge qué se midió, qué se cambió y cuánto mejoró. Todas las cifras
salen de ejecuciones reales. «Antes» es el commit `3eebd6b` (H8–H10) y «después» es el
estado del H11.

## 1. Cómo se midió

| Qué | Herramienta |
| --- | --- |
| Draw calls, triángulos, geometrías, texturas y shaders por fotograma | Panel `?perf` (nuevo, `components/debug/PerfOverlay.jsx`), que lee `renderer.info` y lo publica en `window.__showroomPerf` |
| Triángulos por grupo de objetos y cuáles proyectan sombra | Recorrido de la escena (`window.__showroomScene`, también con `?perf`) |
| Bytes descargados y cronología de cada petición | Chrome sin interfaz controlado por DevTools Protocol, con la caché desactivada |
| Tamaño del JavaScript | Salida de `npm run build` (tamaño con gzip) |

Condiciones de medida:

- Se midió el build de producción servido con gzip, como lo serviría cualquier hosting.
- La red se simuló a **10 Mbit/s de bajada con 40 ms de latencia**.
- La ventana medía 1280 × 800 con densidad 1.
- Se midieron dos casos de uso:
  - el usuario pulsa **Ingresar** en cuanto aparece;
  - el usuario lee la bienvenida **8 s** antes de pulsarlo.

**Límite de la medida:** Chrome sin interfaz dibuja por software (SwiftShader, 1–2 fps).
Por eso en este equipo **no se pueden medir fps reales**. Lo que sí es fiable y se
documenta es lo que el navegador tiene que dibujar (draw calls y triángulos) y lo que
tiene que descargar. Los fps deben medirse en un equipo real con `?perf` (sección 5).

## 2. Diagnóstico (línea base)

- **El pase de sombras duplicaba el trabajo.**
  - De 226 560 triángulos visibles, 216 130 proyectaban sombra.
  - De esos, **83 976 eran el contenido de las vitrinas** (productos de catálogo y cajas,
    21 mallas). Ese contenido queda dentro del mueble, que ya lo sombrea, y trae la
    oclusión horneada en Blender.
- **La bienvenida cargaba toda la escena.**
  - `App.jsx` importaba la vista principal de forma estática. Antes de pintar la portada
    había que descargar Three.js, R3F y Drei (378 KB con gzip).
  - Además, React y ReactDOM iban dentro del fragmento `r3f`.
- **Miniaturas sobredimensionadas.**
  - Eran seis PNG de 640 × 640 px (1,5 MB en total), pero se muestran como máximo a
    180 px CSS.
- **El avatar esperaba a Rapier.**
  - Su `useGLTF.preload` estaba en el fragmento de la física, que no se evalúa hasta
    descargar Rapier (824 KB con gzip).
  - El GLB del avatar (778 KB) empezaba a bajar solo después: a los **8,8 s** del clic.
- **Densidad de píxeles.**
  - `dpr={[1, 2]}` dibuja el doble de ancho y de alto (4× píxeles) en pantallas de
    densidad 2, que es justo donde las GPU integradas sufren más.
- **Lo que ya estaba bien y no se tocó:**
  - Modelos con Draco y texturas WebP horneadas.
  - Rapier diferido con `lazy()`.
  - Mapa de entorno renderizado una sola vez.
  - Una sola luz con sombra.
  - Vitrinas con *static batching* (M4).

## 3. Cambios

| # | Cambio | Archivos |
| --- | --- | --- |
| 1 | El contenido de las vitrinas no proyecta sombra (opción `castShadow` de `GlbProduct`). Comprobado con capturas con y sin sombra desde la misma cámara: no hay diferencias visibles | `GlbProduct.jsx`, `Vitrine.jsx` |
| 2 | La vista principal se carga con `lazy()`. La bienvenida solo necesita React. Mientras está en pantalla, se precargan en segundo plano (`requestIdleCallback`) y en orden: la escena con sus modelos, la física y, al final, el contenido de las vitrinas | `App.jsx`, `loaders.js`, `Experience.jsx`, `styles/global.css` |
| 3 | Fragmentos: `react` (React, ReactDOM y el *helper* de precarga de Vite), `three` y `r3f`. Rapier queda en su propio fragmento diferido | `vite.config.js` |
| 4 | El GLB del avatar se pide junto con la escena, en paralelo con Rapier. El contenido de las vitrinas (2,6 MB de decorado) pasa al final de la cola | `components/scene/preloads.js`, `Vitrine.jsx` |
| 5 | Miniaturas en WebP de 360 px con transparencia. El original de 640 px se conserva en `blender/renders/`. `npm run model:thumbnails` las regenera y el pipeline las crea al modelar | `blender/lib/pipeline.py`, `blender/thumbnails.py`, `products.js` |
| 6 | Resolución adaptable: arranca con dpr 1,5 (o la del dispositivo, si es menor). `PerformanceMonitor` la sube o baja en pasos de 0,25, entre 1 y 2, según los fps. Si oscila tres veces, se fija en 1 | `AdaptiveResolution.jsx`, `utils/renderQuality.js`, `RENDER_QUALITY` en `sceneConfig.js`, `ShowroomCanvas.jsx` |
| 7 | Panel de medición `?perf` | `components/debug/PerfOverlay.jsx`, `utils/perfStats.js`, `config/debug.js` |

Pruebas automáticas nuevas en `tests/perf.test.js` (11 pruebas):

- estadísticas de fotogramas;
- pasos y límites del dpr;
- orden y cancelación de la precarga;
- asignación de fragmentos;
- cabecera, tamaño y transparencia de las miniaturas WebP.

## 4. Resultados

### Dibujo por fotograma

Medido con la misma cámara, densidad 1 y el pase de sombras incluido.

| Vista | Draw calls (antes → después) | Triángulos (antes → después) |
| --- | --- | --- |
| Inicio, exterior | 340 → **319** (−6 %) | 443 222 → **359 246** (−19 %) |
| Dentro de la sala | 265 → **245** (−8 %) | 341 498 → **257 566** (−25 %) |
| Frente a una vitrina | 182 → **161** (−12 %) | 279 688 → **195 712** (−30 %) |

Triángulos del pase de sombras: 216 130 → **132 154** (−39 %).

Las geometrías (155), texturas (63) y shaders (26) no cambian: no se añadieron ni se
quitaron materiales.

### Densidad de píxeles

| Pantalla de densidad 2 | Antes | Después |
| --- | --- | --- |
| Densidad inicial | 2 | 1,5 (56 % de los píxeles) |
| Con fps bajos | 2 (fijo) | Baja a 1,25 y después a 1 (25 % de los píxeles) |

Comprobado en Chrome emulando densidad 2: el lienzo pasó de 1920 a 1600 y luego a
1280 px de ancho.

### Carga

Red de 10 Mbit/s.

| Medida | Antes | Después |
| --- | --- | --- |
| JavaScript necesario para pintar la bienvenida (gzip) | 378 KB | **67 KB** (−82 %) |
| Bienvenida lista para pulsar Ingresar | 0,77–0,85 s | **0,39–0,43 s** |
| Imágenes de la bienvenida (3 miniaturas) | ≈ 760 KB | **66 KB** |
| Seis miniaturas en disco | 1 537 KB | **132 KB** (−91 %) |
| Clic inmediato → todo descargado (avatar y física incluidos) | 14,9 s | **9,6 s** (−36 %) |
| Clic inmediato → avatar descargado | 14,9 s | **6,8 s** |
| 8 s en la bienvenida → todo descargado tras el clic | 3,1 s | **1,6 s** |
| 8 s en la bienvenida → bytes pendientes al pulsar Ingresar | 1 608 KB | **≈ 2 KB** |

El total que se descarga baja de ≈ 9,1 MB a ≈ 8,4 MB, casi todo por las miniaturas.

Los modelos 3D no cambian de tamaño (6,9 MB). Siguen dentro del presupuesto de 8 MB que
vigila `tests/models.test.js`.

### Tamaño del build

Con gzip.

| Fragmento | Antes | Después |
| --- | --- | --- |
| Entrada (`index`) | 22,7 KB | 4,1 KB |
| `react` | (dentro de `r3f`) | 62,6 KB |
| `r3f` | 163,5 KB | 100,6 KB |
| `three` | 191,7 KB | 191,7 KB |
| Vista principal (`ShowroomLayout`) | (en la entrada) | 17,4 KB |
| Rapier (diferido) | 843,3 KB | 843,3 KB |

El aviso de Vite por fragmentos de más de 800 KB se debe solo a Rapier. La versión
`compat` incrusta el WASM en el JavaScript. Ya está diferido y precargado durante la
bienvenida, así que no bloquea nada.

## 5. Medir fps en un equipo real

1. Ejecutar `npm run build` y luego `npm run preview`.
2. Abrir `http://localhost:4173/?perf`. El panel muestra fps, ms por fotograma (media y
   p95), dpr, draw calls, triángulos y memoria.
3. Anotar los valores en las dos vistas de la tabla anterior: al entrar, y dentro de la
   sala frente a la cámara fotográfica.

| Equipo | Vista | fps | ms (p95) | dpr |
| --- | --- | --- | --- | --- |
| *(completar)* | Inicio | | | |
| *(completar)* | Dentro de la sala | | | |

## 6. Descartado (y por qué)

- **Congelar el mapa de sombras** (`shadow.autoUpdate = false`). El avatar, la puerta y
  las respuestas de los productos se mueven, así que la sombra tiene que actualizarse
  cada fotograma.
- **Instanciar exhibidores.** Son seis cilindros de pocos triángulos: el ahorro sería de
  unos pocos draw calls.
- **Rapier sin `compat`** (WASM aparte, unos 30 % menos de bytes). Exige configurar Vite
  para WASM y tocar la física que ya funciona. Como ya se precarga durante la
  bienvenida, la ganancia no compensa el riesgo.
- **Reducir texturas o triángulos de los modelos.** Ya están horneados, en WebP y con
  Draco. Bajarlos más empeoraría la calidad que piden HU17–HU19.
