"""
Tablet sobre un atril de aluminio, con lápiz digital (hito M2).

Ejecutar desde proyecto/:  node blender/run.mjs tablet.py [--no-render]
Medidas de los Sprint 1-2: cuerpo 0,64 × 0,45 × 0,022 m inclinado 0,42 rad.

Técnicas: cajas redondeadas con biseles asimétricos (canto frontal vivo y
trasero redondeado), materiales por orientación de cara, piezas del atril
colocadas con la misma matriz que la tablet (para que apoye exactamente),
y lápiz como sólido de revolución.
"""

import math
import os
import sys

from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

W, H, D = 0.64, 0.45, 0.022
TILT = -0.42
BASE = dict(width=0.5, depth=0.26, height=0.02, center_y=-0.02)
TABLET_LOCATION = (0, -0.06, BASE['height'] + 0.001)

# Marco plano: X ancho, Y alto, Z grosor (pantalla hacia +Z). FINAL: de pie, base en z = 0.
FINAL = Matrix.Translation((0, 0, H / 2)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
TABLET_MATRIX = Matrix.Translation(TABLET_LOCATION) @ Matrix.Rotation(TILT, 4, 'X')

ALU, BEZEL, GLASS, RING, FLASH = range(5)


def log(message):
    print(f'[tablet] {message}', flush=True)


def lens(radius):
    ring = P.lathe(P.fillet([(0, 0), (radius + 0.006, 0), (radius + 0.007, 0.003), (radius + 0.006, 0.005),
                             (0, 0.005)], 0.001), segments=40)
    glass = P.lathe(P.fillet([(0, 0), (radius, 0), (radius, 0.0052), (0, 0.0058)], 0.0008), segments=40)
    return P.merge(P.set_material(ring, RING), P.set_material(glass, GLASS))


def build_tablet():
    mats = [
        P.new_material('Aluminium', '#c9ccd2', metallic=1.0, roughness=0.38),
        P.new_material('Bezel', '#0a0b0d', roughness=0.06),
        P.new_material('LensGlass', '#0b0f1a', metallic=0.2, roughness=0.03),
        P.new_material('LensRing', '#aeb4bd', metallic=1.0, roughness=0.2),
        P.new_material('Flash', '#f1ead2', roughness=0.3),
    ]
    P.add_surface_detail(mats[ALU], 'grain', roughness_range=(0.3, 0.45), bump_strength=0.05)

    body = P.rounded_box((W, H, D), corner_radius=0.035, top_bevel=0.003, bottom_bevel=0.007,
                         corner_segments=10, edge_segments=3)
    P.assign_by_normal(body, lambda n, c: BEZEL if n.z > 0.999 else ALU)

    parts = []
    # Cámara trasera (arriba a la izquierda vista desde atrás) y flash.
    parts.append(P.place(lens(0.014), (0.27, 0.17, -D / 2 + 0.0005), (math.pi, 0, 0)))
    flash = P.lathe(P.fillet([(0, 0), (0.006, 0), (0.006, 0.001), (0, 0.0012)], 0.0005), segments=24)
    parts.append(P.place(P.set_material(flash, FLASH), (0.235, 0.19, -D / 2 + 0.0003), (math.pi, 0, 0)))
    # Cámara frontal en el marco.
    front_cam = P.lathe([(0, 0), (0.003, 0), (0.003, 0.0004), (0, 0.0005)], segments=20)
    parts.append(P.place(P.set_material(front_cam, GLASS), (0, H / 2 - 0.0075, D / 2)))
    # Botón superior.
    button = P.rounded_box((0.05, 0.008, 0.006), corner_radius=0.0039, top_bevel=0.001, bottom_bevel=0.001,
                           corner_segments=4, edge_segments=2)
    parts.append(P.place(button, (0.2, H / 2, 0), (-math.pi / 2, 0, 0)))

    tablet = P.make('Tablet', P.transform(P.merge(body, *parts), FINAL), mats,
                    location=TABLET_LOCATION, rotation=(TILT, 0, 0))
    screen = P.panel(P.rounded_rect(0.6, 0.42, 0.018, 5))
    screen = P.make('Screen', P.transform(P.place(screen, (0, 0, D / 2 + 0.0003)), FINAL),
                    [P.screen_material('Screen', ('#1d2b53', '#7e57c2'))], parent=tablet)
    return tablet, screen


def build_stand():
    mats = [P.new_material('StandMetal', '#3a404c', metallic=0.7, roughness=0.35),
            P.new_material('Rubber', '#1a1b1d', roughness=0.9)]
    P.add_surface_detail(mats[0], 'brushed')

    base = P.rounded_box((BASE['width'], BASE['depth'], BASE['height']), corner_radius=0.03, top_bevel=0.003,
                         bottom_bevel=0.005, corner_segments=8, edge_segments=3)
    P.place(base, (0, BASE['center_y'], BASE['height'] / 2))

    # Respaldo: en el marco de la tablet, justo detrás de su cara trasera.
    support = P.rounded_box((0.3, 0.3, 0.014), corner_radius=0.025, top_bevel=0.003, bottom_bevel=0.003,
                            corner_segments=8, edge_segments=2)
    P.place(support, (0, -H / 2 + 0.15, -D / 2 - 0.0075))
    P.transform(support, TABLET_MATRIX @ FINAL)

    # Bisagra del respaldo y tope frontal de goma donde apoya el canto de la tablet.
    hinge = P.place(P.cylinder(0.009, 0.3, 24), (0, TABLET_LOCATION[1] + 0.028, BASE['height'] + 0.006),
                    (0, math.pi / 2, 0))
    lip = P.rounded_box((0.5, 0.02, 0.012), corner_radius=0.008, top_bevel=0.004, corner_segments=4,
                        edge_segments=2)
    P.place(P.set_material(lip, 1), (0, TABLET_LOCATION[1] - 0.024, BASE['height'] + 0.006))
    return P.make('Stand', P.merge(base, support, hinge, lip), mats)


def build_pencil():
    mats = [P.new_material('Pencil', '#f5f6f8', roughness=0.4), P.new_material('PencilTip', '#9aa0a8', roughness=0.5)]
    tip = P.lathe(P.fillet([(0, 0), (0.0028, 0.004), (0.0078, 0.03), (0, 0.03)], 0.001), segments=32)
    body = P.lathe(P.fillet([(0, 0.03), (0.0078, 0.03), (0.009, 0.036), (0.009, 0.345), (0.006, 0.358),
                             (0, 0.36)], 0.002), segments=32)
    pencil = P.merge(P.set_material(tip, 1), P.set_material(body, 0))
    P.transform(pencil, Matrix.Translation((0, 0, -0.18)))  # centrado en su largo
    return P.make('Pencil', P.place(pencil, (0.03, -0.12, BASE['height'] + 0.009), (0, math.pi / 2, 0.08)), mats)


SHOTS = [
    dict(name='heroe', direction=(-0.6, -1.0, 0.45), margin=0.85),
    dict(name='detalle', direction=(0.7, -1.0, 0.25), margin=0.4, target_offset=(0.2, -0.05, -0.12)),
    dict(name='trasera', direction=(0.6, 1.0, 0.4), margin=0.85, turn=True),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    log('Modelando…')
    tablet, screen = build_tablet()
    stand = build_stand()
    pencil = build_pencil()
    P.build_asset('tablet', [tablet, stand, pencil], [screen], P.product_paths(HERE, 'tablet'), texture_size=1024,
                  shots=SHOTS, thumbnail=dict(direction=(-0.55, -1.0, 0.5)), render=RENDER, ao_distance=0.06,
                  log=log)


main()
