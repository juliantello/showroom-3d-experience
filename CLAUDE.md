# Showroom 3D Experience — contexto para Claude

Proyecto académico individual (*Diseño de Experiencias Web 3D*). Código en `proyecto/`
(React 19 · Vite 6 · Three.js 0.187 · R3F 9 · Drei 10 · @react-three/rapier 2).
Repositorio: https://github.com/juliantello/showroom-3d-experience — rama de trabajo `sprint-3`.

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
| M1 | Pipeline de modelado con el portátil: script bpy → topología → UV → PBR → bake → GLB → `useGLTF` | Implementado y probado por el usuario ("se ve bien"); **sin commit** |
| M2 | Los otros 5 productos en Blender + `GlbProduct` genérico + Draco + miniaturas del panel | **Implementado, sin commit**; falta prueba manual |
| M3 | Vitrinas de vidrio (productos dentro, no manipulables) en lugar de las estanterías + **tercera vitrina** en el tramo derecho de la pared frontal; temas: izquierda teléfonos y relojes, derecha audio, frontal gaming y accesorios | **Implementado, sin commit**; falta prueba manual |
| M4 | Productos de catálogo dentro de las vitrinas (estuche de audífonos, consola + mando, parlante, batería, mouse, teclado, cajas de teléfono/reloj/audífonos) con **marcas ficticias** (Nubra = teléfonos, Vexo = audio, Kairo = gaming, Orbik = accesorios), arte de cajas compuesto en Blender, *static batching* por vitrina; presupuesto de modelos 5 → 6 MB. Aprobado: **sin precios** (etiquetas solo con nombre), mando simple, **dos pasos** con revisión de renders | **Implementado, sin commit** (pasos 1 y 2); falta prueba manual |
| H5 | Cámara en tercera persona: órbita con arrastre + colisión de cámara (sin zoom, por decisión del usuario) | **Implementado, sin commit**; falta prueba manual |
| H6 | Avatar humano realista (hombre joven, ropa casual, MPFB2 CC0) con Idle/Walk; sin correr. Dos pasos: 1) modelo + renders, 2) integración web | Paso 1 con commit; **paso 2 implementado, sin commit**; falta prueba manual completa |
| H7 | Puerta corrediza automática (dos hojas de vidrio, vinilo con el nombre, se abre también en Vista libre por cercanía de la cámara) + letrero interno y TV informativos modelados en Blender. Dos pasos: 1) modelos + renders, 2) lógica, sensor, colliders e integración | Paso 1 con commit; **paso 2 implementado, sin commit**; falta prueba manual |
| H8–H12 | Sprint 4: proximidad, tecla E, panel, animaciones por producto, inspección, optimización y presentación (HU23–HU29) | Pendiente — concretar el plan con el usuario |

## Estado actual (actualizar al cerrar cada hito)

- Fecha: 2026-12-13. Rama `sprint-3`.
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
  OJO: en rapier3d-compat 0.12 `castShape` ignora `EXCLUDE_SENSORS`; se filtra con predicado `!isSensor()`
  (verificado en Node con los colliders reales). Sin recentrado automático (con movimiento relativo a la cámara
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
- Siguiente paso: prueba manual del H7 (y de M1–M4, H4–H6) en el navegador; después concretar con el usuario el plan
  del Sprint 4 (H8–H12) y esperar aprobación.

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
