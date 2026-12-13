"""
Catálogo de productos pequeños y empaques para las vitrinas (hito M4).

Marcas ficticias: Nubra (teléfonos y relojes), Vexo (audio), Kairo (gaming)
y Orbik (accesorios). Cada constructor devuelve un objeto con el origen en el
centro de su base y el frente hacia -Y (en la web, +Z).

Técnicas:
- Modelado por subdivisión (mando): contorno extruido con bucles de soporte
  (inset) y el modificador Subdivision Surface aplicado.
- Superficies de revolución, cajas biseladas y medio elipsoide (mouse).
- Empaques con mapa UV hecho a mano a partir del troquel (la caja desplegada):
  cada cara apunta a su región de un atlas común con el arte de todas las cajas.
- El arte se compone en Blender (texto 3D, fondos, código de barras y una foto
  del producto renderizada antes) y se renderiza en ortográfica a una textura.
"""

import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix

import pipeline as P

ART_UV = 'Art'

# ---------------------------------------------------------------------------
# Materiales compartidos (pocos: en el M4 cada vitrina se une por material)
# ---------------------------------------------------------------------------

MAT = {}


def materials():
    if MAT:
        return MAT
    specs = {
        'GlossWhite': dict(color='#efefec', roughness=0.25),
        'BlackPlastic': dict(color='#1c1d21', roughness=0.42),
        'MatteGray': dict(color='#5b616b', roughness=0.55),
        'Aluminum': dict(color='#b4b9c1', metallic=1.0, roughness=0.3),
        'Fabric': dict(color='#3b3e45', roughness=0.9),
        'FabricCoral': dict(color='#d65a40', roughness=0.9),
        'Rubber': dict(color='#26282c', roughness=0.8),
        'Chrome': dict(color='#dfe3e8', metallic=1.0, roughness=0.12),
        'AccentAmber': dict(color='#f2a900', roughness=0.4),
        'Led': dict(color='#ffffff', emission='#fff4e2', emission_strength=5.0),
        'LedTeal': dict(color='#19c3a0', emission='#19c3a0', emission_strength=5.0),
    }
    for name, spec in specs.items():
        MAT[name] = P.new_material(name, **spec)
    P.add_surface_detail(MAT['BlackPlastic'], 'grain', roughness_range=(0.36, 0.5))
    P.add_surface_detail(MAT['Aluminum'], 'brushed')
    P.add_surface_detail(MAT['Fabric'], 'fabric')
    P.add_surface_detail(MAT['FabricCoral'], 'fabric')
    return MAT


def assemble(name, pieces, location=(0, 0, 0)):
    """
    Une piezas en un objeto. pieces: (bmesh, material) o (bmesh, [materiales])
    cuando las caras ya traen índices locales a esa lista.
    """
    names = []
    for _, mats in pieces:
        for mat in ([mats] if isinstance(mats, str) else mats):
            if mat not in names:
                names.append(mat)
    for bm, mats in pieces:
        local = [mats] if isinstance(mats, str) else mats
        for face in bm.faces:
            face.material_index = names.index(local[face.material_index if len(local) > 1 else 0])
    obj = P.make(name, P.merge(*[bm for bm, _ in pieces]), [MAT[n] for n in names])
    obj.location = location
    return obj


def box(size, center, radius=0.0, bevel=0.0, segments=3):
    bm = P.rounded_box(size, corner_radius=radius, top_bevel=bevel, bottom_bevel=bevel,
                       corner_segments=segments, edge_segments=2)
    return P.place(bm, center)


def subdivided(bm, levels=2):
    """Aplica Subdivision Surface a una malla de control (cage) y devuelve el bmesh suavizado."""
    obj = P.to_object('_subdiv', bm)
    mod = obj.modifiers.new('Subdivision', 'SUBSURF')
    mod.levels = mod.render_levels = levels
    P.apply_modifiers(obj)
    out = bmesh.new()
    out.from_mesh(obj.data)
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return out


def drop_to_floor(bm):
    z0 = min(v.co.z for v in bm.verts)
    return P.place(bm, (0, 0, -z0))


# ---------------------------------------------------------------------------
# Productos sueltos
# ---------------------------------------------------------------------------

def earbuds_case(name='EarbudsCase'):
    """Vexo Buds: estuche de carga abierto (tapa con bisagra) y un audífono fuera."""
    W, D, H, LID = 0.062, 0.025, 0.034, 0.014
    pieces = []
    base = P.rounded_box((W, D, H), corner_radius=D / 2 - 0.0005, bottom_bevel=0.006, corner_segments=8,
                         edge_segments=3)
    pieces.append((P.place(base, (0, 0, H / 2)), 'GlossWhite'))
    lid = P.rounded_box((W, D, LID), corner_radius=D / 2 - 0.0005, top_bevel=0.006, corner_segments=8,
                        edge_segments=3)
    hinge = Matrix.Translation((0, D / 2, H)) @ Matrix.Rotation(math.radians(-105), 4, 'X') \
        @ Matrix.Translation((0, -D / 2, LID / 2))
    pieces.append((P.transform(lid, hinge), 'GlossWhite'))
    pieces.append((box((0.012, 0.004, 0.004), (0, D / 2 + 0.0005, H)), 'Chrome'))
    for x in (-0.015, 0.015):  # audífonos asomando en sus cavidades
        pieces.append((P.place(P.ellipsoid((0.0095, 0.0095, 0.007), 24, 12), (x, 0, H)), 'GlossWhite'))
    pieces.append((P.place(P.cylinder(0.0012, 0.001, 12), (0, -D / 2, 0.012), (math.pi / 2, 0, 0)), 'Led'))
    # Audífono suelto delante del estuche: cabeza + varilla.
    pieces.append((P.place(P.ellipsoid((0.0095, 0.0095, 0.0085), 24, 12), (0.05, -0.02, 0.0085)), 'GlossWhite'))
    stem = P.place(P.cylinder(0.0035, 0.03, 16), (0.065, -0.03, 0.0035), (0, math.pi / 2, math.radians(-35)))
    pieces.append((stem, 'GlossWhite'))
    return assemble(name, pieces)


def smart_speaker(name='SmartSpeaker'):
    """Vexo Home: parlante inteligente cilíndrico de tela con anillo de luz."""
    R, H = 0.05, 0.142
    FABRIC, TOP = 0, 1
    body = P.lathe(P.fillet([(0, 0), (R - 0.004, 0), (R, 0.012), (R, H - 0.012), (R - 0.006, H), (0, H)], 0.006),
                   segments=64)
    P.assign_by_normal(body, lambda n, c: FABRIC if 0.011 < c.z < H - 0.011 else TOP)
    ring = P.lathe([(0.03 + 0.002 * math.cos(a), H + 0.0004 + 0.0012 * math.sin(a))
                    for a in [i / 12 * 2 * math.pi for i in range(12)]], segments=48, closed_profile=True)
    return assemble(name, [(body, ['Fabric', 'BlackPlastic']), (ring, 'Led')])


def portable_speaker(name='PortableSpeaker'):
    """Vexo Go: parlante portátil cilíndrico (tela coral, tapas de goma, botonera)."""
    R, L = 0.034, 0.18
    FABRIC, CAP = 0, 1
    body = P.lathe(P.fillet([(0, 0), (R - 0.004, 0), (R, 0.006), (R, L - 0.006), (R - 0.004, L), (0, L)], 0.004),
                   segments=48)
    P.assign_by_normal(body, lambda n, c: CAP if c.z < 0.016 or c.z > L - 0.016 else FABRIC)
    body = P.place(body, (-L / 2, 0, R), (0, math.pi / 2, 0))
    pieces = [(body, ['FabricCoral', 'Rubber'])]
    pieces.append((box((0.07, 0.014, 0.004), (0, 0, 2 * R - 0.0005), radius=0.006), 'Rubber'))
    for x in (-0.022, 0, 0.022):
        pieces.append((P.place(P.cylinder(0.004, 0.002, 16), (x, 0, 2 * R + 0.0022)), 'BlackPlastic'))
    for x in (-0.06, 0.06):  # patas para que no ruede
        pieces.append((box((0.02, 0.03, 0.004), (x, 0, 0.002), radius=0.004), 'Rubber'))
    return assemble(name, pieces)


def power_bank(name='PowerBank'):
    """Orbik Charge: batería portátil plana con franja de acento y LED de carga."""
    W, D, H = 0.072, 0.145, 0.016
    pieces = [(box((W, D, H), (0, 0, H / 2), radius=0.01, bevel=0.004, segments=6), 'MatteGray')]
    pieces.append((box((W + 0.0006, 0.008, H - 0.003), (0, D / 2 - 0.03, H / 2), radius=0.01), 'AccentAmber'))
    for k in range(4):
        pieces.append((P.place(P.cylinder(0.0012, 0.001, 10), (-0.009 + k * 0.006, -D / 2 + 0.012, H)), 'Led'))
    return assemble(name, pieces)


def console(name='Console'):
    """Kairo Neo: consola de sobremesa de dos tonos con rejillas y luz de encendido."""
    W, D = 0.26, 0.2
    pieces = [
        (box((W, D, 0.022), (0, 0, 0.011), radius=0.014, bevel=0.003), 'GlossWhite'),
        (box((W - 0.008, D - 0.008, 0.01), (0, 0, 0.027), radius=0.01), 'BlackPlastic'),
        (box((W, D, 0.018), (0, 0, 0.041), radius=0.014, bevel=0.006), 'GlossWhite'),
    ]
    for k in range(6):  # rejillas de ventilación en la parte trasera
        pieces.append((box((0.11, 0.003, 0.0012), (0.04, 0.02 + k * 0.012, 0.0502), radius=0.0014), 'BlackPlastic'))
    pieces.append((box((0.07, 0.002, 0.003), (-0.06, -D / 2 + 0.003, 0.027)), 'LedTeal'))
    pieces.append((box((0.012, 0.002, 0.006), (0.09, -D / 2 + 0.003, 0.027), radius=0.002), 'Chrome'))
    return assemble(name, pieces)


CONTROLLER_OUTLINE = [(0.0, 0.036), (0.035, 0.04), (0.058, 0.034), (0.072, 0.016), (0.078, -0.012),
                      (0.074, -0.045), (0.062, -0.064), (0.048, -0.062), (0.038, -0.04), (0.022, -0.03),
                      (0.0, -0.03)]


def controller(name='Controller', shell='BlackPlastic', detail='MatteGray'):
    """
    Mando Kairo: contorno en planta extruido, con bucles de soporte (inset) y
    Subdivision Surface. Encima, palancas (torno), botones y cruceta.
    """
    outline = CONTROLLER_OUTLINE + [(-x, y) for x, y in reversed(CONTROLLER_OUTLINE[1:-1])]
    cage = bmesh.new()
    face = cage.faces.new([cage.verts.new((x, y, 0.0)) for x, y in outline])
    # Tres tramos de extrusión: los bucles cerca de las tapas son los de soporte
    # (mantienen el contorno firme al subdividir sin aplastar el canto).
    for step in (0.004, 0.024, 0.004):
        extruded = bmesh.ops.extrude_face_region(cage, geom=[face])
        top = [g for g in extruded['geom'] if isinstance(g, bmesh.types.BMVert)]
        bmesh.ops.translate(cage, verts=top, vec=(0, 0, step))
        face = next(g for g in extruded['geom'] if isinstance(g, bmesh.types.BMFace))
    bmesh.ops.recalc_face_normals(cage, faces=cage.faces)
    body = drop_to_floor(subdivided(cage, levels=2))
    top_z = max(v.co.z for v in body.verts)

    pieces = [(body, shell)]
    stick = P.fillet([(0, 0), (0.008, 0), (0.008, 0.006), (0.0105, 0.008), (0.0105, 0.011), (0, 0.0115)], 0.0015)
    for x, y in ((-0.032, 0.01), (0.018, -0.01)):
        pieces.append((P.place(P.lathe(stick, segments=24), (x, y, top_z - 0.006)), detail))
    for dx, dy in ((0, 0.009), (0, -0.009), (0.009, 0), (-0.009, 0)):  # botones de acción
        pieces.append((P.place(P.cylinder(0.0042, 0.006, 16), (0.045 + dx, 0.008 + dy, top_z - 0.002)), detail))
    for size in ((0.022, 0.007, 0.006), (0.007, 0.022, 0.006)):  # cruceta
        pieces.append((box(size, (-0.016, -0.008, top_z - 0.003)), detail))
    pieces.append((P.place(P.cylinder(0.003, 0.004, 12), (0, 0.012, top_z - 0.001)), 'LedTeal'))
    return assemble(name, pieces)


def mouse(name='Mouse'):
    """Orbik Glide: medio elipsoide afinado hacia delante, con rueda."""
    bm = P.ellipsoid((0.032, 0.058, 0.036), 32, 16)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-6], context='VERTS')
    boundary = [e for e in bm.edges if e.is_boundary]
    bmesh.ops.holes_fill(bm, edges=boundary, sides=0)
    for v in bm.verts:
        front = max(0.0, -v.co.y / 0.058)
        v.co.x *= 1 - 0.18 * front
    pieces = [(bm, 'GlossWhite')]
    wheel = P.place(P.cylinder(0.0065, 0.007, 24), (0, -0.026, 0.0295), (0, math.pi / 2, 0))
    pieces.append((wheel, 'BlackPlastic'))
    return assemble(name, pieces)


KEY_ROWS = [[1] * 14 + [2], [1.5] + [1] * 13 + [1.5], [1.75] + [1] * 12 + [2.25],
            [2.25] + [1] * 11 + [1.75, 1], [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1]]


def keyboard(name='Keyboard'):
    """Orbik Keys: teclado compacto de aluminio con teclas oscuras y Esc de acento."""
    PITCH, KEY_H = 0.019, 0.008
    W, D = 16 * PITCH + 0.012, 5 * PITCH + 0.012
    pieces = [(box((W, D, 0.018), (0, 0, 0.009), radius=0.006, bevel=0.002), 'Aluminum')]
    for row, widths in enumerate(KEY_ROWS):
        x = -8 * PITCH
        y = 2 * PITCH - row * PITCH
        for col, units in enumerate(widths):
            key = P.rounded_box((units * PITCH - 0.003, PITCH - 0.003, KEY_H), corner_radius=0.0015,
                                top_bevel=0.001, corner_segments=2, edge_segments=1)
            P.taper_top(key, 0.92 if units == 1 else 0.97, 0.9)
            material = 'AccentAmber' if (row, col) == (0, 0) else 'BlackPlastic'
            pieces.append((P.place(key, (x + units * PITCH / 2, y, 0.018 + KEY_H / 2 - 0.002)), material))
            x += units * PITCH
    return assemble(name, pieces)


# ---------------------------------------------------------------------------
# Sujetos de las fotos de las cajas (solo para el arte, no van a la web)
# ---------------------------------------------------------------------------

def photo_phone(screen_colors, frame_color):
    frame = P.new_material('PhotoFrame', frame_color, metallic=1.0, roughness=0.3)
    glass = P.new_material('PhotoGlass', '#050607', roughness=0.05)
    body = P.rounded_box((0.075, 0.155, 0.008), corner_radius=0.011, top_bevel=0.0015, bottom_bevel=0.0015,
                         corner_segments=8, edge_segments=2)
    P.assign_by_normal(body, lambda n, c: 1 if n.z > 0.99 else 0)
    stand = Matrix.Translation((0, 0, 0.0775)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    phone = P.make('PhotoPhone', P.transform(body, stand), [frame, glass])
    screen = P.panel(P.rounded_rect(0.069, 0.149, 0.009, 4))
    screen = P.make('PhotoScreen', P.transform(P.place(screen, (0, 0, 0.0043)), stand),
                    [P.screen_material('PhotoScreenMat', screen_colors, strength=2.0)])
    return [phone, screen]


def photo_watch():
    case = P.new_material('PhotoCase', '#c9ced6', metallic=1.0, roughness=0.25)
    strap = P.new_material('PhotoStrap', '#7b3fe4', roughness=0.7)
    parts = [P.set_material(P.rounded_box((0.04, 0.048, 0.012), corner_radius=0.009, top_bevel=0.003,
                                          bottom_bevel=0.002, corner_segments=8, edge_segments=2), 0)]
    for side in (-1, 1):
        parts.append(P.set_material(P.place(P.rounded_box((0.024, 0.05, 0.004), corner_radius=0.004),
                                            (0, side * 0.048, -0.002)), 1))
    stand = Matrix.Translation((0, 0, 0.075)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    watch = P.make('PhotoWatch', P.transform(P.merge(*parts), stand), [case, strap])
    screen = P.panel(P.rounded_rect(0.033, 0.041, 0.007, 4))
    screen = P.make('PhotoWatchScreen', P.transform(P.place(screen, (0, 0, 0.0062)), stand),
                    [P.screen_material('PhotoWatchScreenMat', ('#2a1466', '#9b6cff'), strength=2.0)])
    return [watch, screen]


def photo_headphones(models_dir):
    """Los audífonos del M2 (public/models/headphones.glb), sin su soporte."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(models_dir, 'headphones.glb'))
    imported = [obj for obj in bpy.data.objects if obj not in before]
    for obj in [o for o in imported if o.name.startswith('Stand')]:
        imported.remove(obj)
        bpy.data.objects.remove(obj, do_unlink=True)
    return imported


# ---------------------------------------------------------------------------
# Empaques: troquel, atlas de arte y cajas
# ---------------------------------------------------------------------------

BOXES = [
    dict(key='nubra_one', brand='NUBRA', model='One', tagline='Simple. Rápido. Tuyo.', size=(0.085, 0.17, 0.045),
         bg='#f3f3f6', fg='#2a1466', accent='#7b3fe4', photo='phone_one'),
    dict(key='nubra_lite', brand='NUBRA', model='Lite', tagline='Ligero de verdad.', size=(0.085, 0.17, 0.045),
         bg='#cfe8ff', fg='#0d3b66', accent='#3a86ff', photo='phone_lite'),
    dict(key='nubra_pro', brand='NUBRA', model='Pro', tagline='Lo mejor de Nubra.', size=(0.085, 0.17, 0.045),
         bg='#111116', fg='#e2c58c', accent='#e2c58c', photo='phone_pro'),
    dict(key='nubra_watch', brand='NUBRA', model='Watch', tagline='Tu día, en tu muñeca.', size=(0.11, 0.11, 0.1),
         bg='#2a1466', fg='#ffffff', accent='#9b6cff', photo='watch'),
    dict(key='vexo_buds', brand='VEXO', model='Buds', tagline='Sonido que se queda contigo.',
         size=(0.1, 0.12, 0.05), bg='#f1d9cf', fg='#1a1a1f', accent='#e0573d', photo='buds'),
    dict(key='vexo_studio', brand='VEXO', model='Studio', tagline='Cancelación activa de ruido.',
         size=(0.21, 0.24, 0.09), bg='#18181c', fg='#ffffff', accent='#e0573d', photo='headphones'),
    dict(key='kairo_neo', brand='KAIRO', model='Neo', tagline='La nueva generación del juego.',
         size=(0.36, 0.3, 0.11), bg='#0b0d12', fg='#ffffff', accent='#19c3a0', photo='console'),
]

# Etiquetas con el nombre (sin precio) frente a cada grupo de productos: tarjetas
# de 8 × 2,8 cm que usan el mismo atlas y el mismo troquel que las cajas.
TAG_SIZE = (0.08, 0.028, 0.003)
_TAG_ACCENTS = {'nubra': '#7b3fe4', 'vexo': '#e0573d', 'kairo': '#19c3a0', 'orbik': '#f2a900'}
TAGS = [dict(key=f'tag_{key}', text=text, size=TAG_SIZE, kind='tag', accent=_TAG_ACCENTS[key.split('_')[0]])
        for key, text in (('nubra_one', 'Nubra One'), ('nubra_lite', 'Nubra Lite'), ('nubra_pro', 'Nubra Pro'),
                          ('nubra_watch', 'Nubra Watch'), ('orbik_charge', 'Orbik Charge'),
                          ('vexo_home', 'Vexo Home'), ('vexo_buds', 'Vexo Buds'), ('vexo_go', 'Vexo Go'),
                          ('vexo_studio', 'Vexo Studio'), ('kairo_neo', 'Kairo Neo'),
                          ('kairo_pad', 'Mando Kairo'), ('orbik_keys', 'Orbik Keys'),
                          ('orbik_glide', 'Orbik Glide'))]


def reset_caches():
    """Tras P.reset_scene() los materiales y fuentes guardados ya no existen."""
    MAT.clear()
    _FONTS.clear()


PHOTO_SUBJECTS = {
    'phone_one': lambda ctx: photo_phone(('#2a1466', '#9b6cff'), '#c9ced6'),
    'phone_lite': lambda ctx: photo_phone(('#0d3b66', '#3a86ff'), '#8fc3f0'),
    'phone_pro': lambda ctx: photo_phone(('#1a1206', '#e2c58c'), '#3b3a38'),
    'watch': lambda ctx: photo_watch(),
    'buds': lambda ctx: [earbuds_case('PhotoBuds')],
    'headphones': lambda ctx: photo_headphones(ctx['models_dir']),
    'console': lambda ctx: [console('PhotoConsole')],
}

PHOTO_DIRECTIONS = {'buds': (-0.35, -1.0, 0.55), 'console': (-0.3, -1.0, 0.6), 'headphones': (-0.35, -1.0, 0.2)}


def dieline_size(size):
    """Troquel: [costado izq | frente | costado der | dorso] con la tapa y el fondo sobre y bajo el frente."""
    w, h, d = size
    return 2 * (w + d), h + 2 * d


def photograph(ctx, photo_dir, resolution=512):
    """Renderiza cada sujeto de foto con fondo transparente (se usan en el arte de las cajas)."""
    os.makedirs(photo_dir, exist_ok=True)
    backdrop = bpy.data.objects.get('Ciclorama')
    backdrop.hide_render = True
    visible = [obj for obj in bpy.data.objects if obj.type in {'MESH', 'CURVE', 'FONT'} and not obj.hide_render]
    for obj in visible:
        obj.hide_render = True
    paths = {}
    for key, make in PHOTO_SUBJECTS.items():
        subject = make(ctx)
        framing = P.framed_shot(subject, PHOTO_DIRECTIONS.get(key, (0, -1.0, 0.12)), lens=85,
                                resolution=(resolution, resolution), margin=0.95)
        paths[key] = os.path.join(photo_dir, f'{key}.png')
        P.render_shot(paths[key], transparent=True, samples=64, **framing)
        for obj in subject:
            bpy.data.objects.remove(obj, do_unlink=True)
    for obj in visible:
        obj.hide_render = False
    backdrop.hide_render = False
    return paths


def pack_dielines(boxes, margin=0.012):
    """Empaqueta los troqueles en filas dentro del cuadrado más pequeño posible: {key: (x, y)}, lado."""
    sizes = {b['key']: dieline_size(b['size']) for b in boxes}
    order = sorted(boxes, key=lambda b: -sizes[b['key']][1])
    side = max(u for u, _ in sizes.values()) + 2 * margin
    while True:
        x = y = margin
        row_h = 0.0
        layout = {}
        for b in order:
            u, v = sizes[b['key']]
            if x + u + margin > side:
                x, y = margin, y + row_h + margin
                row_h = 0.0
            layout[b['key']] = (x, y)
            x += u + margin
            row_h = max(row_h, v)
        if y + row_h + margin <= side:
            return layout, side
        side += 0.02


_FONTS = {}


def _font(bold):
    key = 'bold' if bold else 'regular'
    if key not in _FONTS:
        path = os.path.join(os.environ.get('WINDIR', 'C:/Windows'), 'Fonts', 'segoeuib.ttf' if bold else 'segoeui.ttf')
        _FONTS[key] = bpy.data.fonts.load(path, check_existing=True) if os.path.exists(path) else None
    return _FONTS[key]


class ArtScene:
    """Escena 2D en ortográfica: el plano XY (en metros de troquel) es el atlas."""

    def __init__(self, side):
        self.side = side
        self.scene = bpy.data.scenes.new('Arte')
        self.coll = self.scene.collection
        self.flats = {}
        self.z = 0.0
        scene = self.scene
        scene.render.engine = 'CYCLES'
        scene.cycles.device = bpy.context.scene.cycles.device
        scene.cycles.samples = 16
        scene.view_settings.view_transform = 'Standard'  # colores exactos (sin AgX)
        scene.world = bpy.data.worlds.new('ArteMundo')
        camera = bpy.data.objects.new('ArteCámara', bpy.data.cameras.new('ArteCámara'))
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = side
        camera.location = (side / 2, side / 2, 5.0)
        self.coll.objects.link(camera)
        scene.camera = camera

    def _next_z(self):
        self.z += 0.0005
        return self.z

    def flat(self, color):
        """Material plano (emisión) con el color exacto."""
        if color not in self.flats:
            mat = bpy.data.materials.new(f'Arte{color}')
            mat.use_nodes = True
            nodes, links = mat.node_tree.nodes, mat.node_tree.links
            nodes.clear()
            out = nodes.new('ShaderNodeOutputMaterial')
            emit = nodes.new('ShaderNodeEmission')
            emit.inputs['Color'].default_value = (*P.srgb_to_linear(color), 1)
            links.new(emit.outputs['Emission'], out.inputs['Surface'])
            self.flats[color] = mat
        return self.flats[color]

    def rect(self, x, y, w, h, color):
        bm = P.place(P.panel([(0, 0), (w, 0), (w, h), (0, h)]), (x, y, self._next_z()))
        obj = P.to_object('ArteRect', bm, collection=self.coll)
        obj.data.materials.append(self.flat(color))
        return obj

    def text(self, body, cx, cy, size, color, max_width=None, bold=True, rotation=0.0):
        if max_width:
            size = min(size, max_width / (0.62 * max(len(body), 1)))
        curve = bpy.data.curves.new('ArteTexto', 'FONT')
        curve.body = body
        curve.size = size
        curve.align_x = 'CENTER'
        curve.align_y = 'CENTER'
        font = _font(bold)
        if font:
            curve.font = font
        obj = bpy.data.objects.new('ArteTexto', curve)
        obj.location = (cx, cy, self._next_z())
        obj.rotation_euler.z = rotation
        obj.data.materials.append(self.flat(color))
        self.coll.objects.link(obj)
        return obj

    def image(self, path, cx, cy, size):
        """Foto con transparencia en un cuadrado de lado `size` centrado en (cx, cy)."""
        image = bpy.data.images.load(path, check_existing=True)
        mat = bpy.data.materials.new('ArteFoto')
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        nodes.clear()
        out = nodes.new('ShaderNodeOutputMaterial')
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        emit = nodes.new('ShaderNodeEmission')
        clear = nodes.new('ShaderNodeBsdfTransparent')
        mix = nodes.new('ShaderNodeMixShader')
        links.new(tex.outputs['Color'], emit.inputs['Color'])
        links.new(tex.outputs['Alpha'], mix.inputs['Fac'])
        links.new(clear.outputs['BSDF'], mix.inputs[1])
        links.new(emit.outputs['Emission'], mix.inputs[2])
        links.new(mix.outputs['Shader'], out.inputs['Surface'])
        half = size / 2
        bm = P.place(P.panel([(-half, -half), (half, -half), (half, half), (-half, half)]), (cx, cy, self._next_z()))
        obj = P.to_object('ArteFoto', bm, collection=self.coll)
        obj.data.materials.append(mat)
        return obj

    def barcode(self, x, y, w, h, seed):
        self.rect(x, y, w, h, '#ffffff')
        rng = random.Random(seed)
        cursor = x + w * 0.08
        while cursor < x + w * 0.9:
            bar = w * rng.choice((0.012, 0.012, 0.024, 0.036))
            self.rect(cursor, y + h * 0.15, bar, h * 0.7, '#111111')
            cursor += bar + w * rng.choice((0.012, 0.024))

    def render(self, filepath, resolution=2048):
        scene = self.scene
        scene.render.resolution_x = scene.render.resolution_y = resolution
        scene.render.resolution_percentage = 100
        scene.render.film_transparent = False
        scene.render.image_settings.file_format = 'PNG'
        scene.render.image_settings.color_mode = 'RGB'
        scene.render.filepath = filepath
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        bpy.ops.render.render(write_still=True, scene=scene.name)
        return filepath


def draw_dieline(art, design, origin, photo):
    """Arte de una caja sobre su troquel: fondo, frente (marca, foto, modelo), costados, dorso y tapa."""
    w, h, d = design['size']
    ox, oy = origin
    U, V = dieline_size(design['size'])
    bg, fg, accent = design['bg'], design['fg'], design['accent']
    brand, model = design['brand'], design['model']
    art.rect(ox, oy, U, V, bg)

    # Frente
    fx, fy = ox + d, oy + d
    art.text(brand, fx + w / 2, fy + h * 0.89, w * 0.22, fg, max_width=w * 0.85)
    art.image(photo, fx + w / 2, fy + h * 0.5, min(w * 0.92, h * 0.62))
    art.text(model, fx + w / 2, fy + h * 0.15, w * 0.26, fg, max_width=w * 0.85)
    art.rect(fx + w * 0.3, fy + h * 0.065, w * 0.4, h * 0.012, accent)

    # Costados: marca y modelo en vertical
    art.text(f'{brand}  {model}'.upper(), ox + d / 2, fy + h / 2, d * 0.42, fg, max_width=h * 0.85,
             rotation=math.pi / 2)
    art.rect(ox + d * 0.2, fy + h * 0.06, d * 0.6, d * 0.06, accent)
    art.text(f'{brand}  {model}'.upper(), ox + d + w + d / 2, fy + h / 2, d * 0.42, fg, max_width=h * 0.85,
             rotation=math.pi / 2)  # también en el costado derecho: es el que se ve en las cajas acostadas

    # Dorso: marca, líneas de texto simuladas y código de barras
    bx = ox + 2 * d + w
    art.text(brand, bx + w / 2, fy + h * 0.88, w * 0.11, fg, max_width=w * 0.6)
    art.text(design['tagline'], bx + w / 2, fy + h * 0.76, w * 0.07, accent, max_width=w * 0.8, bold=False)
    lines = '#ffffff' if bg in ('#111116', '#18181c', '#0b0d12', '#2a1466') else '#9aa0a8'
    for k in range(5):
        art.rect(bx + w * 0.15, fy + h * (0.6 - k * 0.07), w * (0.7 - 0.08 * (k % 3)), h * 0.018, lines)
    art.barcode(bx + w * 0.55, fy + h * 0.06, w * 0.35, h * 0.14, design['key'])

    # Tapa: marca centrada
    art.text(brand, ox + d + w / 2, oy + d + h + d / 2, d * 0.32, fg, max_width=w * 0.7)


def draw_tag(art, design, origin):
    """Etiqueta: tarjeta blanca con el nombre y una franja del color de la marca."""
    w, h, d = design['size']
    ox, oy = origin
    U, V = dieline_size(design['size'])
    art.rect(ox, oy, U, V, '#ffffff')
    fx, fy = ox + d, oy + d
    art.rect(fx, fy, w, h * 0.16, design['accent'])
    art.text(design['text'], fx + w / 2, fy + h * 0.58, h * 0.42, '#1a1a1f', max_width=w * 0.9)


def build_art_atlas(photos, filepath, resolution=2048, tags=()):
    """Compone todos los troqueles (cajas y etiquetas) en un atlas cuadrado y lo renderiza."""
    designs = BOXES + list(tags)
    layout, side = pack_dielines(designs)
    art = ArtScene(side)
    art.rect(0, 0, side, side, '#7a7f87')
    for design in designs:
        if design.get('kind') == 'tag':
            draw_tag(art, design, layout[design['key']])
        else:
            draw_dieline(art, design, layout[design['key']], photos[design['photo']])
    art.render(filepath, resolution)
    image = bpy.data.images.load(filepath, check_existing=False)
    image.name = 'packaging_atlas'
    return image, layout, side


def packaging_material(image):
    if 'Packaging' in MAT:
        return MAT['Packaging']
    mat = P.new_material('Packaging', '#ffffff', roughness=0.38)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    uv = nodes.new('ShaderNodeUVMap')
    uv.uv_map = ART_UV
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    links.new(uv.outputs['UV'], tex.inputs['Vector'])
    links.new(tex.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    mat['packaging'] = True
    MAT['Packaging'] = mat
    return mat


def package_bmesh(design, origin, side):
    """
    Caja de pie (frente hacia -Y, base en z = 0) con UV a mano: cada cara toma
    su región del troquel en el atlas (origin = esquina del troquel, side = lado del atlas).
    """
    w, h, d = design['size']
    ox, oy = origin
    x0, x1, y0, y1, z0, z1 = -w / 2, w / 2, -d / 2, d / 2, 0.0, h
    faces = {  # esquinas en sentido antihorario vistas desde fuera, y (u, v) del troquel
        'front': ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
                  lambda x, y, z: (d + x + w / 2, d + z)),
        'right': ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)],
                  lambda x, y, z: (d + w + y + d / 2, d + z)),
        'back': ([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)],
                 lambda x, y, z: (2 * d + w + w / 2 - x, d + z)),
        'left': ([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)],
                 lambda x, y, z: (d / 2 - y, d + z)),
        'top': ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
                lambda x, y, z: (d + x + w / 2, d + h + y + d / 2)),  # el canto delantero toca el frente
        'bottom': ([(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)],
                   lambda x, y, z: (d + x + w / 2, d / 2 - y)),
    }
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new(ART_UV)
    for corners, uv in faces.values():
        face = bm.faces.new([bm.verts.new(c) for c in corners])
        for loop in face.loops:
            u, v = uv(*loop.vert.co)
            loop[layer].uv = ((ox + u) / side, (oy + v) / side)
    return bm


def package(design, layout, side, name=None):
    obj = P.make(name or f'Box_{design["key"]}', package_bmesh(design, layout[design['key']], side),
                 [MAT['Packaging']])
    return obj


def design(key):
    return next(b for b in BOXES + TAGS if b['key'] == key)


# Productos sueltos del catálogo (nombre, constructor)
ITEMS = [
    ('EarbudsCase', earbuds_case),
    ('SmartSpeaker', smart_speaker),
    ('PortableSpeaker', portable_speaker),
    ('PowerBank', power_bank),
    ('Console', console),
    ('ControllerBlack', lambda: controller('ControllerBlack', 'BlackPlastic', 'MatteGray')),
    ('ControllerWhite', lambda: controller('ControllerWhite', 'GlossWhite', 'BlackPlastic')),
    ('Mouse', mouse),
    ('Keyboard', keyboard),
]
