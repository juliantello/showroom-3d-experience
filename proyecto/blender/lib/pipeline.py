"""
Utilidades del pipeline de modelado del Showroom 3D (Blender 4.5, bpy).

Cada modelo (p. ej. laptop.py) se construye con estas funciones, en orden:
  1. Modelado: piezas con bmesh (cajas redondeadas, cilindros, elipsoides)
     y cortes booleanos.
  2. Topología y sombreado: suavizado por ángulo + Weighted Normal, para
     que las caras planas se vean planas y los biseles atrapen la luz.
  3. UV: despliegue de todas las piezas en un único atlas sin solapes.
  4. Materiales PBR procedurales y horneado (bake) a texturas con Cycles.
  5. Materiales de exportación (texturas horneadas) y exportación a GLB.
  6. Renders de evidencia en un estudio sencillo.

Convenciones: unidades en metros; Blender usa Z hacia arriba y el frente
del producto mira hacia -Y. El exportador glTF convierte a Y hacia arriba
(+Z de Three.js = frente).
"""

import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

EPS = 1e-6


# ---------------------------------------------------------------------------
# Escena y motor
# ---------------------------------------------------------------------------

def reset_scene():
    """Escena vacía con unidades métricas."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    world = bpy.data.worlds.new('World')
    scene.world = world
    return scene


def setup_cycles(samples=128):
    """Cycles en GPU (OptiX o CUDA) si existe; si no, CPU. Devuelve el dispositivo."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA', 'HIP', 'METAL'):
        try:
            prefs.compute_device_type = backend
        except TypeError:
            continue
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == backend]
        if gpus:
            for device in prefs.devices:
                device.use = device.type == backend
            scene.cycles.device = 'GPU'
            return backend
    scene.cycles.device = 'CPU'
    return 'CPU'


# ---------------------------------------------------------------------------
# Construcción de geometría (bmesh)
# ---------------------------------------------------------------------------

def _edges_at_z(bm, z):
    return [e for e in bm.edges if all(abs(v.co.z - z) < EPS for v in e.verts)]


def rounded_box(size, corner_radius=0.0, top_bevel=0.0, bottom_bevel=0.0,
                corner_segments=8, edge_segments=3, delete_bottom=False, delete_top=False):
    """
    Caja centrada en el origen con esquinas redondeadas en planta (aristas
    verticales) y biseles independientes en el contorno superior e inferior.
    Es la pieza base del modelado de superficie dura: los biseles con varios
    segmentos generan bucles de quads que redondean el borde sin subdividir
    toda la malla.
    """
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    if corner_radius > 0:
        vertical = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > EPS]
        bmesh.ops.bevel(bm, geom=vertical, offset=corner_radius, offset_type='OFFSET',
                        segments=corner_segments, profile=0.5, affect='EDGES', clamp_overlap=True)
    if top_bevel > 0:
        bmesh.ops.bevel(bm, geom=_edges_at_z(bm, sz / 2), offset=top_bevel, offset_type='OFFSET',
                        segments=edge_segments, profile=0.5, affect='EDGES', clamp_overlap=True)
    if bottom_bevel > 0:
        bmesh.ops.bevel(bm, geom=_edges_at_z(bm, -sz / 2), offset=bottom_bevel, offset_type='OFFSET',
                        segments=edge_segments, profile=0.5, affect='EDGES', clamp_overlap=True)
    doomed = []
    for face in bm.faces:
        zs = [v.co.z for v in face.verts]
        if delete_bottom and all(abs(z + sz / 2) < EPS for z in zs):
            doomed.append(face)
        if delete_top and all(abs(z - sz / 2) < EPS for z in zs):
            doomed.append(face)
    if doomed:
        bmesh.ops.delete(bm, geom=doomed, context='FACES')
    return bm


def cylinder(radius, depth, segments=32):
    """Cilindro centrado en el origen, eje Z."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                          radius1=radius, radius2=radius, depth=depth)
    return bm


def ellipsoid(radii, u_segments=32, v_segments=16):
    """Elipsoide centrado en el origen con semiejes radii = (rx, ry, rz)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segments, v_segments=v_segments, radius=1.0,
                              matrix=Matrix.Diagonal((*radii, 1.0)))
    return bm


def rounded_rect(width, height, radius, segments=4):
    """Contorno 2D (lista de (x, y), antihorario) de un rectángulo con esquinas redondeadas."""
    radius = min(radius, width / 2 - 1e-5, height / 2 - 1e-5)
    if radius <= 1e-6:
        return [(-width / 2, -height / 2), (width / 2, -height / 2), (width / 2, height / 2), (-width / 2, height / 2)]
    corners = [(width / 2 - radius, height / 2 - radius, 0), (-width / 2 + radius, height / 2 - radius, 90),
               (-width / 2 + radius, -height / 2 + radius, 180), (width / 2 - radius, -height / 2 + radius, 270)]
    points = []
    for cx, cy, start in corners:
        for k in range(segments + 1):
            a = math.radians(start + 90 * k / segments)
            points.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return points


def fillet(points, radius, segments=3):
    """
    Redondea las esquinas interiores de una polilínea 2D abierta (perfiles de
    torno). Cada punto puede llevar su propio radio como tercer valor:
    (x, y, r). Los extremos se conservan.
    """
    out = []
    n = len(points)
    for i, point in enumerate(points):
        p = Vector(point[:2])
        r = point[2] if len(point) > 2 else radius
        if i == 0 or i == n - 1 or r <= 0:
            out.append((p.x, p.y))
            continue
        a = Vector(points[i - 1][:2]) - p
        b = Vector(points[i + 1][:2]) - p
        r = min(r, a.length * 0.45, b.length * 0.45)
        start, end = p + a.normalized() * r, p + b.normalized() * r
        for k in range(segments + 1):
            t = k / segments
            q = (1 - t) ** 2 * start + 2 * (1 - t) * t * p + t * t * end
            out.append((q.x, q.y))
    return out


def lathe(profile, segments=48, ridges=None, cap_start=True, cap_end=True, closed_profile=False):
    """
    Sólido de revolución (torno) alrededor del eje Z: `profile` es una lista
    de (radio, z) de abajo arriba. Un radio 0 cierra el sólido en un polo.
    ridges = dict(zmin, zmax, depth): estrías (moleteado) alternando el
    radio de los vértices en ese tramo, como en diales y anillos de objetivo.
    """
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-7:
            rings.append([bm.verts.new((0.0, 0.0, z))])
            continue
        ring = []
        for j in range(segments):
            a = 2 * math.pi * j / segments
            rr = r
            if ridges and ridges['zmin'] - EPS <= z <= ridges['zmax'] + EPS and j % 2:
                rr = r - ridges['depth']
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        lower, upper = rings[k], rings[k + 1]
        if len(lower) == 1 and len(upper) == 1:
            continue
        for j in range(segments):
            j2 = (j + 1) % segments
            if len(lower) == 1:
                bm.faces.new((lower[0], upper[j], upper[j2]))
            elif len(upper) == 1:
                bm.faces.new((lower[j], lower[j2], upper[0]))
            else:
                bm.faces.new((lower[j], lower[j2], upper[j2], upper[j]))
    if closed_profile:
        # Perfil cerrado (p. ej. almohadillas toroidales): se une el último anillo con el primero.
        lower, upper = rings[-1], rings[0]
        for j in range(segments):
            j2 = (j + 1) % segments
            bm.faces.new((lower[j], lower[j2], upper[j2], upper[j]))
    elif cap_start and len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if not closed_profile and cap_end and len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sweep(path, profile, closed_path=False, up=(0, 0, 1), cap=True):
    """
    Barrido: extruye el contorno 2D `profile` (cerrado, (u, v)) a lo largo de
    `path` (lista de puntos 3D). Para trayectorias planas, `up` es la normal
    del plano: v va en esa dirección y u queda dentro del plano.
    Se usa en diademas, correas y piezas curvas.
    """
    bm = bmesh.new()
    up = Vector(up)
    points = [Vector(p) for p in path]
    n = len(points)
    rings = []
    for i, p in enumerate(points):
        if closed_path:
            prev, nxt = points[i - 1], points[(i + 1) % n]
        else:
            prev, nxt = points[max(i - 1, 0)], points[min(i + 1, n - 1)]
        tangent = (nxt - prev).normalized()
        binormal = (up - tangent * up.dot(tangent)).normalized()
        normal = binormal.cross(tangent)
        rings.append([bm.verts.new(p + normal * u + binormal * v) for u, v in profile])
    m = len(profile)
    for i in range(n if closed_path else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(m):
            bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    if cap and not closed_path:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def arc_path(radius, start_deg, end_deg, segments, center=(0, 0, 0), plane='XZ'):
    """Puntos de un arco de circunferencia en el plano XZ o YZ."""
    points = []
    for k in range(segments + 1):
        a = math.radians(start_deg + (end_deg - start_deg) * k / segments)
        u, v = radius * math.cos(a), radius * math.sin(a)
        offset = (u, 0, v) if plane == 'XZ' else (0, u, v)
        points.append(Vector(center) + Vector(offset))
    return points


def panel(points):
    """
    Cara plana (normal +Z) con el contorno dado y UV 0..1 según su caja:
    pantallas que reciben una textura completa (la imagen se ajusta al
    rectángulo y las esquinas redondeadas la recortan).
    """
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('UVMap')
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    x0, y0, w, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
    face = bm.faces.new([bm.verts.new((x, y, 0.0)) for x, y in points])
    for loop in face.loops:
        loop[layer].uv = ((loop.vert.co.x - x0) / w, (loop.vert.co.y - y0) / h)
    return bm


FONTS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'fonts')


def inter_font(weight='SemiBold'):
    """
    Inter estática (blender/fonts/, licencia SIL OFL 1.1, ver fonts/OFL.txt).
    No se usa la Inter variable que trae Blender: sus contornos se solapan y el
    relleno del texto 3D sale con huecos (p. ej. en la D y la R).
    """
    path = os.path.join(FONTS_DIR, f'Inter-{weight}.ttf')
    return bpy.data.fonts.load(path, check_existing=True)


def text_mesh(body, size, depth=0.0, bold=0.0, spacing=1.0, resolution=3, weight='SemiBold', align_x='CENTER'):
    """
    Texto 3D (H7) con Inter (inter_font, SIL OFL 1.1): bmesh en el plano XY, centrado en X e Y, cara frontal hacia +Z
    en z = depth y trasera en z = 0 (depth = 0: texto plano, solo la cara).
    bold engorda el contorno (m; ojo: en vértices agudos, como la M, el contorno
    se cruza consigo mismo); spacing separa las letras; resolution controla los
    segmentos de cada curva (menos triángulos).
    """
    curve = bpy.data.curves.new('Texto', 'FONT')
    curve.font = inter_font(weight)
    curve.body = body
    curve.size = size
    curve.align_x = align_x  # 'LEFT' alinea también cada línea de un texto de varias líneas
    curve.align_y = 'CENTER'
    curve.space_character = spacing
    curve.offset = bold
    curve.extrude = depth / 2
    curve.resolution_u = resolution
    curve.fill_mode = 'BOTH'
    obj = bpy.data.objects.new('Texto', curve)
    bpy.context.scene.collection.objects.link(obj)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(depsgraph)
    bm = bmesh.new()
    bm.from_mesh(evaluated.to_mesh())
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj)
    bpy.data.curves.remove(curve)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, depth / 2))
    return bm


def taper_top(bm, scale_x=1.0, scale_y=1.0):
    """Estrecha la mitad superior (z > 0) de una pieza centrada: prismas, visores."""
    for v in bm.verts:
        if v.co.z > EPS:
            v.co.x *= scale_x
            v.co.y *= scale_y
    return bm


def assign_by_normal(bm, rule):
    """rule(normal, centro) -> índice de material o None (sin cambio)."""
    bm.normal_update()
    for face in bm.faces:
        index = rule(face.normal, face.calc_center_median())
        if index is not None:
            face.material_index = index
    return bm


def transform(bm, matrix):
    bmesh.ops.transform(bm, matrix=matrix, verts=bm.verts)
    return bm


def set_material(bm, index):
    for face in bm.faces:
        face.material_index = index
    return bm


def merge(*parts):
    """Une varias bmesh en una sola (libera las de entrada)."""
    out = bmesh.new()
    tmp = bpy.data.meshes.new('_merge_tmp')
    for part in parts:
        part.to_mesh(tmp)
        out.from_mesh(tmp)
        part.free()
    bpy.data.meshes.remove(tmp)
    return out


def to_object(name, bm, location=(0, 0, 0), collection=None):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def make(name, bm, materials, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    """Objeto con su lista de materiales (el índice de cada cara apunta a esta lista)."""
    obj = to_object(name, bm, location=location)
    obj.rotation_euler = rotation
    for mat in materials:
        obj.data.materials.append(mat)
    obj.parent = parent
    return obj


def place(bm, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1)):
    """Escala, rota (XYZ, radianes) y traslada una pieza: atajo para transform()."""
    matrix = (Matrix.Translation(location) @ Euler(rotation, 'XYZ').to_matrix().to_4x4()
              @ Matrix.Diagonal((*scale, 1.0)))
    return transform(bm, matrix)


def append_to_object(obj, bm):
    """Añade la geometría de bm a la malla del objeto (coordenadas locales)."""
    target = bmesh.new()
    target.from_mesh(obj.data)
    merged = merge(target, bm)
    merged.to_mesh(obj.data)
    merged.free()
    obj.data.update()


# ---------------------------------------------------------------------------
# Modificadores
# ---------------------------------------------------------------------------

def apply_modifiers(obj):
    """Aplica los modificadores del objeto evaluando el depsgraph."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(depsgraph)
    mesh = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=depsgraph)
    old = obj.data
    obj.modifiers.clear()
    obj.data = mesh
    bpy.data.meshes.remove(old)
    mesh.name = obj.name


def boolean_cut(obj, cutters):
    """Resta cada pieza de corte (bmesh en coordenadas locales de obj) con el solver exacto."""
    cutter_objects = []
    for i, bm in enumerate(cutters):
        cutter = to_object(f'_cutter_{i}', bm)
        cutter.matrix_world = obj.matrix_world.copy()
        cutter.hide_render = True
        cutter_objects.append(cutter)
        mod = obj.modifiers.new(f'Bool{i}', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.object = cutter
    apply_modifiers(obj)
    for cutter in cutter_objects:
        mesh = cutter.data
        bpy.data.objects.remove(cutter, do_unlink=True)
        bpy.data.meshes.remove(mesh)


def triangulate_ngons(obj):
    """
    Triangula solo las caras de más de 4 lados (las deja la operación
    booleana y las tapas de los biseles). Los quads se conservan. Sin
    n-gonos, Blender (al hornear normales) y el exportador glTF calculan
    las mismas tangentes (MikkTSpace) y el mapa de normales coincide en la web.
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    ngons = [f for f in bm.faces if len(f.verts) > 4]
    if ngons:
        bmesh.ops.triangulate(bm, faces=ngons, quad_method='BEAUTY', ngon_method='BEAUTY')
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return len(ngons)


def finish_shading(obj, sharp_angle_deg=40.0):
    """
    Sombreado de superficie dura: suave en los biseles, aristas vivas por
    encima de sharp_angle y Weighted Normal para que las caras grandes se
    vean planas. El exportador glTF aplica el modificador (export_apply).
    """
    mesh = obj.data
    if hasattr(mesh, 'shade_smooth'):
        mesh.shade_smooth()
    else:
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=math.radians(sharp_angle_deg))
    mod = obj.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
    mod.mode = 'FACE_AREA'
    mod.keep_sharp = True


def triangle_count(obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = obj.evaluated_get(depsgraph).to_mesh()
    mesh.calc_loop_triangles()
    count = len(mesh.loop_triangles)
    obj.evaluated_get(depsgraph).to_mesh_clear()
    return count


# ---------------------------------------------------------------------------
# UV
# ---------------------------------------------------------------------------

def select_only(objects, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = active or objects[0]


def unwrap_atlas(objects, angle_limit_deg=60.0, margin=0.003):
    """
    Despliega varias piezas en un único atlas (necesario para hornear una
    sola textura de oclusión compartida). Smart UV Project corta costuras
    donde el ángulo entre caras supera angle_limit (bordes de los biseles,
    caras superior/inferior/laterales) y Pack Islands las empaqueta sin
    solapes, con la misma densidad de texels en todas las piezas.
    margin: separación entre islas (fracción del atlas). Con varias piezas debe
    superar el margen del horneado (bake: 8 px): cada pieza se hornea por separado
    y su margen puede pisar los texels de otra si está más cerca.
    """
    select_only(objects)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle_limit_deg), island_margin=margin,
                             area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def export_uv_layout(objects, filepath, background=None, size=2048, color=(0.25, 0.85, 1.0)):
    """
    Imagen del despliegue UV (evidencia): aristas de las islas dibujadas con
    numpy sobre una textura horneada atenuada. (El exportador de Blender,
    uv.export_layout, necesita la GPU de la interfaz y no funciona en
    segundo plano.)
    """
    import numpy as np

    canvas = np.zeros((size, size, 4), dtype=np.float32)
    canvas[..., 3] = 1.0
    if background is not None:
        pixels = np.empty(size * size * 4, dtype=np.float32)
        background.pixels.foreach_get(pixels)
        canvas[..., :3] = pixels.reshape(size, size, 4)[..., :3] * 0.35

    for obj in objects:
        mesh = obj.data
        uv = np.empty(len(mesh.loops) * 2, dtype=np.float32)
        mesh.uv_layers.active.data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2) * (size - 1)
        starts = np.empty(len(mesh.polygons), dtype=np.int64)
        totals = np.empty(len(mesh.polygons), dtype=np.int64)
        mesh.polygons.foreach_get('loop_start', starts)
        mesh.polygons.foreach_get('loop_total', totals)
        loop_start = np.repeat(starts, totals)
        loop_total = np.repeat(totals, totals)
        index = np.arange(len(mesh.loops))
        following = loop_start + (index - loop_start + 1) % loop_total
        a, b = uv[index], uv[following]
        samples = np.ceil(np.linalg.norm(b - a, axis=1)).astype(np.int64) + 1
        edge = np.repeat(np.arange(len(a)), samples)
        t = (np.arange(samples.sum()) - np.repeat(np.cumsum(samples) - samples, samples)) / np.repeat(
            np.maximum(samples - 1, 1), samples)
        points = a[edge] + (b[edge] - a[edge]) * t[:, None]
        x = np.clip(np.round(points[:, 0]).astype(np.int64), 0, size - 1)
        y = np.clip(np.round(points[:, 1]).astype(np.int64), 0, size - 1)
        canvas[y, x, :3] = color

    image = bpy.data.images.new('_uv_layout', size, size, alpha=False)
    image.pixels.foreach_set(canvas.ravel())
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    image.filepath_raw = filepath
    image.file_format = 'PNG'
    image.save()
    bpy.data.images.remove(image)
    return filepath


# ---------------------------------------------------------------------------
# Materiales
# ---------------------------------------------------------------------------

def srgb_to_linear(hex_color):
    """'#c3c8d0' -> (r, g, b) lineal, como espera Principled BSDF."""
    hex_color = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(hex_color[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def new_material(name, color, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0, alpha=1.0):
    """Material PBR simple (Principled BSDF)."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*srgb_to_linear(color), 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        if hasattr(mat, 'surface_render_method'):
            mat.surface_render_method = 'BLENDED'
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*srgb_to_linear(emission), 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


def add_brushed_detail(mat, roughness_range=(0.24, 0.40), bump_strength=0.06, scale=(2.0, 700.0, 700.0)):
    """
    Aluminio cepillado procedural: ruido estirado a lo largo de X (vetas
    paralelas a X) que modula la rugosidad y un relieve (bump) muy leve.
    Después se hornea a texturas de rugosidad y normales.
    """
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = scale
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1.0
    noise.inputs['Detail'].default_value = 4.0
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = 0.3
    ramp.inputs['From Max'].default_value = 0.7
    ramp.inputs['To Min'].default_value = roughness_range[0]
    ramp.inputs['To Max'].default_value = roughness_range[1]
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = bump_strength
    bump.inputs['Distance'].default_value = 0.0005
    links.new(coords.outputs['Object'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
    links.new(noise.outputs['Fac'], ramp.inputs['Value'])
    links.new(ramp.outputs['Result'], bsdf.inputs['Roughness'])
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mat['detail'] = 'brushed'


def add_surface_detail(mat, kind, scale=None, roughness_range=None, bump_strength=None):
    """
    Detalle procedural que después se hornea a rugosidad y normales:
    - 'brushed': aluminio cepillado (ruido estirado en X).
    - 'leather': cuero/goma texturizada (celdas Voronoi).
    - 'fabric':  tela o malla (ruido fino de alta frecuencia).
    - 'grain':   plástico mate con micro-textura.
    """
    if kind == 'brushed':
        return add_brushed_detail(mat, **{k: v for k, v in dict(
            roughness_range=roughness_range, bump_strength=bump_strength, scale=scale).items() if v is not None})
    presets = {
        'leather': dict(scale=260.0, roughness_range=(0.55, 0.85), bump_strength=0.35),
        'fabric': dict(scale=900.0, roughness_range=(0.8, 0.95), bump_strength=0.25),
        'grain': dict(scale=1400.0, roughness_range=(0.55, 0.7), bump_strength=0.08),
    }
    preset = presets[kind]
    scale = scale or preset['scale']
    low, high = roughness_range or preset['roughness_range']
    strength = bump_strength if bump_strength is not None else preset['bump_strength']

    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    if kind == 'leather':
        pattern = nodes.new('ShaderNodeTexVoronoi')
        pattern.feature = 'F1'
        pattern.inputs['Scale'].default_value = scale
        output = pattern.outputs['Distance']
    else:
        pattern = nodes.new('ShaderNodeTexNoise')
        pattern.inputs['Scale'].default_value = scale
        pattern.inputs['Detail'].default_value = 2.0
        output = pattern.outputs['Fac']
    links.new(coords.outputs['Object'], pattern.inputs['Vector'])
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = 0.2
    ramp.inputs['From Max'].default_value = 0.8
    ramp.inputs['To Min'].default_value = low
    ramp.inputs['To Max'].default_value = high
    links.new(output, ramp.inputs['Value'])
    links.new(ramp.outputs['Result'], bsdf.inputs['Roughness'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = 0.0005
    links.new(output, bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mat['detail'] = kind


def add_wood_detail(mat, colors=('#7f5435', '#a8784b'), scale=24.0, stretch=0.08,
                    roughness_range=(0.42, 0.62), bump_strength=0.12):
    """
    Madera procedural: vetas con una textura de ondas (bandas en Z, distorsionadas
    con ruido) estiradas a lo largo de X. A diferencia de los otros detalles,
    también cambia el COLOR, así que build_asset hornea además un pase DIFFUSE
    (solo color) y lo exporta como baseColorTexture.
    """
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (stretch, 1.0, 1.0)
    wave = nodes.new('ShaderNodeTexWave')
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'Z'
    wave.inputs['Scale'].default_value = scale
    wave.inputs['Distortion'].default_value = 4.5
    wave.inputs['Detail'].default_value = 4.0
    wave.inputs['Detail Scale'].default_value = 2.5
    links.new(coords.outputs['Object'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], wave.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*srgb_to_linear(colors[0]), 1)
    ramp.color_ramp.elements[1].color = (*srgb_to_linear(colors[1]), 1)
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[1].position = 0.85
    links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    rough = nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = roughness_range[1]  # vetas oscuras = poro más rugoso
    rough.inputs['To Max'].default_value = roughness_range[0]
    links.new(wave.outputs['Fac'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], bsdf.inputs['Roughness'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = bump_strength
    bump.inputs['Distance'].default_value = 0.0005
    links.new(wave.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mat['detail'] = 'wood'
    mat['color_detail'] = True


def glass_material(name, color='#e8f4f8', roughness=0.02):
    """
    Vidrio físico (transmisión) para los renders de Cycles. No se hornea: va en
    la lista `screens` de build_asset y la web lo sustituye por su propio
    material transparente con reflejos del entorno (más barato que transmisión).
    """
    mat = new_material(name, color, roughness=roughness)
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Transmission Weight'].default_value = 1.0
    bsdf.inputs['IOR'].default_value = 1.5
    if hasattr(mat, 'surface_render_method'):
        mat.surface_render_method = 'BLENDED'
    mat['glass'] = True
    return mat


def screen_material(name, colors, strength=1.4):
    """
    Pantalla para los renders de Blender: degradado diagonal emisivo con los
    colores de la textura de la web. En la web se sustituye por la textura
    procedural de proceduralTextures.js (por eso no se hornea).
    """
    mat = new_material(name, '#05070a', roughness=0.12)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    gradient = nodes.new('ShaderNodeTexGradient')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value[2] = math.radians(35)
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*srgb_to_linear(colors[0]), 1)
    ramp.color_ramp.elements[1].color = (*srgb_to_linear(colors[1]), 1)
    links.new(coords.outputs['UV'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], gradient.inputs['Vector'])
    links.new(gradient.outputs['Fac'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = strength
    mat['screen'] = True
    return mat


def gltf_output_group():
    """Grupo que el exportador glTF reconoce para la oclusión ambiental."""
    name = 'glTF Material Output'
    group = bpy.data.node_groups.get(name)
    if group is None:
        group = bpy.data.node_groups.new(name, 'ShaderNodeTree')
        group.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        group.interface.new_socket('Thickness', in_out='INPUT', socket_type='NodeSocketFloat')
    return group


# ---------------------------------------------------------------------------
# Horneado (bake)
# ---------------------------------------------------------------------------

def new_bake_image(name, size, color=False):
    image = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False, is_data=not color)
    image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return image


def _set_bake_target(materials, image):
    for mat in materials:
        nodes = mat.node_tree.nodes
        node = nodes.get('BakeTarget') or nodes.new('ShaderNodeTexImage')
        node.name = 'BakeTarget'
        node.image = image
        node.select = True
        nodes.active = node


def bake(objects, materials, image, bake_type, samples, margin=8, filepath=None, ao_distance=0.15):
    """
    Hornea un pase de Cycles en `image` para todas las piezas a la vez
    (comparten el atlas UV). bake_type: 'AO', 'ROUGHNESS' o 'NORMAL'.
    """
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.world.light_settings.distance = ao_distance
    scene.render.bake.margin = margin
    scene.render.bake.use_selected_to_active = False
    if bake_type == 'NORMAL':
        scene.render.bake.normal_space = 'TANGENT'
    _set_bake_target(materials, image)
    select_only(objects)
    if bake_type == 'DIFFUSE':
        # Solo el color base (sin luz directa ni indirecta): un albedo limpio.
        bpy.ops.object.bake(type=bake_type, pass_filter={'COLOR'}, margin=margin, use_clear=True)
    else:
        bpy.ops.object.bake(type=bake_type, margin=margin, use_clear=True)
    if filepath:
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        image.filepath_raw = filepath
        image.file_format = 'PNG'
        image.save()
    return image


def to_baked_material(mat, ao_image=None, roughness_image=None, normal_image=None, color_image=None):
    """
    Sustituye el árbol procedural por texturas horneadas, en la forma que el
    exportador glTF traduce a occlusionTexture, metallicRoughnessTexture
    (rugosidad en el canal G), normalTexture y baseColorTexture (color_image,
    solo para la madera). Conserva color, metalicidad y emisión.
    """
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    old = nodes['Principled BSDF']
    keep = {key: old.inputs[key].default_value[:] if hasattr(old.inputs[key].default_value, '__len__')
            else old.inputs[key].default_value
            for key in ('Base Color', 'Metallic', 'Roughness', 'Emission Color', 'Emission Strength', 'Alpha')}
    nodes.clear()

    out = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    for key, value in keep.items():
        bsdf.inputs[key].default_value = value
    links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    def image_node(image):
        node = nodes.new('ShaderNodeTexImage')
        node.image = image
        return node

    if color_image is not None:
        links.new(image_node(color_image).outputs['Color'], bsdf.inputs['Base Color'])
    if roughness_image is not None:
        tex = image_node(roughness_image)
        split = nodes.new('ShaderNodeSeparateColor')
        links.new(tex.outputs['Color'], split.inputs['Color'])
        links.new(split.outputs['Green'], bsdf.inputs['Roughness'])
    if normal_image is not None:
        tex = image_node(normal_image)
        normal_map = nodes.new('ShaderNodeNormalMap')
        links.new(tex.outputs['Color'], normal_map.inputs['Color'])
        links.new(normal_map.outputs['Normal'], bsdf.inputs['Normal'])
    if ao_image is not None:
        tex = image_node(ao_image)
        split = nodes.new('ShaderNodeSeparateColor')
        group = nodes.new('ShaderNodeGroup')
        group.node_tree = gltf_output_group()
        links.new(tex.outputs['Color'], split.inputs['Color'])
        links.new(split.outputs['Red'], group.inputs['Occlusion'])


# ---------------------------------------------------------------------------
# Exportación
# ---------------------------------------------------------------------------

def check_uv_range(objects, tolerance=1e-4):
    """
    Todas las UV dentro de 0..1: el atlas no debe repetir la textura (falla si no).
    Excepciones: objetos sin UV (luces emisivas de color plano) y los marcados
    obj['tiled'] = True, cuya textura se repite a propósito (el piso de baldosas, M5).
    """
    import numpy as np
    for obj in objects:
        layer = obj.data.uv_layers.active
        if layer is None or obj.get('tiled'):
            continue
        uv = np.empty(len(obj.data.loops) * 2, dtype=np.float32)
        layer.data.foreach_get('uv', uv)
        if uv.size and (uv.min() < -tolerance or uv.max() > 1 + tolerance):
            raise ValueError(f'{obj.name}: UV fuera de 0..1 ({uv.min():.4f}..{uv.max():.4f})')


def export_glb(objects, filepath, image_format='WEBP', quality=90, draco=True):
    """
    Exporta solo `objects` a GLB (Y hacia arriba, modificadores aplicados).
    draco: compresión de geometría KHR_draco_mesh_compression (cuantiza
    posiciones, normales, UV y tangentes). La web la decodifica con el
    decodificador servido en public/draco/.
    """
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    check_uv_range(objects)
    select_only(objects)
    options = dict(
        export_draco_mesh_compression_enable=draco,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
        filepath=filepath,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials='EXPORT',
        export_image_format=image_format,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )
    available = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    if 'export_image_quality' in available:
        options['export_image_quality'] = quality
    if 'export_jpeg_quality' in available:
        options['export_jpeg_quality'] = quality
    bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in available})
    return os.path.getsize(filepath)


# ---------------------------------------------------------------------------
# Estudio y renders de evidencia
# ---------------------------------------------------------------------------

def _look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def build_studio(collection_name='Estudio', backdrop_color='#8a8f96', scale=1.0):
    """
    Fondo curvo (ciclorama), tres luces de área y una cámara. scale agranda todo
    el estudio para muebles (la energía de las luces crece con el área).
    """
    collection = bpy.data.collections.new(collection_name)
    bpy.context.scene.collection.children.link(collection)

    # Ciclorama: perfil (suelo + curva + pared) extruido a lo largo de X.
    profile = [(y, 0.0) for y in (-3.0, -1.0, 0.0, 0.4)]
    radius = 0.8
    for i in range(1, 9):
        a = i / 8 * math.pi / 2
        profile.append((0.4 + math.sin(a) * radius, radius - math.cos(a) * radius))
    profile.append((0.4 + radius, 2.5))
    profile = [(y * scale, z * scale) for y, z in profile]
    bm = bmesh.new()
    rows = []
    for x in (-3.0 * scale, 3.0 * scale):
        rows.append([bm.verts.new((x, y, z)) for y, z in profile])
    for j in range(len(profile) - 1):
        bm.faces.new((rows[0][j], rows[1][j], rows[1][j + 1], rows[0][j + 1]))
    backdrop = to_object('Ciclorama', bm, collection=collection)
    backdrop.data.shade_smooth() if hasattr(backdrop.data, 'shade_smooth') else None
    backdrop.data.materials.append(new_material('Ciclorama', backdrop_color, roughness=0.65))

    def area(name, location, energy, size, color=(1, 1, 1)):
        data = bpy.data.lights.new(name, 'AREA')
        data.energy = energy * scale ** 2
        data.size = size * scale
        data.color = color
        light = bpy.data.objects.new(name, data)
        light.location = tuple(c * scale for c in location)
        light.visible_camera = False  # la luz ilumina pero no aparece en el encuadre
        collection.objects.link(light)
        _look_at(light, (0, 0, 0.15 * scale))
        return light

    area('Luz principal', (-1.3, -1.1, 1.5), 260, 1.4)
    area('Luz de relleno', (1.5, -0.8, 0.7), 70, 1.6, (0.92, 0.96, 1.0))
    area('Luz de contorno', (0.6, 1.6, 1.3), 220, 1.0, (0.95, 0.97, 1.0))

    world = bpy.context.scene.world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.05, 0.055, 0.06, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0

    camera = bpy.data.objects.new('Cámara', bpy.data.cameras.new('Cámara'))
    collection.objects.link(camera)
    bpy.context.scene.camera = camera

    scene = bpy.context.scene
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    return collection


def render_shot(filepath, location, target, lens=60, resolution=(1600, 1000), samples=128, transparent=False):
    scene = bpy.context.scene
    camera = scene.camera
    camera.location = location
    camera.data.lens = lens
    _look_at(camera, target)
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.image_settings.compression = 90
    scene.render.filepath = filepath
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def world_bounds(objects):
    """Caja envolvente en coordenadas de mundo (incluye los hijos)."""
    bpy.context.view_layer.update()
    points = []
    for obj in objects:
        for child in [obj, *obj.children_recursive]:
            if child.type == 'MESH':
                points += [child.matrix_world @ Vector(corner) for corner in child.bound_box]
    low = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
    high = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
    return low, high


def framed_shot(objects, direction, lens=60, resolution=(1600, 1000), margin=1.0, target_offset=(0, 0, 0)):
    """
    Encuadre automático: coloca la cámara en `direction` (desde el centro del
    objeto) a la distancia en la que su esfera envolvente llena el encuadre.
    margin < 1 acerca la cámara; > 1 la aleja.
    """
    low, high = world_bounds(objects)
    center = (low + high) / 2 + Vector(target_offset)
    radius = (high - low).length / 2
    half_tan = 18.0 / lens * min(resolution) / max(resolution)
    distance = radius * margin / math.sin(math.atan(half_tan))
    location = center + Vector(direction).normalized() * distance
    return dict(location=tuple(location), target=tuple(center), lens=lens, resolution=resolution)


# ---------------------------------------------------------------------------
# Flujo completo de un producto
# ---------------------------------------------------------------------------

DEFAULT_SHOTS = [
    dict(name='heroe', direction=(-0.75, -1.0, 0.55)),
    dict(name='detalle', direction=(0.6, -1.0, 0.3), margin=0.55),
    dict(name='trasera', direction=(0.75, 1.0, 0.45), turn=0),
]


def build_asset(name, parts, screens, paths, texture_size=1024, shots=None, thumbnail=None,
                render=True, ao_distance=0.1, compare=None, log=print, bake_hidden=(), studio_scale=1.0,
                bake_spacing=0.0, uv_margin=0.003):
    """
    Pasos 2–6 del pipeline para un modelo ya construido:
    triangulación de n-gonos, atlas UV, sombreado, bake (AO siempre; rugosidad
    y normales si algún material tiene detalle procedural), materiales de
    exportación, GLB, despliegue UV, renders, miniatura y .blend.

    parts:   objetos que comparten el atlas y se hornean.
    screens: objetos de pantalla (UV propias; la web pone su textura).
    paths:   dict(glb, out, renders, thumbnail=None, thumbnail_web=None): thumbnail es el
             original PNG de 640 px y thumbnail_web, la copia WebP que usa la web (H11).
    shots:   lista de dict(name, direction, lens, margin, turn) para los renders.
    compare: función que construye la versión anterior para un render "antes".
    bake_hidden: objetos que no deben tapar los rayos del horneado (p. ej. el
             vidrio de una vitrina: si no, oscurecería la oclusión del interior).
    bake_spacing: metros que se separan las piezas en X solo durante el horneado
             (variantes que comparten origen: si no, se darían sombra entre sí).
    uv_margin: separación entre islas UV (ver unwrap_atlas).
    """
    import time
    started = time.time()
    for obj in [*parts, *screens]:
        triangulate_ngons(obj)
    unwrap_atlas(parts, margin=uv_margin)
    for obj in parts:
        finish_shading(obj)

    baked = []
    for obj in parts:
        for mat in obj.data.materials:
            if mat and mat not in baked and not mat.get('screen'):
                baked.append(mat)
    detailed = [mat for mat in baked if mat.get('detail')]

    colored = [mat for mat in baked if mat.get('color_detail')]

    log(f'Horneando {len(baked)} materiales ({texture_size} px)…')
    for obj in bake_hidden:
        obj.hide_render = True
    for i, obj in enumerate(parts):
        obj.location.x += i * bake_spacing
    tex_dir = os.path.join(paths['out'], 'textures')
    ao = bake(parts, baked, new_bake_image(f'{name}_ao', texture_size), 'AO', samples=256,
              filepath=os.path.join(tex_dir, f'{name}_ao.png'), ao_distance=ao_distance)
    rough = normal = color = None
    if detailed:
        rough = bake(parts, baked, new_bake_image(f'{name}_roughness', texture_size), 'ROUGHNESS', samples=16,
                     filepath=os.path.join(tex_dir, f'{name}_roughness.png'))
        normal = bake(parts, baked, new_bake_image(f'{name}_normal', texture_size), 'NORMAL', samples=16,
                      filepath=os.path.join(tex_dir, f'{name}_normal.png'))
    if colored:
        color = bake(parts, baked, new_bake_image(f'{name}_color', texture_size, color=True), 'DIFFUSE', samples=16,
                     filepath=os.path.join(tex_dir, f'{name}_color.png'))
    for i, obj in enumerate(parts):
        obj.location.x -= i * bake_spacing
    for obj in bake_hidden:
        obj.hide_render = False
    for mat in baked:
        if mat in detailed:
            to_baked_material(mat, ao_image=ao, roughness_image=rough, normal_image=normal,
                              color_image=color if mat in colored else None)
        else:
            to_baked_material(mat, ao_image=ao)

    export_objects = [*parts, *screens]
    tris = {obj.name: triangle_count(obj) for obj in export_objects}
    log(f'Triángulos: {sum(tris.values())} {tris}')
    size = export_glb(export_objects, paths['glb'])
    log(f'GLB: {os.path.basename(paths["glb"])} ({size / 1024:.0f} KB)')
    export_uv_layout(parts, os.path.join(paths['renders'], f'{name}_uv.png'), background=ao, size=texture_size)

    if render:
        log('Renders…')
        build_studio(scale=studio_scale)
        roots = [obj for obj in export_objects if obj.parent is None]
        turntable = bpy.data.objects.new('Giro', None)
        bpy.context.scene.collection.objects.link(turntable)
        for obj in roots:
            obj.parent = turntable
        hero = None
        for shot in shots or DEFAULT_SHOTS:
            turn = shot.get('turn')
            # Las vistas traseras giran el modelo: el ciclorama solo cubre un lado.
            turntable.rotation_euler.z = math.radians(160) if turn is not None else 0.0
            direction = shot['direction']
            if turn is not None:
                direction = (-direction[0], -direction[1], direction[2])
            framing = framed_shot(roots, direction, lens=shot.get('lens', 60), margin=shot.get('margin', 0.9),
                                  target_offset=shot.get('target_offset', (0, 0, 0)))
            if shot['name'] == 'heroe':
                hero = framing
            render_shot(os.path.join(paths['renders'], f'{name}_{shot["name"]}.png'), **framing)
        turntable.rotation_euler.z = 0.0

        if thumbnail and paths.get('thumbnail'):
            # Miniatura del panel y la bienvenida: fondo transparente con sombra.
            backdrop = bpy.data.objects.get('Ciclorama')
            backdrop.is_shadow_catcher = True
            framing = framed_shot(roots, thumbnail.get('direction', (-0.75, -1.0, 0.5)), lens=60,
                                  resolution=(640, 640), margin=thumbnail.get('margin', 0.95),
                                  target_offset=thumbnail.get('target_offset', (0, 0, 0)))
            render_shot(paths['thumbnail'], transparent=True, samples=96, **framing)
            backdrop.is_shadow_catcher = False
            if paths.get('thumbnail_web'):
                export_thumbnail(paths['thumbnail'], paths['thumbnail_web'])

        if compare and hero:
            for obj in export_objects:
                obj.hide_render = True
            previous = compare()
            render_shot(os.path.join(paths['renders'], f'{name}_antes.png'), **hero)
            for obj in previous:
                bpy.data.objects.remove(obj, do_unlink=True)
            for obj in export_objects:
                obj.hide_render = False

        bpy.context.view_layer.update()
        for obj in roots:
            world = obj.matrix_world.copy()
            obj.parent = None
            obj.matrix_world = world
        bpy.data.objects.remove(turntable, do_unlink=True)

    os.makedirs(paths['out'], exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(paths['out'], f'{name}.blend'), compress=True)
    log(f'Listo en {time.time() - started:.0f} s')
    return dict(triangles=sum(tris.values()), glb_bytes=size)


# Miniaturas (H11): la web las muestra como máximo a 180 px CSS, es decir 360 px
# en pantallas de densidad 2. El original de 640 px queda en blender/renders/.
THUMBNAIL_WEB_SIZE = 360
THUMBNAIL_WEB_QUALITY = 85


def export_thumbnail(master, target, size=THUMBNAIL_WEB_SIZE, quality=THUMBNAIL_WEB_QUALITY):
    """Copia web de una miniatura: WebP con transparencia, reducida a size × size px."""
    image = bpy.data.images.load(master, check_existing=False)
    image.scale(size, size)
    image.file_format = 'WEBP'
    os.makedirs(os.path.dirname(target), exist_ok=True)
    image.save(filepath=target, quality=quality)
    bpy.data.images.remove(image)
    print(f'Miniatura web: {os.path.basename(target)} ({os.path.getsize(target) / 1024:.0f} KB)')


def thumbnail_paths(here, name):
    """Original (PNG, blender/renders/) y copia web (WebP, public/images/products/) de una miniatura."""
    project = os.path.dirname(here)
    return (os.path.join(here, 'renders', f'{name}_miniatura.png'),
            os.path.join(project, 'public', 'images', 'products', f'{name}.webp'))


def product_paths(here, name):
    """
    Rutas estándar de un producto a partir de la carpeta blender/.

    No incluye la miniatura: desde el 2026-12-15 se captura de la escena web
    (?miniaturas) para que coincida con el producto exhibido; un render de
    Blender la sobrescribiría con otra pantalla y otra luz.
    """
    project = os.path.dirname(here)
    return dict(
        glb=os.path.join(project, 'public', 'models', f'{name}.glb'),
        out=os.path.join(here, 'out'),
        renders=os.path.join(here, 'renders'),
    )


def script_args():
    import sys
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
