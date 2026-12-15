"""
Exhibidores de los productos (hito M6, paso 1).

Ejecutar desde proyecto/:  node blender/run.mjs pedestals.py [--no-render]

Reemplazan el cilindro de Pedestal.jsx; el aro y el halo con shaders GLSL (S4b)
los sigue dibujando la web encima. Dos tamaños (PEDESTALS en sceneConfig.js):
- PedestalStandard: r 0,6 m, alto 1 m.
- PedestalCompact:  r 0,45 m, alto 0,7 m.

Cada uno: zócalo oscuro retranqueado con una franja LED que ilumina el piso,
tambor de superficie sólida blanca algo cónico (r en la base, 0,97·r arriba),
banda de acero cepillado y tapa de cuarzo oscuro. La cara superior queda
exactamente a la altura del exhibidor y su borde en el radio r: ahí se apoya
el aro luminoso de la web (torus de radio r en y = alto) y encima el producto.
Ninguna pieza pasa de r·1,05, el radio del collider (colliderLayout.js).

Origen de cada nodo: centro de la base, en el suelo. Ambos nodos van en el
origen del GLB (la web clona el que corresponde a cada producto); solo se separan
para hornear: uno dentro del otro, el alto oscurecía por completo al bajo.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()
MODELS = os.path.join(os.path.dirname(HERE), 'public', 'models')

# nombre del nodo, radio, alto (= PEDESTALS en src/config/sceneConfig.js)
SIZES = [('PedestalStandard', 0.6, 1.0), ('PedestalCompact', 0.45, 0.7)]
PLINTH_H = 0.06       # zócalo
PLINTH_INSET = 0.1    # radio del zócalo = (1 − inset)·r
TOP_TAPER = 0.97      # radio del tambor arriba = 0,97·r
BAND = (0.05, 0.035)  # banda de acero: de alto − 0,05 a alto − 0,035
CAP_T = 0.035         # tapa de cuarzo
SEGMENTS = 64
TEXTURE_SIZE = 512
UV_MARGIN = 18 / TEXTURE_SIZE  # más del doble del margen del horneado (8 px): ver unwrap_atlas

SOLID, QUARTZ, STEEL, DARK, LED = range(5)
MATS = []


def log(message):
    print(f'[pedestals] {message}', flush=True)


def materials():
    mats = [
        P.new_material('SolidSurface', '#f2f4f7', roughness=0.22),
        P.new_material('Quartz', '#1c2129', metallic=0.1, roughness=0.3),
        P.new_material('Steel', '#9aa0a8', metallic=0.9, roughness=0.3),
        P.new_material('Recess', '#15181d', roughness=0.6),
        P.new_material('LedStrip', '#4fd1ff', emission='#4fd1ff', emission_strength=4.0),
    ]
    P.add_surface_detail(mats[QUARTZ], 'grain', roughness_range=(0.22, 0.38))
    P.add_surface_detail(mats[STEEL], 'brushed', scale=(500.0, 500.0, 2.0))  # cepillado en vertical
    return mats


def lathe(profile, material, cap_start=False, cap_end=False):
    return P.set_material(P.lathe(profile, segments=SEGMENTS, cap_start=cap_start, cap_end=cap_end), material)


def build_pedestal(name, r, h):
    top_r = TOP_TAPER * r
    band_bottom, band_top = h - BAND[0], h - BAND[1]
    plinth_r = (1 - PLINTH_INSET) * r
    parts = [
        # Zócalo oscuro retranqueado (sombra bajo el tambor) y franja LED.
        lathe([(plinth_r, 0.0), (plinth_r, PLINTH_H)], DARK),
        lathe([(plinth_r + 0.002, 0.022), (plinth_r + 0.002, 0.034)], LED),
        # Tambor: base cerrada con chaflán y laterales algo cónicos.
        lathe([(0.0, PLINTH_H), (r - 0.008, PLINTH_H), (r, PLINTH_H + 0.008), (top_r, band_bottom)], SOLID),
        # Banda de acero cepillado bajo la tapa.
        lathe([(top_r, band_bottom), (top_r, band_top)], STEEL),
        # Tapa de cuarzo: sobresale hasta r con canto redondeado; cara superior plana en y = h.
        lathe([(top_r, band_top), (r - 0.004, band_top + 0.001), (r, band_top + 0.005), (r, h - 0.006),
               (r - 0.006, h), (0.0, h)], QUARTZ),
    ]
    return P.make(name, P.merge(*parts), MATS)


def import_glb(name, location):
    """Producto ya exportado encima del exhibidor (solo para el render)."""
    path = os.path.join(MODELS, f'{name}.glb')
    if not os.path.exists(path):
        log(f'(sin {name}.glb para el render)')
        return
    before = set(P.bpy.data.objects)
    P.bpy.ops.import_scene.gltf(filepath=path)
    root = P.bpy.data.objects.new(f'_{name}', None)
    P.bpy.context.scene.collection.objects.link(root)
    for obj in P.bpy.data.objects:
        if obj not in before and obj.parent is None and obj is not root:
            obj.parent = root
    root.location = location


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    pedestals = [build_pedestal(name, r, h) for name, r, h in SIZES]
    paths = P.product_paths(HERE, 'pedestals')
    P.build_asset('pedestals', pedestals, [], paths, texture_size=TEXTURE_SIZE, render=False, ao_distance=0.2,
                  bake_spacing=3.0, uv_margin=UV_MARGIN, log=log)
    if not RENDER:
        return
    log('Renders…')
    # Uno al lado del otro, con un producto encima (contexto; no se exporta).
    spacing = 0.8
    for obj, (_, r, h), product in zip(pedestals, SIZES, ('laptop', 'smartwatch')):
        obj.location.x = -spacing if r > 0.5 else spacing
        import_glb(product, (obj.location.x, 0, h))
    P.build_studio(scale=2.0)
    renders = os.path.join(HERE, 'renders')
    P.render_shot(os.path.join(renders, 'pedestals_heroe.png'),
                  **P.framed_shot(pedestals, (-0.45, -1.0, 0.42), margin=0.85))
    P.render_shot(os.path.join(renders, 'pedestals_frente.png'),
                  **P.framed_shot(pedestals, (0.0, -1.0, 0.08), margin=0.8))
    P.render_shot(os.path.join(renders, 'pedestals_detalle.png'),
                  **P.framed_shot([pedestals[1]], (0.3, -1.0, 0.25), margin=0.32, target_offset=(0, 0, 0.3)))


main()
