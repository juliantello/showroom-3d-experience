"""
Follaje con hojas recortadas (setos y copas de exterior.py).

Un arbusto con miles de hojas modeladas no cabe en una web: se modelan unos pocos
ramilletes, se renderizan una vez con fondo transparente a una textura y esa textura
se reparte en tarjetas (un rectángulo cada una) sobre la superficie del arbusto.

- `leaf_texture`: cuatro ramilletes (atlas de 2 × 2) vistos desde arriba.
- `leaf_material`: recorte de alfa (MASK, sin ordenar transparencias), doble cara.
- `LeafCards`: reparte las tarjetas. Sus normales no son las del rectángulo sino las
  del volumen del arbusto: así la luz lo recorre como a una forma redonda y no se
  delata cada tarjeta.
"""

import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import pipeline as P

TILES = 2                    # atlas de TILES × TILES ramilletes
TILE_MARGIN = 0.02           # borde vacío de cada ramillete (las miniaturas no se mezclan)
ALPHA_CUTOFF = 0.4


def _leaf(bm, colors, base, angle, length, width, height, shade, green):
    """Hoja lanceolada de dos mitades, con el nervio más claro y una mitad más oscura."""
    along = Vector((math.cos(angle), math.sin(angle), 0))
    across = Vector((-along.y, along.x, 0))
    rows = []
    steps = 8
    for i in range(steps + 1):
        t = i / steps
        half = width * math.sin(math.pi * t ** 0.8) ** 0.8 if 0 < t < 1 else 0.0
        mid = base + along * (length * t) + Vector((0, 0, height))
        rows.append([bm.verts.new(mid + across * (side * half)) for side in (-1, -0.12, 0.12, 1)])
    tones = (0.80, 1.35, 1.0)                     # mitad en sombra, nervio, mitad con luz
    for i in range(steps):
        fade = 0.78 + 0.22 * (i / steps)          # la base queda bajo otras hojas
        for j, tone in enumerate(tones):
            face = bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
            value = [c * tone * shade * fade for c in green]
            for loop in face.loops:
                loop[colors] = (*value, 1.0)


def leaf_texture(filepath, size=512, seed=7):
    """
    Modela los ramilletes y los renderiza desde arriba (cámara ortográfica, fondo
    transparente). El color va en los vértices y se ve sin iluminar: la luz la pone la web.
    """
    rng = random.Random(seed)
    young, old = P.srgb_to_linear('#7d9c4b'), P.srgb_to_linear('#3f6330')
    bm = bmesh.new()
    colors = bm.loops.layers.float_color.new('Color')
    for tile in range(TILES * TILES):
        center = Vector((tile % TILES + 0.5, tile // TILES + 0.5, 0))
        reach = 0.5 - TILE_MARGIN
        # De fuera (abajo, en sombra) hacia dentro (arriba, con luz).
        for layer, (count, start, length) in enumerate(((17, 0.25, 0.24), (14, 0.14, 0.22), (10, 0.03, 0.19))):
            for k in range(count):
                angle = 2 * math.pi * (k + rng.uniform(-0.3, 0.3)) / count + layer * 0.4
                leaf = min(length * rng.uniform(0.8, 1.1), reach - start)
                near = start * rng.uniform(0.6, 1.0)         # desorden: que no se lea como una roseta
                base = center + Vector((math.cos(angle), math.sin(angle), 0)) * near
                mix = min(1.0, max(0.0, layer * 0.3 + rng.uniform(0, 0.4)))
                green = [o + (y - o) * mix for o, y in zip(old, young)]
                _leaf(bm, colors, base, angle + rng.uniform(-0.6, 0.6), leaf, leaf * rng.uniform(0.19, 0.25),
                      layer * 0.1 + k * 0.004, (0.62, 0.82, 1.0)[layer] * rng.uniform(0.85, 1.1), green)

    scene = bpy.data.scenes.new('_Ramilletes')
    mesh = bpy.data.meshes.new('_Ramilletes')
    bm.to_mesh(mesh)
    bm.free()
    mat = bpy.data.materials.new('_Ramilletes')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    attribute = nodes.new('ShaderNodeVertexColor')
    attribute.layer_name = 'Color'
    emission = nodes.new('ShaderNodeEmission')
    output = nodes.new('ShaderNodeOutputMaterial')
    links.new(attribute.outputs['Color'], emission.inputs['Color'])
    links.new(emission.outputs['Emission'], output.inputs['Surface'])
    mesh.materials.append(mat)
    scene.collection.objects.link(bpy.data.objects.new('_Ramilletes', mesh))
    camera = bpy.data.objects.new('_Ramilletes_cámara', bpy.data.cameras.new('_Ramilletes'))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = TILES
    camera.location = (TILES / 2, TILES / 2, 5)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 64
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True, scene=scene.name)
    bpy.data.scenes.remove(scene)

    image = bpy.data.images.load(filepath)
    _bleed(image)
    image.filepath_raw = filepath
    image.file_format = 'PNG'
    image.save()
    image.pack()
    return image


def _bleed(image, passes=24):
    """Extiende el color de las hojas bajo el fondo transparente: sin halo negro en los bordes."""
    w, h = image.size
    pixels = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(h, w, 4)
    known = pixels[..., 3] > 0.5
    rgb = np.where(known[..., None], pixels[..., :3], 0.0)
    mean = rgb[known].mean(axis=0)
    for _ in range(passes):
        total, weight = np.zeros_like(rgb), np.zeros((h, w), dtype=np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            total += np.roll(rgb * known[..., None], (dy, dx), axis=(0, 1))
            weight += np.roll(known, (dy, dx), axis=(0, 1))
        grow = ~known & (weight > 0)
        rgb[grow] = total[grow] / weight[grow][:, None]
        known |= grow
    rgb[~known] = mean
    pixels[..., :3] = rgb
    image.pixels.foreach_set(pixels.ravel())
    image.update()


def leaf_material(image, name='Leaves'):
    """Textura de ramilletes con recorte de alfa ("Mayor que" → alphaMode MASK) y doble cara."""
    mat = P.new_material(name, '#ffffff', roughness=0.75)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    cutoff = nodes.new('ShaderNodeMath')
    cutoff.operation = 'GREATER_THAN'
    cutoff.inputs[1].default_value = ALPHA_CUTOFF
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    links.new(tex.outputs['Alpha'], cutoff.inputs[0])
    links.new(cutoff.outputs[0], bsdf.inputs['Alpha'])
    mat.use_backface_culling = False
    return mat


class LeafCards:
    """Acumula tarjetas de varios arbustos en una sola malla (una draw call)."""

    def __init__(self, seed=1):
        self.rng = random.Random(seed)
        self.verts, self.faces, self.uvs, self.normals = [], [], [], []

    def cover(self, center, radii, count, size, lowest=-0.45):
        """`count` tarjetas de lado ~`size` sobre el elipsoide; lowest: hasta dónde bajan (-1 = polo inferior)."""
        rng = self.rng
        center, radii = Vector(center), Vector(radii)
        golden = math.pi * (3 - math.sqrt(5))
        spin = rng.uniform(0, 2 * math.pi)
        for k in range(count):
            z = 1 - (1 - lowest) * (k + 0.5) / count
            ring = math.sqrt(max(0.0, 1 - z * z))
            a = spin + k * golden
            unit = Vector((ring * math.cos(a), ring * math.sin(a), z))
            outward = Vector(unit[i] / radii[i] for i in range(3)).normalized()
            jitter = Vector(rng.uniform(-1, 1) for _ in range(3))
            facing = (outward + jitter * 0.55).normalized()
            if facing.dot(outward) < 0.35:
                facing = outward
            middle = center + Vector(unit[i] * radii[i] for i in range(3)) * rng.uniform(0.86, 1.04)
            half = size * rng.uniform(0.75, 1.2) / 2
            turn = facing.to_track_quat('Z', 'Y').to_matrix() @ Matrix.Rotation(rng.uniform(0, 2 * math.pi), 3, 'Z')
            first = len(self.verts)
            tile = rng.randrange(TILES * TILES)
            for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
                offset = turn @ Vector(((u * 2 - 1) * half, (v * 2 - 1) * half, 0))
                vert = middle + offset
                self.verts.append(vert)
                self.uvs.append(((tile % TILES + u) / TILES, (tile // TILES + v) / TILES))
                spread = vert - center
                volume = Vector(spread[i] / radii[i] ** 2 for i in range(3)).normalized()
                self.normals.append((volume + Vector((0, 0, 0.25))).normalized())
            self.faces.append((first, first + 1, first + 2, first + 3))

    def build(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        layer = mesh.uv_layers.new(name='UVMap')
        layer.data.foreach_set('uv', [c for uv in self.uvs for c in uv])   # un vértice por esquina
        mesh.materials.append(mat)
        mesh.shade_smooth()
        mesh.normals_split_custom_set_from_vertices(self.normals)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj
