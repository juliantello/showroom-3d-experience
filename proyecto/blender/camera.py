"""
Cámara fotográfica sin espejo de estilo clásico (hito M2).

Ejecutar desde proyecto/:  node blender/run.mjs camera.py [--no-render]
Medidas de los Sprint 1-2: cuerpo 0,42 × 0,26 × 0,13 m, objetivo de
radio ~0,085 m y 0,17 m de largo, hacia el frente.

Técnicas: corte del cuerpo con un plano (bisect) para separar la placa
superior metálica del revestimiento de cuero, prisma afinado (visor),
sólidos de revolución con estrías (diales, anillos de zoom y enfoque),
cuero procedural horneado a normales y rugosidad (atlas de 1024 px).
"""

import math
import os
import sys

import bmesh

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

BW, BD, BH = 0.42, 0.13, 0.26     # cuerpo: ancho (X), fondo (Y), alto (Z)
TOP_PLATE = 0.06                  # alto de la placa superior metálica
LENS_CENTER = (0.03, -BD / 2, 0.12)

LEATHER, METAL, PAINT, LENS_BODY, RUBBER, GLASS, BEZEL = range(7)


def log(message):
    print(f'[camera] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Leather', '#1a1b1f', roughness=0.75),
        P.new_material('Metal', '#b8bec7', metallic=1.0, roughness=0.28),
        P.new_material('Paint', '#1f2125', metallic=0.5, roughness=0.4),
        P.new_material('LensBody', '#141518', metallic=0.2, roughness=0.5),
        P.new_material('Rubber', '#1c1d21', roughness=0.85),
        P.new_material('LensGlass', '#1a3550', metallic=0.5, roughness=0.03),
        P.new_material('Bezel', '#060708', roughness=0.05),
    ]
    P.add_surface_detail(mats[LEATHER], 'leather')
    P.add_surface_detail(mats[METAL], 'brushed', roughness_range=(0.24, 0.34), bump_strength=0.03)
    P.add_surface_detail(mats[RUBBER], 'grain', roughness_range=(0.75, 0.9))
    return mats


def dial(radius, height, ridge_depth=0.0018, segments=80):
    """Dial moleteado: estrías verticales alternando el radio (torno con ridges)."""
    profile = P.fillet([(0, 0), (radius, 0), (radius, height), (radius - 0.004, height + 0.004), (0, height + 0.005)],
                       0.002)
    return P.lathe(profile, segments=segments, ridges=dict(zmin=0.002, zmax=height - 0.001, depth=ridge_depth))


def build_body():
    body = P.rounded_box((BW, BD, BH), corner_radius=0.022, top_bevel=0.008, bottom_bevel=0.012,
                         corner_segments=8, edge_segments=3)
    # Bucle de aristas donde termina el cuero y empieza la placa superior.
    split = BH / 2 - TOP_PLATE
    bmesh.ops.bisect_plane(body, geom=body.verts[:] + body.edges[:] + body.faces[:],
                           plane_co=(0, 0, split), plane_no=(0, 0, 1))
    P.assign_by_normal(body, lambda n, c: METAL if c.z > split else LEATHER)
    P.place(body, (0, 0, BH / 2))

    grip = P.rounded_box((0.11, 0.07, 0.24), corner_radius=0.03, top_bevel=0.022, bottom_bevel=0.015,
                         corner_segments=8, edge_segments=4)
    P.place(grip, (-0.155, -BD / 2 - 0.022, 0.125))

    hump = P.taper_top(P.rounded_box((0.13, 0.1, 0.07), corner_radius=0.012, top_bevel=0.012,
                                     corner_segments=6, edge_segments=3), 0.78, 0.85)
    P.place(P.set_material(hump, PAINT), (0.03, 0.01, BH + 0.031))
    shoe = P.rounded_box((0.05, 0.045, 0.004), corner_radius=0.004, corner_segments=3)
    P.place(P.set_material(shoe, METAL), (0.03, 0.012, BH + 0.067))
    eyecup = P.rounded_box((0.09, 0.05, 0.025), corner_radius=0.012, top_bevel=0.006, bottom_bevel=0.006,
                           corner_segments=6, edge_segments=2)
    P.place(P.set_material(eyecup, RUBBER), (0.03, BD / 2 + 0.008, 0.245), (math.pi / 2, 0, 0))

    # Diales y disparador sobre la placa superior / empuñadura.
    pieces = [
        P.place(P.set_material(dial(0.034, 0.018), METAL), (0.14, 0.0, BH - 0.002)),
        P.place(P.set_material(dial(0.026, 0.014, segments=64), METAL), (-0.075, 0.018, BH - 0.002)),
    ]
    collar = P.lathe(P.fillet([(0, 0), (0.022, 0), (0.022, 0.008), (0, 0.008)], 0.002), segments=48,
                     ridges=dict(zmin=0.001, zmax=0.007, depth=0.0012))
    button = P.lathe(P.fillet([(0, 0.008), (0.013, 0.008), (0.013, 0.013), (0.009, 0.0165), (0, 0.017)], 0.002),
                     segments=40)
    pieces.append(P.place(P.merge(P.set_material(collar, PAINT), P.set_material(button, METAL)),
                          (-0.155, -BD / 2 - 0.022, 0.244)))

    # Trasera: pantalla apagada, botones y cruceta.
    lcd = P.rounded_box((0.26, 0.17, 0.006), corner_radius=0.012, top_bevel=0.002, corner_segments=6,
                        edge_segments=2)
    pieces.append(P.place(P.set_material(lcd, BEZEL), (-0.045, BD / 2 + 0.002, 0.11), (-math.pi / 2, 0, 0)))
    for z in (0.17, 0.135):
        b = P.lathe(P.fillet([(0, 0), (0.009, 0), (0.009, 0.004), (0, 0.005)], 0.0015), segments=24)
        pieces.append(P.place(P.set_material(b, RUBBER), (0.15, BD / 2, z), (-math.pi / 2, 0, 0)))
    pad = P.lathe(P.fillet([(0.012, 0), (0.027, 0), (0.027, 0.004), (0.012, 0.004)], 0.0015), segments=48,
                  cap_start=False, cap_end=False)
    center = P.lathe(P.fillet([(0, 0), (0.009, 0), (0.009, 0.005), (0, 0.006)], 0.0015), segments=24)
    pieces.append(P.place(P.merge(P.set_material(pad, RUBBER), P.set_material(center, METAL)),
                          (0.15, BD / 2, 0.08), (-math.pi / 2, 0, 0)))

    # Anclajes de la correa.
    for side in (-1, 1):
        lug = P.rounded_box((0.012, 0.022, 0.03), corner_radius=0.005, top_bevel=0.003, bottom_bevel=0.003,
                            corner_segments=3, edge_segments=2)
        pieces.append(P.place(P.set_material(lug, METAL), (side * (BW / 2 + 0.004), 0, 0.215)))
    return P.merge(body, grip, hump, shoe, eyecup, *pieces)


def build_lens():
    """Objetivo construido por anillos de revolución a lo largo de su eje (hacia -Y)."""
    def part(profile, index, **kwargs):
        return P.set_material(P.lathe(P.fillet(profile, 0.0015), segments=kwargs.pop('segments', 72), **kwargs),
                              index)

    lens = P.merge(
        part([(0, 0), (0.094, 0), (0.095, 0.006), (0.094, 0.012), (0, 0.012)], METAL),
        part([(0, 0.012), (0.086, 0.012), (0.086, 0.172), (0, 0.172)], LENS_BODY),
        part([(0.084, 0.03), (0.09, 0.034), (0.09, 0.09), (0.084, 0.094)], RUBBER, segments=120,
             ridges=dict(zmin=0.033, zmax=0.091, depth=0.0025), cap_start=False, cap_end=False),
        part([(0.084, 0.112), (0.088, 0.115), (0.088, 0.14), (0.084, 0.143)], RUBBER, segments=160,
             ridges=dict(zmin=0.114, zmax=0.141, depth=0.0015), cap_start=False, cap_end=False),
        part([(0.07, 0.17), (0.087, 0.17), (0.088, 0.175), (0.087, 0.18), (0.074, 0.18)], METAL,
             cap_start=False, cap_end=False),
        part([(0, 0.16), (0.072, 0.16), (0.072, 0.168), (0.05, 0.174), (0, 0.177)], GLASS),
    )
    return P.place(lens, LENS_CENTER, (math.pi / 2, 0, 0))


SHOTS = [
    dict(name='heroe', direction=(-0.7, -1.0, 0.45), margin=0.8),
    dict(name='detalle', direction=(0.5, -0.8, 0.7), margin=0.45, target_offset=(0.06, 0.0, 0.08)),
    dict(name='trasera', direction=(0.6, 1.0, 0.4), margin=0.8, turn=True),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    log('Modelando…')
    camera = P.make('Camera', P.merge(build_body(), build_lens()), materials())
    P.build_asset('camera', [camera], [], P.product_paths(HERE, 'camera'), texture_size=1024, shots=SHOTS,
                  thumbnail=dict(direction=(-0.65, -1.0, 0.4)), render=RENDER, ao_distance=0.05, log=log)


main()
