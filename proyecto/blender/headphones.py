"""
Audífonos de diadema colgados en un soporte de exhibición (hito M2).

Ejecutar desde proyecto/:  node blender/run.mjs headphones.py [--no-render]
Medidas de los Sprint 1-2: diadema de radio 0,30 m y copas de radio ~0,13 m.

Técnicas (formas orgánicas sin modelado a mano):
- Barrido (sweep) de un perfil redondeado a lo largo de un arco: diadema,
  almohadilla de la diadema, deslizadores y horquillas (arco elíptico).
- Torno (lathe) con perfil suavizado: copas ovaladas (escaladas tras el
  giro), almohadillas toroidales (perfil cerrado) y soporte.
- Materiales con detalle horneado: plástico granulado, cuero y tela.
"""

import math
import os
import sys

from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

BAND_RADIUS = 0.3
STAND_TOP = 0.72
CENTER_Z = STAND_TOP - 0.286                 # centro del arco de la diadema
SLIDER = 0.075                               # largo visible del deslizador
YOKE = dict(a=0.128, b=0.162)                # semiejes de la horquilla (Y, Z)
CUP_Z = CENTER_Z - SLIDER - YOKE['b']        # centro de las copas
CUP_X = 0.262                                # cara interior de la copa
CUP_SCALE = (1.12, 0.88)                     # copa ovalada: más alta que ancha

PLASTIC, CUSHION, MESH, METAL = range(4)


def log(message):
    print(f'[headphones] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Plastic', '#d6453d', roughness=0.7),
        P.new_material('Cushion', '#1b1d21', roughness=0.7),
        P.new_material('Mesh', '#2a2c31', roughness=0.9),
        P.new_material('Metal', '#b8bec7', metallic=1.0, roughness=0.25),
    ]
    P.add_surface_detail(mats[PLASTIC], 'grain', roughness_range=(0.6, 0.75))
    P.add_surface_detail(mats[CUSHION], 'leather', scale=420.0, roughness_range=(0.45, 0.7))
    P.add_surface_detail(mats[MESH], 'fabric')
    P.add_surface_detail(mats[METAL], 'brushed', roughness_range=(0.2, 0.3), bump_strength=0.03)
    return mats


def cup_assembly(side):
    """Copa, almohadilla, tapa y pasadores de un lado (side = 1 derecha, -1 izquierda)."""
    cup = P.lathe(P.fillet([(0, 0), (0.118, 0), (0.128, 0.012), (0.127, 0.045), (0.112, 0.066), (0.085, 0.074),
                            (0, 0.076)], 0.008), segments=64)
    cap = P.lathe(P.fillet([(0, 0.073), (0.07, 0.073), (0.07, 0.078), (0, 0.0785)], 0.0015), segments=64)
    ring = [(0.096 + x, -0.017 + y) for x, y in P.rounded_rect(0.058, 0.036, 0.014, 4)]
    cushion = P.lathe(ring, segments=64, closed_profile=True)
    fabric = P.lathe([(0, -0.006), (0.07, -0.006), (0.07, 0.0), (0, 0.0)], segments=48)
    parts = P.merge(P.set_material(cup, PLASTIC), P.set_material(cap, METAL), P.set_material(cushion, CUSHION),
                    P.set_material(fabric, MESH))
    sx, sy = CUP_SCALE
    P.transform(parts, Matrix.Translation((side * CUP_X, 0, CUP_Z)) @ Matrix.Rotation(side * math.pi / 2, 4, 'Y')
                @ Matrix.Diagonal((sx, sy, 1, 1)))

    pins = []
    for y in (-1, 1):
        pin = P.cylinder(0.007, 0.03, 16)
        pins.append(P.place(P.set_material(pin, METAL), (side * BAND_RADIUS, y * 0.122, CUP_Z), (math.pi / 2, 0, 0)))
    return P.merge(parts, *pins)


def build_headphones():
    band = P.sweep(P.arc_path(BAND_RADIUS, 0, 180, 48, center=(0, 0, CENTER_Z)),
                   P.rounded_rect(0.028, 0.045, 0.012, 4), up=(0, 1, 0))
    pad = P.sweep(P.arc_path(0.278, 35, 145, 32, center=(0, 0, CENTER_Z)),
                  P.rounded_rect(0.016, 0.036, 0.007, 3), up=(0, 1, 0))
    pieces = [P.set_material(band, PLASTIC), P.set_material(pad, CUSHION)]
    for side in (-1, 1):
        x = side * BAND_RADIUS
        slider = P.sweep([(x, 0, CENTER_Z + 0.005), (x, 0, CENTER_Z - SLIDER - 0.004)],
                         P.rounded_rect(0.008, 0.02, 0.003, 2), up=(0, 1, 0))
        yoke_path = [(x, YOKE['a'] * math.cos(t), CUP_Z + YOKE['b'] * math.sin(t))
                     for t in (math.pi * k / 32 for k in range(33))]
        yoke = P.sweep(yoke_path, P.rounded_rect(0.01, 0.016, 0.004, 2), up=(1, 0, 0))
        pieces += [P.set_material(slider, METAL), P.set_material(yoke, METAL), cup_assembly(side)]
    return P.make('Headphones', P.merge(*pieces), materials())


def build_stand():
    mat = P.new_material('StandMetal', '#2b2f36', metallic=0.8, roughness=0.35)
    P.add_surface_detail(mat, 'brushed')
    base = P.lathe(P.fillet([(0, 0), (0.16, 0), (0.16, 0.012), (0.15, 0.02), (0.03, 0.024), (0, 0.024)], 0.006),
                   segments=64)
    pole = P.lathe([(0, 0.02), (0.012, 0.02), (0.012, CENTER_Z + 0.258), (0, CENTER_Z + 0.258)], segments=32)
    cradle = P.sweep(P.arc_path(0.264, 62, 118, 16, center=(0, 0, CENTER_Z)), P.rounded_rect(0.012, 0.05, 0.005, 3),
                     up=(0, 1, 0))
    return P.make('Stand', P.merge(base, pole, cradle), [mat])


SHOTS = [
    dict(name='heroe', direction=(-0.6, -1.0, 0.35), margin=0.85),
    dict(name='detalle', direction=(0.35, -1.0, 0.1), margin=0.35, target_offset=(0.3, 0, -0.17)),
    dict(name='trasera', direction=(0.6, 1.0, 0.35), margin=0.85, turn=True),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    log('Modelando…')
    headphones = build_headphones()
    stand = build_stand()
    P.build_asset('headphones', [headphones, stand], [], P.product_paths(HERE, 'headphones'), texture_size=1024,
                  shots=SHOTS, thumbnail=dict(direction=(-0.5, -1.0, 0.3)), render=RENDER, ao_distance=0.06,
                  log=log)


main()
