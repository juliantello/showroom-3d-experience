"""
Contenido de las vitrinas (hito M4, paso 2).

Ejecutar desde proyecto/:  node blender/run.mjs stock.py [--no-render]
Por cada tema (phones, audio, gaming) arma los productos y cajas del catálogo
(lib/catalog_items.py) en los 4 niveles de la vitrina, con etiquetas de nombre,
y exporta public/models/stock-<tema>.glb con el mismo origen que vitrine.glb.

Rendimiento (static batching): todo el contenido de una vitrina se une en UN
objeto; el GLB queda con una primitiva por material (≈ 5-9 llamadas de dibujo
en lugar de cientos). Dos canales UV:
- Art: la UV hecha a mano del troquel (cajas y etiquetas → atlas de arte).
- AO:  Smart UV Project de todo el contenido, para la oclusión horneada.

Antes de unir se comprueba que nada choque y que todo quepa en el interior
(mismos valores que VITRINE_INTERIOR de src/data/storeLayout.js).
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import bpy  # noqa: E402
import catalog_items as C  # noqa: E402
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()
OUT = os.path.join(HERE, 'out')
RENDERS = os.path.join(HERE, 'renders')
MODELS = os.path.join(os.path.dirname(HERE), 'public', 'models')
ATLAS = os.path.join(OUT, 'textures', 'stock_atlas.png')

# Interior de vitrine.py en coordenadas de Blender (frente hacia -Y).
LEVELS = (0.35, 0.72, 1.09, 1.46)
CLEAR_HEIGHT = 0.34
HALF_WIDTH = 1.16
FRONT_Y, BACK_Y = -0.17, 0.21
CENTER_Y = 0.02
TAG_Y, TAG_LEAN = -0.15, -0.35

# Distribución: (nivel, clave, x, opciones). Las claves son productos (C.ITEMS),
# cajas (C.BOXES) o etiquetas ('tag:<clave>'). Opciones: lying (caja acostada),
# stack (apiladas), rz (giro en Z), y (profundidad).
LAYOUTS = {
    'phones': [
        (3, 'nubra_one', -0.85, {}), (3, 'nubra_one', -0.75, {}), (3, 'tag:nubra_one', -0.8, {}),
        (3, 'nubra_lite', -0.35, {}), (3, 'nubra_lite', -0.25, {}), (3, 'tag:nubra_lite', -0.3, {}),
        (3, 'nubra_pro', 0.15, {}), (3, 'nubra_pro', 0.25, {}), (3, 'tag:nubra_pro', 0.2, {}),
        (3, 'nubra_watch', 0.7, {'rz': 0.1}), (3, 'nubra_watch', 0.86, {'rz': -0.08}),
        (3, 'tag:nubra_watch', 0.78, {}),
        (2, 'nubra_one', -0.85, {'lying': True, 'stack': 3}), (2, 'nubra_lite', -0.6, {'lying': True, 'stack': 3}),
        (2, 'nubra_pro', -0.35, {'lying': True, 'stack': 3}), (2, 'PowerBank', 0.0, {'stack': 3}),
        (2, 'tag:orbik_charge', 0.0, {}), (2, 'nubra_watch', 0.4, {'stack': 2}), (2, 'nubra_watch', 0.58, {}),
        (2, 'PowerBank', 0.85, {'rz': 0.15}), (2, 'PowerBank', 0.96, {'rz': -0.1}),
        *[(1, key, -0.9 + 0.1 * k, {}) for k, key in enumerate(['nubra_one', 'nubra_lite', 'nubra_pro'] * 2)],
        (1, 'nubra_watch', 0.2, {'rz': 0.12}), (1, 'nubra_watch', 0.36, {}), (1, 'nubra_watch', 0.52, {'rz': -0.12}),
        (1, 'PowerBank', 0.85, {'stack': 2}), (1, 'PowerBank', 1.0, {'rz': 0.2}),
        (0, 'nubra_one', -0.9, {'lying': True, 'stack': 4}), (0, 'nubra_lite', -0.7, {'lying': True, 'stack': 4}),
        (0, 'nubra_pro', -0.5, {'lying': True, 'stack': 4}), (0, 'nubra_watch', -0.1, {'stack': 3}),
        (0, 'nubra_watch', 0.1, {'stack': 2}), (0, 'nubra_pro', 0.5, {}), (0, 'nubra_pro', 0.6, {}),
        (0, 'nubra_pro', 0.7, {}), (0, 'PowerBank', 0.95, {'stack': 4}),
    ],
    'audio': [
        (3, 'SmartSpeaker', -0.85, {}), (3, 'tag:vexo_home', -0.85, {}),
        (3, 'EarbudsCase', -0.4, {}), (3, 'tag:vexo_buds', -0.4, {}),
        (3, 'PortableSpeaker', 0.1, {}), (3, 'tag:vexo_go', 0.1, {}),
        (3, 'vexo_studio', 0.7, {}), (3, 'tag:vexo_studio', 0.7, {}),
        (2, 'vexo_buds', -0.9, {}), (2, 'vexo_buds', -0.78, {}), (2, 'vexo_buds', -0.66, {}),
        (2, 'SmartSpeaker', -0.3, {}), (2, 'SmartSpeaker', -0.15, {}),
        (2, 'PortableSpeaker', 0.25, {}), (2, 'PortableSpeaker', 0.5, {}),
        (2, 'vexo_buds', 0.85, {'lying': True, 'stack': 3}),
        (1, 'vexo_studio', -0.8, {}), (1, 'vexo_studio', -0.55, {}), (1, 'vexo_studio', -0.3, {}),
        (1, 'EarbudsCase', 0.1, {}), (1, 'vexo_buds', 0.5, {}), (1, 'vexo_buds', 0.62, {}),
        (1, 'SmartSpeaker', 0.9, {}),
        (0, 'vexo_studio', -0.8, {'lying': True, 'stack': 2}), (0, 'vexo_studio', -0.5, {'lying': True, 'stack': 2}),
        (0, 'vexo_buds', -0.15, {'lying': True, 'stack': 4}), (0, 'PortableSpeaker', 0.25, {}),
        (0, 'PortableSpeaker', 0.5, {}), (0, 'SmartSpeaker', 0.8, {}), (0, 'SmartSpeaker', 0.95, {}),
    ],
    'gaming': [
        (3, 'Console', -0.75, {'y': 0.04}), (3, 'tag:kairo_neo', -0.75, {}),
        (3, 'ControllerBlack', -0.45, {'rz': 0.15}), (3, 'ControllerWhite', -0.22, {'rz': -0.15}),
        (3, 'tag:kairo_pad', -0.33, {}),
        (3, 'Keyboard', 0.2, {}), (3, 'tag:orbik_keys', 0.2, {}),
        (3, 'Mouse', 0.5, {}), (3, 'tag:orbik_glide', 0.5, {}),
        (3, 'kairo_neo', 0.9, {}),
        (2, 'kairo_neo', -0.85, {}), (2, 'kairo_neo', -0.45, {}),
        (2, 'ControllerBlack', 0.0, {'rz': -0.1}), (2, 'ControllerWhite', 0.2, {'rz': 0.1}),
        (2, 'Mouse', 0.45, {'rz': 0.1}), (2, 'Mouse', 0.55, {'rz': -0.1}), (2, 'Keyboard', 0.88, {}),
        (1, 'Console', -0.8, {'y': 0.04}), (1, 'Keyboard', -0.4, {}), (1, 'Mouse', 0.0, {}),
        (1, 'kairo_neo', 0.45, {}), (1, 'PowerBank', 0.85, {'stack': 2}), (1, 'tag:orbik_charge', 0.85, {}),
        (0, 'kairo_neo', -0.75, {'lying': True, 'stack': 2}), (0, 'kairo_neo', -0.3, {'lying': True, 'stack': 2}),
        (0, 'Console', 0.2, {'y': 0.04}), (0, 'Keyboard', 0.7, {}),
    ],
}


def log(message):
    print(f'[stock] {message}', flush=True)


def render_atlas():
    """Fotos + atlas de cajas y etiquetas (una vez para los tres temas)."""
    P.reset_scene()
    C.reset_caches()
    P.setup_cycles()
    C.materials()
    P.build_studio(scale=1.6)
    photos = C.photograph(dict(models_dir=MODELS), os.path.join(OUT, 'textures', 'photos'))
    _, layout, side = C.build_art_atlas(photos, ATLAS, tags=C.TAGS)
    return layout, side


class Builder:
    """Prototipos de cada pieza y copias colocadas por coordenadas de vitrina."""

    def __init__(self, layout, side):
        self.layout, self.side = layout, side
        self.items = dict(C.ITEMS)
        self.protos = {}
        self.placed = []

    def proto(self, key):
        if key not in self.protos:
            if key.startswith('tag:'):
                obj = C.package(C.design(f'tag_{key[4:]}'), self.layout, self.side, name=f'Proto_{key[4:]}')
            elif key in self.items:
                obj = self.items[key]()
            else:
                obj = C.package(C.design(key), self.layout, self.side)
            obj.hide_render = True
            self.protos[key] = obj
        return self.protos[key]

    def spawn(self, key):
        proto = self.proto(key)
        obj = proto.copy()
        obj.data = proto.data.copy()
        obj.hide_render = False
        bpy.context.scene.collection.objects.link(obj)
        self.placed.append(obj)
        return obj

    @staticmethod
    def put(obj, x, y, z, rotation):
        """Coloca obj con su caja centrada en (x, y) y apoyada en z. Devuelve la altura de su tope."""
        obj.rotation_euler = rotation
        obj.location = (0, 0, 0)
        low, high = P.world_bounds([obj])
        obj.location = (x - (low.x + high.x) / 2, y - (low.y + high.y) / 2, z - low.z)
        return z + high.z - low.z

    def add(self, level, key, x, lying=False, stack=1, rz=0.0, y=CENTER_Y):
        z = LEVELS[level]
        if key.startswith('tag:'):
            self.put(self.spawn(key), x, TAG_Y, z, (TAG_LEAN, 0, 0))
            return
        for _ in range(stack):
            # Acostada: frente hacia arriba y el costado derecho (marca y modelo) hacia el visitante.
            rotation = (-math.pi / 2, 0, -math.pi / 2 + rz) if lying else (0, 0, rz)
            z = self.put(self.spawn(key), x, y, z, rotation)

    def check(self):
        """Todo dentro del interior y sin choques entre piezas (las pilas solo se tocan)."""
        boxes = [(obj.name, *P.world_bounds([obj])) for obj in self.placed]
        errors = []
        for name, low, high in boxes:
            level = max(lv for lv in LEVELS if lv <= low.z + 1e-4)
            if (low.x < -HALF_WIDTH or high.x > HALF_WIDTH or low.y < FRONT_Y or high.y > BACK_Y
                    or high.z > level + CLEAR_HEIGHT + 1e-4):
                errors.append(f'{name} fuera del interior ({low[:]} .. {high[:]})')
        for i, (a, alow, ahigh) in enumerate(boxes):
            for b, blow, bhigh in boxes[i + 1:]:
                if all(min(ahigh[k], bhigh[k]) - max(alow[k], blow[k]) > 0.001 for k in range(3)):
                    errors.append(f'{a} choca con {b}')
        if errors:
            raise ValueError('\n'.join(errors))

    def batch(self, name):
        """Une todas las copias en un objeto (una primitiva por material al exportar)."""
        for obj in self.placed:
            layers = obj.data.uv_layers
            if C.ART_UV not in layers:
                layers.new(name=C.ART_UV)
            if 'AO' not in layers:
                layers.new(name='AO')
        for proto in self.protos.values():
            mesh = proto.data
            bpy.data.objects.remove(proto, do_unlink=True)
            bpy.data.meshes.remove(mesh)
        P.select_only(self.placed)
        bpy.ops.object.join()
        stock = bpy.context.view_layer.objects.active
        stock.name = stock.data.name = name
        # El objeto unido hereda la transformación de la pieza activa: se aplica a
        # la malla para que el nodo quede en el origen de la vitrina (identidad).
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        layers = stock.data.uv_layers
        layers.active = layers['AO']
        layers['AO'].active_render = True
        return stock


def uv_image(nodes, links, image, uv_name):
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    uv = nodes.new('ShaderNodeUVMap')
    uv.uv_map = uv_name
    links.new(uv.outputs['UV'], tex.inputs['Vector'])
    return tex


def baked_material(mat, ao, art=None):
    """Material de exportación: color (o atlas de arte en UV Art) + oclusión en UV AO."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    old = nodes.get('Principled BSDF')
    keep = {key: (old.inputs[key].default_value[:] if hasattr(old.inputs[key].default_value, '__len__')
                  else old.inputs[key].default_value)
            for key in ('Base Color', 'Metallic', 'Roughness', 'Emission Color', 'Emission Strength')}
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    for key, value in keep.items():
        bsdf.inputs[key].default_value = value
    links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    if art is not None:
        links.new(uv_image(nodes, links, art, C.ART_UV).outputs['Color'], bsdf.inputs['Base Color'])
    split = nodes.new('ShaderNodeSeparateColor')
    group = nodes.new('ShaderNodeGroup')
    group.node_tree = P.gltf_output_group()
    links.new(uv_image(nodes, links, ao, 'AO').outputs['Color'], split.inputs['Color'])
    links.new(split.outputs['Red'], group.inputs['Occlusion'])


def build_theme(theme, layout, side):
    P.reset_scene()
    C.reset_caches()
    log(f'{theme}: Cycles en {P.setup_cycles()}')
    C.materials()
    atlas = bpy.data.images.load(ATLAS)
    C.packaging_material(atlas)

    builder = Builder(layout, side)
    for level, key, x, options in LAYOUTS[theme]:
        builder.add(level, key, x, **options)
    builder.check()
    log(f'{theme}: {len(builder.placed)} piezas colocadas sin choques')

    stock = builder.batch('Stock')
    P.triangulate_ngons(stock)
    P.unwrap_atlas([stock], margin=0.002)
    P.finish_shading(stock)
    mats = [m for m in stock.data.materials if m]
    ao = P.bake([stock], mats, P.new_bake_image(f'stock_{theme}_ao', 2048), 'AO', samples=192,
                filepath=os.path.join(OUT, 'textures', f'stock_{theme}_ao.png'), ao_distance=0.06)
    for mat in mats:
        baked_material(mat, ao, atlas if mat.get('packaging') else None)

    tris = P.triangle_count(stock)
    size = P.export_glb([stock], os.path.join(MODELS, f'stock-{theme}.glb'))
    log(f'{theme}: {tris} triángulos, {len(mats)} materiales, GLB {size / 1024:.0f} KB')

    if RENDER:
        bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'vitrine.glb'))
        P.build_studio(scale=2.4)
        everything = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH' and obj.name != 'Ciclorama']
        P.render_shot(os.path.join(RENDERS, f'stock_{theme}.png'),
                      **P.framed_shot(everything, (-0.3, -1.0, 0.12), lens=50, margin=0.9))
        P.render_shot(os.path.join(RENDERS, f'stock_{theme}_detalle.png'),
                      **P.framed_shot([stock], (0.15, -1.0, 0.1), lens=50, margin=0.35, target_offset=(-0.45, 0, 0.5)))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f'stock-{theme}.blend'), compress=True)


def main():
    layout, side = render_atlas()
    log(f'Atlas de cajas y etiquetas: {side:.2f} m')
    for theme in LAYOUTS:
        build_theme(theme, layout, side)


main()
