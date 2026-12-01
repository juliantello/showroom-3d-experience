# Entrega Sprint 1 y Sprint 2 — Showroom 3D Experience

Estado del proyecto al cierre de los Sprints 1 (construcción del entorno) y 2 (navegación e interacción).

## 1. Criterios de aceptación (definición de terminado)

| # | Criterio | Estado | Dónde se implementa | Cómo se verificó |
|---|----------|--------|---------------------|------------------|
| 1 | React inicia sin errores y la escena 3D se renderiza | ✅ Cumplido | `src/main.jsx`, `components/scene/ShowroomCanvas.jsx` | `npm run build` y render en Chrome headless sin errores de consola |
| 2 | Piso, paredes y al menos tres productos | ✅ Cumplido (6 productos + ambientación de tienda) | `scene/Room.jsx`, `products/*.jsx`, `scene/store/*.jsx`, `data/products.js` | Captura de la escena; prueba de datos (≥3 productos) |
| 3 | Productos distinguibles por sus materiales | ✅ Cumplido | `Laptop.jsx` (aluminio metálico), `Phone.jsx` (vidrio con clearcoat), `Headphones.jsx` (plástico mate), `Tablet.jsx` (aluminio satinado), `Camera.jsx` (goma rugosa + lente con clearcoat e iridiscencia), `Smartwatch.jsx` (metal pulido + silicona) | Captura de la escena |
| 4 | Iluminación y sombras visibles | ✅ Cumplido | `scene/Lights.jsx` (hemisférica + direccional con sombras + entorno local) | Sombras de exhibidores sobre el piso en la captura |
| 5 | Recorrer el entorno con teclado y mouse | ✅ Cumplido | `navigation/PlayerControls.jsx`, `hooks/useKeyboardControls.js`, `hooks/useMouseDrag.js` | Pruebas de movimiento (`npm test`) + prueba manual |
| 6 | Clic sobre un producto lo identifica y abre su panel | ✅ Cumplido | `scene/ProductDisplay.jsx`, `ui/ShowroomLayout.jsx` | Render con producto seleccionado + prueba manual |
| 7 | Panel con al menos nombre y descripción | ✅ Cumplido (incluye características) | `ui/ProductPanel.jsx` | Captura del panel; prueba de datos |
| 8 | Al menos una animación visible | ✅ Cumplido | `scene/AnimatedProduct.jsx` (flotación continua + giro al seleccionar) | Captura (portátil girado al seleccionarlo) + prueba manual |
| 9 | Movimiento limitado para no atravesar paredes | ✅ Cumplido (también exhibidores, mostrador y estanterías) | `utils/collision.js` | Pruebas automáticas de bordes, esquinas, diagonal, exhibidores, mobiliario y 20 000 pasos aleatorios |
| 10 | Documentación de Product Backlog y wireframes | ⏳ Pendiente (responsabilidad del estudiante) | Documento de planificación / Figma | — |
| 11 | Capturas y video breve de demostración | ⏳ Pendiente (responsabilidad del estudiante) | Ver secciones 5 y 6 | — |

## 2. Historias de usuario

| ID | Historia | Prioridad | Estado | Notas |
|----|----------|-----------|--------|-------|
| HU01 | Ingresar al showroom | Alta | ✅ | Pantalla de bienvenida con botón "Ingresar" |
| HU02 | Escenario 3D con productos | Alta | ✅ | Sala 14×12×4 m, 6 productos en dos filas (fondo: portátil, teléfono, audífonos; delantera, con exhibidores más bajos: tablet, cámara, reloj); ambientación de tienda: letrero luminoso, 3 pantallas publicitarias, mostrador con monitor y 2 estanterías con cajas |
| HU03 | Moverse con el teclado | Alta | ✅ | WASD/flechas, 3 m/s, diagonal normalizada |
| HU04 | Orientar la cámara con el mouse | Alta | ✅ | Arrastrar con clic izquierdo; inclinación limitada a ±69° |
| HU05 | Seleccionar productos | Alta | ✅ | Raycasting de R3F; distingue clic de arrastre |
| HU06 | Información en panel 2D | Alta | ✅ | Nombre, descripción y características; cierre con × o clic en vacío |
| HU07 | Materiales y texturas | Alta | ✅ | PBR (metalness/roughness, clearcoat, emisión) + texturas procedurales (piso con roughnessMap, teclado, pantallas) |
| HU08 | Iluminación y sombras | Alta | ✅ | Luz direccional con mapa de sombras PCF 2048², luz hemisférica, environment local |
| HU09 | Animaciones en productos | Media | ✅ | Flotación senoidal + giro del seleccionado con retorno suavizado |
| HU10 | Interactuar con elementos del escenario | Media | 🟡 Parcial | La interacción actual es la selección de productos |
| HU11 | Cambiar perspectivas de cámara | Media | ✅ | Configuración → Entrada / Esquina / Vista aérea, con transición suave; la vista aérea solo permite mirar |
| HU12 | Rótulos en el espacio 3D | Media | ✅ | Sprites con textura de canvas; se resaltan al seleccionar |
| HU13 | Respetar límites físicos | Media | ✅ | Límites de sala + colisión circular (exhibidores) y rectangular (mostrador, estanterías), con deslizamiento |
| HU14 | Activar/desactivar multimedia | Baja | ✅ | Música ambiental y campanilla al seleccionar, sintetizadas con Web Audio (sin archivos externos); desactivado por defecto |
| HU15 | Acceder a diferentes zonas | Baja | ⏳ Pendiente | Una sola sala (alcance de la primera versión) |

## 3. Wireframes vs. implementación

| Wireframe | Estado | Pendiente |
|-----------|--------|-----------|
| 1. Bienvenida | ✅ Nombre, descripción, fondo con captura real del showroom, tarjetas con renders de 3 productos de muestra y botón "Ingresar" | — |
| 2. Escenario principal | ✅ Canvas central, encabezado con nombre, ayuda de teclado/mouse, botones "Reiniciar recorrido", "Configuración" y "Salir" | — |
| 3. Producto seleccionado | ✅ Escena visible + panel con nombre, imagen, descripción, características y botón cerrar | — |
| 4. Configuración | ✅ Diálogo modal con iluminación (Exhibición / Día / Noche), perspectiva de cámara, sonido y "Reiniciar recorrido"; los cambios se ven al instante | — |

## 4. Verificación técnica

| Comprobación | Comando | Resultado |
|--------------|---------|-----------|
| Lint | `npm run lint` | Sin errores ni advertencias |
| Pruebas | `npm test` | 27/27 superadas (colisiones, mobiliario, movimiento, integridad de datos e imágenes, perspectivas de cámara e iluminación) |
| Build | `npm run build` | Correcto; bundle dividido en `three`, `r3f` e `index` |
| Render | Chrome headless (WebGL por software) | Escena, rótulos, texturas, sombras, panel, configuración, las tres perspectivas y los tres ambientes renderizan; sin errores de consola |

**Errores corregidos durante el desarrollo**

- Rótulos con `<Html>` de drei fallaban con React 19 + StrictMode (advertencia de *unmount* síncrono y pérdida del primer rótulo) → reemplazados por sprites con `CanvasTexture`.
- `PCFSoftShadowMap` eliminado en Three.js r18x (aviso en consola) → `shadows="percentage"`.
- Techo negro (su cara no recibía la luz principal) → material con leve emisión.
- Sombras poco visibles sobre el piso oscuro → baldosas más claras y mayor contraste de luz.
- Chunk único de 1,2 MB → división en archivos de librerías.

**Imágenes de la interfaz**: `public/images/` contiene renders de los propios modelos 3D (fondo transparente) y una captura de la sala, generados con la misma escena de React Three Fiber en Chrome headless. No se usan imágenes de terceros, por lo que no requieren atribución.

**Advertencia conocida (no afecta el funcionamiento)**: la consola muestra `THREE.Clock: This module has been deprecated`. Proviene del código interno de `@react-three/fiber` con Three.js 0.187, no del proyecto.

## 5. Lista de pruebas manuales

Ejecutar `npm run dev` y abrir `http://localhost:5173`.

- [ ] La pantalla de bienvenida se ve completa y "Ingresar" abre el showroom
- [ ] "Salir" vuelve a la bienvenida
- [ ] Se ven los seis productos con su rótulo y se distinguen sus materiales; la fila delantera no tapa a la del fondo
- [ ] Hay sombras de los exhibidores sobre el piso
- [ ] Los productos flotan suavemente
- [ ] W/A/S/D y las flechas mueven la cámara; W avanza hacia donde se mira
- [ ] W+D (diagonal) no es más rápido que W
- [ ] Arrastrar con el mouse gira la cámara; no se puede poner boca abajo
- [ ] No se atraviesan las cuatro paredes ni las esquinas; contra la pared se desliza
- [ ] No se atraviesan los exhibidores, el mostrador ni las estanterías
- [ ] Se ven el letrero luminoso, las 3 pantallas publicitarias (izquierda, derecha y pared trasera al girarse) y las estanterías
- [ ] La bienvenida muestra el fondo del showroom y 3 productos de muestra
- [ ] El panel del producto muestra su imagen
- [ ] Al pasar el puntero sobre un producto el cursor cambia y el aro brilla
- [ ] Al hacer clic se abre el panel, el aro/rótulo cambian a ámbar y el producto gira
- [ ] Arrastrar para mirar empezando sobre un producto NO lo selecciona
- [ ] Clic en otro producto cambia el contenido del panel
- [ ] El botón × y un clic en piso/pared cierran el panel; el producto vuelve a su orientación
- [ ] Hacer clic dentro del panel no afecta la escena
- [ ] Con el panel abierto se puede seguir caminando
- [ ] En una ventana angosta (≤ 640 px) el panel aparece abajo
- [ ] "Configuración" abre el diálogo; se cierra con "Listo", ×, Esc o clic fuera
- [ ] Iluminación Exhibición / Día / Noche cambia el ambiente al instante
- [ ] Perspectiva Esquina y Vista aérea mueven la cámara con transición suave
- [ ] En Vista aérea el teclado no mueve la cámara y la ayuda lo indica; arrastrar sí permite mirar
- [ ] Al activar el sonido se oye la música ambiental; al seleccionar un producto suena una campanilla; al desactivarlo se apaga
- [ ] "Reiniciar recorrido" cierra el panel y devuelve la cámara a la entrada (también desde la Vista aérea)
- [ ] La consola del navegador (F12) no muestra errores

## 6. Evidencias recomendadas (capturas)

1. **Vista general**: posición inicial, los seis productos con rótulos.
2. **Producto seleccionado**: panel abierto con el aro ámbar visible.
3. **Materiales, iluminación y sombras**: acercarse al portátil o al teléfono para apreciar reflejos metálicos/brillo y la sombra sobre el piso.
4. **Navegación**: vista desde otra zona de la sala (por ejemplo, desde una esquina) mostrando que se puede recorrer.

## 7. Guion de video (1–3 minutos)

| Tiempo | Escena | Narración sugerida |
|--------|--------|--------------------|
| 0:00–0:15 | Pantalla de bienvenida → clic en "Ingresar" | Presentación del proyecto y su objetivo |
| 0:15–0:40 | Vista general; caminar con WASD y mirar arrastrando | Escenario: sala, exhibidores, tres productos; navegación con teclado y mouse |
| 0:40–1:00 | Caminar hacia una pared y una esquina; rodear un exhibidor | Límites de movimiento y colisiones |
| 1:00–1:40 | Clic en cada producto; leer el panel; cerrar con × y con clic en vacío | Selección por raycasting, resaltado, panel informativo |
| 1:40–2:10 | Acercarse a los productos | Materiales PBR (metal, vidrio, plástico), texturas, luces y sombras |
| 2:10–2:30 | Mostrar flotación y giro del seleccionado | Animación con `useFrame` |
| 2:30–2:45 | Cierre | Próximos pasos: Blender, GLB, shaders (Sprint 3–4) |

## 8. Pendiente para siguientes sprints

- **Sprint 3–4 (planificado)**: modelado en Blender, topología y UV unwrapping, texturas PBR y baking, exportación GLB/GLTF, shaders GLSL/TSL, exploración de WebGPU, optimización.
- **Backlog sin implementar**: HU15 (zonas), HU10 más allá de la selección.
- **Implementado después del cierre del Sprint 2**: wireframe 4 (configuración), HU11 (perspectivas de cámara), HU14 (sonido) y botón "Reiniciar recorrido".
- **Renders**: si se modifican los productos (por ejemplo, al integrar los modelos de Blender), hay que regenerar las imágenes de `public/images/`.
