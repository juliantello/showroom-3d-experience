"""
Mostrador de atención (hito M6, paso 1).

Ejecutar desde proyecto/:  node blender/run.mjs counter.py [--no-render]

Reemplaza las cajas de Counter.jsx. Cuerpo de superficie sólida blanca con
esquinas redondeadas, banda de listones de madera en el frente, cubierta de
cuarzo oscuro con vuelo, zócalo retranqueado con franja LED que ilumina el
piso, hueco de trabajo con repisa del lado del personal, monitor de caja y
terminal de pago.

El monitor mira hacia los clientes (girado hacia el centro de la sala): en el
S4c la web pondrá sobre su material `Screen` un quiosco HTML 3D. Su pantalla es
un nodo propio (`Screen`, hijo de `Monitor`) con UV 0..1, así la web conoce su
posición exacta. La terminal de pago tiene su pantalla (`TerminalScreen`).

Origen: centro de la base. -Y = frente (los clientes; +Z en la web), +Y = lado
del personal. Medidas = COUNTER en src/data/storeLayout.js: el cuerpo ocupa
exactamente la caja del collider (3,2 × 1,05 × 0,8 m); solo la cubierta vuela
5 cm (como la versión de primitivas). Lo comprueba tests/models.test.js.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()

WIDTH, HEIGHT, DEPTH = 3.2, 1.05, 0.8     # COUNTER.size
TOP_T = 0.05                              # cubierta
OVERHANG = 0.05
PLINTH = (0.08, 0.04)                     # alto y retranqueo del zócalo
CORNER = 0.06                             # radio de las esquinas en planta
BODY_TOP = HEIGHT - TOP_T

SLATS = dict(half_width=1.1, bottom=0.16, top=0.9, width=0.034, pitch=0.058, proud=0.018)
NICHE = dict(half_width=1.42, depth=0.46, bottom=0.14, top=0.86, shelf=0.5)

MONITOR = dict(x=0.95, y=-0.02, yaw=-0.3, tilt=math.radians(12), screen=(0.44, 0.275),
               bezel=0.012, chin=0.024, thick=0.022, pole=0.24)
TERMINAL = dict(x=-0.55, y=-0.2, yaw=0.25, tilt=math.radians(28))

SOLID, QUARTZ, WOOD, DARK, LED, METAL, PLASTIC, KEY = range(8)
MATS = []


def log(message):
    print(f'[counter] {message}', flush=True)


def materials():
    mats = [
        P.new_material('SolidSurface', '#f2f4f7', roughness=0.22),
        P.new_material('Quartz', '#1c2129', metallic=0.1, roughness=0.3),
        P.new_material('Wood', '#9a6a42', roughness=0.5),
        P.new_material('Recess', '#15181d', roughness=0.6),
        P.new_material('LedStrip', '#4fd1ff', emission='#4fd1ff', emission_strength=4.0),
        P.new_material('MonitorMetal', '#8a9099', metallic=0.9, roughness=0.3),
        P.new_material('MonitorBody', '#14171d', metallic=0.4, roughness=0.35),
        P.new_material('Keys', '#2a2e35', roughness=0.45),
    ]
    P.add_surface_detail(mats[QUARTZ], 'grain', roughness_range=(0.22, 0.38))
    P.add_wood_detail(mats[WOOD], colors=('#6e4529', '#a87a4e'), scale=30.0)
    P.add_surface_detail(mats[METAL], 'brushed', scale=(2.0, 500.0, 500.0))
    return mats


def box(size, center, material, radius=0.0, bevel=0.0, rotation=(0, 0, 0), segments=3,
        delete_bottom=False):
    bm = P.rounded_box(size, corner_radius=radius, top_bevel=bevel, bottom_bevel=bevel,
                       corner_segments=segments, edge_segments=2, delete_bottom=delete_bottom)
    return P.place(P.set_material(bm, material), center, rotation)


# --- Mueble -----------------------------------------------------------------------

def build_counter():
    parts = []
    plinth_h, inset = PLINTH
    # Cuerpo: del zócalo a la cubierta, esquinas redondeadas.
    body_h = BODY_TOP - plinth_h
    body = P.make('_cuerpo', box((WIDTH, DEPTH, body_h), (0, 0, plinth_h + body_h / 2), SOLID,
                                 radius=CORNER, segments=6), MATS)
    # Hueco de trabajo del lado del personal (+Y).
    n = NICHE
    cutter = box((2 * n['half_width'], n['depth'] + 0.02, n['top'] - n['bottom']),
                                  (0, DEPTH / 2 - n['depth'] / 2 + 0.01, (n['top'] + n['bottom']) / 2), DARK)  # caras del hueco: oscuras
    P.boolean_cut(body, [cutter])
    parts_obj = [body]

    # Repisa del hueco y fondo oscuro.
    parts.append(box((2 * n['half_width'], n['depth'], 0.025), (0, DEPTH / 2 - n['depth'] / 2, n['shelf']), SOLID,
                     bevel=0.003))
    # Zócalo retranqueado con la franja LED al frente.
    parts.append(box((WIDTH - 2 * inset, DEPTH - 2 * inset, plinth_h), (0, 0, plinth_h / 2), DARK,
                     radius=max(CORNER - inset, 0.01), delete_bottom=True))
    parts.append(box((WIDTH - 2 * inset - 0.1, 0.006, 0.012), (0, -DEPTH / 2 + inset - 0.003, 0.05), LED))

    # Cubierta de cuarzo con vuelo.
    parts.append(box((WIDTH + 2 * OVERHANG, DEPTH + 2 * OVERHANG, TOP_T), (0, 0, BODY_TOP + TOP_T / 2), QUARTZ,
                     radius=CORNER + OVERHANG, bevel=0.006, segments=6))

    # Banda de listones de madera en el frente, sobre un fondo oscuro.
    s = SLATS
    front = -DEPTH / 2
    parts.append(box((2 * s['half_width'] + 0.04, 0.004, s['top'] - s['bottom'] + 0.04),
                     (0, front - 0.002, (s['top'] + s['bottom']) / 2), DARK))
    count = int((2 * s['half_width'] - s['width']) / s['pitch']) + 1
    start = -(count - 1) * s['pitch'] / 2
    for i in range(count):
        x = start + i * s['pitch']
        parts.append(box((s['width'], s['proud'], s['top'] - s['bottom']),
                         (x, front - 0.004 - s['proud'] / 2, (s['top'] + s['bottom']) / 2), WOOD, radius=0.004,
                         segments=2))
    counter = P.make('Counter', P.merge(*parts), MATS)
    P.append_to_object(counter, _mesh_to_bmesh(body))
    for obj in parts_obj:
        P.bpy.data.objects.remove(obj, do_unlink=True)
    return counter


def _mesh_to_bmesh(obj):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    return bm


# --- Monitor de caja / quiosco ------------------------------------------------------

def build_monitor(screen_mat):
    m = MONITOR
    sw, sh = m['screen']
    outer_w = sw + 2 * m['bezel']
    outer_h = sh + m['bezel'] + m['chin']
    parts = [
        box((0.22, 0.17, 0.012), (0, 0.02, 0.006), METAL, radius=0.02, bevel=0.003),          # base
    ]
    pole = P.set_material(P.cylinder(0.018, m['pole'], segments=20), METAL)
    parts.append(P.place(pole, (0, 0.04, 0.012 + m['pole'] / 2)))
    # Cabeza: panel inclinado hacia atrás, frente hacia -Y (local).
    head_center = (0, 0.03, 0.012 + m['pole'] + outer_h / 2 - 0.05)
    tilt = (math.pi / 2 - m['tilt'], 0, 0)
    head = P.rounded_box((outer_w, outer_h, m['thick']), corner_radius=0.01, top_bevel=0.004, bottom_bevel=0.002,
                         corner_segments=3, edge_segments=2)
    parts.append(P.place(P.set_material(head, PLASTIC), head_center, tilt))
    monitor = P.make('Monitor', P.merge(*parts), MATS)

    # Pantalla: plano con UV 0..1 sobre la cara frontal del panel.
    screen = P.panel([(-sw / 2, -sh / 2), (sw / 2, -sh / 2), (sw / 2, sh / 2), (-sw / 2, sh / 2)])
    offset_up = (m['chin'] - m['bezel']) / 2      # la imagen queda algo más arriba que el centro del panel
    P.place(screen, (0, 0, 0), (math.pi / 2, 0, 0))   # vertical, normal hacia -Y
    import bmesh
    from mathutils import Matrix
    bmesh.ops.translate(screen, verts=screen.verts, vec=(0, -m['thick'] / 2 - 0.0008, offset_up))
    bmesh.ops.rotate(screen, verts=screen.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-m['tilt'], 4, 'X'))
    bmesh.ops.translate(screen, verts=screen.verts, vec=head_center)
    screen_obj = P.make('Screen', screen, [screen_mat], parent=monitor)
    monitor.location = (m['x'], m['y'], HEIGHT)
    monitor.rotation_euler.z = m['yaw']
    return monitor, screen_obj


def build_terminal(screen_mat):
    t = TERMINAL
    parts = [box((0.1, 0.12, 0.018), (0, 0, 0.009), PLASTIC, radius=0.015, bevel=0.003)]   # base de carga
    # Inclinada hacia el cliente (-Y): el extremo de la pantalla (+Y) queda alto.
    tilt = (t['tilt'], 0, 0)
    sin, cos = math.sin(t['tilt']), math.cos(t['tilt'])
    # El borde inferior del lado del cliente apoya sobre la base (z = 0,018).
    body_center = (0, 0.005, 0.018 + 0.085 * sin + 0.015 * cos)
    support_top = body_center[2] + 0.06 * sin - 0.015 * cos + 0.006
    parts.append(box((0.06, 0.03, support_top - 0.018), (0, body_center[1] + 0.06 * cos, (support_top + 0.018) / 2),
                     PLASTIC, radius=0.006, segments=2))
    body = P.rounded_box((0.082, 0.17, 0.03), corner_radius=0.012, top_bevel=0.004, bottom_bevel=0.003,
                         corner_segments=3, edge_segments=2)
    parts.append(P.place(P.set_material(body, PLASTIC), body_center, tilt))
    # Teclado: 4 × 3 teclas en la mitad delantera (hacia el cliente, -Y).
    rot = P.Euler(tilt, 'XYZ').to_matrix()
    for row in range(4):
        for col in range(3):
            local = P.Vector(((col - 1) * 0.022, -0.068 + row * 0.017, 0.016))
            center = P.Vector(body_center) + rot @ local
            parts.append(box((0.016, 0.011, 0.004), tuple(center), KEY, radius=0.002, segments=2, rotation=tilt))
    terminal = P.make('Terminal', P.merge(*parts), MATS)

    screen = P.panel([(-0.029, -0.036), (0.029, -0.036), (0.029, 0.036), (-0.029, 0.036)])
    local = P.Vector((0, 0.03, 0.0153))
    center = P.Vector(body_center) + rot @ local
    P.place(screen, tuple(center), tilt)
    screen_obj = P.make('TerminalScreen', screen, [screen_mat], parent=terminal)
    terminal.location = (t['x'], t['y'], HEIGHT)
    terminal.rotation_euler.z = t['yaw']
    return terminal, screen_obj


SHOTS = [
    dict(name='heroe', direction=(-0.55, -1.0, 0.45), margin=0.85),
    dict(name='frente', direction=(0.0, -1.0, 0.12), margin=0.8),
    dict(name='detalle', direction=(0.25, -1.0, 0.35), margin=0.22, target_offset=(0.55, 0, 0.45)),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    screen = P.screen_material('Screen', ('#0b2a5c', '#1e8fd9'), strength=1.4)
    terminal_screen = P.screen_material('TerminalScreen', ('#06343a', '#14b8a6'), strength=1.2)
    counter = build_counter()
    monitor, monitor_screen = build_monitor(screen)
    terminal, pay_screen = build_terminal(terminal_screen)
    P.build_asset('counter', [counter, monitor, terminal], [monitor_screen, pay_screen],
                  P.product_paths(HERE, 'counter'), texture_size=1024, shots=SHOTS, render=RENDER,
                  ao_distance=0.25, log=log, studio_scale=3.4)
    if RENDER:
        renders = os.path.join(HERE, 'renders')
        objects = [counter, monitor, terminal]
        P.render_shot(os.path.join(renders, 'counter_terminal.png'),
                      **P.framed_shot([terminal], (-0.3, -1.0, 0.8), margin=1.6))
        # Lado del personal: se gira todo (el ciclorama solo cubre un lado).
        pivot = P.bpy.data.objects.new('Giro', None)
        P.bpy.context.scene.collection.objects.link(pivot)
        for obj in objects:
            obj.parent = pivot
        pivot.rotation_euler.z = math.pi
        P.render_shot(os.path.join(renders, 'counter_personal.png'),
                      **P.framed_shot(objects, (0.5, -1.0, 0.55), margin=0.85))


main()
