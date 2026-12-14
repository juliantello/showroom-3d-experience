"""
Video promocional de la TV de audio (hito S4c, paso 1: multimedia 3D).

Ejecutar desde proyecto/:
    npm run media:promo                       (render + edición + codificación)
    node blender/run.mjs promo_video.py -- --reuse-frames   (solo vuelve a editar y codificar)

1. Escena 3D (EEVEE): los 6 productos de la tienda, importados de sus GLB de
   public/models/, giran uno tras otro sobre un pedestal (2 s cada uno) con su
   nombre y un eslogan; luz de contorno y fondo del color de cada producto.
   Fotogramas PNG en blender/out/promo/frames/ (ignorados en git).
2. Pista de audio sintetizada por código (lib/audio_synth.py): pad en bucle
   perfecto + una campana al entrar cada producto.
3. Edición con el editor de video (VSE) de Blender: fotogramas + audio + una
   tira de color negro con fundidos entre productos.
4. Codificación (FFmpeg incluido en Blender):
   - public/media/promo.webm  (VP9 + Opus): Chrome, Edge, Firefox.
   - public/media/promo.mp4   (H.264 + AAC): respaldo para Safari.
   - public/media/promo-poster.webp: primer plano, se ve hasta que arranca el video.
   Revisión: blender/renders/promo_fotogramas.png (un fotograma por producto).

El bucle no tiene saltos: el fundido del último fotograma coincide con el del
primero y el pad es periódico en 12 s.
"""

import glob
import math
import os
import shutil
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import audio_synth as A  # noqa: E402
import pipeline as P  # noqa: E402

PROJECT = os.path.dirname(HERE)
MODELS = os.path.join(PROJECT, 'public', 'models')
MEDIA = os.path.join(PROJECT, 'public', 'media')
WORK = os.path.join(HERE, 'out', 'promo')
FRAMES = os.path.join(WORK, 'frames')
RENDERS = os.path.join(HERE, 'renders')
REUSE_FRAMES = '--reuse-frames' in P.script_args()

FPS = 30
SEGMENT = 60                       # fotogramas por producto (2 s)
RESOLUTION = (960, 540)
MAX_BYTES = 3 * 1024 * 1024        # presupuesto por archivo de video
VIDEO_KBPS = 900

# Orden del video (empieza por los audífonos: es la TV de la zona de audio).
# colors = [oscuro, acento], como los anuncios y los letreros de la web.
SEGMENTS = [
    dict(id='headphones', name='Audífonos', tagline='Sonido sin distracciones', colors=('#4a0d14', '#e0573d')),
    dict(id='laptop', name='Computador\nportátil', tagline='Potencia que te acompaña', colors=('#0b2a5c', '#1e8fd9')),
    dict(id='phone', name='Teléfono\ninteligente', tagline='Todo tu mundo en la mano', colors=('#2a1466', '#7b3fe4')),
    dict(id='tablet', name='Tablet', tagline='Crea donde quieras', colors=('#06343a', '#14b8a6')),
    dict(id='camera', name='Cámara\nfotográfica', tagline='Cada detalle, nítido', colors=('#3d2a06', '#e0a33d')),
    dict(id='smartwatch', name='Reloj\ninteligente', tagline='Tu ritmo, en tu muñeca', colors=('#0d3a24', '#3ddc84')),
]
TOTAL = SEGMENT * len(SEGMENTS)
DURATION = TOTAL / FPS

PRODUCT_RADIUS = 0.31             # esfera envolvente de cada producto tras normalizarlo
CAMERA = dict(location=(-0.42, -2.4, 0.55), target=(-0.42, 0.0, 0.32), lens=50)
TEXT_LEFT = -1.08
TEXT_PLANE_Y = -0.2


def log(message):
    print(f'[promo] {message}', flush=True)


def seg_start(index):
    return index * SEGMENT + 1


def fcurves_of(id_data):
    """Curvas de animación de un dato (API clásica o acciones por capas de Blender 4.4+)."""
    animation = id_data.animation_data
    if not animation or not animation.action:
        return []
    action = animation.action
    if hasattr(action, 'layers') and action.layers:
        return [fc for layer in action.layers for strip in layer.strips
                for bag in strip.channelbags for fc in bag.fcurves]
    return list(action.fcurves)


def set_interpolation(id_data, kind, path_part):
    """
    Interpolación de las claves cuyo data_path contiene path_part: CONSTANT para
    visibilidad y colores (cortes secos entre tramos), LINEAR para el giro y los
    fundidos. (La preferencia de interpolación de claves nuevas no se aplica a
    keyframe_insert desde Python: hay que fijarla en las curvas.)
    """
    for curve in fcurves_of(id_data):
        if path_part in curve.data_path:
            for point in curve.keyframe_points:
                point.interpolation = kind


def hex_rgb(hex_color, gain=1.0):
    return tuple(c * gain for c in P.srgb_to_linear(hex_color))


# ---------------------------------------------------------------------------
# Escena 3D
# ---------------------------------------------------------------------------

def import_product(segment):
    """Importa el GLB del producto y lo normaliza: centrado en XY, apoyado en z = 0, radio PRODUCT_RADIUS."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, f"{segment['id']}.glb"))
    imported = [obj for obj in bpy.data.objects if obj not in before]
    roots = [obj for obj in imported if obj.parent is None]
    low, high = P.world_bounds(roots)
    scale = PRODUCT_RADIUS / ((high - low).length / 2)
    center = (low + high) / 2

    turn = bpy.data.objects.new(f"Giro_{segment['id']}", None)
    fit = bpy.data.objects.new(f"Ajuste_{segment['id']}", None)
    bpy.context.scene.collection.objects.link(turn)
    bpy.context.scene.collection.objects.link(fit)
    fit.parent = turn
    fit.scale = (scale,) * 3
    fit.location = (-center.x * scale, -center.y * scale, -low.z * scale)
    for root in roots:
        root.parent = fit

    # Pantallas: en el GLB son oscuras (la web les pone su textura); aquí, degradado emisivo del producto.
    for obj in imported:
        for slot in getattr(obj, 'material_slots', []):
            if slot.material and slot.material.name.startswith('Screen'):
                slot.material = P.screen_material(f"Screen_{segment['id']}", segment['colors'], strength=1.2)
    return turn, imported


def text_block(body, size, top, material, weight='SemiBold'):
    """Texto plano alineado a la izquierda en TEXT_LEFT, con su borde superior en z = top, mirando a la cámara (-Y)."""
    bm = P.text_mesh(body, size, weight=weight, align_x='LEFT')
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    P.place(bm, (TEXT_LEFT - min(xs), top - max(ys), 0))
    P.place(bm, (0, TEXT_PLANE_Y, 0), (math.pi / 2, 0, 0))
    return P.make('Texto', bm, [material])


def build_texts(index, segment):
    accent = P.new_material(f'Acento_{index}', '#000000', emission=segment['colors'][1], emission_strength=3.0)
    white = P.new_material(f'Titulo_{index}', '#000000', emission='#f4f6fa', emission_strength=2.6)
    gray = P.new_material(f'Lema_{index}', '#000000', emission='#aeb6c4', emission_strength=1.8)
    objects = [text_block('SHOWROOM 3D', 0.034, 0.72, accent, weight='SemiBold')]
    title = text_block(segment['name'], 0.1, 0.65, white, weight='SemiBold')
    objects.append(title)
    bottom = min((title.matrix_world @ Vector(c)).z for c in title.bound_box)
    objects.append(text_block(segment['tagline'], 0.042, bottom - 0.05, gray, weight='Medium'))
    # Línea de acento bajo el lema.
    bar = P.rounded_box((0.16, 0.012, 0.004))
    P.place(bar, (TEXT_LEFT + 0.08, TEXT_PLANE_Y, bottom - 0.15), (math.pi / 2, 0, 0))
    objects.append(P.make('Barra', bar, [accent]))
    return objects


def keyframe_visibility(objects, index):
    """Visible solo durante su tramo."""
    start, end = seg_start(index), seg_start(index) + SEGMENT
    for obj in objects:
        for frame, hidden in ((1, index != 0), (start, False), (end, True)):
            if frame > TOTAL:
                continue
            obj.hide_render = hidden
            obj.keyframe_insert('hide_render', frame=frame)


def build_scene():
    scene = P.reset_scene()
    studio = P.build_studio(backdrop_color='#101216', scale=1.6)
    for obj in studio.objects:  # estudio en penumbra: el color lo ponen las luces de cada producto
        if obj.type == 'LIGHT':
            obj.data.energy *= 0.4
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples = 64
    scene.eevee.use_raytracing = False  # sin ruido: el grano encarece el video
    scene.render.fps = FPS
    scene.frame_start, scene.frame_end = 1, TOTAL
    scene.render.resolution_x, scene.render.resolution_y = RESOLUTION
    scene.render.resolution_percentage = 100
    world = scene.world.node_tree.nodes['Background']
    world.inputs['Color'].default_value = (0.012, 0.013, 0.016, 1)

    camera = scene.camera
    camera.location = CAMERA['location']
    camera.data.lens = CAMERA['lens']
    P._look_at(camera, CAMERA['target'])

    # Pedestal: disco oscuro brillante con canto de acero.
    disc = P.cylinder(0.42, 0.05, segments=96)
    P.place(disc, (0, 0, -0.025))
    P.make('Pedestal', disc, [P.new_material('Pedestal', '#0d0f13', metallic=0.3, roughness=0.18)])
    rim = P.cylinder(0.425, 0.012, segments=96)
    P.place(rim, (0, 0, -0.006))
    P.make('Canto', rim, [P.new_material('Canto', '#9aa3ad', metallic=1.0, roughness=0.25)])

    # Luces de color (cambian en cada tramo): contorno detrás del producto y bañador del fondo.
    def colored_light(name, location, target, energy, size):
        data = bpy.data.lights.new(name, 'AREA')
        data.energy, data.size = energy, size
        light = bpy.data.objects.new(name, data)
        light.location = location
        light.visible_camera = False
        scene.collection.objects.link(light)
        P._look_at(light, target)
        return data

    rim_light = colored_light('Contorno de color', (0.55, 0.9, 0.85), (0, 0, 0.2), 120, 0.8)
    wash = colored_light('Fondo de color', (0.0, 0.2, 0.15), (0.3, 3.0, 0.9), 160, 2.5)

    products = []
    for index, segment in enumerate(SEGMENTS):
        turn, imported = import_product(segment)
        texts = build_texts(index, segment)
        products.append(turn)

        keyframe_visibility([*imported, *texts], index)
        start = seg_start(index)
        for data in (rim_light, wash):
            data.color = hex_rgb(segment['colors'][1])
            data.keyframe_insert('color', frame=start)

        # Giro continuo de 90° durante el tramo y entrada con un leve crecimiento (Bézier).
        for frame, angle in ((start, -40), (start + SEGMENT - 1, 50)):
            turn.rotation_euler = (0, 0, math.radians(angle))
            turn.keyframe_insert('rotation_euler', index=2, frame=frame)
        for frame, scale in ((start, 0.9), (start + 12, 1.0)):
            turn.scale = (scale,) * 3
            turn.keyframe_insert('scale', frame=frame)
        set_interpolation(turn, 'LINEAR', 'rotation_euler')
        for obj in (*imported, *texts):
            set_interpolation(obj, 'CONSTANT', 'hide_render')
    for data in (rim_light, wash):
        set_interpolation(data, 'CONSTANT', 'color')
    log(f'Escena lista: {len(products)} productos')
    return scene


def render_frames(scene):
    if os.path.isdir(FRAMES):
        shutil.rmtree(FRAMES)
    os.makedirs(FRAMES)
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 15
    scene.render.filepath = os.path.join(FRAMES, 'f_####')
    log(f'Renderizando {TOTAL} fotogramas con EEVEE…')
    bpy.ops.render.render(animation=True, scene=scene.name)


def frame_files():
    files = sorted(glob.glob(os.path.join(FRAMES, 'f_*.png')))
    if len(files) != TOTAL:
        raise RuntimeError(f'Se esperaban {TOTAL} fotogramas en {FRAMES} y hay {len(files)}')
    return files


# ---------------------------------------------------------------------------
# Audio, edición y codificación
# ---------------------------------------------------------------------------

def build_audio():
    hits = [(seg_start(i) - 1) / FPS for i in range(len(SEGMENTS))]
    path = os.path.join(WORK, 'promo_audio.wav')
    A.write_wav(path, A.soundtrack(DURATION, hits))
    log(f'Audio: {DURATION:.0f} s, campanas en {hits}')
    return path


def strips_of(editor):
    return editor.strips if hasattr(editor, 'strips') else editor.sequences


def new_color_strip(strips, name, channel, start, length):
    try:
        return strips.new_effect(name, 'COLOR', channel, start, length=length)
    except TypeError:
        return strips.new_effect(name, 'COLOR', channel, start, frame_end=start + length)


def build_edit(files, audio):
    edit = bpy.data.scenes.new('Edicion')
    edit.render.fps = FPS
    edit.frame_start, edit.frame_end = 1, TOTAL
    edit.render.resolution_x, edit.render.resolution_y = RESOLUTION
    edit.render.resolution_percentage = 100
    edit.view_settings.view_transform = 'Standard'  # los PNG ya tienen el mapeo de tonos AgX
    editor = edit.sequence_editor_create()
    strips = strips_of(editor)

    images = strips.new_image('Fotogramas', files[0], 1, 1)
    for path in files[1:]:
        images.elements.append(os.path.basename(path))
    strips.new_sound('Audio', audio, 2, 1)

    # Fundidos a negro entre productos: 0,9 en el corte y 0 a los 7 fotogramas.
    fade = new_color_strip(strips, 'Fundidos', 3, 1, TOTAL)
    fade.color = (0, 0, 0)
    fade.blend_type = 'ALPHA_OVER'
    for index in range(len(SEGMENTS)):
        start = seg_start(index)
        for frame, alpha in ((start, 0.9), (start + 7, 0.0), (start + SEGMENT - 7, 0.0), (start + SEGMENT - 1, 0.9)):
            fade.blend_alpha = alpha
            fade.keyframe_insert('blend_alpha', frame=frame)
    set_interpolation(edit, 'LINEAR', 'blend_alpha')
    return edit


def encode(edit, container, video_codec, audio_codec, audio_kbps, target):
    render = edit.render
    render.image_settings.file_format = 'FFMPEG'
    ffmpeg = render.ffmpeg
    ffmpeg.format = container
    ffmpeg.codec = video_codec
    ffmpeg.constant_rate_factor = 'NONE'
    ffmpeg.ffmpeg_preset = 'GOOD'
    ffmpeg.video_bitrate = VIDEO_KBPS
    ffmpeg.minrate = 0
    ffmpeg.maxrate = int(VIDEO_KBPS * 1.6)
    ffmpeg.gopsize = FPS  # un fotograma clave por segundo: el bucle y la búsqueda son inmediatos
    ffmpeg.audio_codec = audio_codec
    ffmpeg.audio_bitrate = audio_kbps
    ffmpeg.audio_channels = 'MONO'
    ffmpeg.audio_mixrate = A.SAMPLE_RATE

    folder = os.path.join(WORK, f'encode_{container.lower()}')
    if os.path.isdir(folder):
        shutil.rmtree(folder)
    os.makedirs(folder)
    render.filepath = os.path.join(folder, 'promo_')
    bpy.ops.render.render(animation=True, scene=edit.name)
    produced = glob.glob(os.path.join(folder, '*'))
    if len(produced) != 1:
        raise RuntimeError(f'FFmpeg debía producir un archivo en {folder}: {produced}')
    os.makedirs(MEDIA, exist_ok=True)
    shutil.move(produced[0], target)
    size = os.path.getsize(target)
    log(f'{os.path.basename(target)}: {size / 1024:.0f} KB')
    if size > MAX_BYTES:
        raise RuntimeError(f'{target} pasa del presupuesto de {MAX_BYTES / 1024 / 1024:.0f} MB')


# ---------------------------------------------------------------------------
# Póster y hoja de revisión
# ---------------------------------------------------------------------------

def load_pixels(path, size=None):
    image = bpy.data.images.load(path, check_existing=False)
    if size:
        image.scale(*size)
    w, h = image.size
    pixels = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(h, w, 4)


def save_pixels(pixels, path, file_format='PNG', quality=90):
    h, w = pixels.shape[:2]
    image = bpy.data.images.new('Salida', w, h)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = path
    image.file_format = file_format
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(filepath=path, quality=quality)
    bpy.data.images.remove(image)


def export_stills(files):
    # Póster: mitad del primer tramo (sin fundido).
    poster = os.path.join(MEDIA, 'promo-poster.webp')
    save_pixels(load_pixels(files[SEGMENT // 2]), poster, 'WEBP', quality=80)
    log(f'Póster: {os.path.getsize(poster) / 1024:.0f} KB')

    # Hoja de revisión: un fotograma por producto en 3 × 2.
    cell = (RESOLUTION[0] // 2, RESOLUTION[1] // 2)
    sheet = np.zeros((cell[1] * 2, cell[0] * 3, 4), dtype=np.float32)
    for index in range(len(SEGMENTS)):
        tile = load_pixels(files[index * SEGMENT + SEGMENT // 2], cell)
        row, col = divmod(index, 3)
        y0 = (1 - row) * cell[1]  # las filas de Blender van de abajo arriba
        sheet[y0:y0 + cell[1], col * cell[0]:(col + 1) * cell[0]] = tile
    save_pixels(sheet, os.path.join(RENDERS, 'promo_fotogramas.png'))


# ---------------------------------------------------------------------------

def preview(scene):
    """--preview: solo un fotograma por producto en la hoja de revisión (para ajustar el encuadre)."""
    paths = []
    for index in range(len(SEGMENTS)):
        scene.frame_set(seg_start(index) + SEGMENT // 2 - 1)
        wash = bpy.data.lights['Fondo de color']
        log(f"Tramo {index} ({SEGMENTS[index]['id']}): luz {tuple(round(c, 3) for c in wash.color)}, "
            f"energía {wash.energy:.0f}")
        scene.render.image_settings.file_format = 'PNG'
        scene.render.filepath = os.path.join(WORK, f'preview_{index}.png')
        bpy.ops.render.render(write_still=True)
        paths.append(scene.render.filepath)
    cell = (RESOLUTION[0] // 2, RESOLUTION[1] // 2)
    sheet = np.zeros((cell[1] * 2, cell[0] * 3, 4), dtype=np.float32)
    for index, path in enumerate(paths):
        row, col = divmod(index, 3)
        y0 = (1 - row) * cell[1]
        sheet[y0:y0 + cell[1], col * cell[0]:(col + 1) * cell[0]] = load_pixels(path, cell)
    save_pixels(sheet, os.path.join(RENDERS, 'promo_fotogramas.png'))
    log('Vista previa en renders/promo_fotogramas.png')


os.makedirs(WORK, exist_ok=True)
scene = build_scene()
if '--preview' in P.script_args():
    preview(scene)
    raise SystemExit(0)
if not REUSE_FRAMES:
    render_frames(scene)
files = frame_files()
audio = build_audio()
edit = build_edit(files, audio)
encode(edit, 'WEBM', 'WEBM', 'OPUS', 96, os.path.join(MEDIA, 'promo.webm'))
encode(edit, 'MPEG4', 'H264', 'AAC', 128, os.path.join(MEDIA, 'promo.mp4'))
export_stills(files)
# Sin .blend: con los 6 productos importados pesaría ~13 MB; se regenera con este script y los GLB.
log('Listo')
