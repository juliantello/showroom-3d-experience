"""
Avatar humano del modo recorrido (hito H6, paso 1).

Ejecutar desde proyecto/:  node blender/run.mjs avatar.py [--no-render]

1. Personaje: hombre joven con ropa casual, generado con MPFB2 (MakeHuman
   Plugin For Blender). Solo se usan recursos CC0 (malla base, proxy de
   cuerpo, piel, ropa, pelo, ojos, cejas, pestañas y el esqueleto
   `game_engine` de 53 huesos). Ver "Licencias" en blender/README.md.
2. Malla: se aplican las máscaras (el cuerpo se oculta bajo la ropa), se une
   todo en una sola malla con piel (skinning) de 4 huesos por vértice y se
   reducen las texturas.
3. Animación propia, por script (no hay captura de movimiento):
   - Walk: ciclo de caminar en el sitio. Los pies se colocan con una IK
     analítica de dos huesos (cadera-rodilla-tobillo); durante el apoyo el pie
     retrocede exactamente a WALK['speed'], así que si la web mueve el avatar a
     esa velocidad los pies no patinan. Talón → planta → punta, cadera que sube
     y baja (la altura se limita para que la pierna nunca se estire de más),
     balanceo de pelvis, torso que contrarrota y brazos en oposición.
   - Idle: respiración, cambio de peso de un pie a otro y cabeza que mira
     levemente a los lados.
4. Exporta public/models/avatar.glb (Draco, WebP) y renders de revisión.

Convención: el personaje mira hacia +Y en Blender, que el exportador glTF
convierte en -Z (el frente del avatar en la web, ver avatarMotion.js).
"""

import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import addon_utils  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Quaternion, Vector  # noqa: E402

import pipeline as P  # noqa: E402

RENDER = '--no-render' not in P.script_args()
OUT = os.path.join(HERE, 'out')
RENDERS = os.path.join(HERE, 'renders')
GLB = os.path.join(os.path.dirname(HERE), 'public', 'models', 'avatar.glb')

FPS = 30

# --- Personaje (valores de MakeHuman: 0..1; edad 0.5 ≈ 25 años) ------------
PHENOTYPE = dict(gender=1.0, age=0.45, muscle=0.6, weight=0.5, height=0.56, proportions=0.7)
RACE = dict(caucasian=0.6, asian=0.25, african=0.15)
ASSETS = dict(
    rig='game_engine',
    proxy='male_generic.proxy',
    skin='young_caucasian_male.mhmat',
    eyes='low-poly.mhclo',
    eyebrows='eyebrow001.mhclo',
    eyelashes='eyelashes01.mhclo',
    hair='short02.mhclo',
    clothes=('male_casualsuit03.mhclo', 'shoes06.mhclo'),
)
# Tamaño máximo de textura por pieza (las originales son de 2048 px).
HAIR_TINT = {'short02': (0.42, 0.34, 0.30)}
DOUBLE_SIDED = ('short02', 'eyebrow001', 'eyelashes01')
ALPHA_CUTOFF = {'eyelashes01': 0.3, 'eyebrow001': 0.35}
TEXTURE_SIZES = dict(body=1024, casualsuit=1024, shoes=512, short02=512, eye=256, eyebrow=256, eyelashes=256)

# --- Animación --------------------------------------------------------------
# speed: velocidad de avance para la que está hecho el ciclo (m/s). La web
# acelera o frena el clip en proporción a la velocidad real (ver AVATAR_MODEL
# en src/config/sceneConfig.js, que repite estos valores).
WALK = dict(
    speed=1.6,
    frames=30,           # un ciclo = dos pasos = 1,0 s
    stance=0.6,          # fracción del ciclo con el pie apoyado
    track=0.1,           # separación lateral de cada tobillo (m)
    lift=0.07,           # altura extra del tobillo a mitad del vuelo (m)
    heel_strike=16.0,    # punta hacia arriba al apoyar el talón (grados)
    toe_off=-38.0,       # punta hacia abajo al despegar (grados)
    hip_drop=0.02,       # rodillas algo flexionadas (m)
    bob=0.012,           # subida a mitad del apoyo (m)
    sway=0.018,          # desplazamiento lateral hacia el pie de apoyo (m)
    pelvis_yaw=5.0, pelvis_roll=3.0, chest_counter=0.7, lean=4.0,
    arm_swing=16.0, elbow=18.0, elbow_swing=10.0,
)
IDLE = dict(frames=120, stance=0.13, sway=0.022, breath=1.1, head_yaw=4.0, hip_drop=0.012, stagger=0.06)


# ---------------------------------------------------------------------------
# 1. Personaje con MPFB2
# ---------------------------------------------------------------------------

def load_mpfb():
    module = 'bl_ext.blender_org.mpfb'
    try:
        addon_utils.enable(module, default_set=True, persistent=False)
        from bl_ext.blender_org.mpfb.services.humanservice import HumanService
        from bl_ext.blender_org.mpfb.services.assetservice import AssetService
    except Exception as error:  # noqa: BLE001
        raise SystemExit(
            'Falta MPFB2. Instálalo con:\n'
            '  blender --online-mode --command extension install --sync --enable mpfb\n'
            f'y copia el paquete de recursos del sistema (CC0), ver blender/README.md. ({error})'
        ) from error
    for kind, name in (('skins', ASSETS['skin']), ('clothes', ASSETS['clothes'][0])):
        if AssetService.find_asset_absolute_path(name, asset_subdir=kind) is None:
            raise SystemExit(f'Falta el recurso {name} de MPFB: instala makehuman_system_assets_cc0 (ver blender/README.md).')
    return HumanService


def build_human(human_service):
    info = human_service._create_default_human_info_dict()
    info['name'] = 'Visitor'
    info['phenotype'].update(PHENOTYPE)
    info['phenotype']['race'] = dict(RACE)
    info['rig'] = ASSETS['rig']
    info['proxy'] = ASSETS['proxy']
    for part in ('eyes', 'eyebrows', 'eyelashes', 'hair'):
        info[part] = ASSETS[part]
    info['clothes'] = list(ASSETS['clothes'])
    info['skin_mhmat'] = ASSETS['skin']
    # GAMEENGINE: Principled BSDF con texturas de imagen (exportable a glTF).
    info['skin_material_type'] = 'GAMEENGINE'
    info['eyes_material_type'] = 'GAMEENGINE'
    info['clothes_material_type'] = 'GAMEENGINE'
    settings = human_service.get_default_deserialization_settings()
    settings['subdiv_levels'] = 0
    basemesh = human_service.deserialize_from_dict(info, settings)
    armature = basemesh.parent
    # La malla base queda oculta por sus máscaras: el cuerpo visible es el proxy.
    bpy.data.objects.remove(basemesh)
    return armature


def bake_mesh(armature):
    """Aplica máscaras y formas, une todo en una malla y limita los pesos a 4."""
    meshes = [obj for obj in armature.children if obj.type == 'MESH']
    for obj in meshes:
        P.select_only([obj])
        if obj.data.shape_keys:
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for modifier in list(obj.modifiers):
            if modifier.type != 'ARMATURE':
                bpy.ops.object.modifier_apply(modifier=modifier.name)
    body = next(obj for obj in meshes if 'male_generic' in obj.name)
    P.select_only(meshes, active=body)
    bpy.ops.object.join()
    body.name = body.data.name = 'AvatarMesh'
    bones = {bone.name for bone in armature.data.bones}
    for group in list(body.vertex_groups):
        if group.name not in bones:
            body.vertex_groups.remove(group)
    P.select_only([body])
    bpy.ops.object.vertex_group_limit_total(group_select_mode='BONE_DEFORM', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='BONE_DEFORM', lock_active=False)
    for poly in body.data.polygons:
        poly.use_smooth = True
    return body


def place_on_floor(armature, body):
    """Suela en z = 0, origen entre los pies y frente hacia +Y."""
    lowest = min((body.matrix_world @ v.co).z for v in body.data.vertices)
    objects = [armature, body]
    armature.location.z -= lowest
    armature.rotation_euler.z += math.pi
    P.select_only(objects, active=armature)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def prepare_materials(body):
    """
    Texturas reducidas y transparencia correcta para glTF:
    - Si la textura es opaca se desconecta el alfa (si no, el exportador marca
      el material como BLEND y three.js lo ordenaría como transparente).
    - Pelo, cejas y pestañas: recorte de alfa (MASK) con un nodo "Mayor que",
      que el exportador traduce a alphaMode MASK + alphaCutoff.
    - El pelo se oscurece a castaño oscuro (la textura original es castaño claro).
    """
    for slot in body.material_slots:
        material = slot.material
        material.name = material.name.replace('Visitor.', '')
        tree = material.node_tree
        bsdf = next(node for node in tree.nodes if node.bl_idname == 'ShaderNodeBsdfPrincipled')
        limit = next((size for key, size in TEXTURE_SIZES.items() if key in material.name), 512)
        images = {node.image for node in tree.nodes if node.bl_idname == 'ShaderNodeTexImage' and node.image}
        for image in images:
            if max(image.size) > limit:
                image.scale(limit, limit)
            if material.name in HAIR_TINT:
                pixels = np.array(image.pixels[:], dtype=np.float32).reshape(-1, 4)
                pixels[:, :3] *= HAIR_TINT[material.name]
                image.pixels = pixels.ravel()
                image.pack()
        # Solo pelo, cejas y pestañas (tarjetas finas) se ven por ambas caras.
        material.use_backface_culling = material.name not in DOUBLE_SIDED
        alpha_input = bsdf.inputs['Alpha']
        if not alpha_input.is_linked:
            continue
        link = alpha_input.links[0]
        from_socket = link.from_socket
        opaque = np.array(link.from_node.image.pixels[:], dtype=np.float32)[3::4].min() > 0.99
        tree.links.remove(link)
        if opaque:
            continue
        cutoff = tree.nodes.new('ShaderNodeMath')
        cutoff.operation = 'GREATER_THAN'
        cutoff.inputs[1].default_value = ALPHA_CUTOFF.get(material.name, 0.5)
        tree.links.new(from_socket, cutoff.inputs[0])
        tree.links.new(cutoff.outputs[0], alpha_input)


# ---------------------------------------------------------------------------
# 2. Animación: rotaciones absolutas por hueso → claves locales
# ---------------------------------------------------------------------------

def rot(axis, degrees):
    return Quaternion(axis, math.radians(degrees))


def smoothstep(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def piecewise(points, x):
    """Interpolación suave (smoothstep) entre puntos (x, y) con x creciente."""
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * smoothstep((x - x0) / (x1 - x0))
    return points[-1][1]


def frame_rotation(rest_dir, new_dir, ref):
    """
    Rotación que lleva un hueso de su dirección de reposo a new_dir, con el eje
    de bisagra perpendicular a `ref` (la dirección hacia la que apunta la rodilla).
    """
    def basis(direction, reference):
        d = direction.normalized()
        r = (reference - d * reference.dot(d)).normalized()
        return Matrix((d.cross(r), d, r)).transposed()
    return (basis(new_dir, ref) @ basis(rest_dir, Vector((0, 1, 0))).transposed()).to_quaternion()


class Rig:
    """
    Pose descrita con rotaciones ABSOLUTAS en el espacio del esqueleto (W):
    W[hueso] gira el hueso alrededor de su cabeza respecto a la pose de reposo.
    Un hueso sin W sigue rígidamente a su padre. Al guardar la clave se convierte
    a la rotación local que espera Blender:  base = B⁻¹ · Wpadre⁻¹ · W · B,
    con B la orientación de reposo del hueso.
    """

    def __init__(self, armature):
        self.armature = armature
        self.bones = armature.data.bones
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in self.bones}
        self.head = {b.name: b.head_local.copy() for b in self.bones}
        self.side = {'l': math.copysign(1, self.head['thigh_l'].x), 'r': math.copysign(1, self.head['thigh_r'].x)}
        self.previous = {}
        self.clear()

    def clear(self):
        self.W = {}
        self.offset = Vector()

    def get(self, name):
        bone = self.bones[name]
        while bone is not None:
            if bone.name in self.W:
                return self.W[bone.name]
            bone = bone.parent
        return Quaternion()

    def local(self, name, degrees, axis='X'):
        """Rotación local (en ejes del propio hueso) sobre la pose del padre."""
        q = Quaternion(Vector({'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis]), math.radians(degrees))
        b = self.rest[name]
        self.W[name] = self.get(self.bones[name].parent.name) @ b @ q @ b.inverted()

    def pos(self, name):
        """Cabeza del hueso en la pose actual."""
        bone = self.bones[name]
        if bone.parent is None:
            return self.head[name].copy()
        parent = bone.parent.name
        base = self.pos(parent) + self.get(parent) @ (self.head[name] - self.head[parent])
        return base + self.offset if name == 'pelvis' else base

    def leg(self, side, ankle, knee_dir):
        """IK analítica de dos huesos: lleva el tobillo a `ankle`."""
        thigh, calf, foot = f'thigh_{side}', f'calf_{side}', f'foot_{side}'
        hip = self.pos(thigh)
        a = (self.head[calf] - self.head[thigh]).length
        b = (self.head[foot] - self.head[calf]).length
        reach = ankle - hip
        d = min(reach.length, (a + b) * 0.9995)
        u = reach.normalized()
        cos_angle = max(-1.0, min(1.0, (a * a + d * d - b * b) / (2 * a * d)))
        side_dir = (knee_dir - u * knee_dir.dot(u)).normalized()
        knee = hip + (u * cos_angle + side_dir * math.sqrt(1 - cos_angle ** 2)) * a
        self.W[thigh] = frame_rotation(self.head[calf] - self.head[thigh], knee - hip, knee_dir)
        self.W[calf] = frame_rotation(self.head[foot] - self.head[calf], hip + u * d - knee, knee_dir)

    def max_pelvis_z(self, side, ankle, slack=0.985):
        """Mayor desplazamiento vertical de la pelvis con el que la pierna aún llega."""
        thigh, calf, foot = f'thigh_{side}', f'calf_{side}', f'foot_{side}'
        length = ((self.head[calf] - self.head[thigh]).length + (self.head[foot] - self.head[calf]).length) * slack
        hip = self.pos(thigh) - Vector((0, 0, self.offset.z))
        horizontal = (Vector((hip.x, hip.y, 0)) - Vector((ankle.x, ankle.y, 0))).length
        return ankle.z + math.sqrt(max(length ** 2 - horizontal ** 2, 0.0)) - hip.z

    def key(self, frame):
        for pose_bone in self.armature.pose.bones:
            name = pose_bone.name
            bone = self.bones[name]
            parent = self.get(bone.parent.name) if bone.parent else Quaternion()
            b = self.rest[name]
            q = b.inverted() @ parent.inverted() @ self.get(name) @ b
            q.normalize()
            last = self.previous.get(name)
            if last is not None and last.dot(q) < 0:
                q.negate()
            self.previous[name] = q.copy()
            pose_bone.rotation_mode = 'QUATERNION'
            pose_bone.rotation_quaternion = q
            pose_bone.keyframe_insert('rotation_quaternion', frame=frame, group=name)
            if name == 'pelvis':
                pose_bone.location = b.inverted() @ self.offset
                pose_bone.keyframe_insert('location', frame=frame, group=name)


def arms(rig, swing_l=0.0, swing_r=0.0, elbow_l=12.0, elbow_r=12.0, spread=0.16):
    """Brazos caídos a los lados (desde la pose A de MakeHuman) con balanceo y codo."""
    for side, swing, elbow in (('l', swing_l, elbow_l), ('r', swing_r, elbow_r)):
        upper, lower, hand = f'upperarm_{side}', f'lowerarm_{side}', f'hand_{side}'
        rest_dir = rig.head[lower] - rig.head[upper]
        down = Vector((rig.side[side] * spread, 0.03, -1.0)).normalized()
        rig.W[upper] = rot((1, 0, 0), swing) @ rest_dir.rotation_difference(down)
        # En la pose A el antebrazo ya apunta hacia delante: se corrige hacia la
        # dirección absoluta deseada (brazo + codo) conservando el giro del brazo.
        fore = rig.W[upper] @ (rig.head[hand] - rig.head[lower])
        wanted = rot((1, 0, 0), swing + elbow) @ Vector((rig.side[side] * spread * 0.4, 0.0, -1.0)).normalized()
        rig.W[lower] = fore.rotation_difference(wanted) @ rig.W[upper]
        rig.W[hand] = rot((1, 0, 0), elbow * 0.25) @ rig.W[lower]
        # Dedos relajados, levemente flexionados.
        for finger, curl in (('index', 14), ('middle', 18), ('ring', 22), ('pinky', 26)):
            for joint in (1, 2, 3):
                rig.local(f'{finger}_0{joint}_{side}', curl * (1.0 if joint == 1 else 1.3), 'X')
        for joint in (1, 2, 3):
            rig.local(f'thumb_0{joint}_{side}', 8, 'X')


def torso(rig, yaw=0.0, roll=0.0, lean=0.0, breath=0.0, head_yaw=0.0, chest_counter=0.0):
    """Pelvis, columna, cuello y cabeza. La cabeza compensa para mirar al frente."""
    z, y, x = (0, 0, 1), (0, 1, 0), (1, 0, 0)
    pelvis = rot(z, yaw) @ rot(y, roll)
    rig.W['pelvis'] = pelvis
    rig.W['spine_01'] = rot(x, -lean * 0.5) @ rot(z, yaw * 0.4) @ rot(y, roll * 0.3)
    rig.W['spine_02'] = rot(x, -lean * 0.8 - breath * 0.4) @ rot(z, -yaw * chest_counter * 0.4)
    rig.W['spine_03'] = rot(x, -lean - breath) @ rot(z, -yaw * chest_counter)
    rig.W['neck_01'] = rot(x, -lean * 0.4) @ rot(z, -yaw * chest_counter * 0.5 + head_yaw * 0.4)
    rig.W['head'] = rot(x, -1.5) @ rot(z, head_yaw)
    for side in ('l', 'r'):
        rig.W[f'clavicle_{side}'] = rig.get('spine_03')


def foot_pose(rig, side, flat_ankle, pitch, pivot):
    """
    Pie que rota `pitch` grados (+ = punta arriba) alrededor del talón o de la
    planta (pivot: 'heel' | 'ball' | None) a partir de la posición plana.
    Devuelve la posición del tobillo; fija W del pie y de los dedos.
    """
    foot, ball = f'foot_{side}', f'ball_{side}'
    turn = rot((1, 0, 0), pitch)
    ankle = flat_ankle.copy()
    if pivot == 'heel':
        heel = flat_ankle + Vector((0, -0.07, -flat_ankle.z))
        ankle = heel + turn @ (flat_ankle - heel)
    elif pivot == 'ball':
        toes = flat_ankle + (rig.head[ball] - rig.head[foot])
        toes.z = 0.0
        ankle = toes + turn @ (flat_ankle - toes)
    rig.W[foot] = turn
    # En el despegue los dedos siguen apoyados en el suelo.
    rig.W[ball] = Quaternion() if pivot == 'ball' else turn
    return ankle


def walk_foot(rig, side, phase):
    """Tobillo y orientación del pie en la fase `phase` (0 = apoyo del talón)."""
    w = WALK
    cycle = w['speed'] * w['frames'] / FPS
    reach = cycle * w['stance'] / 2  # el pie apoyado va de +reach a -reach
    rest = rig.head[f'foot_{side}']
    x = rig.side[side] * WALK['track']
    pitch_points = [(0.0, w['heel_strike']), (0.1, 0.0), (0.38, 0.0), (w['stance'], w['toe_off']),
                    (0.72, -12.0), (0.9, w['heel_strike'] * 0.8), (1.0, w['heel_strike'])]
    pitch = piecewise(pitch_points, phase)

    def flat(y):
        return Vector((x, y, rest.z))

    if phase <= w['stance']:
        y = reach - 2 * reach * phase / w['stance']
        pivot = 'heel' if phase < 0.1 else 'ball' if phase > 0.38 else None
        return foot_pose(rig, side, flat(y), pitch, pivot)
    # Vuelo: del despegue al siguiente apoyo de talón.
    start = foot_pose(rig, side, flat(-reach), w['toe_off'], 'ball')
    end = foot_pose(rig, side, flat(reach), w['heel_strike'], 'heel')
    t = (phase - w['stance']) / (1 - w['stance'])
    ankle = start.lerp(end, smoothstep(t))
    ankle.y = start.y + (end.y - start.y) * (0.5 - 0.5 * math.cos(math.pi * t))
    ankle.z += w['lift'] * math.sin(math.pi * t) ** 1.5
    foot_pose(rig, side, flat(0), pitch, None)
    return ankle


def animate_walk(rig):
    w = WALK
    frames = w['frames']
    sl, sr = rig.side['l'], rig.side['r']
    poses = []
    for frame in range(frames):
        phase = frame / frames
        left_forward = math.cos(2 * math.pi * phase)   # +1 con el talón izquierdo delante
        stance_left = math.sin(2 * math.pi * phase)    # > 0 mientras apoya el izquierdo
        rig.clear()
        torso(rig, yaw=sl * w['pelvis_yaw'] * left_forward, roll=sr * w['pelvis_roll'] * stance_left,
              lean=w['lean'], chest_counter=w['chest_counter'])
        rig.offset = Vector((sl * w['sway'] * stance_left, 0, 0))
        ankles = {'l': walk_foot(rig, 'l', phase), 'r': walk_foot(rig, 'r', (phase + 0.5) % 1)}
        bob = -w['hip_drop'] + w['bob'] * math.cos(4 * math.pi * (phase - 0.3))
        poses.append((bob, min(rig.max_pelvis_z(side, ankles[side]) for side in ('l', 'r'))))
    # Altura de la cadera: suavizada en ciclo y nunca por encima de lo que permiten las piernas.
    wanted = np.array([min(b, limit) for b, limit in poses])
    smooth = np.convolve(np.concatenate([wanted[-2:], wanted, wanted[:2]]), np.ones(5) / 5, mode='valid')
    heights = [min(s, limit) for s, (_, limit) in zip(smooth, poses)]

    for frame in range(frames + 1):  # la última clave repite la primera: bucle exacto
        phase = (frame % frames) / frames
        left_forward = math.cos(2 * math.pi * phase)
        stance_left = math.sin(2 * math.pi * phase)
        lag = math.cos(2 * math.pi * (phase - 0.04))
        rig.clear()
        torso(rig, yaw=sl * w['pelvis_yaw'] * left_forward, roll=sr * w['pelvis_roll'] * stance_left,
              lean=w['lean'], chest_counter=w['chest_counter'])
        rig.offset = Vector((sl * w['sway'] * stance_left, 0, heights[frame % frames]))
        for side, phase_side in (('l', phase), ('r', (phase + 0.5) % 1)):
            ankle = walk_foot(rig, side, phase_side)
            rig.leg(side, ankle, Vector((0, 1, 0)))
        arms(rig, swing_l=-w['arm_swing'] * lag, swing_r=w['arm_swing'] * lag,
             elbow_l=w['elbow'] + w['elbow_swing'] * max(-lag, 0), elbow_r=w['elbow'] + w['elbow_swing'] * max(lag, 0))
        rig.key(frame)


def animate_idle(rig):
    d = IDLE
    frames = d['frames']
    sl = rig.side['l']
    for frame in range(frames + 1):
        t = (frame % frames) / frames
        shift = math.sin(2 * math.pi * t)               # peso: izquierda (+) / derecha (-)
        breath = math.sin(2 * math.pi * t * 3)          # 3 respiraciones por ciclo (4 s)
        rig.clear()
        torso(rig, yaw=sl * 1.5 * shift, roll=-sl * 1.5 * shift, breath=d['breath'] * breath,
              head_yaw=d['head_yaw'] * math.sin(2 * math.pi * t + 1.0), chest_counter=0.5)
        rig.offset = Vector((sl * d['sway'] * shift, 0, -d['hip_drop'] - 0.004 * abs(shift)))
        for side, ahead in (('l', d['stagger']), ('r', 0.0)):
            rest = rig.head[f'foot_{side}']
            ankle = foot_pose(rig, side, Vector((rig.side[side] * IDLE['stance'], rest.y + ahead, rest.z)), 0.0, None)
            rig.leg(side, ankle, Vector((rig.side[side] * 0.15, 1, 0)))
        sway_arm = 1.5 * shift
        arms(rig, swing_l=sway_arm + 0.8 * breath, swing_r=-sway_arm + 0.8 * breath, elbow_l=10, elbow_r=10)
        rig.key(frame)


def make_action(armature, rig, name, animate):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    armature.animation_data_create()
    armature.animation_data.action = action
    rig.previous = {}
    animate(rig)
    for curve in action.fcurves:
        for point in curve.keyframe_points:
            point.interpolation = 'LINEAR'
    track = armature.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)
    track.mute = True
    armature.animation_data.action = None
    return action


# ---------------------------------------------------------------------------
# 3. Exportación y renders
# ---------------------------------------------------------------------------

def export(armature, body):
    P.select_only([armature, body], active=armature)
    options = dict(
        filepath=GLB, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_tangents=True,
        export_materials='EXPORT', export_image_format='WEBP', export_image_quality=88,
        export_cameras=False, export_lights=False, export_extras=False,
        export_skins=True, export_def_bones=False, export_influence_nb=4, export_all_influences=False,
        export_animations=True, export_animation_mode='ACTIONS', export_nla_strips=True,
        export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True,
        export_anim_single_armature=True, export_reset_pose_bones=True,
        export_morph=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12, export_draco_generic_quantization=12,
    )
    available = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    missing = [key for key in options if key not in available]
    if missing:
        print('Opciones de exportación no disponibles:', missing)
    bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in available})
    return os.path.getsize(GLB)


def pose_at(armature, action, frame):
    armature.animation_data.action = action
    bpy.context.scene.frame_set(frame)


def contact_sheet(paths, filepath, columns):
    """Une varias imágenes del mismo tamaño en una hoja (para revisar la animación)."""
    images = [bpy.data.images.load(path) for path in paths]
    w, h = images[0].size
    rows = math.ceil(len(images) / columns)
    sheet = np.ones((rows * h, columns * w, 4), dtype=np.float32)
    for i, image in enumerate(images):
        pixels = np.array(image.pixels[:], dtype=np.float32).reshape(h, w, 4)
        r, c = divmod(i, columns)
        sheet[(rows - 1 - r) * h:(rows - r) * h, c * w:(c + 1) * w] = pixels
    out = bpy.data.images.new('hoja', columns * w, rows * h, alpha=True)
    out.pixels = sheet.ravel()
    out.filepath_raw = filepath
    out.file_format = 'PNG'
    out.save()
    for image in images:
        bpy.data.images.remove(image)
    bpy.data.images.remove(out)
    for path in paths:
        os.remove(path)


def renders(armature, body, walk, idle):
    P.build_studio(scale=2.2)
    P.setup_cycles(64)
    # Solo se mueve el esqueleto (la malla es su hija); se gira para mirar a la cámara (-Y).
    armature.location.y = -1.2
    armature.rotation_euler.z = math.pi
    head = 1.6
    pose_at(armature, idle, 0)
    P.render_shot(os.path.join(RENDERS, 'avatar_frente.png'), (0.9, -5.6, 1.15), (0, -1.2, 0.9), lens=50, resolution=(1000, 1200))
    armature.rotation_euler.z = 0.0  # de espaldas a la cámara
    P.render_shot(os.path.join(RENDERS, 'avatar_trasera.png'), (-0.9, -5.6, 1.3), (0, -1.2, 0.9), lens=50, resolution=(1000, 1200))
    armature.rotation_euler.z = math.pi
    P.render_shot(os.path.join(RENDERS, 'avatar_rostro.png'), (0.35, -2.35, head), (0, -1.2, head - 0.05), lens=85, resolution=(1000, 1000))
    tiles = []
    for i, frame in enumerate(round(i * WALK['frames'] / 8) for i in range(8)):
        pose_at(armature, walk, frame)
        path = os.path.join(RENDERS, f'_walk_{i}.png')
        P.render_shot(path, (5.2, -1.2, 1.0), (0, -1.2, 0.85), lens=50, resolution=(420, 640), samples=24)
        tiles.append(path)
    contact_sheet(tiles, os.path.join(RENDERS, 'avatar_caminar.png'), columns=len(tiles))
    tiles = []
    for i, frame in enumerate(round(i * WALK['frames'] / 4) for i in range(4)):
        pose_at(armature, walk, frame)
        path = os.path.join(RENDERS, f'_walk_front_{i}.png')
        P.render_shot(path, (1.2, -6.2, 1.1), (0, -1.2, 0.85), lens=50, resolution=(420, 640), samples=24)
        tiles.append(path)
    for i, frame in enumerate(round(i * IDLE['frames'] / 4) for i in range(4)):
        pose_at(armature, idle, frame)
        path = os.path.join(RENDERS, f'_idle_{i}.png')
        P.render_shot(path, (1.2, -6.2, 1.1), (0, -1.2, 0.85), lens=50, resolution=(420, 640), samples=24)
        tiles.append(path)
    contact_sheet(tiles, os.path.join(RENDERS, 'avatar_poses.png'), columns=4)
    armature.location.y = 0.0
    armature.rotation_euler.z = 0.0
    armature.animation_data.action = None


def main():
    started = time.time()
    P.reset_scene()
    bpy.context.scene.render.fps = FPS
    human_service = load_mpfb()
    armature = build_human(human_service)
    body = bake_mesh(armature)
    place_on_floor(armature, body)
    prepare_materials(body)
    armature.name = armature.data.name = 'Avatar'

    rig = Rig(armature)
    walk = make_action(armature, rig, 'Walk', animate_walk)
    idle = make_action(armature, rig, 'Idle', animate_idle)
    for pose_bone in armature.pose.bones:
        pose_bone.rotation_quaternion = Quaternion()
        pose_bone.location = Vector()

    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = body.evaluated_get(depsgraph).to_mesh()
    mesh.calc_loop_triangles()
    triangles = len(mesh.loop_triangles)
    body.evaluated_get(depsgraph).to_mesh_clear()
    height = max(v.co.z for v in body.data.vertices)
    print(f'Avatar: {triangles} triángulos, {len(armature.data.bones)} huesos, altura {height:.3f} m, '
          f'{len(body.material_slots)} materiales: {[s.material.name for s in body.material_slots]}')

    size = export(armature, body)
    print(f'GLB: {GLB} ({size / 1024:.0f} KB)')
    if RENDER:
        renders(armature, body, walk, idle)
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'avatar.blend'), compress=True)
    print(f'Listo en {time.time() - started:.0f} s')


main()
