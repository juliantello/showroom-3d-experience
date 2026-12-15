# Showroom 3D Experience — contexto para Claude

Proyecto académico individual (*Diseño de Experiencias Web 3D*). Código en `proyecto/`
(React 19 · Vite 6 · Three.js 0.187 · R3F 9 · Drei 10 · @react-three/rapier 2).
Repositorio: https://github.com/juliantello/showroom-3d-experience — rama de trabajo `sprint-4` (creada el 2026-12-13 desde `sprint-3` en `005a716`; `sprint-3` llega hasta el H7 en `ac556e8`, más H8–H10 en `3eebd6b`, ya subido).

Documento maestro de Sprint 3 y 4 (historias HU16–HU29, criterios de aceptación, prompt original):
`proyecto/docs/Contexto_y_Prompt_Claude_Showroom_3D_Sprints_3_y_4.docx`. Entrega anterior: `proyecto/docs/ENTREGA_SPRINT_1_2.md`.

## Reglas de trabajo (obligatorias)

1. **Proteger lo que ya funciona**: no reconstruir ni reemplazar funcionalidades de los Sprint 1 y 2.
   El modo "Vista libre" en primera persona (`PlayerControls` + `utils/collision.js`) se conserva.
2. **Hitos H1–H12 aprobados uno a uno.** Antes de cada hito: objetivo, archivos, decisiones,
   riesgos y pruebas → esperar aprobación explícita. Después: resumen, archivos, comandos con
   resultados reales, pasos de prueba manual y pendientes. Nunca empezar el siguiente hito sin aprobación.
3. **Commits manuales**: Claude NO ejecuta `git commit` ni `git push`. Al cerrar un hito entrega un
   bloque `git add …` + `git commit -m "…"` en español para que el usuario lo ejecute.
4. No afirmar que algo funciona sin haberlo ejecutado o verificado (`npm test`, `npm run lint`, `npm run build`).
5. Al cerrar cada hito, **actualizar la sección "Estado actual" de este archivo** (así el contexto
   viaja con el repositorio entre equipos).

## Decisiones técnicas tomadas (2026-12-01)

- Física con `@react-three/rapier`, solo en modo avatar (o con `?fisica` en la URL para ver colliders).
  Se carga con `lazy()`; los colliders fijos se generan desde datos en `src/physics/colliderLayout.js`.
- Avatar: controlador de personaje **cinemático** con cápsula (no cuerpo dinámico).
  Modelo final (decisión del usuario 2026-12-13: "no quiero un robot"): **persona realista** generada
  con MPFB2 (recursos CC0) y animaciones propias por script en `blender/avatar.py` — sin Mixamo.
- Modos (`EXPERIENCE_MODES` en `src/config/sceneConfig.js`): `avatar` (por defecto) y `free`; se cambian en Configuración.
- Lógica pura y testeable en `src/utils/` y `src/physics/`; pruebas con `node:test` en `proyecto/tests/`.
- Puerta corrediza de dos hojas en el hueco `ENTRANCE` de la fachada (H7).

## Hitos

| Hito | Contenido | Estado |
| ---- | --------- | ------ |
| H1–H2 | Exterior, fachada con hueco de entrada, acera, vista exterior | Hecho (commit `55c6e5a`) |
| H3 | Rapier + colliders fijos generados desde datos, `?fisica` | Hecho (commit `6d5d151`) |
| H4 | Avatar provisional (cápsula), movimiento cinemático, cámara de seguimiento provisional, selector de modo | Hecho (commit `2f3c265`); falta prueba manual en navegador |
| M1 | Pipeline de modelado con el portátil: script bpy → topología → UV → PBR → bake → GLB → `useGLTF` | Hecho y probado por el usuario (commit `e652b9b`) |
| M2 | Los otros 5 productos en Blender + `GlbProduct` genérico + Draco + miniaturas del panel | Hecho (commit `e652b9b`); falta prueba manual |
| M3 | Vitrinas de vidrio (productos dentro, no manipulables) en lugar de las estanterías + **tercera vitrina** en el tramo derecho de la pared frontal; temas: izquierda teléfonos y relojes, derecha audio, frontal gaming y accesorios | Hecho (commit `654432b`); falta prueba manual |
| M4 | Productos de catálogo dentro de las vitrinas (estuche de audífonos, consola + mando, parlante, batería, mouse, teclado, cajas de teléfono/reloj/audífonos) con **marcas ficticias** (Nubra = teléfonos, Vexo = audio, Kairo = gaming, Orbik = accesorios), arte de cajas compuesto en Blender, *static batching* por vitrina; presupuesto de modelos 5 → 6 MB. Aprobado: **sin precios** (etiquetas solo con nombre), mando simple, **dos pasos** con revisión de renders | Hecho (commit `ea1afda`); falta prueba manual |
| H5 | Cámara en tercera persona: órbita con arrastre + colisión de cámara (sin zoom, por decisión del usuario) | Hecho (commit `8fd2559`); falta prueba manual |
| H6 | Avatar humano realista (hombre joven, ropa casual, MPFB2 CC0) con Idle/Walk; sin correr. Dos pasos: 1) modelo + renders, 2) integración web | Hecho (commits `6adfc32` y `c2d3ff3`); falta prueba manual completa |
| H7 | Puerta corrediza automática (dos hojas de vidrio, vinilo con el nombre, se abre también en Vista libre por cercanía de la cámara) + letrero interno y TV informativos modelados en Blender. Dos pasos: 1) modelos + renders, 2) lógica, sensor, colliders e integración | Hecho (commit `ac556e8`, pasos 1 y 2); falta prueba manual |
| H8 | Proximidad + «Presiona E para interactuar» + E abre/cierra el panel; avatar quieto con el panel abierto (HU23–HU25) | Hecho (commit `3eebd6b`); verificado en Chrome headless |
| H9 | Respuesta animada propia de cada producto (HU26) + correcciones: colisión de cámara con Rapier 0.19 (H5) y collider del cabezal de la puerta (H7) | Hecho (commit `3eebd6b`); verificado en Chrome headless |
| H10 | Inspección del producto (HU27): órbita alrededor del producto, zoom limitado, botón «Inspeccionar» + tecla I, Esc/I vuelven a la pose exacta del recorrido | Hecho (commit `3eebd6b`); verificado en Chrome headless |
| H11 | Optimización medida y documentada (HU28): sombras de las vitrinas, carga diferida de la escena con precarga en la bienvenida, avatar en paralelo con Rapier, miniaturas WebP, resolución adaptable, panel `?perf`. Informe en `proyecto/docs/OPTIMIZACION.md` | Hecho (commit `005a716`); medido en Chrome headless |
| S4a | Revisión frente al documento maestro: límites invisibles de la plaza exterior + red de seguridad si el avatar cae | Hecho (commit `6c00000`); probado con Rapier 0.19 y en Chrome headless |
| S4b | Shaders propios en GLSL (aro y halo de proximidad de los exhibidores, Fresnel del vidrio) + evaluación de TSL/WebGPU en `proyecto/docs/SHADERS.md` | Hecho (commit `6c00000`); verificado en Chrome headless |
| M5 | Edificio modelado en Blender (decisiones del usuario 2026-12-13: fachada de vidrio completa a ambos lados de la puerta; la vitrina gaming pasa a la pared del fondo, a la derecha del mostrador, y se quita la TV frontal). Dos pasos: 1) modelo + renders, 2) integración web | Hecho (commits `31c1df3` y `b0e7a13`); verificado en Chrome headless |
| M6 | Mostrador (monitor con material `Screen` para el quiosco HTML), exhibidores y exterior (bordillo, calle, jardineras/bolardos en los límites de la plaza). Dos pasos | Hecho: paso 1 (commit `8660e9e`), paso 2 **sin commit**; verificado en Chrome headless |
| S4c | Multimedia 3D (video horneado en Blender como textura + PositionalAudio), quiosco HTML 3D (drei `<Html transform occlude>`) en el monitor del mostrador, matcap «Ver forma» (tecla M) en la inspección, vista `?helpers`. Plan aprobado el 2026-12-14 con las recomendaciones: video con sonido en la TV de audífonos (la del portátil conserva su anuncio), quiosco = catálogo que abre el panel, opción «Sonido» en Configuración. Dos pasos: 1) video, audio y matcap en Blender, 2) integración web | Hecho: paso 1 (commit `dba5b1e`), paso 2 (commit `90612ef`); verificado en Chrome headless 15/15 |
| Fix S4a | La cámara en tercera persona atravesaba paredes, techo, mostrador y vitrinas (desde el S4a) | Corregido el 2026-12-14 **sin commit**; probado con Rapier 0.19 y en Chrome headless |
| H12 | Presentación final: documento de entrega, capturas, video (HU29) | **Manual: lo hace el usuario** (decisión del 2026-12-13) |

## Estado actual (actualizar al cerrar cada hito)

- Fecha: 2026-12-13. Rama `sprint-4`.
- H4 con commit `2f3c265` y subido a `origin/sprint-3`: `components/avatar/` (AvatarController, AvatarPlaceholder),
  `utils/avatarMotion.js`, `tests/avatar.test.js`, y cambios en Experience, PhysicsLayer, PlayerControls,
  SettingsDialog, ControlsHelp, ShowroomLayout y `sceneConfig.js` (`AVATAR`, `MODE_OPTIONS`, modo por defecto = avatar).
- Verificado el 2026-12-12: `npm test` → 51/51 pruebas pasan; `npm run lint` sin errores.
- M1 (2026-12-12): `proyecto/blender/` (lib/pipeline.py, laptop.py, run.mjs, README con los temas del curso),
  `public/models/laptop.glb` (≈1 MB, ~13,5k triángulos, texturas WebP horneadas), `Laptop.jsx` con `useGLTF`
  y `LaptopProcedural.jsx` de respaldo, `tests/models.test.js`. `npm test` 60/60, lint y build OK.
  Regenerar: `npm run model:laptop` (Blender 4.5; `BLENDER_PATH` si está en otra ruta).
  Plantilla para los otros 5 productos y la puerta: reutilizar `lib/pipeline.py`.
- M2 (2026-12-12): `blender/{phone,tablet,smartwatch,camera,headphones}.py`; `pipeline.build_asset` hace todo el
  flujo (UV, bake, export con Draco, renders con encuadre automático, miniatura transparente en
  `public/images/products/`). Primitivas: `rounded_box`, `lathe` (ridges, closed_profile), `sweep`, `panel`.
  Web: `GlbProduct.jsx` (pantallas procedurales por nombre de material, respaldo procedural en
  `products/procedural/`), decodificador Draco en `public/draco/` (ignorado por ESLint).
  `npm run models` regenera los 6. Decisión del usuario para M3: marcas FICTICIAS (no reales).
- M3 (2026-12-12): `blender/vitrine.py` → `public/models/vitrine.glb` (633 KB, 1 838 triángulos). El pipeline ganó
  `add_wood_detail` (color horneado con pase DIFFUSE), `glass_material` (transmisión solo para renders),
  `bake_hidden` (el vidrio no oscurece la AO) y `build_studio(scale)`. Web: `scene/store/Vitrine.jsx` (vidrio =
  MeshStandardMaterial transparente con reflejos del Environment, letrero por tema con `createVitrineSignTexture`,
  cajas provisionales hasta el M4; respaldo = `Shelf.jsx`). `GlbProduct` acepta `materials` (sustitutos) y `children`
  (solo con el GLB cargado); los materiales transparentes ya no proyectan sombra (afecta también al acrílico del
  teléfono). `storeLayout.js`: `SHELVES` con `theme` y `shelf-front`, `SHELF_THEMES`, `VITRINE_INTERIOR`.
  Pruebas: `tests/vitrines.test.js` + vitrina en `models.test.js`. `npm test` 92/92, lint y build OK.
  `blender/out/textures/` está ignorado en git (se regenera con `npm run models`).
- Rótulos flotantes de los productos (HU12) desactivados a petición del usuario (2026-12-12):
  `SHOW_PRODUCT_LABELS = false` en `sceneConfig.js`; `ProductLabel.jsx` se conserva. El nombre sigue en el panel.
- M4 paso 1 (2026-12-13): `blender/lib/catalog_items.py` (9 productos sueltos, 7 cajas con UV de troquel hechas a mano,
  atlas de arte compuesto en una escena ortográfica con texto, fotos de producto y código de barras) y
  `blender/catalog.py` (renders `catalogo_hoja/detalle/cajas/empaques.png`, guarda `out/catalog.blend`). Mando por
  subdivisión.
- M4 paso 2 (2026-12-13): `blender/stock.py` arma las 3 vitrinas (`LAYOUTS` declarativo; valida choques e interior),
  une por material y hornea AO en UV1 → `public/models/stock-{phones,audio,gaming}.glb` (≈0,5 / 0,9 / 1,25 MB;
  7k / 34k / 43k triángulos; 4 / 8 / 9 primitivas). Etiquetas con nombre (sin precio) en el atlas de cajas.
  `Vitrine.jsx` carga `stock-<tema>` como hijo del GLB de la vitrina (cajas provisionales eliminadas).
  Pruebas en `models.test.js` (presupuesto total 6 MB, hoy 5,3 MB). `npm test` 111/111, lint y build OK.
  `npm run models` = 6 productos + vitrina + catálogo + contenido (~8 min).
- H5 (2026-12-13): `utils/thirdPersonCamera.js` (funciones puras), `components/avatar/useThirdPersonCamera.js`
  (arrastre + `world.castShape` con esfera de 0,2 m; acercarse inmediato, alejarse suave; avatar semitransparente
  si la cámara está cerca), `THIRD_PERSON` en `sceneConfig.js` (reemplaza `AVATAR.camera*`), collider `ceiling`.
  OJO (corregido en el H9): hay DOS Rapier instaladas. El navegador usa la de `@react-three/rapier` (0.19.2, firma
  `castShape(..., shape, targetDistance, maxToi, ...)` y resultado `time_of_impact`); la raíz de `node_modules` tiene la
  0.12 (otra dependencia), que es la que se cargó al "verificar en Node". Hasta el H9 la colisión de cámara NUNCA
  funcionó en el navegador. Ahora la llamada está en `physics/cameraCast.js` y `tests/cameraCast.test.js` la prueba
  con la 0.19 resuelta desde `@react-three/rapier`. Los sensores se filtran también con el predicado `!isSensor()`. Sin recentrado automático (con movimiento relativo a la cámara
  haría caminar en círculos al usar A/D). Pruebas `tests/thirdPersonCamera.test.js`. `npm test` 120/120.
- H6 paso 1 (2026-12-13): `blender/avatar.py` → `public/models/avatar.glb` (778 KB, 27 896 triángulos, 7 primitivas,
  esqueleto `game_engine` de 53 huesos, 1,77 m, frente −Z). Requiere MPFB2 2.0.18 + `makehuman_system_assets_cc0`
  instalados en Blender (instrucciones y verificación de licencias en `blender/README.md`). Clips `Walk` (1 s,
  hecho para 1,6 m/s: pies sin patinar a esa velocidad) e `Idle` (4 s). Pelo/cejas/pestañas con alfa MASK.
  Presupuesto total de modelos 6 → 8 MB (aprobado). Tests de avatar en `models.test.js`. `npm test` 123/123, lint OK.
- H6 paso 2 (2026-12-13): `components/avatar/HumanAvatar.jsx` (useGLTF + useAnimations; Idle y Walk siempre activos,
  peso por velocidad suavizado y timeScale = velocidad / 1,6; respaldo = `AvatarPlaceholder`; sin raycast; restaura
  la opacidad de los materiales en caché al montar), `utils/avatarAnimation.js` (walkWeight, walkTimeScale, damp),
  `AVATAR_MODEL` en `sceneConfig.js`, `AVATAR.walkSpeed` 2,2 → **1,6 m/s** (aprobado). Pruebas
  `tests/avatarAnimation.test.js` + chequeo de que `avatar.py` y la web usan la misma velocidad de ciclo.
  `npm test` 129/129, lint y build OK. Verificado en Chrome headless (DevTools Protocol): avatar.glb 200, sin errores,
  reposo y caminar con W.
- H7 paso 1 (2026-12-13): `blender/door.py` → `door.glb` (210 KB; nodos `Operator`, `LeafLeft`, `LeafRight` con hijos
  `Glass*`/`Frost*`; hojas de 1,22 m que se deslizan 1,22 m; origen en el centro del hueco, en la cara INTERIOR de la
  pared frontal), `sign.py` → `sign.glb` (4,7 × 1,15 m, origen en el borde inferior, sirve también para la fachada
  escalado ×0,6), `tv.py` → `tv.glb` (imagen 2,4 × 1,35 m, material `Screen` para el anuncio, origen en el borde
  inferior de la imagen sobre la pared). `pipeline.text_mesh` + Inter estática en `blender/fonts/` (OFL).
  Tests en `models.test.js`: `npm test` 141/141, lint OK. Modelos 6,56 MB de 8 MB.
- H7 paso 2 (2026-12-13): `DOOR` / `DOOR_REACH` en `buildingLayout.js` (hojas 1,22 m que corren 1,22 m; zona del
  sensor ±2,8 × ±2 m alrededor del hueco; el inicio del avatar queda fuera), `DOOR_TIMING` en `sceneConfig.js`
  (abre 0,9 s, cierra 1,4 s, espera 1 s), `utils/automaticDoor.js` (puro: `updateDoor`, `leafOffset` smootherstep,
  `isInsideZone`, `createDoorState`). `scene/door/AutomaticDoor.jsx` (siempre montada; mueve los nodos `LeafLeft/Right`
  del GLB; respaldo `ProceduralDoor`) + `physics/DoorColliders.jsx` (solo modo avatar: sensor fijo con
  `ActiveCollisionTypes.KINEMATIC_FIXED`, porque el avatar es cinemático, y dos hojas `kinematicPosition`). Comparten
  un `useRef(createDoorState())` de `Experience`. En Vista libre abre la cercanía de la cámara (la perspectiva Entrada
  está dentro de la zona: abre detrás de la cámara). `GlbProduct` ganó `onLoad(model)`; el vidrio se comparte en
  `utils/glassMaterial.js`. `BrandSign` (interno y fachada) y `AdScreen` usan `sign.glb` / `tv.glb` con la versión
  anterior como respaldo. Pruebas `tests/door.test.js`. `npm test` 152/152, lint y build OK. Verificado en Chrome
  headless: abre al acercarse el avatar, lo deja pasar, se cierra y se reabre desde dentro; en Vista libre abre y cierra
  según la cámara; GLB 200 sin errores.
- Revisión 2026-12-13 frente al documento maestro: Sprint 3 (HU16–HU22) cubierto en código; todo con commit hasta
  `ac556e8` y subido a `origin/sprint-3`. Con `npm ci` y Node 20: `npm test` 152/152, lint y build OK.
  OJO en este equipo: el Node por defecto es 16.14 (no tiene `node --test`); anteponer
  `C:\laragon\bin\nodejs\node-v20.9.0-win-x64` al PATH.
- H8 (2026-12-13, aprobado con: avatar quieto con el panel abierto, alcance ≈1,6 m): `utils/productProximity.js` (puro:
  `buildInteractionZones`, `findInteractionTarget` con histéresis `releaseMargin` y `switchMargin`, desempate por id;
  `interactAction`: con panel abierto E cierra, si no abre el cercano), `INTERACTION` en `sceneConfig.js` (alcance =
  radio del exhibidor + 1 m). Distancia en `useFrame` en vez de sensores de Rapier (6 productos, determinista, nunca
  bloquea). `components/avatar/ProductProximity.jsx` (avisa solo al cambiar), `AvatarController` publica `positionRef`
  y acepta `movementLocked` (la cámara sigue orbitando), `ui/InteractionPrompt.jsx`, `ProductPanel` con `closeHint`,
  `ControlsHelp` con la E. La E solo actúa en modo avatar; en Vista libre sigue el clic. `useActionKeys` actualiza los
  manejadores en `useLayoutEffect` (con `useEffect` una E justo tras salir del alcance usaba el `nearbyId` anterior:
  detectado en la prueba de navegador). Pruebas `tests/proximity.test.js`. `npm test` 160/160, lint y build OK.
  Verificado en Chrome headless (CDP, dos ejecuciones): aviso al llegar a la cámara, E abre, el avatar no se mueve con
  S, E y Esc cierran, al alejarse desaparece el aviso y E no abre nada; sin errores de consola.
- H9 (2026-12-13, aprobado: seis animaciones): `utils/productReactions.js` (puro: `REACTIONS` con `duration` y
  `pose(t)`, reposo en t = 0 y t = 1; `smooth`, `ramp`, `plateau`, `reactionAt`), `components/products/useProductReaction.js`
  (hook: el cambio de token se marca en un efecto y el siguiente frame arranca la reacción; `restNode`, `poseNode`
  con pivote, `boxIn`, `screenGlow`, `decoration`). Cada producto (`Laptop`…`Headphones.jsx`) tiene un `setup(model)`:
  portátil = tapa sobre la bisagra + pantalla atenuada/encendida; teléfono = sube 0,10 m y da una vuelta; tableta = el
  lápiz va a la pantalla (pose calculada con la geometría real) y dibuja un ocho; reloj = se adelanta y gira; cámara =
  cabeceo + destello (sprite aditivo, sin luz: añadir una luz recompila todos los shaders) + lente brillante (material
  clonado); audífonos = suben, se balancean y emiten 3 ondas por copa. `selectionToken` en `ShowroomLayout`; en modo
  avatar la selección (E o clic) dispara la reacción y no hay giro genérico; en Vista libre se conserva el giro.
  `createGlowTexture` en `proceduralTextures.js`. Pruebas `tests/reactions.test.js`.
  Correcciones encontradas en la verificación: (1) colisión de cámara (ver nota del H5); (2) collider `door-header`
  (`DOOR_HEADER` en `buildingLayout.js`, prueba contra el nodo `Operator` de `door.glb`): la cámara se metía en el
  cabezal de la puerta y se veía una franja negra. `npm test` 188/188, lint y build OK.
  Verificado en Chrome headless con reloj a cámara lenta y congelado en el instante clave: las seis reacciones se ven
  (posiciones de los nodos registradas) y la regresión del H8 pasa 10/10; sin errores de consola.
- H10 (2026-12-13, aprobado: zoom limitado, botón y tecla I): `products.js` gana `inspect: { focus, distance }` por
  producto; `INSPECTION` en `sceneConfig.js` (transición 0,8 s, cabeceo 0–1,25 rad, zoom ×0,6–×1,6 de la distancia
  base, avatar al 25 % de opacidad). `utils/inspectionCamera.js` (puro: `inspectionTarget`, `inspectionLimits`,
  `applyZoom` exponencial y acotado, `transitionProgress`, `inspectAction`, `cancelAction`: Esc sale primero de la
  inspección y luego cierra el panel). `components/camera/InspectionCamera.jsx` (siempre montado; fases
  idle/entering/orbit/leaving; guarda la pose de partida y vuelve a ella; toma la cámara con un `cameraLock` compartido
  que respetan `AvatarController` (descarta el arrastre) y `PlayerControls`). Botón «Inspeccionar / Volver al recorrido»
  en `ProductPanel`, ayuda propia en `ControlsHelp`, `KeyI` en `ACTION_KEYS`. Funciona en modo avatar y en Vista libre.
  Pruebas `tests/inspection.test.js`. `npm test` 198/198, lint y build OK. Verificado en Chrome headless (23/23):
  I y botón entran (distancia 1,0 m en la cámara), arrastre gira, zoom acotado 0,6–1,6 m, Esc/I vuelven a la pose del
  recorrido con diferencia 0,0000, el avatar no se mueve, I sin panel no hace nada; sin errores de consola.
- H8–H10 con commit `3eebd6b` (hecho por el usuario).
- H11 (2026-12-13, aprobado): informe completo con método y tablas antes/después en `proyecto/docs/OPTIMIZACION.md`.
  `?perf` (`config/debug.js` → `PERF_DEBUG`): `components/debug/PerfOverlay.jsx` (lazy; fps, ms p95, dpr, draw calls,
  triángulos, memoria; `window.__showroomPerf` y `window.__showroomScene`), `utils/perfStats.js`. Cambios: (1)
  `GlbProduct` acepta `castShadow`; el contenido de las vitrinas no proyecta sombra (−84 k triángulos y −21 draw calls
  por fotograma; capturas con y sin sombra idénticas). (2) `App.jsx` carga `ShowroomLayout` con `lazy` (aviso
  `.app-loading`); `src/loaders.js` reúne los `import()` y `prefetchWhenIdle` precarga durante la bienvenida, en orden,
  escena → física → contenido de vitrinas. (3) `vite.config.js`: `manualChunks` como función (fragmentos `react`, `three`,
  `r3f`; el helper de precarga de Vite va en `react`, si no la entrada dependía de `r3f`). (4)
  `components/scene/preloads.js`: el avatar se precarga con la escena (antes esperaba a Rapier) y el contenido de las
  vitrinas al final. (5) Miniaturas: original PNG 640 px en `blender/renders/<id>_miniatura.png`, web WebP 360 px con
  alfa en `public/images/products/<id>.webp` (`pipeline.export_thumbnail`, `npm run model:thumbnails`). (6) Resolución
  adaptable: `RENDER_QUALITY` en `sceneConfig.js`, `utils/renderQuality.js`, `scene/AdaptiveResolution.jsx`
  (PerformanceMonitor + `setDpr`, 1,5 inicial, pasos de 0,25 entre 1 y 2). Resultados: triángulos −19 a −30 %, JS de
  la bienvenida 378 → 67 KB gzip, clic inmediato → todo descargado 14,9 → 9,6 s (10 Mbit/s). Pruebas
  `tests/perf.test.js`. `npm test` 209/209, lint y build OK. Los fps reales hay que medirlos en un equipo con GPU
  (`npm run build && npm run preview`, `?perf`): Chrome headless dibuja por software.
- H11 con commit `005a716`.
- Revisión 2026-12-13 frente al documento maestro (HU16–HU29 y criterios de aceptación): todo cubierto salvo (a) el
  avatar podía salir del suelo exterior (60 m) y caer sin fin y (b) no había shaders propios (GLSL/TSL, pedidos por la
  entrega). Ambos resueltos en la rama `sprint-4`:
  - S4a: `EXTERIOR.plazaMargin/plazaDepth`, `PLAZA` y `PLAZA_BOUNDARIES` en `buildingLayout.js` (frente, laterales y dos
    cierres junto a las esquinas del edificio), colliders con `group: 'boundary'` en `colliderLayout.js`;
    `physics/collisionGroups.js` (grupos de Rapier en 32 bits): el avatar choca con los límites y la cámara no
    (`CAMERA_QUERY_GROUPS` en `cameraCast.js`). Red de seguridad: `AVATAR.fallLimit` + `hasFallen` → `respawn()`
    compartido con «Reiniciar recorrido». `tests/boundaries.test.js` camina con el controlador real de Rapier 0.19 en
    16 direcciones (y comprueba que sin límites se caía). En Chrome: caminando hacia atrás se detiene en z = 14,78.
  - S4b: `src/shaders/ring.vert/frag.glsl` y `aura.vert/frag.glsl` (importados con `?raw`) en `Pedestal.jsx`
    (ShaderMaterial; estados en `utils/shaderUniforms.js`: idle / hover / nearby / selected, suavizado exponencial;
    el halo solo se dibuja con fuerza > 0,005 y no intercepta clics); `nearbyId` llega de ShowroomLayout →
    ShowroomCanvas → Experience → ProductDisplay (`isNearby`). `shaders/glassFresnel.js`: inyección con
    `onBeforeCompile` en el shader estándar (anclajes `#include <common>` y `#include <opaque_fragment>`, error si
    faltan) y `customProgramCacheKey`, aplicado en `createGlassMaterial`. `tests/shaders.test.js` (usa el código real de
    `ShaderLib.standard`). En Chrome: compila sin errores, 6 aros con shader, solo el halo del producto al alcance,
    ámbar al seleccionar, 8 vidrios con `glass-fresnel-v1`; 26 → 28–29 programas.
  `npm test` 224/224, lint y build OK.
- Revisión 2026-12-13 frente a los temas del curso: faltaban matcaps, helpers, HTML 3D y multimedia 3D (van en el S4c);
  pintura 3D en Blender se deja para después (decisión del usuario); de shaders basta GLSL (TSL/WebGPU solo evaluado en
  `docs/SHADERS.md`). Todo lo que se ve en la escena debe ser un modelo de Blender (paredes, mostrador, etc.): M5 y M6.
- M5 paso 1 (2026-12-13): `blender/building.py` → `public/models/building.glb` (354 KB, 6 004 triángulos). Nodos `Shell`
  (paredes con pintura interior y revestimiento exterior con juntas, zócalos, losa con cielo raso oscuro, pretil con remate),
  `Facade` (muro cortina de 4 paños por tramo, travesaño a 2,85 m al ras del cabezal de la puerta, marco = ENTRANCE_FRAME,
  umbral, marquesina con tirantes), `FacadeGlass` (material `Glass`, la web pondrá su vidrio con Fresnel), `Floor`
  (porcelanato 60 × 60 horneado en un parche de 2 × 2 baldosas con color, rugosidad y normales; UV = metros / 1,2, textura
  que se repite; `obj["tiled"]` lo exime de `check_uv_range`) y `Lights` (`LightPanel`, `LedStrip`, `LightHousing`: paneles
  redondos sobre cada exhibidor, focos, lineal sobre el mostrador, panel de la marquesina, franja LED del fondo).
  AO horneada en un atlas de 2048 compartido por Shell y Facade. Renders `blender/renders/building_*.png` (importan
  door/sign/tv/vitrinas/contenido como contexto, con la vitrina gaming ya en el fondo en x = 4,3). Los colliders no cambian
  (las pruebas comprueban que el modelo coincide con WALLS, ENTRANCE_FRAME, CANOPY y PRODUCTS). `npm run model:building`.
  `npm test` 233/233, lint OK. Modelos 6,9 MB de 8 MB. Renders aprobados por el usuario.
- M5 paso 2 (2026-12-13): `Room.jsx` carga building.glb con `GlbProduct` (`castShadow={false}`; sustituye `Glass` por el vidrio
  con Fresnel y `LightPanel`/`LedStrip` por emisivos sin mapeo de tonos; filtrado anisótropo ×8 en el porcelanato);
  `BUILDING_MODEL` en `sceneConfig.js`. Respaldo: `ProceduralBuilding.jsx` (el Room anterior + umbral, marco y marquesina).
  `Exterior.jsx` queda con suelo, acera y letrero. El cielo raso del GLB tiene la emisión leve del techo anterior.
  `storeLayout.js`: vitrina gaming `shelf-back` en la pared del fondo (`BACK_SHELF_X` = 4,3, mirando a +Z) y sin la TV
  `ad-phone` del frente. Pruebas: 2 nuevas en `vitrines.test.js`; el punto de la pared del fondo de `collision.test.js`
  pasa a x = −4 (en x = 4 está la vitrina). `npm test` 235/235, lint y build OK. Chrome headless: building.glb 200, sin
  respaldo, 9 vidrios con Fresnel, piso repetido con anisotropía 8, el edificio no proyecta sombras, el avatar entra por la
  puerta y E abre el panel; sin errores de consola.
- M6 paso 1, mostrador (2026-12-13): `blender/counter.py` → `counter.glb` (329 KB, 3 646 triángulos). Nodos `Counter` (cuerpo
  de superficie sólida con esquinas redondeadas y hueco del personal hecho con booleana, 37 listones de madera al frente,
  cubierta de cuarzo con 5 cm de vuelo, zócalo retranqueado con LED), `Monitor` con su `Screen` (0,44 × 0,275 m, mira a los
  clientes girado −0,3 rad hacia el centro: ahí irá el quiosco HTML del S4c) y `Terminal` con `TerminalScreen`. El cuerpo
  coincide con la caja del collider (COUNTER). Atlas de 1024 (AO + madera horneada). `npm run model:counter`.
  `npm test` 240/240, lint OK. Modelos 7,23 MB de 8 MB.
- M6 paso 1, exhibidores y exterior (2026-12-13, mostrador aprobado por el usuario):
  `blender/pedestals.py` → `pedestals.glb` (83 KB, 2 560 triángulos): nodos `PedestalStandard` (r 0,6 × 1 m) y
  `PedestalCompact` (r 0,45 × 0,7 m), ambos en el origen; zócalo retranqueado con LED, tambor de superficie sólida (r abajo,
  0,97·r arriba), banda de acero y tapa de cuarzo con la cara superior a la altura exacta y el borde en r (donde la web
  dibuja el aro GLSL). `blender/exterior.py` → `exterior.glb` (394 KB, 14 426 triángulos): `Plaza` (= PLAZA), `Sidewalks`
  (franja de 0,65 m y acera de enfrente), `Street` (calzada de 8 m en y = −0,15), `Lot` (terreno de 60 m sin la huella del
  local), `Curbs` (granito, piezas de 1 m), `Markings` (línea central, bordes, cebra frente a la entrada), `Planters`/`Plants`
  (jardineras laterales con la cara interior en el límite lateral y de esquina junto al local), `Trees` (dos, en las
  jardineras de esquina), `Bollards` (bolardos con baranda: el límite frontal) y `Lamps` (dos farolas hacia la calle).
  Losetas (512 px) y asfalto (512 px) horneados en parches que se repiten sin costuras con ruido 4D sobre un toro
  (`torus_noise`); atlas de 512 px. Para no pasar del presupuesto: todos los materiales del atlas llevan detalle (si no, el
  exportador guarda la oclusión dos veces), las marcas viales no entran en el atlas y los bordillos no tienen la cara enterrada
  (1 069 → 394 KB). Pruebas en `models.test.js` (medidas = PEDESTALS, plaza = PLAZA, nada invade la zona transitable,
  calzada un bordillo más abajo, texturas que se repiten). `npm run model:pedestals` / `model:exterior`.
  `npm test` 253/253, lint OK. Modelos 7,70 MB de 8 MB.
- M6 paso 2, integración web (2026-12-13, aprobado): `store/Counter.jsx` carga counter.glb (pantallas procedurales
  `createCounterScreenTexture`, bienvenida provisional hasta el quiosco del S4c, y `createPaymentScreenTexture`; LedStrip
  emisivo); respaldo `store/ProceduralCounter.jsx` (el mostrador anterior). `PedestalBody.jsx` clona el nodo de
  pedestals.glb según `product.pedestal` (`PEDESTAL_MODEL.nodes`; LED compartido); respaldo: el cilindro; `Pedestal.jsx`
  conserva aro y halo GLSL. `Exterior.jsx` carga exterior.glb (`castShadow={false}`, LampLight emisivo, anisotropía en
  Pavers/Asphalt) + BrandSign; respaldo `ProceduralExterior.jsx` (plano de 60 m y acera). `utils/textureFiltering.js`
  (`applyAnisotropy`, también en Room.jsx). `COUNTER_MODEL`, `PEDESTAL_MODEL`, `EXTERIOR_MODEL` en `sceneConfig.js`.
  Colliders sin cambios. Pruebas `tests/textureFiltering.test.js` y 2 en `models.test.js` (lo que sustituye la web existe
  en los GLB). `npm test` 257/257, lint y build OK. Chrome headless: los 3 GLB 200, sin respaldos, 6 exhibidores del GLB
  con su aro, pantalla del monitor, farolas sin mapeo de tonos, suelos con anisotropía 8, el avatar se detiene ante la
  baranda (z 14,52 < 15,1), entra y E abre el panel; sin errores de consola. Desde la plaza: 373 draw calls y 398 k
  triángulos (dentro: 176 y 200 k). No verificado en navegador: Vista libre y los respaldos.
- M6 paso 2 con commit `186840c`; `sprint-4` subida a `origin/sprint-4` (comprobado el 2026-12-14). En este equipo el Node
  por defecto es 18.20 (sí tiene `node --test`).
- S4c paso 1 (2026-12-14, commit `dba5b1e`): `blender/promo_video.py` → `public/media/promo.webm` (VP9 900 kbps + Opus, 1,41 MB),
  `promo.mp4` (H.264 + AAC, 1,47 MB, para Safari) y `promo-poster.webp` (14 KB). 12 s en bucle, 960 × 540 a 30 fps: los 6
  productos importados de sus GLB giran sobre un pedestal (2 s cada uno, empieza por los audífonos) con nombre, eslogan y luces
  de su color; fundidos a negro hechos en el VSE; audio sintetizado en `blender/lib/audio_synth.py` (pad periódico en 12 s +
  una campana por producto, sin recursos de terceros). EEVEE, ~3 min en total. `--preview` (solo la hoja
  `renders/promo_fotogramas.png`) y `--reuse-frames`. OJO: la preferencia de interpolación no afecta a `keyframe_insert`
  desde Python; hay que fijarla en las curvas (`set_interpolation` del script), si no los colores se mezclan entre tramos.
  No se guarda `.blend` (13 MB). `blender/matcap.py` → `public/images/matcaps/clay.webp` (256 px, 3 KB; original en
  `renders/matcap_arcilla.png`). `pipeline.text_mesh` ganó `align_x` (por defecto `CENTER`, sin cambios en los demás modelos).
  `npm run media` / `media:promo` / `media:matcap`; `blender/out/promo/` ignorado en git. Pruebas `tests/media.test.js`
  (cabeceras WebM/MP4, códecs, duración 12 s, póster 960 × 540, los 6 productos, matcap 256 px). Verificado decodificando los
  dos videos en Blender: fundidos en los cortes (brillo 0,03 frente a 0,27 a mitad de tramo), bucle sin salto, audio de 12 s
  en ambos. `npm test` 263/263, lint OK.
- H12 (presentación final, HU29) lo hace el usuario a mano.
- S4c paso 2, integración web (2026-12-14, paso 1 aprobado por el usuario; commit `90612ef`):
  - Video y audio 3D: `store/PromoTv.jsx` en la TV `PROMO_VIDEO.screenId` = `ad-headphones` (la del portátil conserva su
    anuncio). `<video>` creado una vez (sin añadir al DOM), fuente elegida con `pickVideoSource` (WebM; MP4 si no hay VP9),
    póster hasta el evento `playing` y luego `VideoTexture` (flipY false, sRGB) en un `MeshBasicMaterial` sin mapeo de tonos
    que sustituye al material `Screen` de tv.glb (`GlbProduct materials`). Se pausa con la pestaña oculta.
    `THREE.PositionalAudio` en el centro de la TV (grupo `SonidoTV`) alimentado por el propio video (`setNodeSource` con un
    `MediaElementAudioSourceNode` guardado en un WeakMap: solo se puede crear uno por elemento y StrictMode repite efectos);
    `AudioListener` en la cámara; modelo inverso, refDistance 1,8 m. OJO: el silencio del video lo controla
    `useVideoSound` en `PromoTv` DESPUÉS de `usePromoVideo` (los efectos de los hijos corren antes que los del padre: en
    `PromoAudio` el efecto del video lo volvía a silenciar; lo detectó la prueba en Chrome).
  - «Sonido» ya existía en Configuración (HU14, ambiente en La mayor): se reutiliza para la TV y pasa a estar ACTIVADO por
    defecto (decisión del usuario; el clic en «Entrar» ya es el gesto que piden los navegadores). El audio del video se
    regeneró en La mayor (`audio_synth.py`) para no chocar con el ambiente (`--reuse-frames`, 1,41 / 1,47 MB).
  - Quiosco HTML 3D: `store/CounterKiosk.jsx` + `.css`. `Counter.jsx` toma `Screen`, `Monitor` y `Counter` con `onLoad`; el
    quiosco se monta con `createPortal` DENTRO del nodo `Screen` (sigue al monitor) y su marco sale de la geometría con
    `screenFrame` (`utils/media.js`: centro, normal, right/up, ancho y alto; base directa para `makeBasis`). drei
    `<Html transform>` con `distanceFactor = 400 · ancho / KIOSK.cssWidth` (drei escala 1 px a distanceFactor / 400),
    `occlude` por rayos SOLO contra monitor y mostrador (no `blending`: drei desactiva entonces los eventos del puntero),
    `zIndexRange [15, 10]` (bajo la interfaz), montado solo a menos de `KIOSK.maxDistance` = 7 m. Catálogo de los 6
    productos: tocar uno = seleccionarlo (abre el panel). Los eventos del HTML se detienen: si no, burbujean al contenedor
    donde escucha R3F y `onPointerMissed` cerraría el panel. `StoreDecor` recibe `selectedId`, `onSelect` y `soundEnabled`.
  - Matcap: `utils/matcapSwap.js` (`applyMatcap(root, material)` → restaurar; solo mallas; `matcapToggle`), `MatcapView` en
    `ProductDisplay` (prop `matcap`; `useTexture` precargado; `MeshMatcapMaterial` de doble cara sobre el producto, no el
    exhibidor). Tecla M (`ACTION_KEYS.KeyM = 'matcap'`) y botón «Ver forma / Ver materiales» en `ProductPanel` solo durante la
    inspección; se apaga al salir de ella (I, Esc, cerrar, cambiar de modo, reiniciar). Ayuda en `ControlsHelp`.
  - `?helpers` (`HELPERS_DEBUG`): `components/debug/SceneHelpers.jsx` (lazy, fragmento propio de 2,6 KB): AxesHelper, GridHelper
    60 m, contornos de `STATIC_COLLIDERS` (celeste; límites de la plaza en naranja; sin el suelo), círculos de alcance de la E
    (verde), caja del sensor de la puerta (amarillo), `DirectionalLightHelper` y `CameraHelper` de la cámara de sombras.
    Formas puras en `utils/sceneHelpers.js`.
  - Pruebas: `tests/media.test.js` (+5: configuración, `pickVideoSource`, `kioskDistanceFactor`, `screenFrame` con un panel
    inclinado, nodo Screen de counter.glb), `tests/matcap.test.js` (5), `tests/sceneHelpers.test.js` (3). `npm test` 276/276,
    lint y build OK.
  - Chrome headless (CDP, `vite preview`, gesto real en «Entrar»), 15/15: video WebM avanzando en la TV, sin silenciar por
    defecto, PositionalAudio con contexto `running`; `?helpers` con ayudantes de luz y cámara; quiosco no montado de lejos y
    montado al acercarse (Vista libre), con los 6 productos; tocarlo abre el panel y no lo cierra; M sin inspeccionar no hace
    nada; M y el botón ponen el matcap (7 mallas) y lo quitan; Esc sale y restaura; sin «Sonido» el video sigue silenciado;
    sin errores de consola (solo dos avisos de librerías: `THREE.Clock` obsoleto en R3F y los parámetros de inicio de Rapier).
  - No verificado: el sonido real por altavoces (headless no tiene salida de audio), Safari (MP4) y los respaldos.
- Corrección 2026-12-14 (avisada por el usuario: «se dañaron los límites al colocar la cámara cerca de las paredes»):
  desde el S4a la cámara en tercera persona atravesaba paredes, techo, mostrador, vitrinas y marco de la puerta (se
  reprodujo en Chrome: avatar en x = −4,7 junto a la pared izquierda, cámara en x = −8,15, fuera de la tienda).
  Causa: `StaticColliders` pasaba `collisionGroups={COLLIDER_GROUPS[collider.group]}` a todas las cajas; para las que no
  tienen grupo el valor era `undefined` y @react-three/rapier aplica la prop si la CLAVE existe (`key in options`):
  `setCollisionGroups(undefined)` deja el collider en el grupo 0. El avatar no lo notaba (su controlador no filtra por
  grupos) y los exhibidores sí frenaban la cámara (cilindros, sin la prop). La prueba no lo detectó porque montaba el mundo
  sin aplicar grupos. Arreglo: `colliderGroupProps(collider)` en `physics/collisionGroups.js` (objeto vacío sin grupo) y
  `{...colliderGroupProps(collider)}` en `StaticColliders`. `tests/cameraCast.test.js` monta ahora el mundo como el
  componente (props de grupos con la regla `key in`, y giro en Y) y suma 2 pruebas de regresión (grupos por defecto en las
  cajas sin grupo, con la trampa de Rapier documentada; paredes laterales y vitrina del fondo). `npm test` 278/278, lint y
  build OK. En Chrome headless el mismo recorrido deja la cámara en x ≥ −6,7 (cara interior −6,9 menos la esfera de 0,2 m).
  REGLA: con @react-three/rapier no pasar props opcionales con valor `undefined`; omitir la clave.
- Corrección 2026-12-14 (avisada por el usuario: «el monitor del mostrador sale por encima del avatar»): el HTML de drei
  no tiene profundidad y se pintaba sobre el avatar cuando este quedaba entre la cámara y el monitor. `CounterKiosk` proyecta
  cada fotograma las 4 esquinas de la pantalla y la caja del avatar (pies + 1,7 m) y, si se solapan en pantalla y el avatar
  está más cerca, oculta el HTML (`visibility`; también la oclusión por rayos pasa por `onOcclude`). Debajo, el material
  `Screen` muestra ahora el mismo catálogo (`createKioskScreenTexture`; `createCounterScreenTexture` queda sin uso), que sí
  queda detrás del avatar. `avatarPositionRef` llega de Experience → StoreDecor → Counter → CounterKiosk (solo modo avatar).
  Funciones puras `screenRect`, `rectsOverlap`, `avatarCoversKiosk` en `utils/media.js`. `npm test` 279/279, lint y build OK.
  Chrome headless: caminando de lado frente al mostrador el quiosco pasa visible → oculto (avatar delante) → visible; sin errores.
- Detalles menores corregidos (2026-12-14, pedido por el usuario): (1) reacción del reloj (H9) más visible: sube 7 cm y
  avanza 9 cm (antes 3,5 y 5), dos giros de ±0,8 rad (antes uno de 0,55), 3,2 s, y la esfera late 4 veces (`heartbeat` en
  `productReactions.js`); (2) plaza más oscura: `EXTERIOR_MODEL.paversTint` = 0,3 multiplica el color de `Pavers` en
  `Exterior.jsx` (`setScalar`, el material está en la caché de useGLTF); brillo medido en la captura 207 → 135 (render de
  Blender ≈ 89; 0,62 solo bajaba a 183 por el mapeo de tonos); (3) `BrandSign` acepta `castShadow` y el letrero de la
  fachada ya no proyecta sombra (el del fondo sí). `npm test` 280/280, lint y build OK. Chrome headless: losetas 0,3,
  letrero de fachada con 0 de 5 mallas con sombra, el reloj llega a +0,067 / +0,087 m con brillo 1,55–2,16; sin errores.
- Sombras mal ubicadas (2026-12-14, avisadas por el usuario: TV del video y puerta): la luz direccional (`Lights.jsx`,
  posición [4, 8, 5]) viene de fuera y el edificio no proyecta sombra, así que atraviesa techo y paredes. Lo pegado a la
  pared derecha o a la fachada sombreaba el suelo de la sala: la TV del video y la vitrina de audio (luz desde detrás de
  la pared) y el cabezal de la puerta (rectángulo suelto a ~1,5 m de la entrada y franjas diagonales). Ahora no proyectan
  sombra las TV (`AdScreen`, `PromoTv`), las vitrinas (`Vitrine`; `Shelf` ganó `castShadow`), la puerta (`AutomaticDoor`,
  `ProceduralDoor`) y los letreros (`BrandSign`, `castShadow` = false por defecto). Siguen proyectando los objetos sueltos:
  exhibidores, productos, mostrador y avatar. `tests/shadows.test.js` (2). `npm test` 282/282, lint y build OK. Chrome
  headless: sin las sombras sueltas, mirando a la puerta 243 → 189 draw calls; sin errores.
- Música de ambiente (2026-12-14, pedido por el usuario: los sonidos sintetizados eran genéricos; solo ambiente y TV, sin
  sonidos nuevos): «Friday Routine», de Michael Ramir C. (Mixkit, licencia gratuita de Mixkit). Original en
  `proyecto/audio-fuentes/` (ignorado en git). `blender/ambient_audio.py` (`npm run media:ambient`, también en `npm run
  media`): bucle de 91,25 s con fundido cruzado, márgenes de 0,5 s → `public/media/ambient.mp3` (1,4 MB) y
  `blender/renders/ambient_loop.json`. `AMBIENT_MUSIC` en `sceneConfig.js`. `utils/showroomAudio.js`: la música se descarga
  y decodifica al activar «Sonido» y se repite con `AudioBufferSourceNode` (loopStart/loopEnd); si no carga, suena el
  acorde de antes; la campanilla no cambia. Con `?perf`, `window.__showroomAudio.playing` (music / pad / null).
  TV del video en silencio por decisión del usuario (chocaba con la música): `PROMO_VIDEO.sound = false`; `PromoAudio`
  se conserva (con true vuelve el audio 3D). `tests/ambientAudio.test.js` (7, con un AudioContext simulado).
  `npm test` 289/289, lint y build OK. Chrome headless: ambient.mp3 descargado, suena la música en bucle, 0 audios 3D en
  la escena; sin errores. No verificado: oírla por altavoces (headless no tiene salida de audio).
- Limpieza del repositorio (2026-12-14, aprobada por el usuario): `.gitignore` en la raíz (sistema, editores,
  `.claude/settings.local.json`, `*.log`); en `proyecto/.gitignore`, `Thumbs.db`, `desktop.ini` y `blender/renders/*` salvo
  `*_miniatura.png` y `ambient_loop.json`. `git rm --cached` de 99 archivos generados (siguen en disco): las 18 texturas de
  `blender/out/textures/` (estaban versionadas desde antes de la regla) y 81 renders de revisión (~78 MB). El historial
  (127 MB en `.git`) no se reescribe. Pendiente de decisión del usuario: los `.blend` de `blender/out/` (11 MB), subir el
  documento maestro `.docx` y cuál de `netlify.toml` / `proyecto/vercel.json` conservar. `npm test` 289/289.
- Siguiente paso: pruebas manuales en navegador y H12 (ver «Para continuar en otro equipo»).

## Para continuar en otro equipo (traspaso, 2026-12-13)

**1. En el equipo actual, antes de irse** (HECHO el 2026-12-13: commit `186840c` subido a `origin/sprint-4`; se deja como
referencia del procedimiento):

```bash
git add CLAUDE.md proyecto/src/components/scene/Exterior.jsx proyecto/src/components/scene/ProceduralExterior.jsx proyecto/src/components/scene/Pedestal.jsx proyecto/src/components/scene/PedestalBody.jsx proyecto/src/components/scene/ProductDisplay.jsx proyecto/src/components/scene/Room.jsx proyecto/src/components/scene/store/Counter.jsx proyecto/src/components/scene/store/ProceduralCounter.jsx proyecto/src/config/sceneConfig.js proyecto/src/utils/proceduralTextures.js proyecto/src/utils/textureFiltering.js proyecto/tests/models.test.js proyecto/tests/textureFiltering.test.js
git commit -m "mostrador, exhibidores y exterior de Blender en la web: pantallas del monitor y la terminal, exhibidores con el aro GLSL, plaza y calle con filtrado anisótropo; versiones de primitivas como respaldo (M6 paso 2)"
git push -u origin sprint-4
```

**2. En el equipo nuevo:**

```bash
git clone https://github.com/juliantello/showroom-3d-experience.git   # o git fetch, si ya existe
git checkout sprint-4
cd proyecto
npm ci
npm test        # debe dar 289/289 (requiere Node 18+: node --test no existe en Node 16)
npm run lint && npm run build
npm run dev     # http://localhost:5173  (?perf, ?fisica, ?helpers)
```

- Los GLB y los `.blend` (`blender/out/`) van en el repositorio: para seguir con la web NO hace falta Blender. Los renders
  de revisión (`blender/renders/`) y las texturas horneadas (`blender/out/textures/`) NO (desde el 2026-12-14): los
  regeneran los scripts; solo se versionan las `*_miniatura.png` y `ambient_loop.json` (las usan las pruebas).
  Solo para regenerar modelos: Blender 4.5 (o `BLENDER_PATH`); `blender/out/textures/` se regenera solo. `avatar.py`
  necesita además MPFB2 2.0.18 + `makehuman_system_assets_cc0` (instrucciones en `blender/README.md`).
- Presupuesto de modelos: 7,70 MB de 8 MB (`tests/models.test.js`); un modelo nuevo grande obliga a pedir subirlo.

**3. Pendiente, en orden:**

1. ~~S4c~~: hecho el 2026-12-14 (ver «Estado actual»).
2. **Pruebas manuales en navegador** (las hace el usuario; anotar resultados aquí): M2–M4, H4–H11, S4a/S4b, M5, M6 y S4c
   (en el S4c, sobre todo: oír el sonido 3D de la TV al acercarse y alejarse, leer y tocar el quiosco de cerca, Safari).
   No verificado ni en Chrome headless: la Vista libre y los respaldos procedurales del M5 y del M6.
   Medir fps reales con `npm run build && npm run preview` y `?perf` en un equipo con GPU (headless dibuja por software;
   desde la plaza hoy son 373 draw calls y 398 k triángulos).
3. **H12** (presentación final, HU29): la hace el usuario a mano.
4. **Para después** (decisión del usuario): pintura 3D en Blender.

**4. Detalles anotados:** corregidos el 2026-12-14 (reloj, color de la plaza y sombra del letrero de la fachada).

**5. Trampas conocidas:** hay dos Rapier instaladas (el navegador usa la 0.19 anidada en `@react-three/rapier`; la raíz
tiene la 0.12): probar la física con la 0.19 (ver `tests/cameraCast.test.js`). En el equipo de origen el Node por
defecto es 16 (anteponer `C:\laragon\bin\nodejs\node-v20.9.0-win-x64` al PATH). Varios archivos tienen finales de
línea CRLF: conservarlos al editar. Claude no hace commits ni push (regla 3).

## Comandos

```bash
cd proyecto
npm install
npm run dev     # http://localhost:5173  (añadir ?fisica para ver colliders)
npm test
npm run lint
npm run build
npm run models         # pipeline de Blender: los 6 productos y la vitrina (ver proyecto/blender/README.md)
```

Node 18.18+ (ver `proyecto/.nvmrc`).
