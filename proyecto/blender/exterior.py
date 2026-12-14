"""
Exterior del local (hito M6, paso 1).

Ejecutar desde proyecto/:  node blender/run.mjs exterior.py [--no-render]

Reemplaza el plano de 60 m y la acera de Exterior.jsx y da forma visible a los
límites invisibles de la plaza (PLAZA y PLAZA_BOUNDARIES en buildingLayout.js):

- Plaza: losetas de concreto de 60 × 30 cm (textura horneada en un parche que se
  repite, como el porcelanato del M5), justo el rectángulo transitable PLAZA.
- Franja de mobiliario entre la plaza y la calle, bordillo de granito de 15 cm,
  calzada de asfalto de dos carriles (textura que se repite) con línea central
  discontinua, líneas de borde y paso de cebra frente a la entrada, bordillo y
  acera de enfrente.
- Laterales de la plaza: jardineras de concreto con setos, cuya cara interior
  coincide con los límites laterales; en las esquinas del edificio, jardineras
  más anchas con un árbol (cierran el paso entre el local y los laterales).
- Frente de la plaza: bolardos con una baranda continua (el límite frontal) y
  dos farolas con el brazo hacia la calle.
- Terreno oscuro alrededor de todo lo anterior (sin cubrir la huella del local).

Coordenadas de Blender: X = web X, -Y = web +Z (la calle), Z = altura.
Las medidas de la plaza salen de sceneConfig.js (ROOM, EXTERIOR); las
comprueba tests/models.test.js.
"""

import math
import os
import sys

import bmesh
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()
PROJECT = os.path.dirname(HERE)
MODELS = os.path.join(PROJECT, 'public', 'models')

# --- Medidas (web) ---------------------------------------------------------------
OUT_X = 7.1                 # ROOM.width / 2 + wallThickness / 2: cara exterior de los laterales
FACADE = 6.1                # FACADE_Z
PLAZA_MARGIN = 3.0          # EXTERIOR.plazaMargin
PLAZA_DEPTH = 9.0           # EXTERIOR.plazaDepth
PLAZA_X = OUT_X + PLAZA_MARGIN            # 10.1 = PLAZA.maxX
PLAZA_FRONT = FACADE + PLAZA_DEPTH        # 15.1 = PLAZA.maxZ

STRIP = 0.65                # franja de mobiliario (bolardos, farolas) hasta el bordillo
CURB = dict(width=0.15, height=0.15, length=1.0, bevel=0.012)
CURB_IN = PLAZA_FRONT + STRIP             # 15.75: cara de la franja
STREET_NEAR = CURB_IN + CURB['width']     # 15.9
STREET_WIDTH = 8.0
STREET_FAR = STREET_NEAR + STREET_WIDTH   # 23.9
FAR_WALK = 3.5
FAR_WALK_END = STREET_FAR + CURB['width'] + FAR_WALK
SITE = 30.0                 # medio lado del terreno (el suelo anterior era de 60 m)
STREET_Z = -CURB['height']

PLANTER = dict(width=0.6, height=0.5, wall=0.07, soil=0.06, modules=3)
CORNER_PLANTER = dict(depth=1.2, start=OUT_X + 0.05)   # junto a la esquina, detrás de la línea de fachada
TREE_SPOT = (9.0, FACADE - 0.6)                        # (x, z web) del árbol de cada esquina

BOLLARD = dict(radius=0.075, height=0.9, pitch=1.6, row=PLAZA_FRONT + 0.3, rail=0.74)
LAMPS_X = 6.4
LAMP = dict(height=5.0, arm=1.3)

CROSSWALK = dict(half_width=2.0, bar=0.5, pitch=1.0, margin=0.5)
LINE = dict(width=0.12, dash=3.0, gap=3.0, edge=0.3)

PAVER = (0.6, 0.3)          # losetas
PAVER_PATCH = 1.2           # la textura cubre 2 × 4 losetas
ASPHALT_PATCH = 2.0

CONCRETE, SOIL, FOLIAGE, BARK, GRANITE, POST, REFLECTOR, LAMP_BODY, LAMP_LIGHT = range(9)
MATS = []


def log(message):
    print(f'[exterior] {message}', flush=True)


def web(x, z):
    """Punto (x, z) de la web en el plano de Blender (x, y)."""
    return x, -z


# --- Materiales ------------------------------------------------------------------

def foliage_material():
    """Hojas: dos verdes mezclados por un ruido, rugosidad y relieve (se hornea color, rugosidad y normales)."""
    mat = P.new_material('Foliage', '#3c5a30', roughness=0.85)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    blotch = nodes.new('ShaderNodeTexNoise')
    blotch.inputs['Scale'].default_value = 3.0
    blotch.inputs['Detail'].default_value = 4.0
    leaves = nodes.new('ShaderNodeTexVoronoi')
    leaves.inputs['Scale'].default_value = 45.0
    for node in (blotch, leaves):
        links.new(coords.outputs['Object'], node.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*P.srgb_to_linear('#233a1f'), 1)
    ramp.color_ramp.elements[1].color = (*P.srgb_to_linear('#56773a'), 1)
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[1].position = 0.75
    mix = nodes.new('ShaderNodeMath')               # manchas grandes + hojas sueltas
    mix.operation = 'MULTIPLY_ADD'
    mix.inputs[1].default_value = 0.55
    links.new(leaves.outputs['Distance'], mix.inputs[0])
    links.new(blotch.outputs['Fac'], mix.inputs[2])
    links.new(mix.outputs['Value'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    rough = nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = 0.65
    rough.inputs['To Max'].default_value = 0.95
    links.new(leaves.outputs['Distance'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], bsdf.inputs['Roughness'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.6
    bump.inputs['Distance'].default_value = 0.01
    links.new(leaves.outputs['Distance'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mat['detail'] = 'foliage'
    mat['color_detail'] = True
    return mat


def materials():
    mats = [
        P.new_material('Concrete', '#8d9095', roughness=0.85),
        P.new_material('Soil', '#2a221b', roughness=1.0),
        foliage_material(),
        P.new_material('Bark', '#4a3b2f', roughness=0.9),
        P.new_material('Granite', '#9a9ea4', roughness=0.6),
        P.new_material('PostPaint', '#2b3038', metallic=0.5, roughness=0.45),
        P.new_material('Reflector', '#e8edf2', roughness=0.3, emission='#e8edf2', emission_strength=0.2),
        P.new_material('LampBody', '#262a31', metallic=0.6, roughness=0.4),
        P.new_material('LampLight', '#fff1dc', emission='#fff1dc', emission_strength=3.0),
    ]
    # Todos los materiales del atlas llevan detalle (aunque sea mínimo): así el exportador guarda la
    # oclusión una sola vez, junto con la rugosidad. Con materiales mezclados la guardaba dos veces.
    # Escalas gruesas: con ~2 cm por texel, un grano más fino solo sería ruido (y peso en el WebP).
    detail = {
        CONCRETE: ('grain', 40.0, (0.8, 0.93), 0.12),
        SOIL: ('leather', 30.0, (0.9, 1.0), 0.3),
        BARK: ('leather', 40.0, (0.8, 0.95), 0.5),
        GRANITE: ('grain', 60.0, (0.5, 0.68), 0.08),
        POST: ('grain', 50.0, (0.42, 0.48), 0.02),
        REFLECTOR: ('grain', 50.0, (0.28, 0.32), 0.0),
        LAMP_BODY: ('grain', 50.0, (0.38, 0.42), 0.02),
        LAMP_LIGHT: ('grain', 50.0, (0.48, 0.52), 0.0),
    }
    for index, (kind, scale, roughness, bump) in detail.items():
        P.add_surface_detail(mats[index], kind, scale=scale, roughness_range=roughness, bump_strength=bump)
    return mats


# --- Texturas que se repiten (suelos) -------------------------------------------------

def torus_noise(nodes, links, coords, patch, scale, detail=4.0, roughness=0.55):
    """
    Ruido 4D sin costuras en un parche de `patch` m: x e y recorren dos círculos
    (cos, sin) y el ruido se evalúa sobre ese toro, así el borde derecho del parche
    continúa en el izquierdo. `scale` ≈ detalles por metro · patch / 2π.
    """
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(coords.outputs['Object'], split.inputs['Vector'])
    angles = []
    for axis in ('X', 'Y'):
        angle = nodes.new('ShaderNodeMath')
        angle.operation = 'MULTIPLY'
        angle.inputs[1].default_value = 2 * math.pi / patch
        links.new(split.outputs[axis], angle.inputs[0])
        cos, sin = nodes.new('ShaderNodeMath'), nodes.new('ShaderNodeMath')
        cos.operation, sin.operation = 'COSINE', 'SINE'
        links.new(angle.outputs['Value'], cos.inputs[0])
        links.new(angle.outputs['Value'], sin.inputs[0])
        angles.append((cos, sin))
    combine = nodes.new('ShaderNodeCombineXYZ')
    links.new(angles[0][0].outputs['Value'], combine.inputs['X'])
    links.new(angles[0][1].outputs['Value'], combine.inputs['Y'])
    links.new(angles[1][0].outputs['Value'], combine.inputs['Z'])
    tex = nodes.new('ShaderNodeTexNoise')
    tex.noise_dimensions = '4D'
    tex.inputs['Scale'].default_value = scale
    tex.inputs['Detail'].default_value = detail
    tex.inputs['Roughness'].default_value = roughness
    links.new(combine.outputs['Vector'], tex.inputs['Vector'])
    links.new(angles[1][1].outputs['Value'], tex.inputs['W'])
    return tex


def color_ramp(nodes, low, high, positions=(0.3, 0.7)):
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*P.srgb_to_linear(low), 1)
    ramp.color_ramp.elements[1].color = (*P.srgb_to_linear(high), 1)
    ramp.color_ramp.elements[0].position = positions[0]
    ramp.color_ramp.elements[1].position = positions[1]
    return ramp


def pavers_material():
    """Losetas de concreto de 60 × 30 cm a junta trabada, con manchas suaves y juntas hundidas."""
    mat = P.new_material('Pavers', '#8f9398', roughness=0.85)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    brick = nodes.new('ShaderNodeTexBrick')
    brick.offset = 0.5
    brick.offset_frequency = 2
    brick.squash = 1.0
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Brick Width'].default_value = PAVER[0]
    brick.inputs['Row Height'].default_value = PAVER[1]
    brick.inputs['Mortar Size'].default_value = 0.004
    brick.inputs['Mortar Smooth'].default_value = 0.4
    # Mismo color en todas las losetas: el color por loseta de Brick no se repetiría sin costuras.
    for key in ('Color1', 'Color2'):
        brick.inputs[key].default_value = (1, 1, 1, 1)
    brick.inputs['Mortar'].default_value = (0, 0, 0, 1)
    links.new(coords.outputs['Object'], brick.inputs['Vector'])

    blotch = torus_noise(nodes, links, coords, PAVER_PATCH, 1.6)
    speck = torus_noise(nodes, links, coords, PAVER_PATCH, 40.0, detail=2.0)
    tone = nodes.new('ShaderNodeMath')
    tone.operation = 'MULTIPLY_ADD'
    tone.inputs[1].default_value = 0.35
    links.new(speck.outputs['Fac'], tone.inputs[0])
    links.new(blotch.outputs['Fac'], tone.inputs[2])
    slab = color_ramp(nodes, '#7c8086', '#a3a6aa', (0.45, 0.85))
    links.new(tone.outputs['Value'], slab.inputs['Fac'])
    joint = nodes.new('ShaderNodeMix')
    joint.data_type = 'RGBA'
    joint.inputs[7].default_value = (*P.srgb_to_linear('#45494f'), 1)  # B: junta
    links.new(brick.outputs['Fac'], joint.inputs['Factor'])
    links.new(slab.outputs['Color'], joint.inputs[6])
    links.new(joint.outputs[2], bsdf.inputs['Base Color'])

    rough = nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = 0.72
    rough.inputs['To Max'].default_value = 0.92
    links.new(speck.outputs['Fac'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], bsdf.inputs['Roughness'])

    height = nodes.new('ShaderNodeMath')               # la junta queda hundida; algo de grano en la loseta
    height.operation = 'MULTIPLY_ADD'
    height.inputs[1].default_value = -1.0
    invert = nodes.new('ShaderNodeMath')
    invert.operation = 'MULTIPLY_ADD'
    invert.inputs[1].default_value = 0.08
    invert.inputs[2].default_value = 1.0
    links.new(speck.outputs['Fac'], invert.inputs[0])
    links.new(brick.outputs['Fac'], height.inputs[0])
    links.new(invert.outputs['Value'], height.inputs[2])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.7
    bump.inputs['Distance'].default_value = 0.003
    links.new(height.outputs['Value'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def asphalt_material():
    """Asfalto: árido claro sobre fondo oscuro, rugoso, con algo de relieve."""
    mat = P.new_material('Asphalt', '#26292e', roughness=0.9)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    grit = torus_noise(nodes, links, coords, ASPHALT_PATCH, 32.0, detail=3.0, roughness=0.7)
    wear = torus_noise(nodes, links, coords, ASPHALT_PATCH, 1.2)
    tone = nodes.new('ShaderNodeMath')
    tone.operation = 'MULTIPLY_ADD'
    tone.inputs[1].default_value = 0.4
    links.new(wear.outputs['Fac'], tone.inputs[0])
    links.new(grit.outputs['Fac'], tone.inputs[2])
    color = color_ramp(nodes, '#1c1f23', '#3a3d42', (0.45, 0.85))
    links.new(tone.outputs['Value'], color.inputs['Fac'])
    links.new(color.outputs['Color'], bsdf.inputs['Base Color'])
    rough = nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = 0.97
    rough.inputs['To Max'].default_value = 0.8
    links.new(grit.outputs['Fac'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], bsdf.inputs['Roughness'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.5
    bump.inputs['Distance'].default_value = 0.002
    links.new(grit.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def bake_tiling(mat, prefix, patch, size):
    """Hornea color, rugosidad y normales de `mat` en un parche de patch × patch m que se repite."""
    quad = P.make(f'_parche_{prefix}', P.panel([(0, 0), (patch, 0), (patch, patch), (0, patch)]), [mat])
    tex_dir = os.path.join(HERE, 'out', 'textures')
    images = {}
    for kind, color in (('DIFFUSE', True), ('ROUGHNESS', False), ('NORMAL', False)):
        name = f'{prefix}_{kind.lower()}'
        images[kind] = P.bake([quad], [mat], P.new_bake_image(name, size, color=color), kind, samples=16,
                              filepath=os.path.join(tex_dir, f'{name}.png'))
    P.to_baked_material(mat, roughness_image=images['ROUGHNESS'], normal_image=images['NORMAL'],
                        color_image=images['DIFFUSE'])
    P.bpy.data.objects.remove(quad, do_unlink=True)
    return mat


def tiled_object(name, rects, mat, patch, walls=()):
    """
    Superficie de varios rectángulos horizontales (x0, x1, z0, z1 web; altura y)
    con UV = metros / patch (la textura se repite; obj['tiled'] la exime de check_uv_range).
    walls: caras verticales (x, z0, z1, y0, y1, sentido) para cerrar los extremos de la calzada.
    """
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('UVMap')
    for x0, x1, z0, z1, y in rects:
        corners = [web(x0, z0), web(x1, z0), web(x1, z1), web(x0, z1)]
        verts = [bm.verts.new((x, by, y)) for x, by in corners]
        face = bm.faces.new(verts)
        face.normal_update()
        if face.normal.z < 0:
            face.normal_flip()
        for loop in face.loops:
            loop[layer].uv = (loop.vert.co.x / patch, loop.vert.co.y / patch)
    for x, z0, z1, y0, y1, side in walls:
        verts = [bm.verts.new((x, -z, y)) for z, y in ((z0, y0), (z1, y0), (z1, y1), (z0, y1))]
        face = bm.faces.new(verts)
        face.normal_update()
        if face.normal.x * side < 0:
            face.normal_flip()
        for loop in face.loops:
            loop[layer].uv = (loop.vert.co.y / patch, loop.vert.co.z / patch)
    obj = P.make(name, bm, [mat])
    obj['tiled'] = True
    return obj


# --- Piezas con oclusión horneada ---------------------------------------------------------

def block(x0, x1, z0, z1, y0, y1, material, bevel=0.0, delete_bottom=True):
    """Caja dada por sus límites en coordenadas de la web (x, z en planta; y = altura)."""
    bm = P.rounded_box((x1 - x0, z1 - z0, y1 - y0), top_bevel=bevel, edge_segments=1 if bevel else 0,
                       delete_bottom=delete_bottom)
    return P.place(P.set_material(bm, material), ((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2))


def lumpy(bm, amount, frequency, seed):
    """Desplaza los vértices a lo largo de su normal con un ruido: forma de follaje."""
    bm.normal_update()
    offset = Vector((seed * 7.31, seed * 3.17, seed * 5.53))
    for vert in bm.verts:
        vert.co += vert.normal * amount * noise.noise(vert.co * frequency + offset)
    return bm


def blob(center, radii, seed, amount=0.12, frequency=3.0, segments=(10, 7)):
    bm = P.ellipsoid(radii, u_segments=segments[0], v_segments=segments[1])
    lumpy(bm, amount, frequency, seed)
    return P.place(P.set_material(bm, FOLIAGE), center)


def planter(x0, x1, z0, z1, seed, shrubs=True):
    """Jardinera de concreto (cuatro muros biselados, tierra) con un seto de bultos."""
    h, w = PLANTER['height'], PLANTER['wall']
    parts = [
        block(x0, x1, z0, z0 + w, 0, h, CONCRETE, bevel=0.012),
        block(x0, x1, z1 - w, z1, 0, h, CONCRETE, bevel=0.012),
        block(x0, x0 + w, z0 + w, z1 - w, 0, h, CONCRETE, bevel=0.012),
        block(x1 - w, x1, z0 + w, z1 - w, 0, h, CONCRETE, bevel=0.012),
        block(x0 + w, x1 - w, z0 + w, z1 - w, 0, h - PLANTER['soil'], SOIL, delete_bottom=True),
    ]
    plants = []
    if shrubs:
        long_x = (x1 - x0) > (z1 - z0)
        length = (x1 - x0) if long_x else (z1 - z0)
        across = (z1 - z0) if long_x else (x1 - x0)
        count = max(2, round(length / 0.62))
        for i in range(count):
            t = (i + 0.5) / count
            along = (x0 + t * (x1 - x0)) if long_x else (z0 + t * (z1 - z0))
            mid = (z0 + z1) / 2 if long_x else (x0 + x1) / 2
            x, z = (along, mid) if long_x else (mid, along)
            r_along = length / count * 0.75
            r_across = min(0.32, across / 2 - 0.02)
            radii = (r_along, r_across, 0.3) if long_x else (r_across, r_along, 0.3)
            plants.append(blob((x, -z, h + 0.12), radii, seed * 31 + i, amount=0.07, frequency=5.0))
    return parts, plants


def build_planters():
    """Jardineras laterales (cara interior = límite lateral) y de esquina (cierran el paso junto al local)."""
    concrete, plants = [], []
    width = PLANTER['width']
    modules = PLANTER['modules']
    joint = 0.02
    seed = 1
    for side in (-1, 1):
        inner, outer = PLAZA_X, PLAZA_X + width
        x0, x1 = (inner, outer) if side > 0 else (-outer, -inner)
        step = (PLAZA_FRONT - FACADE) / modules
        for m in range(modules):
            z0 = FACADE + m * step + (joint / 2 if m else 0)
            z1 = FACADE + (m + 1) * step - (joint / 2 if m < modules - 1 else 0)
            walls, shrubs = planter(x0, x1, z0, z1, seed)
            concrete += walls
            plants += shrubs
            seed += 1
        # Esquina: de la pared del local al lateral, detrás de la línea de la fachada.
        c0, c1 = CORNER_PLANTER['start'], outer
        cx0, cx1 = (c0, c1) if side > 0 else (-c1, -c0)
        walls, _ = planter(cx0, cx1, FACADE - CORNER_PLANTER['depth'], FACADE, seed, shrubs=False)
        concrete += walls
        # Arbustos bajos a ambos lados del árbol.
        for k, x in enumerate((side * 7.7, side * 8.3, side * 9.75, side * 10.3)):
            plants.append(blob((x, -(FACADE - 0.6), PLANTER['height'] + 0.08), (0.32, 0.4, 0.28), seed * 13 + k,
                               amount=0.07, frequency=5.0))
        seed += 1
    return P.make('Planters', P.merge(*concrete), MATS), P.make('Plants', P.merge(*plants), MATS)


def build_trees():
    parts = []
    for side in (-1, 1):
        x, z = side * TREE_SPOT[0], TREE_SPOT[1]
        base = PLANTER['height'] - PLANTER['soil']
        trunk = P.lathe([(0.12, 0.0), (0.09, 0.35), (0.075, 1.6), (0.06, 2.6), (0.0, 2.75)], segments=10,
                        cap_start=False)
        parts.append(P.place(P.set_material(trunk, BARK), (x, -z, base)))
        crown = [((0, 0, 3.3), 1.0), ((0, 0, 4.1), 0.7)]
        for k in range(5):
            a = 2 * math.pi * k / 5 + side * 0.4
            crown.append(((0.75 * math.cos(a), 0.75 * math.sin(a), 3.0 + 0.25 * (k % 2)), 0.68))
        for k, ((dx, dy, dz), r) in enumerate(crown):
            parts.append(blob((x + dx, -z + dy, base + dz), (r, r, r * 0.85), 100 + side * 10 + k,
                              amount=0.12 * r, frequency=1.8, segments=(16, 10)))
    return P.make('Trees', P.merge(*parts), MATS)


def build_curbs():
    """Bordillos de granito de 1 m a ambos lados de la calzada, con canto biselado y junta de 6 mm."""
    parts = []
    count = int(2 * SITE / CURB['length'])
    for z_in in (CURB_IN, STREET_FAR):
        for i in range(count):
            x0 = -SITE + i * CURB['length'] + 0.003
            x1 = x0 + CURB['length'] - 0.006
            stone = block(x0, x1, z_in, z_in + CURB['width'], STREET_Z - 0.05, 0.0, GRANITE, bevel=CURB['bevel'])
            # Cara enterrada (la que da a la acera, bajo el pavimento): no se ve y gastaría atlas.
            hidden_y = -z_in if z_in == CURB_IN else -(z_in + CURB['width'])
            buried = [f for f in stone.faces if all(abs(v.co.y - hidden_y) < 1e-4 and v.co.z < -1e-4 for v in f.verts)]
            bmesh.ops.delete(stone, geom=buried, context='FACES')
            parts.append(stone)
    return P.make('Curbs', P.merge(*parts), MATS)


def build_markings():
    """
    Línea central discontinua, líneas de borde y paso de cebra frente a la entrada.
    Material propio (fuera de MATS): no entra en el atlas ni lleva oclusión.
    """
    paint = P.new_material('RoadPaint', '#e6e3da', roughness=0.6)
    y = STREET_Z + 0.003
    parts = []

    def stripe(x0, x1, z0, z1):
        bm = P.panel([web(x0, z1), web(x1, z1), web(x1, z0), web(x0, z0)])
        parts.append(P.place(P.set_material(bm, 0), (0, 0, y)))

    center = (STREET_NEAR + STREET_FAR) / 2
    half_line = LINE['width'] / 2
    cross = CROSSWALK['half_width'] + CROSSWALK['margin']
    x = -SITE + 1.0
    while x + LINE['dash'] <= SITE - 1.0:
        if x + LINE['dash'] < -cross or x > cross:
            stripe(x, x + LINE['dash'], center - half_line, center + half_line)
        x += LINE['dash'] + LINE['gap']
    for edge in (STREET_NEAR + LINE['edge'], STREET_FAR - LINE['edge']):
        for x0, x1 in ((-SITE, -cross), (cross, SITE)):
            stripe(x0, x1, edge - half_line, edge + half_line)
    bars = int((STREET_WIDTH - 2 * CROSSWALK['margin']) / CROSSWALK['pitch'])
    start = center - (bars - 1) * CROSSWALK['pitch'] / 2
    for i in range(bars):
        z = start + i * CROSSWALK['pitch']
        stripe(-CROSSWALK['half_width'], CROSSWALK['half_width'], z - CROSSWALK['bar'] / 2, z + CROSSWALK['bar'] / 2)
    return P.make('Markings', P.merge(*parts), [paint])


def bollard_positions():
    half = PLAZA_X + PLANTER['width'] / 2
    count = round(2 * half / BOLLARD['pitch']) + 1
    return [-half + i * (2 * half) / (count - 1) for i in range(count)]


def build_bollards():
    """Bolardos de acero pintado con banda reflectante y una baranda continua: el límite frontal de la plaza."""
    b = BOLLARD
    r, h = b['radius'], b['height']
    parts = []
    xs = bollard_positions()
    for x in xs:
        post = P.lathe([(r, 0.0), (r, h - 0.06), (r * 0.8, h - 0.015), (r * 0.4, h), (0.0, h + 0.004)],
                       segments=20, cap_start=False)
        parts.append(P.place(P.set_material(post, POST), (x, -b['row'], 0)))
        band = P.lathe([(r + 0.001, 0.6), (r + 0.001, 0.66)], segments=20, cap_start=False, cap_end=False)
        parts.append(P.place(P.set_material(band, REFLECTOR), (x, -b['row'], 0)))
    rail = P.set_material(P.cylinder(0.024, xs[-1] - xs[0], segments=10), POST)
    parts.append(P.place(rail, (0, -b['row'], b['rail']), (0, math.pi / 2, 0)))
    return P.make('Bollards', P.merge(*parts), MATS)


def build_lamps():
    """Farolas en la franja de mobiliario, con el brazo y la luminaria hacia la calle."""
    parts = []
    z = BOLLARD['row']
    h, arm = LAMP['height'], LAMP['arm']
    for side in (-1, 1):
        x = side * LAMPS_X
        parts.append(P.place(P.set_material(P.cylinder(0.16, 0.03, segments=16), LAMP_BODY), (x, -z, 0.015)))
        pole = P.lathe([(0.075, 0.0), (0.075, 0.5), (0.05, h), (0.0, h + 0.01)], segments=12, cap_start=False)
        parts.append(P.place(P.set_material(pole, LAMP_BODY), (x, -z, 0)))
        boom = P.set_material(P.cylinder(0.028, arm, segments=10), LAMP_BODY)
        parts.append(P.place(boom, (x, -z - arm / 2, h - 0.12), (math.pi / 2, 0, 0)))
        head = P.rounded_box((0.26, 0.55, 0.07), corner_radius=0.03, top_bevel=0.015, corner_segments=3,
                             edge_segments=1)
        parts.append(P.place(P.set_material(head, LAMP_BODY), (x, -z - arm - 0.15, h - 0.12)))
        light = P.panel([(-0.1, -0.22), (0.1, -0.22), (0.1, 0.22), (-0.1, 0.22)])
        parts.append(P.place(P.set_material(light, LAMP_LIGHT), (x, -z - arm - 0.15, h - 0.157), (math.pi, 0, 0)))
    return P.make('Lamps', P.merge(*parts), MATS)


# --- Suelos -----------------------------------------------------------------------------

def build_grounds(pavers, asphalt, lot):
    plaza = tiled_object('Plaza', [(-PLAZA_X, PLAZA_X, FACADE, PLAZA_FRONT, 0.0)], pavers, PAVER_PATCH)
    walks = tiled_object('Sidewalks', [
        (-SITE, SITE, PLAZA_FRONT, CURB_IN, 0.0),
        (-SITE, SITE, STREET_FAR + CURB['width'], FAR_WALK_END, 0.0),
    ], pavers, PAVER_PATCH)
    street = tiled_object('Street', [(-SITE, SITE, STREET_NEAR, STREET_FAR, STREET_Z)], asphalt, ASPHALT_PATCH,
                          walls=[(x, STREET_NEAR, STREET_FAR, STREET_Z, 0.0, side)
                                 for x, side in ((-SITE, -1), (SITE, 1))])
    back = -SITE
    terrain = tiled_object('Lot', [
        (-SITE, -PLAZA_X, FACADE, PLAZA_FRONT, 0.0),
        (PLAZA_X, SITE, FACADE, PLAZA_FRONT, 0.0),
        (-SITE, -OUT_X, back, FACADE, 0.0),
        (OUT_X, SITE, back, FACADE, 0.0),
        (-OUT_X, OUT_X, back, -FACADE, 0.0),
        (-SITE, SITE, FAR_WALK_END, SITE, 0.0),
    ], lot, 4.0)
    return [plaza, walks, street, terrain]


# --- Renders de evidencia ------------------------------------------------------------------

def import_glb(name, location=(0, 0, 0), scale=1.0):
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
    root.scale = (scale, scale, scale)


def render_setup(lamp_light):
    import_glb('building')
    import_glb('door', (0, -(FACADE - 0.2), 0))
    import_glb('sign', (0, -FACADE + 0.01, 3.6 - 1.15 * 0.62 / 2), scale=0.62)
    lamp_light.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 12.0

    def area(name, location, energy, size, color=(1.0, 0.92, 0.8)):
        data = P.bpy.data.lights.new(name, 'AREA')
        data.size = size
        data.energy = energy
        data.color = color
        light = P.bpy.data.objects.new(name, data)
        light.location = location
        light.rotation_euler = (math.pi, 0, 0)       # hacia abajo
        P.bpy.context.scene.collection.objects.link(light)
        light.visible_camera = False

    for side in (-1, 1):
        area(f'_Farola{side}', (side * LAMPS_X, -BOLLARD['row'] - LAMP['arm'] - 0.15, LAMP['height'] - 0.2),
             700, 0.5)
    area('_Marquesina', (0, -FACADE - 0.5, 2.98), 220, 0.8, (1.0, 0.97, 0.92))
    world = P.bpy.context.scene.world
    world.use_nodes = True
    background = world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = (0.11, 0.13, 0.17, 1)
    background.inputs['Strength'].default_value = 0.6
    sun = P.bpy.data.lights.new('_Sol', 'SUN')
    sun.energy = 1.4
    sun.angle = math.radians(8)
    sun.color = (1.0, 0.85, 0.7)
    sun_obj = P.bpy.data.objects.new('_Sol', sun)
    sun_obj.rotation_euler = (math.radians(58), 0, math.radians(-35))
    P.bpy.context.scene.collection.objects.link(sun_obj)
    scene = P.bpy.context.scene
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    camera = P.bpy.data.objects.new('_Cámara', P.bpy.data.cameras.new('_Cámara'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.clip_end = 300


SHOTS = [
    # nombre, cámara, objetivo, lente (coordenadas de Blender: -Y = calle)
    ('calle', (3.0, -27.0, 1.7), (0.0, -8.0, 1.6), 24),
    ('aerea', (17.0, -32.0, 15.0), (0.0, -11.0, 0.0), 28),
    ('plaza', (-3.0, -13.8, 1.65), (6.5, -6.0, 1.0), 22),
    ('borde', (-8.5, -12.0, 1.4), (4.0, -16.5, 0.3), 26),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    log('Horneando las losetas y el asfalto (parches que se repiten)…')
    pavers = bake_tiling(pavers_material(), 'pavers', PAVER_PATCH, 512)
    asphalt = bake_tiling(asphalt_material(), 'asphalt', ASPHALT_PATCH, 512)
    lot = P.new_material('Lot', '#1f2421', roughness=0.95)
    grounds = build_grounds(pavers, asphalt, lot)

    planters, plants = build_planters()
    parts = [planters, plants, build_trees(), build_curbs(), build_bollards(), build_lamps()]
    # Las marcas viales no entran en el atlas: sobre el asfalto la oclusión es uniforme (UV 0..1 propias).
    markings = build_markings()
    paths = P.product_paths(HERE, 'exterior')
    P.build_asset('exterior', parts, [*grounds, markings], paths, texture_size=512, render=False, ao_distance=0.6, log=log)
    if RENDER:
        log('Renders…')
        render_setup(MATS[LAMP_LIGHT])
        renders = os.path.join(HERE, 'renders')
        for name, location, target, lens in SHOTS:
            P.render_shot(os.path.join(renders, f'exterior_{name}.png'), location, target, lens=lens, samples=96)
            log(f'  exterior_{name}.png')


main()
