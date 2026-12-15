"""
Edificio de la tienda (hito M5, paso 1): envolvente interior, fachada de vidrio y techo.

Ejecutar desde proyecto/:  node blender/run.mjs building.py [--no-render]

Reemplaza las cajas procedurales de Room.jsx y Exterior.jsx (paredes, techo,
piso, marco, umbral y marquesina) por un modelo con:
- Paredes con zócalo, revestimiento exterior de paneles con juntas, zócalo de
  piedra y pretil con remate de aluminio (el techo queda oculto tras el pretil).
- Fachada de vidrio (muro cortina) en los dos tramos de la pared frontal, a
  cada lado de la puerta corrediza (door.glb): montantes, travesaño, zócalo de
  aluminio y paños de vidrio; banda opaca encima para el letrero exterior.
- Piso de porcelanato de 60 × 60 cm: color, rugosidad y normales horneados de
  un sombreador procedural en una textura que se repite (2 × 2 baldosas).
- Techo oscuro con paneles LED redondos sobre cada exhibidor, focos pequeños,
  luminaria lineal sobre el mostrador y franja LED en el zócalo del fondo.
- Marquesina con panel de luz y tirantes.

Origen = centro de la sala a nivel del piso. Ejes de Blender: X = X de la web,
-Y = +Z de la web (la calle), Z = altura. Las medidas son las de
src/config/sceneConfig.js (ROOM, ENTRANCE) y src/data/buildingLayout.js
(ENTRANCE_FRAME, THRESHOLD, CANOPY): los colliders siguen saliendo de esos
datos y tests/models.test.js comprueba que el modelo coincide con ellos.

Nodos del GLB:
  Shell        paredes, techo, zócalos, revestimiento, pretil (AO horneada)
  Facade       muro cortina, marco de la entrada, umbral, marquesina (AO horneada)
  FacadeGlass  paños de vidrio (la web pone su vidrio con Fresnel)
  Floor        piso de porcelanato (UV en metros / 1,2: la textura se repite)
  Lights       paneles y franjas emisivas (material LightPanel y LedStrip)
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import bmesh  # noqa: E402
import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()
PROJECT = os.path.dirname(HERE)
MODELS = os.path.join(PROJECT, 'public', 'models')

# --- Medidas (sceneConfig.js / buildingLayout.js) ---------------------------
ROOM_W, ROOM_D, ROOM_H, WALL_T = 14.0, 12.0, 4.0, 0.2
ENTRANCE_W, ENTRANCE_H = 2.4, 2.6
IN_X = ROOM_W / 2 - WALL_T / 2          # 6.9: cara interior de las paredes laterales
IN_Y = ROOM_D / 2 - WALL_T / 2          # 5.9: cara interior de la frontal y del fondo
OUT_X = ROOM_W / 2 + WALL_T / 2         # 7.1: cara exterior
OUT_Y = ROOM_D / 2 + WALL_T / 2         # 6.1: cara exterior (FACADE_Z)
PARAPET = 4.3                           # el pretil oculta el techo desde la plaza
ROOF_TOP = 4.12

# Marco de la entrada (ENTRANCE_FRAME): perfil 8 cm, 2 cm dentro de la pared, sobresale 2 cm por cara.
FRAME_PROFILE = 0.08
JAMB_X = ENTRANCE_W / 2 + FRAME_PROFILE / 2 - 0.02      # 1.22
FRAME_OUT_X = JAMB_X + FRAME_PROFILE / 2                 # 1.26
FRAME_TOP = ENTRANCE_H + FRAME_PROFILE - 0.02            # 2.66
FRAME_Y = (-(OUT_Y + 0.02), -(IN_Y - 0.02))             # -6.12 .. -5.88

# Muro cortina de cada tramo frontal (de la jamba a la pared lateral).
GLASS_BOTTOM, GLASS_TOP = 0.12, 2.85    # el travesaño queda al ras del cabezal de la puerta (2,845)
TRANSOM_TOP = 2.92
POST_W, MULLION_W = 0.06, 0.05
BAYS = 4
MULLION_Y = (-(OUT_Y + 0.04), -(IN_Y + 0.02))           # sobresale 4 cm afuera, no invade el riel de la puerta
GLASS_T = 0.012

# Marquesina (CANOPY): centro (0, 3.05, FACADE_Z + 0.5), 4.0 × 0.1 × 1.0.
CANOPY = dict(width=ENTRANCE_W + 1.6, depth=1.0, bottom=ENTRANCE_H + 0.4, top=ENTRANCE_H + 0.5)

# Luces del techo: paneles sobre cada exhibidor (PRODUCTS en src/data/products.js, en coordenadas de Blender).
PRODUCT_SPOTS = [(-3.5, 2.0), (0.0, 2.5), (3.5, 2.0), (-3.2, -0.9), (0.0, -0.9), (3.2, -0.9)]
PANEL_RADIUS = 0.7
DOWNLIGHTS = [(x, y) for x in (-5.0, -2.2, 2.2, 5.0) for y in (-3.9,)] + [(-5.4, 3.9), (5.4, 0.9), (-5.4, 0.9)]
COUNTER_Y = 4.9                         # COUNTER.position z = -4.9

TILE = 0.6                              # porcelanato de 60 × 60 cm
TILE_PATCH = 2 * TILE                   # la textura cubre 2 × 2 baldosas

(PAINT, CEILING, ROOF, CLAD, JOINT, PLINTH, COPING, BASEBOARD, FRAME, STEEL) = range(10)
MATS = []


def log(message):
    print(f'[building] {message}', flush=True)


def materials():
    return [
        P.new_material('Paint', '#d5d9e0', roughness=0.88),
        # Emisión leve: el cielo raso mira hacia abajo y no recibe la luz principal de la web (como en Room.jsx).
        P.new_material('Ceiling', '#3a404c', roughness=0.95, emission='#2a303b', emission_strength=1.0),
        P.new_material('Roof', '#3b3e43', roughness=0.95),
        P.new_material('Cladding', '#3a4049', metallic=0.35, roughness=0.5),
        P.new_material('Joint', '#121418', roughness=0.7),
        P.new_material('Plinth', '#5a5f66', roughness=0.85),
        P.new_material('Coping', '#a3a9b1', metallic=1.0, roughness=0.35),
        P.new_material('Baseboard', '#1b1f27', metallic=0.6, roughness=0.42),
        P.new_material('Frame', '#1b1f27', metallic=0.6, roughness=0.4),
        P.new_material('Steel', '#9aa0a8', metallic=0.85, roughness=0.32),
    ]


def block(x0, x1, y0, y1, z0, z1, material, delete_top=False, delete_bottom=False):
    """Caja dada por sus límites (coordenadas de Blender)."""
    bm = P.rounded_box((x1 - x0, y1 - y0, z1 - z0), delete_top=delete_top, delete_bottom=delete_bottom)
    return P.place(P.set_material(bm, material), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))


def mirrored(x0, x1, *rest, **kwargs):
    """La misma caja a ambos lados de x = 0."""
    return [block(x0, x1, *rest, **kwargs), block(-x1, -x0, *rest, **kwargs)]


def interior_or_cladding(normal, center):
    """Caras que miran hacia la sala = pintura; el resto (exterior, pretil) = revestimiento."""
    inside = abs(center.x) < IN_X + 0.01 and abs(center.y) < IN_Y + 0.01 and center.z < ROOM_H
    facing_room = normal.x * -center.x + normal.y * -center.y > 1e-3
    return PAINT if inside and facing_room else CLAD


# --- Envolvente ---------------------------------------------------------------

def build_shell():
    parts = []
    walls = [
        block(-OUT_X, -IN_X, -OUT_Y, OUT_Y, 0, PARAPET, PAINT, delete_bottom=True),   # izquierda (cubre las esquinas)
        block(IN_X, OUT_X, -OUT_Y, OUT_Y, 0, PARAPET, PAINT, delete_bottom=True),     # derecha
        block(-IN_X, IN_X, IN_Y, OUT_Y, 0, PARAPET, PAINT, delete_bottom=True),       # fondo
        # Banda opaca sobre el muro cortina (soporte del letrero exterior) y dintel de la entrada.
        block(-IN_X, IN_X, -OUT_Y, -IN_Y, TRANSOM_TOP, PARAPET, PAINT),
        block(-FRAME_OUT_X, FRAME_OUT_X, -OUT_Y, -IN_Y, FRAME_TOP, TRANSOM_TOP, PAINT, delete_top=True),
    ]
    for bm in walls:
        P.assign_by_normal(bm, interior_or_cladding)
    parts += walls

    # Remate de aluminio del pretil (2 cm de vuelo a cada lado).
    lip = 0.02
    parts += [
        block(-OUT_X - lip, -IN_X + lip, -OUT_Y - lip, OUT_Y + lip, PARAPET, PARAPET + 0.04, COPING),
        block(IN_X - lip, OUT_X + lip, -OUT_Y - lip, OUT_Y + lip, PARAPET, PARAPET + 0.04, COPING),
        block(-IN_X + lip, IN_X - lip, IN_Y - lip, OUT_Y + lip, PARAPET, PARAPET + 0.04, COPING),
        block(-IN_X + lip, IN_X - lip, -OUT_Y - lip, -IN_Y + lip, PARAPET, PARAPET + 0.04, COPING),
    ]

    # Losa: cara inferior = cielo raso oscuro, superior = cubierta (oculta tras el pretil).
    slab = block(-IN_X, IN_X, -IN_Y, IN_Y, ROOM_H, ROOF_TOP, CEILING)
    P.assign_by_normal(slab, lambda n, c: ROOF if n.z > 0.5 else None)
    parts.append(slab)

    # Zócalo interior (10 cm) en el fondo y los laterales; el frontal es el riel del muro cortina.
    t = 0.015
    parts += [
        block(-IN_X, IN_X, IN_Y - t, IN_Y, 0, 0.1, BASEBOARD, delete_bottom=True),
        block(-IN_X, -IN_X + t, -IN_Y, IN_Y - t, 0, 0.1, BASEBOARD, delete_bottom=True),
        block(IN_X - t, IN_X, -IN_Y, IN_Y - t, 0, 0.1, BASEBOARD, delete_bottom=True),
    ]

    # Exterior: zócalo de piedra (35 cm, 1,5 cm de vuelo) en laterales y fondo.
    p = 0.015
    parts += [
        block(-OUT_X - p, -OUT_X, -OUT_Y - p, OUT_Y + p, 0, 0.35, PLINTH, delete_bottom=True),
        block(OUT_X, OUT_X + p, -OUT_Y - p, OUT_Y + p, 0, 0.35, PLINTH, delete_bottom=True),
        block(-OUT_X, OUT_X, OUT_Y, OUT_Y + p, 0, 0.35, PLINTH, delete_bottom=True),
    ]
    # Juntas verticales del revestimiento cada 1,22 m (paneles de composite) y una horizontal.
    j, d = 0.012, 0.004
    y = -OUT_Y + 1.22
    while y < OUT_Y - 0.3:
        for x0, x1 in ((-OUT_X - d, -OUT_X), (OUT_X, OUT_X + d)):
            parts.append(block(x0, x1, y - j / 2, y + j / 2, 0.35, PARAPET, JOINT))
        y += 1.22
    x = -OUT_X + 1.22
    while x < OUT_X - 0.3:
        parts.append(block(x - j / 2, x + j / 2, OUT_Y, OUT_Y + d, 0.35, PARAPET, JOINT))
        x += 1.22
    for x0, x1 in ((-OUT_X - d, -OUT_X), (OUT_X, OUT_X + d)):
        parts.append(block(x0, x1, -OUT_Y, OUT_Y, TRANSOM_TOP - j / 2, TRANSOM_TOP + j / 2, JOINT))
    # En la fachada, una junta horizontal bajo el pretil (la banda queda libre para el letrero).
    parts.append(block(-OUT_X, OUT_X, -OUT_Y - d, -OUT_Y, 4.12 - j / 2, 4.12 + j / 2, JOINT))
    return P.make('Shell', P.merge(*parts), MATS)


# --- Fachada ------------------------------------------------------------------

def bay_edges():
    """Límites en X de los paños del tramo derecho (el izquierdo es simétrico)."""
    inner = FRAME_OUT_X + POST_W
    outer = IN_X - POST_W
    bay = (outer - inner - (BAYS - 1) * MULLION_W) / BAYS
    edges = []
    x = inner
    for _ in range(BAYS):
        edges.append((x, x + bay))
        x += bay + MULLION_W
    return edges


def build_facade():
    parts = []
    y0, y1 = MULLION_Y
    # Muro cortina: postes extremos, montantes, riel inferior y travesaño.
    parts += mirrored(FRAME_OUT_X, FRAME_OUT_X + POST_W, y0, y1, 0, TRANSOM_TOP, FRAME)
    parts += mirrored(IN_X - POST_W, IN_X, y0, y1, 0, TRANSOM_TOP, FRAME)
    for (_, right), _next in zip(bay_edges()[:-1], bay_edges()[1:]):
        parts += mirrored(right, right + MULLION_W, y0, y1, GLASS_BOTTOM, GLASS_TOP, FRAME)
        # Tapa exterior del montante (perfil más fino que sobresale 2 cm más).
        parts += mirrored(right + 0.01, right + MULLION_W - 0.01, y0 - 0.02, y0, GLASS_BOTTOM, GLASS_TOP, FRAME)
    parts += mirrored(FRAME_OUT_X + POST_W, IN_X - POST_W, y0, y1, 0, GLASS_BOTTOM, FRAME, delete_bottom=True)
    parts += mirrored(FRAME_OUT_X + POST_W, IN_X - POST_W, y0, y1, GLASS_TOP, TRANSOM_TOP, FRAME)

    # Marco de la entrada (ENTRANCE_FRAME): jambas y cabezal.
    f0, f1 = FRAME_Y
    parts += mirrored(JAMB_X - FRAME_PROFILE / 2, FRAME_OUT_X, f0, f1, 0, FRAME_TOP, FRAME, delete_bottom=True)
    parts.append(block(-FRAME_OUT_X, FRAME_OUT_X, f0, f1, ENTRANCE_H - 0.02, FRAME_TOP, FRAME))

    # Umbral de acero bajo la entrada (THRESHOLD).
    parts.append(block(-ENTRANCE_W / 2, ENTRANCE_W / 2, -OUT_Y, -IN_Y, 0, 0.012, STEEL, delete_bottom=True))

    # Marquesina: losa de 10 cm con canto de acero y dos tirantes hacia la fachada.
    cw, cd = CANOPY['width'], CANOPY['depth']
    parts.append(block(-cw / 2, cw / 2, -OUT_Y - cd, -OUT_Y, CANOPY['bottom'], CANOPY['top'], FRAME))
    parts.append(block(-cw / 2 - 0.005, cw / 2 + 0.005, -OUT_Y - cd - 0.005, -OUT_Y - cd + 0.012,
                       CANOPY['bottom'] + 0.02, CANOPY['top'], STEEL))
    for side in (-1, 1):
        x = side * (cw / 2 - 0.1)
        start = (x, -OUT_Y - cd + 0.08, CANOPY['top'])
        end = (x, -OUT_Y, 4.0)
        dy, dz = end[1] - start[1], end[2] - start[2]
        length = math.hypot(dy, dz)
        rod = P.set_material(P.cylinder(0.012, length, segments=12), STEEL)
        mid = ((start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2)
        parts.append(P.place(rod, mid, (-math.atan2(dy, dz), 0, 0)))
        parts.append(block(x - 0.05, x + 0.05, -OUT_Y - 0.012, -OUT_Y, 3.95, 4.05, STEEL))   # placa de anclaje
    return P.make('Facade', P.merge(*parts), MATS)


def build_glass(glass):
    panes = []
    for x0, x1 in bay_edges():
        for a, b in ((x0, x1), (-x1, -x0)):
            # 1 cm dentro de los perfiles a cada lado.
            pane = P.panel([(a - 0.01, GLASS_BOTTOM - 0.01), (b + 0.01, GLASS_BOTTOM - 0.01),
                            (b + 0.01, GLASS_TOP + 0.01), (a - 0.01, GLASS_TOP + 0.01)])
            # panel() está en el plano XY: se gira para que quede vertical con la normal hacia la calle (-Y).
            bmesh.ops.rotate(pane, verts=pane.verts, cent=(0, 0, 0),
                             matrix=P.Matrix.Rotation(math.pi / 2, 4, 'X'))
            bmesh.ops.translate(pane, verts=pane.verts, vec=(0, -IN_Y - 0.1 - GLASS_T / 2, 0))
            panes.append(pane)
    obj = P.make('FacadeGlass', P.merge(*panes), [glass])
    mod = obj.modifiers.new('Espesor', 'SOLIDIFY')
    mod.thickness = GLASS_T
    mod.offset = -1.0
    P.apply_modifiers(obj)
    return obj


# --- Luces ----------------------------------------------------------------------

def disc_light(x, y, radius, housing):
    """Panel redondo adosado al techo: aro (housing) + difusor emisivo hacia abajo."""
    rim = P.set_material(P.cylinder(radius, 0.035, segments=48), housing)
    P.place(rim, (x, y, ROOM_H - 0.0175))
    diffuser = P.set_material(P.cylinder(radius - 0.025, 0.002, segments=48), 0)
    P.place(diffuser, (x, y, ROOM_H - 0.036))
    return [rim, diffuser]


def build_lights(panel_mat, led_mat, housing_mat):
    parts = []
    for x, y in PRODUCT_SPOTS:
        parts += disc_light(x, y, PANEL_RADIUS, 2)
    for x, y in DOWNLIGHTS:
        parts += disc_light(x, y, 0.11, 2)
    # Luminaria lineal sobre el mostrador.
    parts.append(block(-1.6, 1.6, COUNTER_Y - 0.4 - 0.06, COUNTER_Y - 0.4 + 0.06, ROOM_H - 0.05, ROOM_H, 2))
    parts.append(block(-1.58, 1.58, COUNTER_Y - 0.4 - 0.045, COUNTER_Y - 0.4 + 0.045,
                       ROOM_H - 0.052, ROOM_H - 0.05, 0))
    # Panel de luz bajo la marquesina.
    cw, cd = CANOPY['width'], CANOPY['depth']
    parts.append(block(-cw / 2 + 0.15, cw / 2 - 0.15, -OUT_Y - cd + 0.15, -OUT_Y - 0.15,
                       CANOPY['bottom'] - 0.004, CANOPY['bottom'], 0))
    # Franja LED en el zócalo del fondo (la que dibujaba Room.jsx).
    parts.append(block(-IN_X + 0.02, IN_X - 0.02, IN_Y - 0.02, IN_Y - 0.015, 0.035, 0.065, 1))
    return P.make('Lights', P.merge(*parts), [panel_mat, led_mat, housing_mat])


# --- Piso -----------------------------------------------------------------------

def floor_material():
    """Porcelanato pulido gris claro con vetas suaves y juntas de 4 mm (procedural, para hornear)."""
    mat = P.new_material('Porcelain', '#c9cbce', roughness=0.2)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    coords = nodes.new('ShaderNodeTexCoord')
    brick = nodes.new('ShaderNodeTexBrick')
    brick.offset = 0.0
    brick.squash = 1.0
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Brick Width'].default_value = TILE
    brick.inputs['Row Height'].default_value = TILE
    brick.inputs['Mortar Size'].default_value = 0.002
    brick.inputs['Mortar Smooth'].default_value = 0.3
    brick.inputs['Bias'].default_value = 0.0
    brick.inputs['Color1'].default_value = (*P.srgb_to_linear('#bcc0c5'), 1)
    brick.inputs['Color2'].default_value = (*P.srgb_to_linear('#b3b7bc'), 1)
    brick.inputs['Mortar'].default_value = (*P.srgb_to_linear('#7c8087'), 1)
    links.new(coords.outputs['Object'], brick.inputs['Vector'])

    # Vetas: ruido distorsionado y una banda estrecha de la rampa.
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 2.2
    noise.inputs['Detail'].default_value = 9.0
    noise.inputs['Roughness'].default_value = 0.62
    noise.inputs['Distortion'].default_value = 2.4
    links.new(coords.outputs['Object'], noise.inputs['Vector'])
    veins = nodes.new('ShaderNodeValToRGB')
    veins.color_ramp.elements[0].position = 0.47
    veins.color_ramp.elements[0].color = (0, 0, 0, 1)
    veins.color_ramp.elements[1].position = 0.5
    veins.color_ramp.elements[1].color = (1, 1, 1, 1)
    band = veins.color_ramp.elements.new(0.53)
    band.color = (0, 0, 0, 1)
    links.new(noise.outputs['Fac'], veins.inputs['Fac'])
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MIX'
    mix.inputs[7].default_value = (*P.srgb_to_linear('#d9dbde'), 1)  # B (color)
    vein_amount = nodes.new('ShaderNodeMath')
    vein_amount.operation = 'MULTIPLY'
    vein_amount.inputs[1].default_value = 0.45
    links.new(veins.outputs['Color'], vein_amount.inputs[0])
    tile_only = nodes.new('ShaderNodeMath')               # sin vetas en la junta
    tile_only.operation = 'MULTIPLY'
    invert = nodes.new('ShaderNodeMath')
    invert.operation = 'SUBTRACT'
    invert.inputs[0].default_value = 1.0
    links.new(brick.outputs['Fac'], invert.inputs[1])
    links.new(vein_amount.outputs['Value'], tile_only.inputs[0])
    links.new(invert.outputs['Value'], tile_only.inputs[1])
    links.new(tile_only.outputs['Value'], mix.inputs['Factor'])
    links.new(brick.outputs['Color'], mix.inputs[6])  # A (color)
    links.new(mix.outputs[2], bsdf.inputs['Base Color'])

    # Rugosidad: baldosa pulida (0,16–0,26 según un ruido suave), junta mate (0,85).
    soft = nodes.new('ShaderNodeTexNoise')
    soft.inputs['Scale'].default_value = 6.0
    links.new(coords.outputs['Object'], soft.inputs['Vector'])
    tile_rough = nodes.new('ShaderNodeMapRange')
    tile_rough.inputs['To Min'].default_value = 0.16
    tile_rough.inputs['To Max'].default_value = 0.26
    links.new(soft.outputs['Fac'], tile_rough.inputs['Value'])
    rough = nodes.new('ShaderNodeMix')
    rough.data_type = 'FLOAT'
    rough.inputs['B'].default_value = 0.85
    links.new(brick.outputs['Fac'], rough.inputs['Factor'])
    links.new(tile_rough.outputs['Result'], rough.inputs['A'])
    links.new(rough.outputs['Result'], bsdf.inputs['Roughness'])

    # Relieve: la junta queda hundida.
    height = nodes.new('ShaderNodeMath')
    height.operation = 'SUBTRACT'
    height.inputs[0].default_value = 1.0
    links.new(brick.outputs['Fac'], height.inputs[1])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.6
    bump.inputs['Distance'].default_value = 0.002
    links.new(height.outputs['Value'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def bake_floor_textures(size=1024):
    """
    Hornea el porcelanato en un parche de 1,2 × 1,2 m (2 × 2 baldosas). Los bordes
    del parche caen en medio de las juntas, así que la textura se repite sin costuras.
    """
    mat = floor_material()
    patch = P.make('_parche_piso', P.panel([(0, 0), (TILE_PATCH, 0), (TILE_PATCH, TILE_PATCH), (0, TILE_PATCH)]),
                   [mat])
    tex_dir = os.path.join(HERE, 'out', 'textures')
    images = {}
    for kind, color, samples in (('DIFFUSE', True, 16), ('ROUGHNESS', False, 16), ('NORMAL', False, 16)):
        name = f'floor_{kind.lower()}'
        images[kind] = P.bake([patch], [mat], P.new_bake_image(name, size, color=color), kind, samples=samples,
                              filepath=os.path.join(tex_dir, f'{name}.png'))
    P.to_baked_material(mat, roughness_image=images['ROUGHNESS'], normal_image=images['NORMAL'],
                        color_image=images['DIFFUSE'])
    P.bpy.data.objects.remove(patch, do_unlink=True)
    return mat


def build_floor(mat):
    """Piso interior: un solo quad con UV = metros / 1,2 (la textura se repite; no entra en el atlas)."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('UVMap')
    corners = [(-IN_X, -IN_Y), (IN_X, -IN_Y), (IN_X, IN_Y), (-IN_X, IN_Y)]
    face = bm.faces.new([bm.verts.new((x, y, 0.0)) for x, y in corners])
    for loop in face.loops:
        loop[layer].uv = (loop.vert.co.x / TILE_PATCH, loop.vert.co.y / TILE_PATCH)
    obj = P.make('Floor', bm, [mat])
    obj['tiled'] = True
    return obj


# --- Renders de evidencia -----------------------------------------------------------

def import_glb(name, location=(0, 0, 0), rotation_z=0.0, scale=1.0):
    """Importa un modelo ya exportado (contexto para los renders; no se exporta)."""
    path = os.path.join(MODELS, f'{name}.glb')
    if not os.path.exists(path):
        log(f'(sin {name}.glb para el render)')
        return []
    before = set(P.bpy.data.objects)
    P.bpy.ops.import_scene.gltf(filepath=path)
    added = [obj for obj in P.bpy.data.objects if obj not in before]
    root = P.bpy.data.objects.new(f'_{name}', None)
    P.bpy.context.scene.collection.objects.link(root)
    for obj in added:
        if obj.parent is None:
            obj.parent = root
    root.location = location
    root.rotation_euler.z = rotation_z
    root.scale = (scale, scale, scale)
    return added


def render_context():
    """Plaza, acera, puerta, letreros, pantallas y vitrinas en su sitio (la vitrina gaming ya en el fondo)."""
    asphalt = P.new_material('_Asfalto', '#1d2128', roughness=0.95)
    sidewalk = P.new_material('_Acera', '#7d828b', roughness=0.9)
    ground = P.panel([(-30, -30), (30, -30), (30, 30), (-30, 30)])
    P.make('_Suelo', P.place(ground, (0, 0, -0.01)), [asphalt])
    walk = P.panel([(-9, 0), (9, 0), (9, 4.5), (-9, 4.5)])
    P.make('_AceraRender', P.place(walk, (0, -OUT_Y - 4.5, 0.001)), [sidewalk])

    import_glb('door', (0, -IN_Y, 0))
    # sign.glb: placa 4,7 × 1,15 m con origen en el borde inferior (BrandSign.jsx).
    import_glb('sign', (0, -OUT_Y + 0.01, 3.6 - 1.15 * 0.62 / 2), scale=0.62)
    import_glb('sign', (0, IN_Y - 0.02, 3.05 - 1.15 * 0.97 / 2), scale=0.97)
    shelf_x, shelf_y = IN_X - 0.25, IN_Y - 0.25
    for name, location, rot in (
        ('phones', (-shelf_x, -1.6, 0), math.pi / 2),
        ('audio', (shelf_x, -1.6, 0), -math.pi / 2),
        ('gaming', (4.3, shelf_y, 0), 0.0),
    ):
        import_glb('vitrine', location, rot)
        import_glb(f'stock-{name}', location, rot)
    for side in (-1, 1):
        import_glb('tv', (side * (IN_X - 0.03), 3.2, 2.1 - 0.675), -side * math.pi / 2)


def render_lights(panel_mat, led_mat):
    """Para Cycles: luces de área bajo los paneles y emisión más fuerte (la web pone sus propias luces)."""
    panel_mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3.0
    led_mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 8.0

    def area(name, location, energy, size, shape='DISK', color=(1.0, 0.97, 0.92)):
        data = P.bpy.data.lights.new(name, 'AREA')
        data.shape = shape
        data.size = size
        data.energy = energy
        data.color = color
        light = P.bpy.data.objects.new(name, data)
        light.location = location
        P.bpy.context.scene.collection.objects.link(light)
        light.visible_camera = False
        return light

    for i, (x, y) in enumerate(PRODUCT_SPOTS):
        area(f'_Panel{i}', (x, y, ROOM_H - 0.045), 95, 1.3)
    for i, (x, y) in enumerate(DOWNLIGHTS):
        area(f'_Foco{i}', (x, y, ROOM_H - 0.045), 25, 0.2)
    area('_Marquesina', (0, -OUT_Y - 0.5, CANOPY['bottom'] - 0.01), 200, 0.8)
    world = P.bpy.context.scene.world
    world.use_nodes = True
    background = world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = (0.11, 0.13, 0.17, 1)     # atardecer azulado
    background.inputs['Strength'].default_value = 0.6
    sun = P.bpy.data.lights.new('_Sol', 'SUN')
    sun.energy = 1.2
    sun.angle = math.radians(8)
    sun.color = (1.0, 0.85, 0.7)
    sun_obj = P.bpy.data.objects.new('_Sol', sun)
    sun_obj.rotation_euler = (math.radians(62), 0, math.radians(-35))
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


SHOTS = [
    # nombre, cámara, objetivo, lente (coordenadas de Blender: -Y = calle)
    ('fachada', (5.2, -15.5, 1.7), (0.3, -6.0, 2.2), 28),
    ('fachada_esquina', (10.0, -12.5, 1.6), (4.0, -4.0, 2.0), 24),
    ('interior_fondo', (0.0, -4.6, 1.65), (0.6, 5.0, 1.4), 20),
    ('interior_entrada', (3.6, 4.2, 1.7), (-0.4, -6.0, 1.6), 20),
    ('piso_detalle', (1.0, -2.6, 0.9), (0.2, -1.2, 0.0), 40),
    ('techo', (-1.5, -3.5, 1.5), (-1.0, 1.5, 4.0), 22),
]


def main():
    P.reset_scene()
    log(f'Cycles en {P.setup_cycles()}')
    MATS.extend(materials())
    glass = P.glass_material('Glass')
    panel_mat = P.new_material('LightPanel', '#ffffff', emission='#fff6ea', emission_strength=1.0)
    led_mat = P.new_material('LedStrip', '#4fd1ff', emission='#4fd1ff', emission_strength=2.0)
    housing = P.new_material('LightHousing', '#e9ebee', metallic=0.2, roughness=0.45)

    log('Horneando el porcelanato (parche que se repite)…')
    floor = build_floor(bake_floor_textures())
    shell = build_shell()
    facade = build_facade()
    facade_glass = build_glass(glass)
    lights = build_lights(panel_mat, led_mat, housing)

    P.unwrap_atlas([lights])  # sin textura: UV solo para que el GLB lleve tangentes como el resto
    paths = P.product_paths(HERE, 'building')
    P.build_asset('building', [shell, facade], [facade_glass, floor, lights], paths,
                  texture_size=2048, render=False, ao_distance=0.8, log=log,
                  bake_hidden=[facade_glass, lights])
    if RENDER:
        log('Renders…')
        render_context()
        render_lights(panel_mat, led_mat)
        renders = os.path.join(HERE, 'renders')
        for name, location, target, lens in SHOTS:
            P.render_shot(os.path.join(renders, f'building_{name}.png'), location, target, lens=lens,
                          samples=96)
            log(f'  building_{name}.png')


main()
