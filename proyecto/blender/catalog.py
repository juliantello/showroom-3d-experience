"""
Catálogo de productos pequeños y empaques (hito M4, paso 1: revisión visual).

Ejecutar desde proyecto/:  node blender/run.mjs catalog.py
1. Fotografía los productos de las cajas (fondo transparente).
2. Compone el arte de las 7 cajas sobre sus troqueles en un atlas de 2048 px.
3. Construye los 9 productos sueltos y las 7 cajas con UV hechas a mano.
4. Renderiza la hoja del catálogo y un detalle, y guarda out/catalog.blend
   (el paso 2 arma con esto el contenido de cada vitrina).
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import bpy  # noqa: E402
import catalog_items as C  # noqa: E402
import pipeline as P  # noqa: E402

RENDERS = os.path.join(HERE, 'renders')
OUT = os.path.join(HERE, 'out')
MODELS = os.path.join(os.path.dirname(HERE), 'public', 'models')


def log(message):
    print(f'[catalog] {message}', flush=True)


def row(objects, y, gap=0.06):
    """Coloca los objetos en fila (centrados en X) a la profundidad y."""
    widths = []
    for obj in objects:
        low, high = P.world_bounds([obj])
        widths.append((high.x - low.x, (high.x + low.x) / 2 - obj.location.x))
    total = sum(w for w, _ in widths) + gap * (len(objects) - 1)
    x = -total / 2
    for obj, (width, offset) in zip(objects, widths):
        obj.location.x = x + width / 2 - offset
        obj.location.y = y
        x += width + gap


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    C.materials()
    P.build_studio(scale=1.6)

    log('Fotos de producto para las cajas…')
    photos = C.photograph(dict(models_dir=MODELS), os.path.join(OUT, 'textures', 'photos'))

    log('Atlas de arte de las cajas…')
    atlas_path = os.path.join(RENDERS, 'catalogo_empaques.png')
    image, layout, side = C.build_art_atlas(photos, atlas_path)
    log(f'Atlas: {len(C.BOXES)} troqueles en {side:.2f} m ({2048 / side:.0f} px/m)')
    C.packaging_material(image)

    log('Modelando…')
    items = [build() for _, build in C.ITEMS]
    boxes = [C.package(design, layout, side) for design in C.BOXES]
    tris = {obj.name: P.triangle_count(obj) for obj in items + boxes}
    log(f'Triángulos: {sum(tris.values())} {tris}')

    row(boxes, 0.28, gap=0.05)
    row(items, -0.12, gap=0.06)
    everything = items + boxes
    P.render_shot(os.path.join(RENDERS, 'catalogo_hoja.png'),
                  **P.framed_shot(everything, (-0.15, -1.0, 0.55), lens=50, resolution=(1800, 1000), margin=0.62))
    small = [obj for obj in items if obj.name in ('ControllerBlack', 'ControllerWhite', 'Mouse')]
    P.render_shot(os.path.join(RENDERS, 'catalogo_detalle.png'),
                  **P.framed_shot(small, (-0.2, -1.0, 0.8), lens=60, resolution=(1800, 1000), margin=0.8))
    boxes_front = [obj for obj in boxes if obj.name.startswith('Box_nubra') or obj.name == 'Box_vexo_buds']
    P.render_shot(os.path.join(RENDERS, 'catalogo_cajas.png'),
                  **P.framed_shot(boxes_front, (-0.35, -1.0, 0.3), lens=60, resolution=(1800, 1000), margin=0.6))

    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'catalog.blend'), compress=True)
    log('Listo')


main()
