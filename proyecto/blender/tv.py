"""
TV informativo de pared (hito H7, paso 1): sustituye a la caja de AdScreen.jsx.

Ejecutar desde proyecto/:  node blender/run.mjs tv.py [--no-render]

Televisor de 2,4 × 1,35 m de imagen (AD_SCREEN_SIZE) con marco fino de
aluminio oscuro, barbilla inferior con LED de encendido, carcasa trasera más
gruesa en el centro y soporte de pared (placa + brazos) que lo separa del muro.
La pantalla es un panel con UV 0..1 (material Screen): la web le pone el anuncio
de cada TV (createAdTexture), como las pantallas de los productos.

Origen: centro del borde inferior de la imagen, en el plano de la pared; frente
hacia -Y (web: +Z).
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

SCREEN = (2.4, 1.35)      # imagen visible (AD_SCREEN_SIZE)
BEZEL = 0.014             # marco lateral y superior
CHIN = 0.04               # barbilla inferior
PANEL_T = 0.026           # espesor del panel en los bordes
BODY = (1.7, 0.95, 0.034)  # carcasa trasera (ancho, alto, fondo)
MOUNT_T = 0.03            # separación del soporte
DEPTH = MOUNT_T + BODY[2] + PANEL_T  # fondo total desde la pared

FRAME, BACK, MOUNT, LED = range(4)
MATS = []


def log(message):
    print(f'[tv] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Bezel', '#16191f', metallic=0.8, roughness=0.32),
        P.new_material('Housing', '#22252b', roughness=0.55),
        P.new_material('Mount', '#0d0e11', metallic=0.6, roughness=0.5),
        P.new_material('Led', '#e9fbff', emission='#9fe9ff', emission_strength=6.0),
    ]
    P.add_surface_detail(mats[FRAME], 'brushed', scale=(2.0, 600.0, 600.0))
    P.add_surface_detail(mats[BACK], 'grain', roughness_range=(0.48, 0.6))
    return mats


def slab(size, y_front, z_center, material, radius, bevel=0.0):
    """Placa construida en XY (frente +Z) y girada para mirar hacia -Y; y_front = cara frontal."""
    w, h, d = size
    bm = P.rounded_box((w, h, d), corner_radius=radius, top_bevel=bevel, bottom_bevel=bevel * 0.5,
                       corner_segments=4, edge_segments=2)
    P.set_material(bm, material)
    return P.place(bm, (0, y_front + d / 2, z_center), (math.pi / 2, 0, 0))


def build_tv():
    w, h = SCREEN
    outer_w, outer_h = w + 2 * BEZEL, h + BEZEL + CHIN
    center_z = (h + BEZEL - CHIN) / 2  # centro del panel respecto al borde inferior de la imagen
    front_y = -DEPTH
    parts = [slab((outer_w, outer_h, PANEL_T), front_y, center_z, FRAME, radius=0.008, bevel=0.003)]
    # Carcasa trasera y soporte de pared.
    parts.append(slab((*BODY[:2], BODY[2]), front_y + PANEL_T, h / 2, BACK, radius=0.03, bevel=0.01))
    parts.append(slab((0.6, 0.4, 0.008), -0.008, h / 2, MOUNT, radius=0.01))
    for x in (-0.2, 0.2):
        arm = P.rounded_box((0.05, MOUNT_T - 0.004, 0.5), corner_radius=0.006, corner_segments=2)
        parts.append(P.place(P.set_material(arm, MOUNT), (x, -MOUNT_T / 2 - 0.004, h / 2)))
    # LED de encendido en la barbilla.
    led = P.rounded_box((0.012, 0.002, 0.004), corner_radius=0.001, corner_segments=2)
    parts.append(P.place(P.set_material(led, LED), (outer_w / 2 - 0.12, front_y - 0.0005, -CHIN / 2)))
    tv = P.make('TV', P.merge(*parts), MATS)

    screen = P.panel([(-w / 2, 0.0), (w / 2, 0.0), (w / 2, h), (-w / 2, h)])
    P.place(screen, (0, front_y - 0.0008, 0), (math.pi / 2, 0, 0))
    screen_obj = P.make('Screen', screen, [P.screen_material('Screen', ('#3a1c8c', '#c2408f'), strength=1.6)])
    return tv, screen_obj


SHOTS = [
    dict(name='heroe', direction=(-0.5, -1.0, 0.1), margin=0.8),
    dict(name='lateral', direction=(1.0, -0.35, 0.05), margin=0.75),
    dict(name='detalle', direction=(0.55, -1.0, -0.1), margin=0.25, target_offset=(1.0, 0, -0.55)),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    tv, screen = build_tv()
    P.build_asset('tv', [tv], [screen], P.product_paths(HERE, 'tv'), texture_size=1024, shots=SHOTS,
                  render=RENDER, ao_distance=0.08, log=log, studio_scale=2.2)


main()
