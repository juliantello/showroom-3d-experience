"""
Reloj inteligente con correa deportiva enrollada en un cojín (hito M2).

Ejecutar desde proyecto/:  node blender/run.mjs smartwatch.py [--no-render]
Medidas de los Sprint 1-2: caja 0,15 × 0,18 × 0,045 m (escala de exhibición ~3×).

Técnicas: caja con bisel trasero grande (forma de "píldora" del reloj),
cristal frontal con canto curvo, corona moleteada (torno con estrías),
correa como barrido (sweep) de un perfil a lo largo de un contorno cerrado
alrededor del cojín y materiales de tela con detalle horneado.
"""

import math
import os
import sys

from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

CW, CH, CD = 0.15, 0.18, 0.04        # caja: ancho, alto, grosor
PILLOW = dict(width=0.24, depth=0.15, height=0.2)
STRAP = dict(width=0.12, thickness=0.012)
LIFT = STRAP['thickness']              # la correa pasa bajo el cojín: todo sube su grosor
CASE_CENTER = (0, -(PILLOW['depth'] / 2 + STRAP['thickness'] + CD / 2 + 0.002), LIFT + PILLOW['height'] / 2 + 0.002)

# Marco plano: X ancho, Y alto, Z grosor (pantalla hacia +Z). FINAL: de pie mirando a -Y.
FINAL = Matrix.Translation(CASE_CENTER) @ Matrix.Rotation(math.pi / 2, 4, 'X')

CASE, GLASS, CROWN, SENSOR = range(4)


def log(message):
    print(f'[smartwatch] {message}', flush=True)


def build_watch():
    mats = [
        P.new_material('Case', '#d9dce1', metallic=1.0, roughness=0.18),
        P.new_material('WatchGlass', '#050607', roughness=0.03),
        P.new_material('Crown', '#ff7a45', metallic=0.6, roughness=0.3),
        P.new_material('Sensor', '#15181d', roughness=0.1),
    ]
    case = P.rounded_box((CW, CH, CD), corner_radius=0.034, top_bevel=0.005, bottom_bevel=0.013,
                         corner_segments=12, edge_segments=4)
    glass = P.rounded_box((CW - 0.008, CH - 0.008, 0.006), corner_radius=0.03, top_bevel=0.0035,
                          corner_segments=12, edge_segments=3, delete_bottom=True)
    P.place(P.set_material(glass, GLASS), (0, 0, CD / 2 - 0.001))

    # Corona moleteada en el canto derecho (eje X) y botón lateral.
    crown = P.lathe(P.fillet([(0, 0), (0.0145, 0), (0.0145, 0.016), (0.012, 0.019), (0, 0.019)], 0.0015),
                    segments=64, ridges=dict(zmin=0.002, zmax=0.016, depth=0.0012))
    P.place(P.set_material(crown, CROWN), (CW / 2 - 0.004, 0.03, 0), (0, math.pi / 2, 0))
    button = P.rounded_box((0.012, 0.05, 0.012), corner_radius=0.0058, top_bevel=0.002, bottom_bevel=0.002,
                           corner_segments=4, edge_segments=2)
    P.place(button, (CW / 2, -0.035, 0), (0, math.pi / 2, 0))

    # Sensor trasero (cúpula de vidrio oscuro).
    sensor = P.lathe(P.fillet([(0, 0), (0.045, 0), (0.04, 0.004), (0, 0.0055)], 0.002), segments=48)
    P.place(P.set_material(sensor, SENSOR), (0, 0, -CD / 2 + 0.001), (math.pi, 0, 0))

    watch = P.make('Watch', P.transform(P.merge(case, glass, crown, button, sensor), FINAL), mats)
    face = P.panel(P.rounded_rect(0.12, 0.144, 0.022, 6))
    screen = P.make('Screen', P.transform(P.place(face, (0, 0, CD / 2 + 0.0053)), FINAL),
                    [P.screen_material('Screen', ('#000000', '#3bd8ff'), strength=0.8)], parent=watch)
    return watch, screen


def build_display():
    """Cojín de tela y correa deportiva enrollada a su alrededor."""
    mats = [P.new_material('Pillow', '#e9ecf1', roughness=0.9), P.new_material('Strap', '#ff5a1f', roughness=0.85)]
    P.add_surface_detail(mats[0], 'fabric')
    P.add_surface_detail(mats[1], 'fabric', scale=600.0)

    pillow = P.rounded_box((PILLOW['width'], PILLOW['depth'], PILLOW['height']), corner_radius=0.04,
                           top_bevel=0.035, bottom_bevel=0.012, corner_segments=8, edge_segments=5)
    P.place(pillow, (0, 0, LIFT + PILLOW['height'] / 2))

    # Contorno de la correa: rectángulo redondeado alrededor de la sección del cojín (plano YZ).
    t = STRAP['thickness']
    loop = P.rounded_rect(PILLOW['depth'] + t, PILLOW['height'] + t, 0.04, 8)
    path = [(0, y, z + LIFT + PILLOW['height'] / 2) for y, z in loop]
    profile = P.rounded_rect(t, STRAP['width'], 0.005, 3)
    strap = P.sweep(path, profile, closed_path=True, up=(1, 0, 0))
    return P.make('Display', P.merge(pillow, P.set_material(strap, 1)), mats)


SHOTS = [
    dict(name='heroe', direction=(-0.6, -1.0, 0.4), margin=0.9),
    dict(name='detalle', direction=(0.8, -1.0, 0.2), margin=0.45, target_offset=(0.04, -0.06, 0.0)),
    dict(name='trasera', direction=(0.6, 1.0, 0.35), margin=0.9, turn=True),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    log('Modelando…')
    watch, screen = build_watch()
    display = build_display()
    P.build_asset('smartwatch', [watch, display], [screen], P.product_paths(HERE, 'smartwatch'),
                  texture_size=1024, shots=SHOTS, thumbnail=dict(direction=(-0.5, -1.0, 0.3)), render=RENDER,
                  ao_distance=0.04, log=log)


main()
