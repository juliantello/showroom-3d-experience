/**
 * Parámetros globales de la escena 3D (unidades en metros).
 * Centralizados aquí para reutilizarlos en la sala, la cámara
 * y, en la Fase 3, en los límites de navegación.
 */
export const ROOM = {
  width: 14, // eje X: de -7 a 7
  depth: 12, // eje Z: de -6 a 6
  height: 4,
  wallThickness: 0.2,
}

/**
 * Hueco de la entrada en la pared frontal (z = +ROOM.depth / 2), centrado en x = 0.
 * Lo ocupará la puerta corrediza de dos hojas (Sprint 3, H7).
 */
export const ENTRANCE = {
  width: 2.4,
  height: 2.6,
}

/** Zona exterior frente a la fachada (Sprint 3, H2). */
export const EXTERIOR = {
  groundSize: 60, // lado del suelo exterior; sus bordes se pierden en el fondo oscuro
  sidewalkDepth: 4.5, // acera desde la fachada hacia +Z
  sidewalkWidth: ROOM.width + 4,
  // Plaza transitable del modo avatar (Sprint 4): límites invisibles a plazaMargin
  // de cada lado del edificio y a plazaDepth de la fachada. Sin ellos el avatar
  // podía salir del suelo (60 m) y caer sin fin.
  plazaMargin: 3,
  plazaDepth: 9,
}

export const CAMERA = {
  position: [0, 1.7, 5.2], // altura aproximada de los ojos; atrás para ver ambas filas
  target: [0, 1.1, -2], // centro de la zona de exhibición
  fov: 55,
}

export const NAVIGATION = {
  moveSpeed: 3, // metros por segundo
  lookSensitivity: 0.0025, // radianes por píxel arrastrado
  pitchLimit: 1.2, // inclinación vertical máxima (~69°)
  playerRadius: 0.35, // radio de colisión del visitante
  maxFrameDelta: 0.1, // evita saltos si el navegador se pausa
}

export const ANIMATION = {
  baseLift: 0.05, // altura de flotación sobre el exhibidor (m)
  floatAmplitude: 0.03, // amplitud de la oscilación vertical (m)
  floatSpeed: 1.4, // velocidad de la oscilación (rad/s)
  spinSpeed: 0.8, // giro del producto seleccionado (rad/s)
  returnDamping: 4, // suavizado al volver a la orientación original
}

/**
 * Rótulos flotantes sobre los productos (HU12, Sprint 1-2). Desactivados a
 * petición del usuario (2026-12-12): el nombre ya aparece en el panel de
 * información. ProductLabel.jsx se conserva; basta con volver a true.
 */
export const SHOW_PRODUCT_LABELS = false

/**
 * Tipos de exhibidor. Cada producto indica cuál usa (`pedestal` en products.js).
 * - standard: productos grandes (fila del fondo).
 * - compact: productos pequeños (fila delantera); más bajo para quedar por debajo
 *   de la línea de visión hacia la fila del fondo.
 * labelOffset: altura del rótulo sobre el exhibidor (un producto puede sobrescribirla).
 */
export const PEDESTALS = {
  standard: { radius: 0.6, height: 1, labelOffset: 1.05 },
  compact: { radius: 0.45, height: 0.7, labelOffset: 0.6 },
}

/**
 * Puntos de vista predefinidos (HU11 / Wireframe 4).
 * - walkable: si se puede caminar con el teclado desde ese punto. La vista
 *   aérea está elevada, así que solo permite mirar con el mouse.
 * - La "entrada" coincide con la posición inicial (CAMERA) y es a la que
 *   vuelve el botón "Reiniciar recorrido".
 */
export const VIEWPOINTS = {
  entrance: {
    label: 'Entrada',
    description: 'Vista inicial frente a los exhibidores',
    position: CAMERA.position,
    target: CAMERA.target,
    walkable: true,
  },
  corner: {
    label: 'Esquina',
    description: 'Vista diagonal desde la esquina delantera derecha',
    position: [5.8, 1.7, 4.8],
    target: [-1, 1, -2.5],
    walkable: true,
  },
  overview: {
    label: 'Vista aérea',
    description: 'Vista elevada de toda la sala (solo mirar)',
    position: [0, 3.6, 5.4],
    target: [0, 0.4, -1.5],
    walkable: false,
  },
  exterior: {
    label: 'Vista exterior',
    description: 'Fachada y entrada de la tienda (solo mirar)',
    position: [0, 1.9, 13],
    target: [0, 2.1, 6],
    walkable: false,
  },
}

export const DEFAULT_VIEWPOINT = 'entrance'

/**
 * Modos de recorrido. Solo un modo controla la cámara a la vez.
 * - free: navegación en primera persona de los Sprint 1 y 2 (PlayerControls).
 * - avatar: recorrido en tercera persona con física (Sprint 3).
 */
export const EXPERIENCE_MODES = {
  free: 'free',
  avatar: 'avatar',
}

export const DEFAULT_MODE = EXPERIENCE_MODES.avatar

/** Textos de cada modo para el diálogo de Configuración. */
export const MODE_OPTIONS = {
  [EXPERIENCE_MODES.avatar]: {
    label: 'Recorrido con avatar',
    description: 'Camina con un personaje desde la entrada exterior',
  },
  [EXPERIENCE_MODES.free]: {
    label: 'Vista libre',
    description: 'Primera persona dentro de la sala, con perspectivas predefinidas',
  },
}

/**
 * Avatar del modo de recorrido (Sprint 3, H4). Unidades en metros y segundos.
 * - spawn: posición de los pies y orientación inicial (yaw 0 = mirando hacia -Z,
 *   la misma convención que la cámara). Empieza en la acera, frente a la entrada.
 * - radius / halfHeight: cápsula de colisión; altura total = 2 · (halfHeight + radius).
 *   El radio cubre las manos y los pies en reposo (AVATAR_MODEL.reach.idle).
 * - skin: separación que mantiene el controlador de personaje con los obstáculos.
 * - walkSpeed: velocidad al caminar; 1,6 m/s desde el H6 (antes 2,2), la del ciclo
 *   Walk del avatar humano (AVATAR_MODEL.walkCycleSpeed): así los pies no patinan.
 * - acceleration / deceleration: cambio de velocidad por segundo (m/s²).
 * - turnDamping: rapidez con que el avatar gira hacia la dirección de avance.
 * - fallLimit: altura (m) por debajo de la cual el avatar vuelve al punto de inicio.
 */
export const AVATAR = {
  spawn: { position: [0, 0.05, 9], yaw: 0 },
  radius: 0.34,
  halfHeight: 0.51,
  skin: 0.02,
  walkSpeed: 1.6,
  acceleration: 10,
  deceleration: 14,
  turnDamping: 12,
  gravity: 9.81,
  maxFallSpeed: 20,
  stepHeight: 0.15,
  snapToGround: 0.2,
  maxSlope: (45 * Math.PI) / 180,
  // Red de seguridad (Sprint 4): si los pies bajan de esta altura, vuelve al inicio.
  fallLimit: -3,
}

/**
 * Edificio modelado en Blender (M5, blender/building.py → building.glb).
 * Los paneles del techo y la franja LED son emisivos sin mapeo de tonos (como los
 * de primitivas); floorAnisotropy: filtrado del porcelanato visto de canto.
 */
export const BUILDING_MODEL = {
  name: 'building',
  panelColor: '#fff6ea',
  ledIntensity: 2,
  floorAnisotropy: 8,
}

/**
 * Mobiliario y exterior modelados en Blender (M6): blender/counter.py,
 * pedestals.py y exterior.py.
 * - COUNTER_MODEL: mostrador con monitor (Screen) y terminal de pago (TerminalScreen).
 * - PEDESTAL_MODEL.nodes: nodo de pedestals.glb para cada tipo de PEDESTALS.
 * - EXTERIOR_MODEL: plaza, calle, jardineras, árboles, bolardos y farolas;
 *   anisotropy = filtrado anisótropo de losetas y asfalto (se ven muy de canto).
 * ledIntensity / lampIntensity: emisión de las franjas LED y de las luminarias.
 */
export const COUNTER_MODEL = {
  name: 'counter',
  ledIntensity: 2,
}

export const PEDESTAL_MODEL = {
  name: 'pedestals',
  nodes: { standard: 'PedestalStandard', compact: 'PedestalCompact' },
  ledIntensity: 1.5,
}

export const EXTERIOR_MODEL = {
  name: 'exterior',
  lampColor: '#fff1dc',
  lampIntensity: 2.5,
  anisotropy: 8,
  anisotropic: ['Pavers', 'Asphalt'],
  // Multiplica el color horneado de las losetas (la web las iluminaba más que Blender).
  paversTint: 0.3,
}

/**
 * Avatar humano del modo recorrido (Sprint 3, H6): public/models/avatar.glb,
 * generado con blender/avatar.py (MPFB2, recursos CC0; animaciones propias).
 * - clips: nombres de las animaciones del GLB (reposo y caminar, en bucle).
 * - walkCycleSpeed: velocidad para la que está hecho el ciclo de Walk
 *   (WALK['speed'] en avatar.py). El clip se reproduce a velocidad / walkCycleSpeed.
 * - blend: Walk pesa 0 por debajo de idleBelow y 1 por encima de walkAbove (m/s);
 *   damping suaviza el cambio de peso.
 * - minWalkTimeScale: el paso no se congela al arrancar o frenar.
 * - reach: alcance (m) medido en el modelo desde su eje: en reposo, y de los pies
 *   hacia delante y hacia atrás con el paso completo. Con un obstáculo cerca se
 *   acorta el paso para que no lo atraviesen (strideLimit).
 */
export const AVATAR_MODEL = {
  name: 'avatar',
  clips: { idle: 'Idle', walk: 'Walk' },
  walkCycleSpeed: 1.6,
  blend: { idleBelow: 0.1, walkAbove: 0.8, damping: 12 },
  minWalkTimeScale: 0.45,
  reach: { idle: 0.32, front: 0.67, back: 0.49 },
}

/**
 * Cámara en tercera persona del modo avatar (Sprint 3, H5, HU17).
 * Ángulos en radianes (misma convención que la cámara: yaw 0 = detrás del avatar
 * mirando hacia -Z; pitch positivo = cámara por encima mirando hacia abajo).
 * - distance: distancia fija al punto que se mira (sin zoom por decisión del usuario).
 * - targetHeight: altura sobre los pies del punto que se mira (hombros/cabeza).
 * - collisionRadius: radio de la esfera que se lanza para no atravesar nada.
 * - minDistance: distancia mínima aunque haya un obstáculo muy cerca.
 * - releaseDamping: rapidez con que vuelve a su distancia tras un obstáculo
 *   (acercarse es inmediato, para no atravesar nada ni un cuadro).
 * - fade: el avatar se vuelve semitransparente cuando la cámara está cerca.
 */
export const THIRD_PERSON = {
  initialYaw: 0,
  initialPitch: 0.35,
  distance: 3.8,
  targetHeight: 1.3,
  minPitch: -0.3,
  maxPitch: 1.1,
  collisionRadius: 0.2,
  minDistance: 0.15,
  releaseDamping: 4,
  fade: { start: 1.1, end: 0.8, minOpacity: 0 },
}

/** Duración (s) de la transición suave entre puntos de vista. */
export const VIEW_TRANSITION_DURATION = 1.1

/**
 * Luces que proyectan sombra (Lights.jsx). Ambas apuntan al centro de la sala.
 * - panels: foco bajo el techo, en el centro de los seis paneles. Al ser un punto (y
 *   no luz paralela) las sombras se abren hacia fuera y se ven al lado de cada objeto.
 * - sun: solo en el ambiente Día. Sol bajo de atardecer (~21° de altura) frente a la
 *   fachada; el edificio lo tapa y entra por los vidrios con sombras largas.
 */
export const LIGHT_POSITIONS = {
  panels: [0, 3.8, -0.4],
  sun: [7, 5.5, 12],
}

/** Apertura del foco de los paneles (rad): cubre el piso y las paredes; borde suave. */
export const PANEL_LIGHT = { angle: 1.4, penumbra: 0.6 }

/**
 * Ambientes de iluminación (Wireframe 4).
 * hemisphere: [color cielo, color suelo, intensidad], luz de relleno.
 * panels: luz de los paneles del techo; glow = brillo de los propios paneles (de
 *   noche están atenuados y destacan las pantallas, los aros y las franjas LED). sun: luz del exterior, o null si no entra.
 * sky: colores del cielo (Sky.jsx), o null para el fondo oscuro. disc = color del
 *   disco solar (negro = sin disco).
 * environment: intensidad de los reflejos del mapa de entorno.
 */
export const LIGHTING_PRESETS = {
  showroom: {
    label: 'Exhibición',
    hemisphere: ['#ffffff', '#6a6e78', 0.45],
    panels: { color: '#ffffff', intensity: 2.3, glow: 1.2 },
    sun: null,
    sky: null,
    environment: 0.4,
  },
  day: {
    label: 'Día',
    hemisphere: ['#dfeaff', '#7a6c62', 0.5],
    panels: { color: '#ffffff', intensity: 1.3, glow: 1.2 },
    sun: { color: '#ffa95e', intensity: 4.5 },
    sky: { zenith: '#5fa4dc', horizon: '#ffdcb5', glow: '#ff9d55', disc: '#fff7e4' },
    environment: 0.4,
  },
  night: {
    label: 'Noche',
    hemisphere: ['#6f86c8', '#1c2238', 0.55],
    panels: { color: '#ffe2bd', intensity: 0.6, glow: 0.8 },
    sun: null,
    sky: { zenith: '#070d20', horizon: '#1c2f5c', glow: '#22386b', disc: '#000000' },
    environment: 0.16,
  },
}

export const DEFAULT_LIGHTING = 'showroom'

/**
 * Puerta automática de la entrada (H7): segundos para abrirse y para cerrarse,
 * y tiempo que sigue abierta después de que la zona queda libre. Si alguien
 * llega mientras se cierra, vuelve a abrirse desde donde estaba.
 */
export const DOOR_TIMING = {
  openDuration: 0.9,
  closeDuration: 1.4,
  holdOpen: 1.0,
}

/**
 * Interacción con productos en el modo avatar (Sprint 4, H8, HU23-HU24).
 * Distancias horizontales en metros, medidas desde el centro del exhibidor.
 * - reach: alcance más allá del borde del exhibidor (exhibidor estándar de 0,6 m
 *   de radio → 1,6 m desde el centro; compacto → 1,45 m).
 * - releaseMargin: histéresis; el producto activo se conserva hasta reach +
 *   releaseMargin, para que el aviso no parpadee en el borde.
 * - switchMargin: otro producto solo reemplaza al activo si está al menos esta
 *   distancia más cerca (evita alternar entre dos casi equidistantes).
 */
export const INTERACTION = {
  reach: 1.0,
  releaseMargin: 0.25,
  switchMargin: 0.15,
}

/**
 * Inspección del producto (Sprint 4, H10, HU27): la cámara orbita alrededor del
 * producto seleccionado. Ángulos en radianes, misma convención que THIRD_PERSON.
 * - transition: duración (s) de la ida y la vuelta de la cámara.
 * - initialPitch / minPitch / maxPitch: inclinación; la mínima es horizontal, así
 *   la cámara nunca baja del punto que mira (ni atraviesa exhibidor o mostrador).
 * - zoomRange: [mínimo, máximo] como múltiplos de product.inspect.distance.
 * - zoomSensitivity: cambio de distancia por unidad de rueda (exponencial).
 * - avatarFade: duración (s) del desvanecido del avatar, que se oculta para no tapar
 *   el producto, y de su reaparición al volver.
 */
export const INSPECTION = {
  transition: 0.8,
  initialPitch: 0.3,
  minPitch: 0,
  maxPitch: 1.25,
  zoomRange: [0.6, 1.6],
  zoomSensitivity: 0.0015,
  avatarFade: 0.3,
}

/**
 * Matcap «Ver forma» de la inspección (S4c): imagen renderizada en Blender
 * (blender/matcap.py). Tecla M o botón del panel, solo mientras se inspecciona.
 */
export const MATCAP = {
  texture: 'images/matcaps/clay.webp',
}

/**
 * Música de ambiente (HU14; desde el 2026-12-14): «Friday Routine», de Michael Ramir C.
 * (Mixkit, licencia gratuita de Mixkit), preparada con blender/ambient_audio.py.
 * loopStart / loopEnd: tramo que se repite sin cortes (blender/renders/ambient_loop.json;
 * el archivo lleva 0,5 s de margen a cada lado). volume: ganancia de la música.
 */
export const AMBIENT_MUSIC = {
  src: 'media/ambient.mp3',
  loopStart: 0.5,
  loopEnd: 91.75,
  volume: 0.35,
}

/**
 * Video promocional con sonido 3D (S4c): blender/promo_video.py.
 * - screenId: TV de pared que lo muestra (AD_SCREENS); la otra conserva su anuncio.
 * - sources: en orden de preferencia; se elige la primera que el navegador
 *   reproduce (WebM VP9 + Opus; MP4 H.264 + AAC para Safari).
 * - poster: imagen fija hasta que el video empieza.
 * - audio: THREE.PositionalAudio en el centro de la TV. Modelo de distancia
 *   inverso: volumen completo hasta refDistance y cae suavemente al alejarse.
 *   Suena solo con «Sonido» activado en Configuración.
 * - sound: false desde el 2026-12-14 (decisión del usuario): la TV queda en silencio
 *   porque chocaba con la música de ambiente. El audio 3D (PromoAudio) se conserva:
 *   con true vuelve a sonar.
 */
export const PROMO_VIDEO = {
  screenId: 'ad-headphones',
  sound: false,
  sources: [
    { src: 'media/promo.webm', type: 'video/webm; codecs="vp9, opus"' },
    { src: 'media/promo.mp4', type: 'video/mp4' },
  ],
  poster: 'media/promo-poster.webp',
  audio: { volume: 0.9, refDistance: 1.8, rolloffFactor: 1.4, maxDistance: 20 },
}

/**
 * Quiosco HTML 3D en el monitor del mostrador (S4c): drei <Html transform>
 * colocado sobre el nodo Screen de counter.glb.
 * - cssWidth: ancho del HTML en píxeles CSS; el alto sale de la proporción de la
 *   pantalla y la escala (distanceFactor) del ancho real del nodo.
 * - maxDistance: más lejos, el quiosco no se monta y se ve la pantalla de
 *   bienvenida (el texto no se leería y se ahorra trabajo del navegador).
 * - offset: separación (m) sobre la pantalla para que no la atraviese.
 */
export const KIOSK = {
  cssWidth: 440,
  maxDistance: 7,
  offset: 0.003,
}

/**
 * Resolución adaptable (H11). La densidad de píxeles (dpr) es lo que más pesa en
 * la GPU: con dpr 2 se dibujan cuatro veces más píxeles que con 1. Se empieza en
 * `startDpr` (o la del dispositivo, si es menor) y PerformanceMonitor la sube o
 * baja en pasos de `step` según los fps medidos, entre `minDpr` y el mínimo de
 * `maxDpr` y la densidad del dispositivo. Tras `flipflops` cambios de sentido se
 * queda en `minDpr`, para no alternar sin fin.
 */
export const RENDER_QUALITY = {
  minDpr: 1,
  maxDpr: 2,
  startDpr: 1.5,
  step: 0.25,
  flipflops: 3,
}
