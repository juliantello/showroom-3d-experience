"""
Teléfono inteligente sobre un soporte de acrílico (hito M2).

Ejecutar desde proyecto/:  node blender/run.mjs phone.py [--no-render]
Medidas de los Sprint 1-2: cuerpo 0,32 × 0,64 × 0,035 m, inclinado 0,18 rad
hacia atrás sobre un soporte de 0,40 × 0,22 × 0,06 m.

Técnicas: caja redondeada con biseles (cuerpo), materiales por orientación
de cara (vidrio frontal, vidrio trasero esmerilado, marco de titanio
cepillado), cortes booleanos (USB-C y altavoz), sólidos de revolución
(lentes) y piezas con forma de píldora (botones).
"""

import math
import os
import sys

from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

W, H, D = 0.32, 0.64, 0.035
TILT = -0.18
STAND = dict(width=0.4, depth=0.22, height=0.06, slot_floor=0.02)
CAMERA_PLATE = (0.075, 0.215)  # centro del módulo de cámaras (vista trasera: arriba a la izquierda)

# Marco plano de trabajo: X ancho, Y alto, Z grosor (pantalla hacia +Z).
# FINAL lo pone de pie (pantalla hacia -Y) con la base en z = 0.
FINAL = Matrix.Translation((0, 0, H / 2)) @ Matrix.Rotation(math.pi / 2, 4, 'X')

FRAME, FRONT, BACK, RING, GLASS, PLATE, FLASH = range(7)


def log(message):
    print(f'[phone] {message}', flush=True)


def materials():
    mats = [
        P.new_material('Frame', '#9aa0a8', metallic=1.0, roughness=0.3),
        P.new_material('FrontGlass', '#050607', roughness=0.04),
        P.new_material('BackGlass', '#2c3e57', roughness=0.4),
        P.new_material('LensRing', '#c9ced6', metallic=1.0, roughness=0.15),
        P.new_material('LensGlass', '#0b0f1a', metallic=0.2, roughness=0.03),
        P.new_material('CameraPlate', '#2c3e57', roughness=0.08),
        P.new_material('Flash', '#f1ead2', roughness=0.3),
    ]
    P.add_surface_detail(mats[FRAME], 'brushed', scale=(2.0, 900.0, 900.0))
    P.add_surface_detail(mats[BACK], 'grain', roughness_range=(0.32, 0.48))
    return mats


def pill(length, thickness, protrusion):
    """Botón lateral en forma de píldora (vertical, sobresale en X)."""
    bm = P.rounded_box((thickness, length, protrusion * 2), corner_radius=thickness / 2 * 0.95,
                       top_bevel=0.0015, bottom_bevel=0.0015, corner_segments=4, edge_segments=2)
    return P.transform(bm, Matrix.Rotation(math.pi / 2, 4, 'Y'))


def lens(radius, ring_index=RING, glass_index=GLASS):
    """Lente: anillo metálico + vidrio ligeramente abombado (torno, hacia +Z)."""
    ring = P.lathe(P.fillet([(0, 0), (radius + 0.007, 0), (radius + 0.008, 0.004), (radius + 0.007, 0.0075),
                             (0, 0.0075)], 0.0012), segments=48)
    glass = P.lathe(P.fillet([(0, 0), (radius, 0), (radius, 0.0078), (radius * 0.6, 0.0083), (0, 0.0085)], 0.001),
                    segments=48)
    return P.merge(P.set_material(ring, ring_index), P.set_material(glass, glass_index))


def build_phone(mats):
    body = P.rounded_box((W, H, D), corner_radius=0.045, top_bevel=0.006, bottom_bevel=0.006,
                         corner_segments=10, edge_segments=3)
    P.assign_by_normal(body, lambda n, c: FRONT if n.z > 0.999 else BACK if n.z < -0.999 else FRAME)

    # Botones laterales: acción y volumen a la izquierda, encendido a la derecha.
    parts = []
    for y, length in ((0.22, 0.03), (0.15, 0.055), (0.08, 0.055)):
        parts.append(P.place(pill(length, 0.0115, 0.003), (-W / 2, y, 0)))
    parts.append(P.place(pill(0.08, 0.0115, 0.003), (W / 2, 0.12, 0)))

    # Módulo de cámaras (trasera, z negativa).
    px, py = CAMERA_PLATE
    plate = P.rounded_box((0.14, 0.14, 0.006), corner_radius=0.035, top_bevel=0.0015, bottom_bevel=0.0015,
                          corner_segments=8, edge_segments=2)
    P.set_material(plate, PLATE)
    parts.append(P.place(plate, (px, py, -D / 2 - 0.002)))
    plate_surface = -D / 2 - 0.005
    for dx, dy in ((-0.032, 0.032), (-0.032, -0.032), (0.03, 0.0)):
        parts.append(P.place(lens(0.019), (px + dx, py + dy, plate_surface + 0.0008), (math.pi, 0, 0)))
    flash = P.lathe(P.fillet([(0, 0), (0.008, 0), (0.008, 0.001), (0, 0.0012)], 0.0005), segments=24)
    parts.append(P.place(P.set_material(flash, FLASH), (px + 0.034, py + 0.046, plate_surface + 0.0003),
                         (math.pi, 0, 0)))

    # Isla de la cámara frontal sobre la pantalla.
    island = P.rounded_box((0.07, 0.02, 0.0006), corner_radius=0.0099, corner_segments=6)
    parts.append(P.place(P.set_material(island, FRONT), (0, H / 2 - 0.046, D / 2 + 0.0009)))

    phone = P.make('Phone', P.transform(body, FINAL), mats,
                   location=(0, 0, STAND['slot_floor'] + 0.0005), rotation=(TILT, 0, 0))

    # Cortes: puerto USB-C y rejilla del altavoz en el canto inferior.
    usb = P.rounded_box((0.03, 0.0095, 0.02), corner_radius=0.0045, corner_segments=6)
    cutters = [P.transform(P.place(usb, (0, -H / 2, 0), (math.pi / 2, 0, 0)), FINAL)]
    for side in (-1, 1):
        for k in range(5):
            hole = P.cylinder(0.0022, 0.02, 12)
            cutters.append(P.transform(P.place(hole, (side * (0.045 + 0.012 * k), -H / 2, 0), (math.pi / 2, 0, 0)),
                                       FINAL))
    P.boolean_cut(phone, cutters)
    P.append_to_object(phone, P.transform(P.merge(*parts), FINAL))

    screen = P.panel(P.rounded_rect(0.296, 0.592, 0.034, 6))
    screen = P.make('Screen', P.transform(P.place(screen, (0, 0, D / 2 + 0.0003)), FINAL),
                    [P.screen_material('Screen', ('#3a1c8c', '#c2408f'))], parent=phone)
    return phone, screen


def build_stand():
    s = STAND
    block = P.rounded_box((s['width'], s['depth'], s['height']), corner_radius=0.02, top_bevel=0.004,
                          bottom_bevel=0.002, corner_segments=8, edge_segments=2)
    stand = P.make('Stand', P.place(block, (0, 0, s['height'] / 2)),
                   [P.new_material('Acrylic', '#cfe9ff', roughness=0.05, alpha=0.35)])
    slot = P.rounded_box((0.34, 0.042, 0.2), corner_radius=0.006, corner_segments=4)
    slot = P.transform(slot, Matrix.Translation((0, 0, s['slot_floor'])) @ Matrix.Rotation(TILT, 4, 'X')
                       @ Matrix.Translation((0, 0, 0.1)))
    P.boolean_cut(stand, [slot])
    return stand


SHOTS = [
    dict(name='heroe', direction=(-0.6, -1.0, 0.35), margin=1.0),
    dict(name='detalle', direction=(1.0, -0.45, 0.15), margin=0.4, target_offset=(0.1, 0, -0.12)),
    dict(name='trasera', direction=(0.5, 1.0, 0.3), margin=1.0, turn=True),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    log('Modelando…')
    phone, screen = build_phone(materials())
    stand = build_stand()
    P.build_asset('phone', [phone, stand], [screen], P.product_paths(HERE, 'phone'), texture_size=1024,
                  shots=SHOTS, thumbnail=dict(direction=(-0.5, -1.0, 0.25)), render=RENDER, ao_distance=0.05,
                  log=log)


main()
