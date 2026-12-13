"""
Letrero luminoso de la tienda (hito H7, paso 1): sustituye al panel con textura
de BrandSign.jsx. Se usa dentro (pared del fondo, 4,7 × 1,15 m) y, escalado, en
la fachada.

Ejecutar desde proyecto/:  node blender/run.mjs sign.py [--no-render]

Letras corpóreas ("channel letters"): texto 3D con cara frontal luminosa y
cantos de aluminio, separadas 1,5 cm de la placa; subtítulo con letras
finas color ámbar, línea LED entre ambos y placa de aluminio anodizado con
esquinas redondeadas. Fuente Inter estática (blender/fonts/, SIL OFL 1.1).

Origen: centro del borde inferior de la placa, en el plano de la pared; frente
hacia -Y (web: +Z). Alto total PLATE[1].
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

PLATE = (4.7, 1.15, 0.04)       # ancho, alto, fondo (= caja de BrandSign.jsx)
LETTER_DEPTH = 0.04
STANDOFF = 0.015                # separación de las letras respecto a la placa

PLATE_M, EDGE, FACE, SUB, LINE = range(5)
MATS = []


def log(message):
    print(f'[sign] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Plate', '#10141c', metallic=0.7, roughness=0.42),
        P.new_material('LetterEdge', '#c9ced6', metallic=1.0, roughness=0.28),
        P.new_material('LetterFace', '#e6fbff', emission='#cdf4ff', emission_strength=6.0),
        P.new_material('SubtitleFace', '#ffe2b3', emission='#ffc979', emission_strength=4.0),
        P.new_material('LedLine', '#4fd1ff', emission='#4fd1ff', emission_strength=5.0),
    ]
    P.add_surface_detail(mats[PLATE_M], 'brushed', scale=(2.0, 500.0, 500.0))
    P.add_surface_detail(mats[EDGE], 'brushed', scale=(2.0, 700.0, 700.0))
    return mats


def front(bm, y, z=0.0):
    """Lleva una pieza construida en XY (frente +Z) a la pared: frente hacia -Y."""
    return P.place(bm, (0, y, z), (math.pi / 2, 0, 0))


def channel_letters(text, size, depth, spacing, z, face_material, resolution=6, weight='SemiBold'):
    bm = P.text_mesh(text, size, depth=depth, spacing=spacing, resolution=resolution, weight=weight)
    front(bm, -(PLATE[2] + STANDOFF), z)
    # Cara frontal luminosa (normal hacia -Y); cantos de aluminio.
    P.assign_by_normal(bm, lambda n, c: face_material if n.y < -0.9 else EDGE)
    return bm


def build_sign():
    width, height, depth = PLATE
    plate = P.rounded_box((width, height, depth), corner_radius=0.05, top_bevel=0.006,
                          corner_segments=4, edge_segments=2)
    front(P.set_material(plate, PLATE_M), 0.0)
    P.place(plate, (0, -depth / 2, 0))
    parts = [plate]
    parts.append(channel_letters('SHOWROOM 3D', 0.46, LETTER_DEPTH, 1.04, 0.13, FACE))
    parts.append(channel_letters('TECH EXPERIENCE', 0.12, 0.012, 1.55, -0.33, SUB, resolution=4, weight='Medium'))
    line = P.rounded_box((3.3, 0.012, 0.004), corner_radius=0.004, corner_segments=2)
    parts.append(P.place(P.set_material(line, LINE), (0, -depth - 0.002, -0.17), (math.pi / 2, 0, 0)))
    merged = P.merge(*parts)
    P.place(merged, (0, 0, height / 2))  # origen en el borde inferior
    return P.make('Sign', merged, MATS)


SHOTS = [
    dict(name='heroe', direction=(-0.4, -1.0, 0.1), margin=0.75),
    dict(name='detalle', direction=(0.6, -1.0, 0.25), margin=0.3, target_offset=(-1.2, 0, 0.05)),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    sign = build_sign()
    P.build_asset('sign', [sign], [], P.product_paths(HERE, 'sign'), texture_size=1024, shots=SHOTS,
                  render=RENDER, ao_distance=0.08, log=log, studio_scale=2.4)


main()
