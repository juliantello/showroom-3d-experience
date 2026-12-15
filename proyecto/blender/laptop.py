"""
Computador portátil del Showroom 3D (hito M1: pipeline de modelado).

Ejecutar desde proyecto/:
    npm run model:laptop                 # modelo + bake + GLB + renders
    npm run model:laptop -- --no-render  # sin renders (más rápido)

Genera:
    public/models/laptop.glb        modelo para la web
    blender/out/laptop.blend        archivo fuente para abrir y retocar
    blender/out/textures/*.png      texturas horneadas (AO, rugosidad, normales)
    blender/renders/*.png           evidencias (renders y despliegue UV)

Medidas: se conservan las del portátil procedural de los Sprint 1-2
(0,90 × 0,60 m de base; el showroom usa productos a ~3× escala real),
con el origen en el centro de la base, apoyado en el exhibidor.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402


ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RENDER = '--no-render' not in ARGS
TEXTURE_SIZE = 2048

# ---------------------------------------------------------------------------
# Medidas (metros). Frente = -Y, bisagra atrás (+Y), Z hacia arriba.
# ---------------------------------------------------------------------------
WIDTH = 0.90
DEPTH = 0.60
FOOT_HEIGHT = 0.004          # las patas elevan la base
SHELL_HEIGHT = 0.032
Z_TOP = FOOT_HEIGHT + SHELL_HEIGHT  # cubierta del teclado
CORNER_RADIUS = 0.035

WELL = dict(width=0.762, depth=0.292, depth_z=0.0025, center_y=0.072)    # hueco del teclado
TOUCHPAD = dict(width=0.32, depth=0.19, depth_z=0.0012, center_y=-0.183)

LID_HEIGHT = 0.58
LID_THICKNESS = 0.014
LID_OPEN_ANGLE = -0.28       # inclinación hacia atrás (rad), igual que antes
HINGE = Vector((0.0, DEPTH / 2 - 0.006, Z_TOP - 0.004))  # eje de la bisagra
SCREEN = dict(width=0.83, height=0.519, bottom=0.045)    # 16:10, borde inferior más ancho

# Teclado: filas de atrás hacia delante, anchos en unidades de tecla (u).
# Cada fila suma 15 u. 'arrows' = flechas en "T invertida" de media altura.
KEY_ROWS = [
    ('fn', [1] * 15),
    ('full', [1] * 13 + [2]),
    ('full', [1.5] + [1] * 12 + [1.5]),
    ('full', [1.75] + [1] * 11 + [2.25]),
    ('full', [2.25] + [1] * 10 + [2.75]),
    ('bottom', [1, 1, 1, 1.25, 5.5, 1.25, 1, 'arrows']),
]
KEY_GAP = 0.0058
KEY_HEIGHT = 0.0042
FN_ROW_SCALE = 0.6

# Índices de material por objeto
BASE_MATS = ['Aluminium', 'Touchpad', 'Rubber', 'Hinge']
LID_MATS = ['Aluminium', 'Bezel', 'Lens']


def log(message):
    print(f'[laptop] {message}', flush=True)


# ---------------------------------------------------------------------------
# Materiales
# ---------------------------------------------------------------------------

def build_materials():
    mats = {
        'Aluminium': P.new_material('Aluminium', '#c3c8d0', metallic=1.0, roughness=0.3),
        'Touchpad': P.new_material('Touchpad', '#b9bec6', metallic=0.0, roughness=0.22),
        'Rubber': P.new_material('Rubber', '#1a1b1d', roughness=0.9),
        'Hinge': P.new_material('Hinge', '#3a3d42', metallic=1.0, roughness=0.35),
        'Keycap': P.new_material('Keycap', '#1d1f23', roughness=0.55),
        'Bezel': P.new_material('Bezel', '#060708', roughness=0.06),
        'Lens': P.new_material('Lens', '#10141f', roughness=0.05),
        # La web sustituye la textura de la pantalla (proceduralTextures.js);
        # aquí solo da un brillo azul para los renders.
        'Screen': P.screen_material('Screen', ('#0b2a5c', '#1e8fd9')),
    }
    P.add_brushed_detail(mats['Aluminium'])
    return mats


# ---------------------------------------------------------------------------
# Modelado
# ---------------------------------------------------------------------------

def build_base():
    """Carcasa inferior: bloque redondeado + cortes (teclado, touchpad, muesca, puertos)."""
    shell = P.rounded_box((WIDTH, DEPTH, SHELL_HEIGHT), corner_radius=CORNER_RADIUS,
                          top_bevel=0.0022, bottom_bevel=0.009, corner_segments=10, edge_segments=3)
    P.transform(shell, Matrix.Translation((0, 0, FOOT_HEIGHT + SHELL_HEIGHT / 2)))
    base = P.to_object('Base', shell)

    cut_h = 0.01
    well = P.rounded_box((WELL['width'], WELL['depth'], cut_h), corner_radius=0.007, corner_segments=4)
    P.transform(well, Matrix.Translation((0, WELL['center_y'], Z_TOP + cut_h / 2 - WELL['depth_z'])))

    pad = P.rounded_box((TOUCHPAD['width'] + 0.006, TOUCHPAD['depth'] + 0.006, cut_h),
                        corner_radius=0.013, corner_segments=6)
    P.transform(pad, Matrix.Translation((0, TOUCHPAD['center_y'], Z_TOP + cut_h / 2 - TOUCHPAD['depth_z'])))

    # Muesca frontal para abrir la tapa (elipsoide que "excava" el borde).
    notch = P.ellipsoid((0.055, 0.02, 0.009), 48, 24)
    P.transform(notch, Matrix.Translation((0, -DEPTH / 2 - 0.004, Z_TOP + 0.003)))

    # Puertos: dos USB-C a la izquierda, jack de audio a la derecha.
    ports = []
    port_z = FOOT_HEIGHT + 0.019
    for y in (0.05, 0.105):
        usb = P.rounded_box((0.0085, 0.026, 0.02), corner_radius=0.0041, corner_segments=6)
        P.transform(usb, Matrix.Translation((-WIDTH / 2, y, port_z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
        ports.append(usb)
    jack = P.cylinder(0.0042, 0.02, 24)
    P.transform(jack, Matrix.Translation((WIDTH / 2, 0.1, port_z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    ports.append(jack)

    P.boolean_cut(base, [well, pad, notch, *ports])

    # Placa de vidrio del touchpad, casi a ras de la cubierta.
    plate = P.rounded_box((TOUCHPAD['width'], TOUCHPAD['depth'], 0.0008), corner_radius=0.011,
                          top_bevel=0.0003, corner_segments=6, edge_segments=2, delete_bottom=True)
    P.transform(plate, Matrix.Translation((0, TOUCHPAD['center_y'], Z_TOP - 0.0004 - 0.0004)))
    P.set_material(plate, 1)

    # Patas de goma.
    feet = []
    for x in (-0.34, 0.34):
        for y in (-0.22, 0.22):
            foot = P.ellipsoid((0.045, 0.016, FOOT_HEIGHT + 0.0005), 24, 12)
            P.transform(foot, Matrix.Translation((x, y, FOOT_HEIGHT + 0.0005)))
            feet.append(P.set_material(foot, 2))

    # Barril de la bisagra (eje X).
    hinge = P.cylinder(0.0095, 0.62, 32)
    P.transform(hinge, Matrix.Translation(HINGE) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    P.set_material(hinge, 3)

    P.append_to_object(base, P.merge(plate, *feet, hinge))
    return base


def build_keyboard():
    """Teclas individuales con biseles, unidas en una sola malla."""
    inner_w = WELL['width'] - 0.016
    unit = inner_w / 15
    rows_u = FN_ROW_SCALE + (len(KEY_ROWS) - 1)
    top_y = WELL['center_y'] + rows_u * unit / 2   # borde trasero de las teclas
    z = Z_TOP - WELL['depth_z'] + 0.0002 + KEY_HEIGHT / 2
    keys = []

    def key(x0, y_top, width, depth):
        cap = P.rounded_box((width, depth, KEY_HEIGHT), corner_radius=min(0.0035, depth / 3),
                            top_bevel=0.0012, corner_segments=3, edge_segments=2, delete_bottom=True)
        P.transform(cap, Matrix.Translation((x0 + width / 2, y_top - depth / 2, z)))
        keys.append(cap)

    y = top_y
    for kind, widths in KEY_ROWS:
        row_h = unit * (FN_ROW_SCALE if kind == 'fn' else 1)
        x = -inner_w / 2
        depth = row_h - KEY_GAP
        for w in widths:
            if w == 'arrows':
                half = (depth - KEY_GAP / 2) / 2
                cell = unit - KEY_GAP
                # izquierda, arriba/abajo apiladas, derecha (media altura, abajo)
                key(x + KEY_GAP / 2, y - KEY_GAP / 2 - half - KEY_GAP / 2, cell, half)
                key(x + unit + KEY_GAP / 2, y - KEY_GAP / 2, cell, half)
                key(x + unit + KEY_GAP / 2, y - KEY_GAP / 2 - half - KEY_GAP / 2, cell, half)
                key(x + 2 * unit + KEY_GAP / 2, y - KEY_GAP / 2 - half - KEY_GAP / 2, cell, half)
                x += 3 * unit
                continue
            key(x + KEY_GAP / 2, y - KEY_GAP / 2, w * unit - KEY_GAP, depth)
            x += w * unit
        y -= row_h
    return P.to_object('Keyboard', P.merge(*keys))


def build_lid():
    """
    Tapa: carcasa redondeada (exterior de aluminio, frente de vidrio negro),
    cámara y pantalla como objeto hijo. El origen está en el eje de la
    bisagra para poder abrirla/cerrarla girando un solo nodo en la web.
    """
    shell = P.rounded_box((WIDTH, LID_HEIGHT, LID_THICKNESS), corner_radius=CORNER_RADIUS,
                          top_bevel=0.0015, bottom_bevel=0.005, corner_segments=10, edge_segments=3)
    # De plano a vertical: la cara "superior" (+Z) pasa a ser el frente (-Y).
    P.transform(shell, Matrix.Translation((0, 0, LID_HEIGHT / 2 + 0.003)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    front_y = -LID_THICKNESS / 2
    shell.normal_update()
    for face in shell.faces:
        if face.normal.y < -0.999 and abs(face.calc_center_median().y - front_y) < 1e-5:
            face.material_index = 1  # Bezel

    lens = P.cylinder(0.0035, 0.0006, 24)
    P.transform(lens, Matrix.Translation((0, front_y - 0.0002, LID_HEIGHT - 0.012))
                @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    P.set_material(lens, 2)

    lid = P.to_object('Lid', P.merge(shell, lens), location=HINGE)
    lid.rotation_euler.x = LID_OPEN_ANGLE

    # Pantalla: plano con UV 0..1 completo para la textura de la web.
    import bmesh
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')
    w, h, z0 = SCREEN['width'], SCREEN['height'], SCREEN['bottom'] + 0.003
    y = front_y - 0.0004
    corners = [((-w / 2, y, z0), (0, 0)), ((w / 2, y, z0), (1, 0)),
               ((w / 2, y, z0 + h), (1, 1)), ((-w / 2, y, z0 + h), (0, 1))]
    verts = [bm.verts.new(co) for co, _ in corners]
    face = bm.faces.new(verts)
    for loop, (_, uv) in zip(face.loops, corners):
        loop[uv_layer].uv = uv
    bm.normal_update()
    if face.normal.y > 0:  # debe mirar al frente (-Y)
        face.normal_flip()
    screen = P.to_object('Screen', bm)
    screen.parent = lid
    return lid, screen


# ---------------------------------------------------------------------------
# Versión anterior (para el render de comparación antes/después)
# ---------------------------------------------------------------------------

def build_previous_version(mats):
    """Réplica del portátil de los Sprint 1-2: dos cajas y tres planos."""
    import bmesh
    objects = []

    def box(name, size, location, mat, rotation_x=0.0, parent=None):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
        obj = P.to_object(name, bm, location=location)
        obj.data.materials.append(mat)
        obj.rotation_euler.x = rotation_x
        obj.parent = parent
        objects.append(obj)
        return obj

    flat = P.new_material('Antes_Aluminio', '#c3c8d0', metallic=0.9, roughness=0.32)
    box('Antes_Base', (0.9, 0.6, 0.035), (0, 0, 0.0175), flat)
    box('Antes_Teclado', (0.9 * 0.86, 0.6 * 0.45, 0.0004), (0, 0.06, 0.0352), mats['Keycap'])
    box('Antes_Touchpad', (0.28, 0.16, 0.0004), (0, -0.19, 0.0352), mats['Touchpad'])
    pivot = bpy.data.objects.new('Antes_Bisagra', None)
    bpy.context.scene.collection.objects.link(pivot)
    pivot.location = (0, 0.3, 0.035)
    pivot.rotation_euler.x = LID_OPEN_ANGLE
    objects.append(pivot)
    box('Antes_Tapa', (0.9, 0.022, 0.58), (0, 0, 0.29), flat, parent=pivot)
    box('Antes_Pantalla', (0.9 * 0.92, 0.0004, 0.58 * 0.88), (0, -0.0115, 0.29), mats['Screen'], parent=pivot)
    return objects


# ---------------------------------------------------------------------------
# Programa
# ---------------------------------------------------------------------------

SHOTS = [
    dict(name='heroe', direction=(-0.6, -1.0, 0.5), lens=55, margin=0.8),
    dict(name='frente', direction=(0, -1.0, 0.18), lens=55, margin=0.8),
    dict(name='detalle', direction=(0.6, -1.0, 0.3), lens=55, margin=0.3, target_offset=(0.27, 0.0, -0.26)),
    dict(name='trasera', direction=(0.55, 1.0, 0.35), lens=55, margin=0.8, turn=True),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    mats = build_materials()

    log('Modelando…')
    base = build_base()
    keyboard = build_keyboard()
    lid, screen = build_lid()
    for name in BASE_MATS:
        base.data.materials.append(mats[name])
    keyboard.data.materials.append(mats['Keycap'])
    for name in LID_MATS:
        lid.data.materials.append(mats[name])
    screen.data.materials.append(mats['Screen'])

    P.build_asset('laptop', [base, keyboard, lid], [screen], P.product_paths(HERE, 'laptop'),
                  texture_size=TEXTURE_SIZE, shots=SHOTS, thumbnail=dict(direction=(-0.6, -1.0, 0.55)),
                  render=RENDER, ao_distance=0.15, compare=lambda: build_previous_version(mats), log=log)


main()
