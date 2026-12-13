"""
Vitrina de pared con puertas corredizas de vidrio (hito M3).

Ejecutar desde proyecto/:  node blender/run.mjs vitrine.py [--no-render]
Medidas de la estantería de los Sprint 1-2 (storeLayout.SHELF_SIZE):
2,4 × 0,5 × 2,0 m, así que los colliders no cambian. Origen en el centro de
la base, frente hacia -Y (en la web, +Z).

Partes: zócalo con tira LED, fondo de madera retroiluminado, parantes y
rieles de aluminio cepillado, dos puertas corredizas de vidrio con tiradores y
cerradura, costados de vidrio, tres repisas de vidrio con perfil LED y un
cabezal con el letrero de la categoría (en la web, una textura por vitrina).

Técnicas: modelado por cajas con biseles, materiales por orientación de cara,
vidrio con espesor (modificador Solidify) y transmisión para los renders,
madera procedural horneada a color + rugosidad + normales (pase DIFFUSE) y
vidrio oculto durante el horneado para que no oscurezca la oclusión interior.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

W, D, H = 2.4, 0.5, 2.0
PLINTH = 0.35            # altura del zócalo (= piso interior)
HEADER = 0.16            # cabezal superior con el letrero
TOP = H - HEADER         # techo interior (1,84)
LEVELS = (PLINTH, 0.72, 1.09, 1.46)  # superficies de apoyo: piso + 3 repisas de vidrio
POST = 0.035             # sección de los parantes de aluminio
GLASS = 0.006            # espesor del vidrio
FRONT = -D / 2
BACK = D / 2
INNER_X = W / 2 - POST   # cara interior de los parantes laterales
DOOR_Y = (FRONT + 0.012, FRONT + 0.03)  # puerta exterior (izquierda) e interior (derecha)
DOOR_OVERLAP = 0.03      # cada puerta pasa 3 cm del centro: se solapan 6 cm
SHELF_FRONT = FRONT + 0.065  # canto delantero de las repisas de vidrio

CAB, DECK, ALU, WOOD, LED, CHROME = range(6)


def log(message):
    print(f'[vitrine] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Cabinet', '#24272d', roughness=0.5),
        P.new_material('Deck', '#e7e4df', roughness=0.6),
        P.new_material('Aluminum', '#a9afb8', metallic=1.0, roughness=0.32),
        P.new_material('Wood', '#9a6a40', roughness=0.5),
        P.new_material('Led', '#fff4e2', emission='#fff1dc', emission_strength=6.0),
        P.new_material('Chrome', '#dfe3e8', metallic=1.0, roughness=0.12),
    ]
    P.add_surface_detail(mats[CAB], 'grain', roughness_range=(0.42, 0.55))
    P.add_surface_detail(mats[ALU], 'brushed', scale=(2.0, 600.0, 600.0))
    P.add_wood_detail(mats[WOOD])
    return mats


def box(size, center, material, radius=0.0, bevel=0.0):
    """Caja con aristas verticales redondeadas (radius) y contorno biselado (bevel)."""
    bm = P.rounded_box(size, corner_radius=radius, top_bevel=bevel, bottom_bevel=bevel,
                       corner_segments=3, edge_segments=2)
    return P.place(P.set_material(bm, material), center)


def build_cabinet():
    """Cuerpo opaco: zócalo, piso interior, cabezal, fondo de madera y luces."""
    parts = []

    # Zócalo con retranqueo inferior (rodapié) y tira LED que ilumina el piso.
    plinth = P.rounded_box((W, D, PLINTH - 0.06), top_bevel=0.004, edge_segments=2)
    P.place(plinth, (0, 0, 0.06 + (PLINTH - 0.06) / 2))
    P.assign_by_normal(plinth, lambda n, c: DECK if n.z > 0.99 and c.z > PLINTH - 0.01 else CAB)
    parts.append(plinth)
    parts.append(box((W - 0.06, D - 0.05, 0.06), (0, 0.025, 0.03), CAB))
    parts.append(box((W - 0.12, 0.008, 0.004), (0, FRONT + 0.056, 0.058), LED))

    # Cabezal: su cara frontal lleva el letrero; la inferior, un panel de luz.
    parts.append(box((W, D, HEADER), (0, 0, TOP + HEADER / 2), CAB, bevel=0.004))
    parts.append(box((W - 0.2, 0.06, 0.004), (0, -0.02, TOP - 0.002), LED))

    # Fondo de madera entre los parantes traseros y dos tiras LED verticales que lo bañan de luz.
    inner_h = TOP - PLINTH
    parts.append(box((W - 2 * POST, 0.02, inner_h), (0, BACK - 0.01, PLINTH + inner_h / 2), WOOD))
    for side in (-1, 1):
        parts.append(box((0.008, 0.008, inner_h - 0.02), (side * (INNER_X - 0.006), BACK - 0.026,
                                                         PLINTH + inner_h / 2), LED))
    return P.make('Cabinet', P.merge(*parts), MATS)


def build_frame():
    """Aluminio: parantes, rieles de las puertas, soportes y perfiles LED de las repisas, tiradores y cerradura."""
    parts = []
    inner_h = TOP - PLINTH

    # Parantes en las cuatro esquinas.
    for sx in (-1, 1):
        for y in (FRONT + POST / 2, BACK - POST / 2):
            parts.append(box((POST, POST, inner_h), (sx * (W / 2 - POST / 2), y, PLINTH + inner_h / 2), ALU,
                             radius=0.003))

    # Rieles superior e inferior de las puertas corredizas.
    for z in (PLINTH + 0.01, TOP - 0.01):
        parts.append(box((W - 2 * POST, 0.045, 0.02), (0, FRONT + 0.0225, z), ALU, radius=0.002))

    # Cremallera central en el fondo y soportes de cada repisa de vidrio.
    parts.append(box((0.03, 0.012, inner_h), (0, BACK - 0.026, PLINTH + inner_h / 2), ALU))
    for level in LEVELS[1:]:
        under = level - GLASS
        for side in (-1, 1):  # repisas laterales atornilladas a los parantes
            parts.append(box((0.016, D - 0.09, 0.01), (side * (INNER_X - 0.008), 0.0, under - 0.005), ALU))
        parts.append(box((0.016, D - 0.11, 0.012), (0, 0.01, under - 0.006), ALU))  # ménsula central
        # Perfil delantero que oculta el canto del vidrio, con la tira LED debajo.
        y = SHELF_FRONT + 0.004
        parts.append(box((2 * INNER_X - 0.004, 0.02, 0.026), (0, y, level - 0.011), ALU, radius=0.002))
        parts.append(box((2 * INNER_X - 0.06, 0.008, 0.002), (0, y, level - 0.025), LED))

    # Tiradores verticales en el canto central de cada puerta.
    door_h = TOP - PLINTH - 0.02
    for side, y in ((1, DOOR_Y[0]), (-1, DOOR_Y[1])):
        x = side * (DOOR_OVERLAP - 0.011)
        parts.append(box((0.022, 0.016, door_h), (x, y, PLINTH + 0.01 + door_h / 2), ALU, radius=0.003))

    # Cerradura de cilindro en el tirador de la puerta exterior.
    lock_x, lock_z = DOOR_OVERLAP - 0.011, PLINTH + 0.24
    lock = P.lathe(P.fillet([(0, 0), (0.011, 0), (0.011, 0.005), (0.009, 0.007), (0, 0.007)], 0.0015), segments=32)
    parts.append(P.place(P.set_material(lock, CHROME), (lock_x, DOOR_Y[0] - 0.008, lock_z), (math.pi / 2, 0, 0)))
    parts.append(box((0.0025, 0.002, 0.009), (lock_x, DOOR_Y[0] - 0.0155, lock_z), CAB))  # ranura de la llave
    return P.make('Frame', P.merge(*parts), MATS)


def glass_panel(width, height):
    """Panel plano (UV 0..1) en el plano XY, centrado, con la normal hacia +Z."""
    return P.panel([(-width / 2, -height / 2), (width / 2, -height / 2), (width / 2, height / 2),
                    (-width / 2, height / 2)])


def solidify(obj, thickness):
    mod = obj.modifiers.new('Espesor', 'SOLIDIFY')
    mod.thickness = thickness
    mod.offset = -1.0  # crece hacia atrás de la normal
    P.apply_modifiers(obj)


def build_glass(glass):
    """Puertas y costados (objeto Glass) y repisas (ShelfGlass): mismo material de vidrio."""
    panels = []
    door_w = INNER_X + DOOR_OVERLAP
    door_h = TOP - PLINTH - 0.012
    for side, y in ((-1, DOOR_Y[0]), (1, DOOR_Y[1])):
        x = side * (INNER_X - door_w / 2)
        panels.append(P.place(glass_panel(door_w, door_h), (x, y, PLINTH + 0.006 + door_h / 2), (math.pi / 2, 0, 0)))
    side_d = D - 2 * POST
    side_h = TOP - PLINTH
    for side in (-1, 1):
        panels.append(P.place(glass_panel(side_d, side_h), (side * (W / 2 - POST / 2), 0, PLINTH + side_h / 2),
                              (math.pi / 2, 0, side * math.pi / 2)))
    doors = P.make('Glass', P.merge(*panels), [glass])

    shelf_w = 2 * INNER_X - 0.004
    shelf_d = BACK - 0.02 - SHELF_FRONT
    shelves = [P.place(glass_panel(shelf_w, shelf_d), (0, SHELF_FRONT + shelf_d / 2, level)) for level in LEVELS[1:]]
    shelf_glass = P.make('ShelfGlass', P.merge(*shelves), [glass])

    for obj in (doors, shelf_glass):
        solidify(obj, GLASS)
    return doors, shelf_glass


def build_sign():
    """Letrero en la cara frontal del cabezal (la web pone la categoría de cada vitrina)."""
    panel = P.panel(P.rounded_rect(W - 0.16, 0.1, 0.008, 3))
    panel = P.place(panel, (0, FRONT - 0.0008, TOP + HEADER / 2), (math.pi / 2, 0, 0))
    return P.make('Sign', panel, [P.screen_material('Sign', ('#0d2a4a', '#1e8fd9'), strength=2.0)])


SHOTS = [
    dict(name='heroe', direction=(-0.55, -1.0, 0.18), margin=0.95),
    dict(name='detalle', direction=(0.35, -1.0, 0.05), margin=0.28, target_offset=(0.05, 0, -0.45)),
    dict(name='lateral', direction=(0.7, -1.0, 0.3), margin=0.95),
]

MATS = []


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    log('Modelando…')
    MATS.extend(materials())
    cabinet = build_cabinet()
    frame = build_frame()
    glass, shelf_glass = build_glass(P.glass_material('Glass'))
    sign = build_sign()
    P.build_asset('vitrine', [cabinet, frame], [glass, shelf_glass, sign], P.product_paths(HERE, 'vitrine'),
                  texture_size=2048, shots=SHOTS, render=RENDER, ao_distance=0.12, log=log,
                  bake_hidden=[glass, shelf_glass, sign], studio_scale=2.4)


main()
