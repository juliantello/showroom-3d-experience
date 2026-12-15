# Pipeline de modelado (Blender 4.5)

Los modelos 3D del showroom se generan con scripts de Python para Blender (`bpy`).
Cada script es la fuente de su modelo y se ejecuta en segundo plano:
construye la geometría, despliega las UV, hornea texturas, exporta el GLB y renderiza evidencias.
El `.blend` resultante se puede abrir para revisarlo o retocarlo a mano.

```bash
cd proyecto
npm run models                       # los 6 productos (~6 min con GPU)
npm run model:laptop                 # solo el portátil
node blender/run.mjs phone.py camera.py --no-render   # algunos, sin renders
```

Blender se busca en `BLENDER_PATH`, después en la instalación estándar de Blender 4.5
(`C:/Program Files/Blender Foundation/Blender 4.5/blender.exe`) y por último en el `PATH`.
Cycles usa la GPU (OptiX/CUDA) si existe; si no, la CPU.

## Archivos

| Ruta | Contenido |
| ---- | --------- |
| `lib/pipeline.py` | Biblioteca común: primitivas de modelado, booleanos, sombreado, UV, materiales, bake, exportación, estudio de render y el flujo completo `build_asset` |
| `laptop.py` | Portátil (hito M1) |
| `phone.py`, `tablet.py`, `smartwatch.py`, `camera.py`, `headphones.py` | Resto de productos (hito M2) |
| `vitrine.py` | Vitrina de pared con puertas de vidrio (hito M3) |
| `lib/catalog_items.py`, `catalog.py` | Productos de catálogo y cajas con marcas ficticias (hito M4): troqueles con UV a mano y atlas de arte renderizado; `catalog.py` genera la hoja de revisión |
| `stock.py` | Contenido de cada vitrina (M4): distribución validada (sin choques, dentro del interior), unión por material (*static batching*), AO en un segundo canal UV → `public/models/stock-<tema>.glb` |
| `avatar.py` | Avatar humano del modo recorrido (H6): personaje de MPFB2, malla con piel, animaciones `Idle` y `Walk` hechas por script → `public/models/avatar.glb` (requiere MPFB2, ver abajo) |
| `door.py`, `sign.py`, `tv.py` | Entrada y ambientación (H7): puerta corrediza automática con vinilo, letrero de letras corpóreas y TV de pared (`npm run model:entrance`) |
| `building.py` | Edificio (M5): paredes con zócalo y revestimiento exterior, fachada de vidrio (muro cortina) a cada lado de la puerta, techo con paneles LED, marquesina y piso de porcelanato horneado en una textura que se repite (`npm run model:building`) |
| `counter.py` | Mostrador (M6): superficie sólida con esquinas redondeadas, listones de madera, cubierta de cuarzo, zócalo con LED, hueco del personal, monitor (pantalla `Screen` para el quiosco HTML) y terminal de pago (`npm run model:counter`) |
| `pedestals.py` | Exhibidores (M6): `PedestalStandard` (r 0,6 × 1 m) y `PedestalCompact` (r 0,45 × 0,7 m) en el origen; zócalo con LED, tambor de superficie sólida, banda de acero y tapa de cuarzo a la altura exacta donde la web dibuja el aro GLSL (`npm run model:pedestals`) |
| `exterior.py` | Exterior (M6): plaza de losetas (= `PLAZA`), franja, bordillos de granito, calzada de asfalto con marcas y paso de cebra, jardineras con setos y árboles en los límites laterales, bolardos con baranda y farolas en el frente, terreno. Losetas y asfalto: texturas horneadas en parches que se repiten sin costuras (ruido 4D sobre un toro). Follaje (`lib/foliage.py`): ramilletes modelados y renderizados a una textura con transparencia, repartidos en tarjetas con recorte de alfa y normales del volumen del arbusto (`npm run model:exterior`) |
| `fonts/` | Inter estática (SemiBold y Medium) para el texto 3D, con su licencia `OFL.txt` (SIL Open Font License 1.1) |
| `run.mjs` | Lanza Blender con uno o varios scripts |
| `out/<producto>.blend` | Archivo fuente generado (incluye el estudio de render) |
| `out/textures/` | Texturas horneadas en PNG |
| `renders/` | Evidencias por producto: `_heroe`, `_detalle`, `_trasera`, despliegue UV (`_uv`), la miniatura original de 640 px (`_miniatura`) y, en el portátil, comparación `_antes` |
| `thumbnails.py` | Regenera las miniaturas web desde los originales, sin volver a renderizar (`npm run model:thumbnails`, H11) |
| `../public/models/<producto>.glb` | Modelos que carga la web |
| `../public/images/products/<producto>.webp` | Miniaturas web con fondo transparente (bienvenida y panel informativo): WebP de 360 px, ~20 KB cada una (H11) |

## Flujo de cada producto (`pipeline.build_asset`)

1. **Modelado** (script de cada producto) con primitivas paramétricas:
   - `rounded_box`: caja con esquinas redondeadas y biseles arriba/abajo (superficie dura).
   - `lathe`: sólido de revolución a partir de un perfil 2D (lentes, diales, copas, soportes); con
     `ridges` genera estrías (moleteado) y con `closed_profile` piezas toroidales (almohadillas).
   - `sweep`: barrido de un perfil a lo largo de una trayectoria (diadema, horquillas, correa).
   - `fillet`, `rounded_rect`, `panel`, `taper_top`, cortes booleanos (`boolean_cut`, solver exacto) y
     `bisect_plane` para añadir bucles de aristas donde cambia el material.
2. **Topología y sombreado.** Se triangulan solo los n-gonos (las tangentes de Blender y de la web
   coinciden), suavizado por ángulo (40°) y *Weighted Normal* (caras planas, biseles suaves).
3. **UV unwrapping.** *Smart UV Project* + *Pack Islands*: todas las piezas de un producto comparten
   **un atlas** sin solapes. Antes de exportar se comprueba que todas las UV estén en 0..1.
4. **Materiales PBR** Principled BSDF con detalle procedural (`add_surface_detail`): aluminio
   cepillado, cuero (Voronoi), tela y plástico granulado; madera (`add_wood_detail`, textura de ondas)
   y vidrio físico con transmisión para los renders (`glass_material`).
5. **Baking (Cycles).** Al atlas (1024–2048 px) se hornean la oclusión ambiental y, si hay detalle
   procedural, la rugosidad y las normales; la madera además hornea su **color** (pase DIFFUSE, solo
   color). Las piezas de `bake_hidden` (el vidrio) se ocultan para no oscurecer la oclusión.
6. **Exportación glTF/GLB** con texturas WebP, tangentes y **compresión Draco** de la geometría
   (la cámara pasó de 1,4 MB a 0,64 MB). La web sirve el decodificador desde `public/draco/`.
7. **Evidencias.** Renders con encuadre automático (`framed_shot`) y despliegue UV dibujado sobre la AO.
8. **Miniaturas.** Se capturan de la escena web, para que la imagen del panel y de la bienvenida coincida
   con el producto exhibido (mismas pantallas, materiales y luz). Al cambiar un producto: abrir la web con
   `?miniaturas`, ejecutar en la consola `__productThumbnail('laptop')` (devuelve un PNG de 640 px como
   data URL), guardarlo en `renders/<producto>_miniatura.png` y ejecutar `npm run model:thumbnails`, que
   crea la copia WebP de 360 px.

## Productos

| Producto | Técnicas destacadas |
| --- | --- |
| Portátil | Booleanas (teclado, touchpad, muesca, puertos), 79 teclas con bisel, tapa como nodo con pivote en la bisagra, aluminio cepillado |
| Teléfono | Materiales por orientación de cara (vidrio frontal, vidrio trasero esmerilado, marco de titanio), lentes por torno, botones-píldora, puerto y altavoz por booleanas, soporte de acrílico translúcido con ranura inclinada |
| Tablet | Biseles asimétricos, atril colocado con la misma matriz que la tablet (apoyo exacto), lápiz por torno |
| Reloj | Corona moleteada (torno con estrías), cristal con canto curvo, correa deportiva como *sweep* cerrado alrededor del cojín, tela horneada |
| Cámara | Corte con plano (placa superior metálica / cuero), visor afinado, diales y anillos de zoom/enfoque estriados, cuero Voronoi horneado a normales |
| Audífonos | Formas orgánicas sin modelado a mano: diadema y horquillas elípticas por *sweep*, copas ovaladas por torno + escala, almohadillas toroidales, soporte de exhibición |
| Catálogo (M4) | Mando por **subdivisión** (contorno extruido con bucles de soporte + *Subdivision Surface*), mouse de medio elipsoide, parlantes por torno, teclado de 68 teclas; cajas con **UV hecha a mano desde el troquel** y arte compuesto en una escena ortográfica (texto 3D, foto renderizada del producto, código de barras); etiquetas de nombre en el mismo atlas |
| Contenido de vitrinas (M4) | 133 piezas en 3 vitrinas unidas en un objeto por vitrina: 4–9 primitivas (llamadas de dibujo) en vez de cientos; **dos canales UV** (arte en UV0, oclusión en UV1) |
| Puerta automática (H7) | Dos hojas de vidrio templado de 10 mm sin marco vertical (rieles arriba y abajo, burlete), cada hoja es un **nodo** con origen en su base para animarla en la web; **vinilo** con el nombre (texto 3D cortado con `bisect_plane` entre las hojas), franja esmerilada de seguridad, cabezal del operador con sensores interior y exterior; renders cerrada, abierta y desde el interior con una pared de referencia que no se exporta |
| Letrero (H7) | Letras corpóreas: texto 3D extruido con caras frontales emisivas y cantos de aluminio, separado de la placa; subtítulo ámbar y línea LED; materiales por orientación de cara |
| TV de pared (H7) | Panel con marco fino, carcasa trasera, soporte de pared y LED; la pantalla es un panel con UV 0..1 donde la web pone cada anuncio |
| Vitrina (M3) | Mueble de 2,4 × 0,5 × 2,0 m: zócalo con LED, parantes y rieles de aluminio cepillado, puertas corredizas de vidrio con tiradores y cerradura, vidrio con espesor (*Solidify*), repisas de vidrio con perfil LED, fondo de madera procedural horneada a color/rugosidad/normales, letrero por categoría; estudio de render escalado (`build_studio(scale)`) |

Las pantallas (portátil, teléfono, tablet, reloj) y el letrero de la vitrina son paneles con UV 0..1: en
la web se sustituyen por las texturas procedurales de `src/utils/proceduralTextures.js`. El vidrio de la
vitrina se sustituye por un material transparente con reflejos del entorno (`Vitrine.jsx`).

## Avatar humano (H6, `avatar.py`)

```bash
npm run model:avatar      # ~1,5 min con renders
```

**Requisito: MPFB2** (MakeHuman Plugin For Blender, 2.0.18 probado en Blender 4.5.2):

```bash
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --online-mode --command extension install --sync --enable mpfb
```

y el paquete de recursos del sistema `makehuman_system_assets_cc0.zip` (≈ 270 MB,
<https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip>)
descomprimido en `%APPDATA%/Blender Foundation/Blender/4.5/extensions/.user/blender_org/mpfb/data/`
(carpetas `skins/`, `clothes/`, `hair/`, `eyes/`, …). El paquete no se sube al repositorio: solo el GLB resultante.

Flujo:

1. **Personaje** con `HumanService` de MPFB2: hombre joven (fenotipo en `PHENOTYPE`), proxy de cuerpo
   `male_generic`, piel `young_caucasian_male`, camisa a rayas y jeans (`male_casualsuit03`), tenis
   (`shoes06`), pelo corto (`short02`) y el esqueleto **`game_engine`** (53 huesos, con dedos).
2. **Malla**: se aplican las máscaras (el cuerpo bajo la ropa se elimina), se une todo en una malla con
   7 materiales, se limita a **4 huesos por vértice**, se reducen las texturas (1024/512/256 px) y el
   pelo, las cejas y las pestañas usan **recorte de alfa** (`MASK`, no `BLEND`). ≈ 28 000 triángulos.
3. **Animación por script** (sin captura de movimiento): rotaciones absolutas por hueso convertidas a
   claves locales (`Rig.key`) y **IK analítica de dos huesos** para las piernas.
   - `Walk` (1 s, dos pasos): talón → planta → punta, el pie apoyado retrocede exactamente a
     `WALK['speed']` (1,6 m/s), la cadera sube y baja sin que la pierna se estire de más, pelvis que
     gira y se inclina, torso que contrarrota, brazos en oposición con codo.
   - `Idle` (4 s): respiración, cambio de peso entre los pies y cabeza que mira levemente a los lados.
4. **Exportación** con piel y clips (`export_animation_mode='ACTIONS'`), Draco y WebP: ≈ 0,8 MB.
5. **Evidencias**: `renders/avatar_frente`, `_trasera`, `_rostro`, `avatar_caminar` (8 fases del paso)
   y `avatar_poses` (caminar y reposo de frente).

### Licencias del avatar

Verificado el 2026-12-13:

- **Recursos de MakeHuman/MPFB2: CC0 1.0** (dominio público, sin atribución obligatoria). Lo declara
  `LICENSE.md` del repositorio `makehumancommunity/mpfb2` ("These assets have been released under CC0
  1.0 Universal"), el manifiesto del paquete (`packs/makehuman_system_assets.json`: los 94 recursos con
  `"license": "CC0"`) y la cabecera de cada archivo usado (malla base, proxy, ropa, pelo, ojos, cejas,
  pestañas: "This asset was explicitly released as CC0 in september 2020"). Se comprobaron los 209
  archivos de recursos del paquete: todos dicen CC0.
- **Lo que genera MPFB2 es del usuario**: según `LICENSE.md`, la salida (exportaciones, renders) no
  contiene lógica del programa y, como los recursos son CC0, "there is no limitation on what you can do
  with this combined output".
- **El código de MPFB2 es GPLv3**, pero no se incluye en el repositorio: `avatar.py` solo lo llama
  desde Blender (como cualquier complemento). Las animaciones son propias.
- No se usan recursos de la comunidad con otras licencias (CC-BY, etc.), ni Mixamo, ni modelos de
  terceros.

### Texto 3D y su licencia

`pipeline.text_mesh` convierte texto en geometría con **Inter** estática (`blender/fonts/`, © The Inter
Project Authors, SIL Open Font License 1.1: permite usarla, incrustarla y redistribuirla con su licencia).
No se usa la Inter *variable* que trae Blender porque sus contornos se solapan y el relleno sale con
huecos, ni fuentes del sistema (Segoe UI es de Microsoft y no se puede redistribuir).

## Multimedia 3D y matcap (S4c, `npm run media`)

- **`promo_video.py`** (`npm run media:promo`, ~3 min): video de 12 s en bucle para la TV de la zona de audio.
  1. Escena EEVEE: importa los 6 GLB de `public/models/`, los normaliza (radio 0,31 m, apoyados en el
     pedestal) y los muestra uno tras otro (60 fotogramas cada uno, giro de 90°), con nombre y eslogan en
     texto 3D y luces del color de cada producto. Las claves de visibilidad y color se fijan como
     `CONSTANT` en las curvas (la preferencia de interpolación no afecta a `keyframe_insert` desde Python).
  2. Audio sintetizado por código (`lib/audio_synth.py`): pad con frecuencias múltiplos de 1/12 Hz (bucle
     sin clic) + una campana por producto. Sin grabaciones ni sonidos de terceros.
  3. Editor de video (VSE): fotogramas + audio + tira negra con fundidos (0,9 en cada corte).
  4. FFmpeg de Blender: `public/media/promo.webm` (VP9 900 kbps + Opus) y `promo.mp4` (H.264 + AAC, para
     Safari), un fotograma clave por segundo; `promo-poster.webp`. Presupuesto: 3 MB por video.
  - Revisión: `renders/promo_fotogramas.png`. `--preview` renderiza solo esa hoja (segundos);
    `--reuse-frames` vuelve a editar y codificar sin renderizar. Los fotogramas quedan en `out/promo/`
    (ignorado en git). No se guarda `.blend` (con los productos importados pesaría ~13 MB).
- **`matcap.py`** (`npm run media:matcap`): esfera de arcilla en Cycles con cámara ortográfica que la
  encuadra exacta (luz principal arriba a la izquierda, relleno tenue, contorno detrás). Original de
  512 px en `renders/matcap_arcilla.png`; la web usa `public/images/matcaps/clay.webp` (256 px).
- **`ambient_audio.py`** (`npm run media:ambient`, segundos): música de ambiente en bucle sin cortes.
  - Fuente: **«Friday Routine», de Michael Ramir C.**, descargada de [Mixkit](https://mixkit.co/free-stock-music)
    con la licencia gratuita de Mixkit (uso libre en proyectos, sin citar obligatoriamente; no se permite
    redistribuir el archivo suelto). El original va en `proyecto/audio-fuentes/` y no se sube a git; sin él, el
    script conserva el `public/media/ambient.mp3` del repositorio.
  - Recorta el fundido final, une el final con el inicio con un fundido cruzado de igual potencia (3 s), normaliza
    a ≈ −20 dBFS y añade 0,5 s de margen a cada lado (el retardo del codificador MP3 no rompe el empalme).
    Salida: `public/media/ambient.mp3` (128 kbps, 1,4 MB; bucle de 91,25 s) y `renders/ambient_loop.json`
    (puntos del bucle, que deben coincidir con `AMBIENT_MUSIC` en `sceneConfig.js`).
  - Desde el 2026-12-14 la TV del video queda en silencio (`PROMO_VIDEO.sound = false`): chocaba con esta
    música. Su pista de audio sigue dentro de los videos, sin usarse.
