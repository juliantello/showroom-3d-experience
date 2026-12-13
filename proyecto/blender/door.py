"""
Puerta corrediza automática de la entrada (hito H7, paso 1).

Ejecutar desde proyecto/:  node blender/run.mjs door.py [--no-render]

Dos hojas de vidrio templado sin marco vertical (solo rieles de aluminio arriba
y abajo) que se separan hacia los lados, colgadas del cabezal del operador en
la cara interior de la pared frontal. Vinilo con el nombre de la tienda en la
cara exterior (cortado entre las dos hojas), franja esmerilada de seguridad y
sensores de presencia en el cabezal (interior) y sobre el marco (exterior).

Origen: centro del hueco a nivel del piso, en la cara INTERIOR de la pared
frontal. -Y = calle (en la web, +Z); +Y = interior de la tienda. Cada hoja es un
nodo (LeafLeft, LeafRight) con su origen en el centro de su base: la web solo
las traslada en X. Medidas = DOOR en src/data/buildingLayout.js (lo comprueba
tests/models.test.js).

Texto: fuente Inter estática (blender/fonts/, SIL OFL 1.1), convertida en geometría.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import bmesh  # noqa: E402
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

OPENING = (2.4, 2.6)          # hueco de la entrada (ENTRANCE)
WALL_T = 0.2                  # espesor de la pared frontal
LEAF_W = 1.22                 # cada hoja: medio hueco + 2 cm detrás de la jamba
LEAF_H = 2.61                 # de 1 cm sobre el piso hasta el riel superior
LEAF_Y = 0.06                 # plano de las hojas (delante de las jambas, que sobresalen 2 cm)
GLASS_T = 0.010               # vidrio templado de 10 mm
FLOOR_GAP = 0.01
BOTTOM_RAIL = (0.04, 0.065)   # fondo, alto
TOP_RAIL = (0.045, 0.11)
HEADER = dict(width=4.9, depth=0.16, bottom=2.585, top=2.845)

ALU, DARK, RUBBER, VINYL, LENS, LED = range(6)
MATS = []


def log(message):
    print(f'[door] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Aluminum', '#b4b9c1', metallic=1.0, roughness=0.3),
        P.new_material('Anodized', '#1b1f27', metallic=0.85, roughness=0.38),
        P.new_material('Rubber', '#111317', roughness=0.8),
        P.new_material('Vinyl', '#f4f6f8', roughness=0.55),
        P.new_material('SensorLens', '#07080b', roughness=0.08),
        P.new_material('Led', '#ff3b30', emission='#ff3b30', emission_strength=8.0),
    ]
    P.add_surface_detail(mats[ALU], 'brushed', scale=(2.0, 600.0, 600.0))
    return mats


def box(size, center, material, radius=0.0, bevel=0.0):
    bm = P.rounded_box(size, corner_radius=radius, top_bevel=bevel, bottom_bevel=bevel,
                       corner_segments=3, edge_segments=2)
    return P.place(P.set_material(bm, material), center)


def front_panel(width, height, center, normal_y):
    """Panel plano (UV 0..1) en el plano XZ con la normal hacia ±Y."""
    panel = P.panel([(-width / 2, -height / 2), (width / 2, -height / 2), (width / 2, height / 2),
                     (-width / 2, height / 2)])
    return P.place(panel, center, (-normal_y * math.pi / 2, 0, 0))


def split_x(bm, keep_negative):
    """Corta la geometría por el plano x = 0 y conserva un lado."""
    geom = [*bm.verts, *bm.edges, *bm.faces]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(1, 0, 0),
                           clear_outer=keep_negative, clear_inner=not keep_negative)
    return bm


def vinyl(keep_negative, offset_x):
    """Vinilo de la cara exterior (texto plano engrosado 0,4 mm), mitad de cada hoja."""
    title = P.text_mesh('SHOWROOM 3D', 0.205, depth=0.0004, spacing=1.1, resolution=5)
    subtitle = P.text_mesh('TECH EXPERIENCE', 0.064, depth=0.0004, spacing=1.7, resolution=3, weight='Medium')
    face_y = LEAF_Y - GLASS_T / 2
    parts = []
    for bm, z in ((title, 1.575), (subtitle, 1.395)):
        P.place(bm, (0, face_y, z), (math.pi / 2, 0, 0))  # cara hacia -Y (la calle)
        split_x(bm, keep_negative)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(-offset_x, -LEAF_Y, 0))
        parts.append(P.set_material(bm, VINYL))
    # Línea fina bajo el título: detalle del vinilo.
    line = box((1.15, 0.0004, 0.005), (0, face_y - 0.0002, 1.457), VINYL)
    split_x(line, keep_negative)
    bmesh.ops.translate(line, verts=line.verts, vec=(-offset_x, -LEAF_Y, 0))
    parts.append(line)
    return parts


def build_leaf(side, glass, frost):
    """side = -1 (izquierda) o +1 (derecha). Devuelve el nodo de la hoja (rieles + vinilo) con el vidrio de hijo."""
    name = 'Left' if side < 0 else 'Right'
    center_x = side * LEAF_W / 2
    inner = -side * LEAF_W / 2  # canto que se encuentra con la otra hoja (coordenada local)
    parts = []
    bottom_d, bottom_h = BOTTOM_RAIL
    top_d, top_h = TOP_RAIL
    parts.append(box((LEAF_W, bottom_d, bottom_h), (0, 0, FLOOR_GAP + bottom_h / 2), ALU, radius=0.004, bevel=0.003))
    parts.append(box((LEAF_W, top_d, top_h), (0, 0, LEAF_H - top_h / 2), ALU, radius=0.004, bevel=0.003))
    # Cepillo inferior y burlete del canto de encuentro.
    parts.append(box((LEAF_W - 0.01, 0.012, FLOOR_GAP), (0, 0, FLOOR_GAP / 2), RUBBER))
    glass_bottom = FLOOR_GAP + bottom_h - 0.005
    glass_top = LEAF_H - top_h + 0.01
    parts.append(box((0.006, GLASS_T + 0.006, glass_top - glass_bottom), (inner + side * 0.003, 0,
                                                                         (glass_top + glass_bottom) / 2), RUBBER))
    parts.extend(vinyl(keep_negative=side < 0, offset_x=center_x))
    leaf = P.make(f'Leaf{name}', P.merge(*parts), MATS, location=(center_x, LEAF_Y, 0))

    glass_w = LEAF_W - 0.006
    glass_h = glass_top - glass_bottom
    pane = front_panel(glass_w, glass_h, (0, -GLASS_T / 2, (glass_top + glass_bottom) / 2), -1)
    pane_obj = P.make(f'Glass{name}', pane, [glass], parent=leaf)
    mod = pane_obj.modifiers.new('Espesor', 'SOLIDIFY')
    mod.thickness = GLASS_T
    mod.offset = -1.0
    P.apply_modifiers(pane_obj)

    # Franja esmerilada de seguridad (película en la cara interior), a 1 m.
    band = front_panel(glass_w - 0.04, 0.09, (0, GLASS_T / 2 + 0.0003, 1.0), 1)
    band_obj = P.make(f'Frost{name}', band, [frost], parent=leaf)
    mod = band_obj.modifiers.new('Espesor', 'SOLIDIFY')
    mod.thickness = 0.0004
    P.apply_modifiers(band_obj)
    return leaf, [pane_obj, band_obj]


def build_operator():
    """Cabezal del operador (interior), sensores y tapas."""
    parts = []
    width, depth, bottom, top = HEADER['width'], HEADER['depth'], HEADER['bottom'], HEADER['top']
    height = top - bottom
    parts.append(box((width, depth, height), (0, depth / 2, bottom + height / 2), DARK, radius=0.008, bevel=0.006))
    for side in (-1, 1):  # tapas laterales de aluminio
        parts.append(box((0.012, depth + 0.006, height + 0.006), (side * (width / 2 + 0.006), depth / 2,
                                                                  bottom + height / 2), ALU, radius=0.003))
    parts.append(box((width - 0.1, 0.004, 0.012), (0, depth + 0.001, bottom + 0.05), ALU))  # filete decorativo
    # Sensor interior bajo el cabezal y sensor exterior sobre el marco (entre el marco y la marquesina).
    for y, z, facing in ((depth - 0.03, bottom - 0.022, 1), (-WALL_T - 0.03, 2.72, -1)):
        parts.append(box((0.2, 0.06, 0.05), (0, y, z), DARK, radius=0.01, bevel=0.006))
        parts.append(box((0.15, 0.004, 0.024), (0, y + facing * 0.031, z), LENS, radius=0.004))
        parts.append(box((0.008, 0.004, 0.008), (0.09, y + facing * 0.031, z), LED, radius=0.002))
    return P.make('Operator', P.merge(*parts), MATS)


def build_wall_mock():
    """Pared con el hueco y jambas, solo para los renders (no se exporta)."""
    wall_mat = P.new_material('Pared', '#d9dbdf', roughness=0.8)
    frame_mat = P.new_material('Marco', '#1b1f27', metallic=0.6, roughness=0.4)
    w, h = OPENING
    side_w = 1.6
    parts = [
        box((side_w, WALL_T, 3.2), (-(w / 2 + side_w / 2), -WALL_T / 2, 1.6), 0),
        box((side_w, WALL_T, 3.2), (w / 2 + side_w / 2, -WALL_T / 2, 1.6), 0),
        box((w, WALL_T, 3.2 - h), (0, -WALL_T / 2, h + (3.2 - h) / 2), 0),
    ]
    for side in (-1, 1):
        parts.append(box((0.08, WALL_T + 0.04, h + 0.08), (side * (w / 2 + 0.02), -WALL_T / 2, (h + 0.08) / 2), 1))
    parts.append(box((w + 0.12, WALL_T + 0.04, 0.08), (0, -WALL_T / 2, h + 0.02), 1))
    return P.make('Pared (render)', P.merge(*parts), [wall_mat, frame_mat])


SHOTS = [
    dict(name='heroe', direction=(-0.45, -1.0, 0.12), margin=0.8),
    dict(name='detalle', direction=(0.35, -1.0, 0.05), margin=0.3, target_offset=(-0.35, 0, 0.15)),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    glass = P.glass_material('Glass')
    frost = P.new_material('Frost', '#eef3f6', roughness=0.65, alpha=0.6)
    operator = build_operator()
    left, left_extra = build_leaf(-1, glass, frost)
    right, right_extra = build_leaf(1, glass, frost)
    extras = [*left_extra, *right_extra]
    mock = build_wall_mock() if RENDER else None
    P.build_asset('door', [operator, left, right], extras, P.product_paths(HERE, 'door'),
                  texture_size=1024, shots=SHOTS, render=RENDER, ao_distance=0.15, log=log,
                  bake_hidden=extras, studio_scale=2.6)
    if RENDER:
        renders = os.path.join(HERE, 'renders')
        objects = [operator, left, right, mock]
        # Puerta abierta: cada hoja se desliza su propio ancho hacia afuera.
        left.location.x -= LEAF_W
        right.location.x += LEAF_W
        P.render_shot(os.path.join(renders, 'door_abierta.png'),
                      **P.framed_shot(objects, (-0.3, -1.0, 0.1), margin=0.7))
        left.location.x += LEAF_W
        right.location.x -= LEAF_W
        # Vista desde el interior: se gira todo (el ciclorama solo cubre un lado).
        pivot = P.bpy.data.objects.new('Giro', None)
        P.bpy.context.scene.collection.objects.link(pivot)
        for obj in (operator, left, right, mock):
            obj.parent = pivot
        pivot.rotation_euler.z = math.pi
        P.render_shot(os.path.join(renders, 'door_interior.png'),
                      **P.framed_shot(objects, (0.45, -1.0, 0.12), margin=0.8))


main()
