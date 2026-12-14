"""
Matcap «arcilla» para la vista «Ver forma» de la inspección (hito S4c, paso 1).

Ejecutar desde proyecto/:  npm run media:matcap

Un matcap («material capture») es la imagen de una esfera iluminada vista de
frente: MeshMatcapMaterial de Three.js toma, para cada píxel del modelo, el
color de la esfera en el punto con la misma normal (en espacio de cámara). No
usa luces de la escena: muestra solo la forma, que es lo que se busca al
inspeccionar el modelado.

La esfera se renderiza en Cycles con cámara ortográfica que la encuadra exacta
(el borde de la imagen toca la esfera): luz principal arriba a la izquierda,
relleno suave a la derecha y contorno por detrás, que dibuja el borde.
El fondo es un gris medio parecido al borde de la esfera: el filtrado de la
textura en el contorno no deja un halo oscuro.

Salidas: blender/renders/matcap_arcilla.png (512 px) y
public/images/matcaps/clay.webp (256 px, la que usa la web).
"""

import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'lib'))
import pipeline as P  # noqa: E402

PROJECT = os.path.dirname(HERE)
MASTER = os.path.join(HERE, 'renders', 'matcap_arcilla.png')
WEB = os.path.join(PROJECT, 'public', 'images', 'matcaps', 'clay.webp')
MASTER_SIZE = 512
WEB_SIZE = 256


def log(message):
    print(f'[matcap] {message}', flush=True)


def area_light(scene, name, location, energy, size, color=(1, 1, 1)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy, data.size, data.color = energy, size, color
    light = bpy.data.objects.new(name, data)
    light.location = location
    light.visible_camera = False
    scene.collection.objects.link(light)
    direction = Vector((0, 0, 0)) - light.location
    light.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


scene = P.reset_scene()
device = P.setup_cycles(samples=256)
log(f'Cycles en {device}')

# Esfera de radio 1 en el origen, lisa y muy subdividida (contorno sin facetas).
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.0)
sphere = bpy.context.active_object
sphere.name = 'Esfera'
bpy.ops.object.shade_smooth()
clay = P.new_material('Arcilla', '#b3a08c', roughness=0.38)
bsdf = clay.node_tree.nodes['Principled BSDF']
bsdf.inputs['Coat Weight'].default_value = 0.15
bsdf.inputs['Coat Roughness'].default_value = 0.25
sphere.data.materials.append(clay)

# Cámara ortográfica mirando a +Y (desde -Y): el encuadre es justo el diámetro.
camera = bpy.data.objects.new('Cámara', bpy.data.cameras.new('Cámara'))
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 2.0
camera.location = (0, -5, 0)
camera.rotation_euler = (Vector((0, 0, 0)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(camera)
scene.camera = camera

area_light(scene, 'Principal', (-2.6, -3.2, 2.8), 300, 1.6)
area_light(scene, 'Relleno', (3.2, -2.4, -0.4), 25, 3.0, (0.9, 0.95, 1.0))
area_light(scene, 'Contorno', (0.8, 3.0, 2.2), 420, 1.2, (1.0, 0.97, 0.92))

world = scene.world
world.use_nodes = True
background = world.node_tree.nodes['Background']
background.inputs['Color'].default_value = (*P.srgb_to_linear('#2a2a2c'), 1)
background.inputs['Strength'].default_value = 0.2

scene.view_settings.view_transform = 'AgX'
scene.render.resolution_x = scene.render.resolution_y = MASTER_SIZE
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.filepath = MASTER
os.makedirs(os.path.dirname(MASTER), exist_ok=True)
bpy.ops.render.render(write_still=True)
log(f'Original: {MASTER}')

P.export_thumbnail(MASTER, WEB, size=WEB_SIZE, quality=90)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'out', 'matcap.blend'))
log('Listo')
