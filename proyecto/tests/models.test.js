import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { PRODUCTS, getPedestal } from '../src/data/products.js'
import { COUNTER, SHELF_SIZE, SHELF_THEMES, VITRINE_INTERIOR } from '../src/data/storeLayout.js'
import {
  AVATAR_MODEL,
  COUNTER_MODEL,
  ENTRANCE,
  EXTERIOR,
  EXTERIOR_MODEL,
  PEDESTAL_MODEL,
  PEDESTALS,
  ROOM,
} from '../src/config/sceneConfig.js'
import { CANOPY, DOOR, DOOR_HEADER, ENTRANCE_FRAME, PLAZA, PLAZA_BOUNDARIES, WALLS } from '../src/data/buildingLayout.js'
import { STATIC_COLLIDERS } from '../src/physics/colliderLayout.js'

/**
 * Modelos GLB generados con Blender (hitos M1-M4 y H6, proyecto/blender/).
 * Se lee el GLB sin navegador: cabecera de 12 bytes y fragmento JSON. La
 * geometría va comprimida con Draco, pero cada accesor de posición conserva
 * su caja (min/max) y su número de elementos, así que se pueden comprobar
 * medidas, triángulos y estructura. Las UV (0..1) se validan en Blender
 * antes de exportar (pipeline.check_uv_range).
 */
const MAX_MODEL_BYTES = 1.5 * 1024 * 1024
const MAX_TOTAL_BYTES = 8 * 1024 * 1024 // 6 MB hasta el H6; el avatar subió el presupuesto
const MAX_TRIANGLES = 30000

/** Nodos y pantallas que espera la web de cada modelo. */
const MODELS = {
  laptop: { nodes: ['Base', 'Keyboard', 'Lid', 'Screen'], screens: ['Screen'] },
  phone: { nodes: ['Phone', 'Stand', 'Screen'], screens: ['Screen'] },
  tablet: { nodes: ['Tablet', 'Stand', 'Pencil', 'Screen'], screens: ['Screen'] },
  smartwatch: { nodes: ['Watch', 'Display', 'Screen'], screens: ['Screen'] },
  camera: { nodes: ['Camera'], screens: [] },
  headphones: { nodes: ['Headphones', 'Stand'], screens: [] },
}

/**
 * Mobiliario (M3). replaced: materiales que la web sustituye por los suyos
 * (el vidrio), así que no llevan oclusión horneada.
 */
const FURNITURE = {
  vitrine: { nodes: ['Cabinet', 'Frame', 'Glass', 'ShelfGlass', 'Sign'], screens: ['Sign'], replaced: ['Glass'] },
  // H7: puerta automática (hojas como nodos que la web traslada), letrero y TV de pared.
  door: {
    nodes: ['Operator', 'LeafLeft', 'LeafRight', 'GlassLeft', 'GlassRight', 'FrostLeft', 'FrostRight'],
    screens: [],
    replaced: ['Glass', 'Frost'],
  },
  sign: { nodes: ['Sign'], screens: [] },
  tv: { nodes: ['TV', 'Screen'], screens: ['Screen'] },
  // M6: mostrador. Monitor (quiosco HTML en el S4c) y terminal con pantallas propias.
  counter: {
    nodes: ['Counter', 'Monitor', 'Screen', 'Terminal', 'TerminalScreen'],
    screens: ['Screen', 'TerminalScreen'],
  },
  // M6: exhibidores (un nodo por tamaño, ambos en el origen; la web clona el que toca).
  pedestals: { nodes: ['PedestalStandard', 'PedestalCompact'], screens: [] },
  // M6: exterior. Los suelos (texturas que se repiten), las marcas viales y el follaje no llevan oclusión.
  exterior: {
    nodes: ['Plaza', 'Sidewalks', 'Street', 'Lot', 'Curbs', 'Markings', 'Planters', 'Plants', 'Trees', 'Leaves', 'Bollards', 'Lamps'],
    screens: [],
    replaced: ['Pavers', 'Asphalt', 'Lot', 'RoadPaint', 'Foliage', 'Leaves'],
  },
  // M5: edificio. El piso (textura que se repite) y las luces (emisivas) no llevan oclusión.
  building: {
    nodes: ['Shell', 'Facade', 'FacadeGlass', 'Floor', 'Lights'],
    screens: [],
    replaced: ['Glass', 'Porcelain', 'LightPanel', 'LedStrip', 'LightHousing'],
  },
}

/**
 * Contenido de las vitrinas (M4, blender/stock.py): un nodo unido por material
 * (static batching), así que admite más triángulos que un producto suelto.
 */
const STOCK_THEMES = ['phones', 'audio', 'gaming']
const MAX_STOCK_TRIANGLES = 50000
const MAX_STOCK_DRAW_CALLS = 10
for (const theme of STOCK_THEMES) {
  FURNITURE[`stock-${theme}`] = { nodes: ['Stock'], screens: [], maxTriangles: MAX_STOCK_TRIANGLES }
}

const ALL_MODELS = { ...MODELS, ...FURNITURE }

/**
 * Avatar humano (H6, blender/avatar.py): malla con piel (skinning) y clips.
 * No lleva oclusión horneada (se deforma), así que va aparte de ALL_MODELS.
 * Duraciones: WALK['frames'] y IDLE['frames'] a 30 fps.
 */
const AVATAR_GLB = {
  clips: { [AVATAR_MODEL.clips.idle]: 4, [AVATAR_MODEL.clips.walk]: 1 },
  bones: ['pelvis', 'spine_03', 'head', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'foot_r', 'hand_l', 'hand_r'],
  height: [1.65, 1.85],
  maxTriangles: 30000,
  eyes: 'low-poly',
  opaque: ['body', 'male_casualsuit03', 'shoes06'],
}

const fileUrl = (name) => new URL(`../public/models/${name}.glb`, import.meta.url)

function readGlb(name) {
  const buffer = readFileSync(fileUrl(name))
  assert.equal(buffer.toString('utf8', 0, 4), 'glTF', `${name}: cabecera GLB`)
  assert.equal(buffer.readUInt32LE(4), 2, `${name}: glTF 2.0`)
  const jsonLength = buffer.readUInt32LE(12)
  return JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength))
}

// --- Transformaciones de nodos (TRS) para calcular la caja en el mundo ---
const rotate = ([x, y, z], [qx, qy, qz, qw]) => {
  const tx = 2 * (qy * z - qz * y)
  const ty = 2 * (qz * x - qx * z)
  const tz = 2 * (qx * y - qy * x)
  return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)]
}
const applyNode = (point, node) => {
  const [sx, sy, sz] = node.scale ?? [1, 1, 1]
  const [x, y, z] = rotate([point[0] * sx, point[1] * sy, point[2] * sz], node.rotation ?? [0, 0, 0, 1])
  const [tx, ty, tz] = node.translation ?? [0, 0, 0]
  return [x + tx, y + ty, z + tz]
}

/** Caja en el mundo de cada nodo con malla: { name, min, max }. */
function nodeBounds(gltf) {
  const parent = new Map()
  gltf.nodes.forEach((node, index) => (node.children ?? []).forEach((child) => parent.set(child, index)))
  return gltf.nodes.flatMap((node, index) => {
    if (node.mesh === undefined) return []
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (const primitive of gltf.meshes[node.mesh].primitives) {
      const { min: lo, max: hi } = gltf.accessors[primitive.attributes.POSITION]
      for (let corner = 0; corner < 8; corner++) {
        let point = [0, 1, 2].map((axis) => ((corner >> axis) & 1 ? hi[axis] : lo[axis]))
        for (let n = index; n !== undefined; n = parent.get(n)) point = applyNode(point, gltf.nodes[n])
        point.forEach((value, axis) => {
          min[axis] = Math.min(min[axis], value)
          max[axis] = Math.max(max[axis], value)
        })
      }
    }
    return [{ name: node.name, min, max }]
  })
}

const models = Object.fromEntries(Object.keys(ALL_MODELS).map((name) => [name, readGlb(name)]))

test('los modelos respetan el presupuesto de tamaño (cada uno y en total)', () => {
  let total = 0
  for (const name of [...Object.keys(ALL_MODELS), 'avatar']) {
    const { size } = statSync(fileUrl(name))
    total += size
    assert.ok(size < MAX_MODEL_BYTES, `${name}: ${(size / 1024).toFixed(0)} KB`)
  }
  assert.ok(total < MAX_TOTAL_BYTES, `total ${(total / 1024).toFixed(0)} KB`)
})

test('cada producto del catálogo tiene su modelo GLB', () => {
  for (const product of PRODUCTS) assert.ok(MODELS[product.type], `sin modelo para ${product.type}`)
})

for (const [name, spec] of Object.entries(ALL_MODELS)) {
  const gltf = models[name]
  const nodeNames = new Set(gltf.nodes.map((node) => node.name))
  const materialByName = new Map(gltf.materials.map((material) => [material.name, material]))

  test(`${name}: nodos y pantallas esperados`, () => {
    for (const node of spec.nodes) assert.ok(nodeNames.has(node), `falta el nodo ${node}`)
    for (const screen of spec.screens) {
      assert.ok(materialByName.has(screen), `falta el material ${screen}`)
      const primitives = gltf.meshes.flatMap((mesh) => mesh.primitives)
      const primitive = primitives.find((p) => gltf.materials[p.material].name === screen)
      assert.ok(primitive?.attributes.TEXCOORD_0, `${screen} sin UV`)
    }
  })

  if (MODELS[name]) test(`${name}: apoya en y = 0 y su huella cabe en el exhibidor`, () => {
    const product = PRODUCTS.find((p) => p.type === name)
    const boxes = nodeBounds(gltf)
    const lowest = Math.min(...boxes.map((box) => box.min[1]))
    assert.ok(Math.abs(lowest) < 0.003, `base en y = ${lowest.toFixed(4)}`)
    // Huella: piezas que tocan el exhibidor (lo que está en el aire, como la tapa abierta, puede sobresalir).
    for (const box of boxes.filter((b) => b.min[1] < 0.01)) {
      const reach = Math.hypot(Math.max(-box.min[0], box.max[0]), Math.max(-box.min[2], box.max[2]))
      assert.ok(reach <= getPedestal(product).radius, `${box.name}: alcance ${reach.toFixed(3)} m`)
    }
  })

  test(`${name}: materiales PBR con oclusión horneada`, () => {
    for (const material of gltf.materials) {
      if (spec.screens.includes(material.name) || spec.replaced?.includes(material.name)) continue
      assert.ok(material.occlusionTexture, `${material.name} sin oclusión`)
    }
  })

  test(`${name}: triángulos, tangentes, UV y compresión Draco`, () => {
    let triangles = 0
    for (const mesh of gltf.meshes) {
      for (const primitive of mesh.primitives) {
        triangles += gltf.accessors[primitive.indices].count / 3
        assert.ok(primitive.attributes.TANGENT, `${mesh.name} sin tangentes`)
        assert.ok(primitive.attributes.TEXCOORD_0, `${mesh.name} sin UV`)
        assert.ok(primitive.extensions?.KHR_draco_mesh_compression, `${mesh.name} sin Draco`)
      }
    }
    assert.ok(triangles < (spec.maxTriangles ?? MAX_TRIANGLES), `${triangles} triángulos`)
    const supported = new Set(['EXT_texture_webp', 'KHR_draco_mesh_compression'])
    for (const extension of gltf.extensionsRequired ?? []) assert.ok(supported.has(extension), extension)
  })
}

test('portátil: la tapa pivota en la bisagra con la inclinación anterior (-0,28 rad)', () => {
  const lid = models.laptop.nodes.find((node) => node.name === 'Lid')
  const [qx, qy, qz, qw] = lid.rotation
  assert.ok(Math.abs(2 * Math.atan2(qx, qw) + 0.28) < 1e-4)
  assert.ok(Math.abs(qy) < 1e-6 && Math.abs(qz) < 1e-6)
  assert.ok(lid.translation[2] < -0.28, 'bisagra en la parte trasera (-Z)')
  const screen = models.laptop.nodes.findIndex((node) => node.name === 'Screen')
  assert.deepEqual(lid.children, [screen])
})

test('portátil: la base conserva las medidas de la versión procedural (0,90 × 0,60 m)', () => {
  const gltf = models.laptop
  const base = gltf.nodes.find((node) => node.name === 'Base')
  const boxes = gltf.meshes[base.mesh].primitives.map((p) => gltf.accessors[p.attributes.POSITION])
  const width = Math.max(...boxes.map((b) => b.max[0])) - Math.min(...boxes.map((b) => b.min[0]))
  const depth = Math.max(...boxes.map((b) => b.max[2])) - Math.min(...boxes.map((b) => b.min[2]))
  assert.ok(Math.abs(width - 0.9) < 0.003, `ancho ${width}`)
  assert.ok(Math.abs(depth - 0.6) < 0.01, `fondo ${depth}`)
})

test('el decodificador de Draco se sirve localmente', () => {
  for (const file of ['draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
    assert.ok(existsSync(new URL(`../public/draco/${file}`, import.meta.url)), `falta public/draco/${file}`)
  }
})

test('vitrina: ocupa exactamente el volumen de la estantería (los colliders no cambian)', () => {
  const boxes = nodeBounds(models.vitrine)
  const min = [0, 1, 2].map((axis) => Math.min(...boxes.map((box) => box.min[axis])))
  const max = [0, 1, 2].map((axis) => Math.max(...boxes.map((box) => box.max[axis])))
  assert.ok(Math.abs(min[1]) < 0.001, `base en y = ${min[1]}`)
  assert.ok(Math.abs(max[1] - SHELF_SIZE.height) < 0.002, `alto ${max[1]}`)
  assert.ok(Math.abs(max[0] - min[0] - SHELF_SIZE.width) < 0.002, `ancho ${max[0] - min[0]}`)
  assert.ok(min[2] >= -SHELF_SIZE.depth / 2 - 0.001, 'el fondo no se mete en la pared')
  assert.ok(max[2] <= SHELF_SIZE.depth / 2 + 0.01, 'solo la cerradura sobresale (menos de 1 cm)')
})

test('vitrina: las repisas de vidrio están a las alturas de VITRINE_INTERIOR', () => {
  const shelves = nodeBounds(models.vitrine).find((box) => box.name === 'ShelfGlass')
  const glassLevels = VITRINE_INTERIOR.levels.slice(1)
  assert.ok(Math.abs(shelves.max[1] - glassLevels.at(-1)) < 0.001, `repisa superior en ${shelves.max[1]}`)
  assert.ok(Math.abs(shelves.min[1] - (glassLevels[0] - 0.006)) < 0.001, `repisa inferior en ${shelves.min[1]}`)
  assert.ok(shelves.max[2] >= VITRINE_INTERIOR.front, 'la repisa llega hasta el frente útil')
})

test('cada vitrina tiene su GLB de contenido', () => {
  for (const theme of Object.keys(SHELF_THEMES)) assert.ok(STOCK_THEMES.includes(theme), `sin contenido para ${theme}`)
})

for (const theme of STOCK_THEMES) {
  const gltf = models[`stock-${theme}`]

  test(`stock-${theme}: un solo nodo en el origen de la vitrina, una primitiva por material`, () => {
    const meshNodes = gltf.nodes.filter((node) => node.mesh !== undefined)
    assert.equal(meshNodes.length, 1)
    const [node] = meshNodes
    assert.ok(!node.translation && !node.rotation && !node.scale, 'transformación identidad')
    const primitives = gltf.meshes[node.mesh].primitives
    assert.ok(primitives.length <= MAX_STOCK_DRAW_CALLS, `${primitives.length} llamadas de dibujo`)
    assert.equal(new Set(primitives.map((p) => p.material)).size, primitives.length, 'materiales sin repetir')
  })

  test(`stock-${theme}: todo cabe en el interior de la vitrina`, () => {
    const [box] = nodeBounds(gltf)
    const { levels, clearHeight, halfWidth, back, front } = VITRINE_INTERIOR
    assert.ok(Math.abs(box.min[1] - levels[0]) < 0.001, `apoya en el piso interior (y = ${box.min[1]})`)
    assert.ok(box.max[1] <= levels.at(-1) + clearHeight + 0.001, `alto ${box.max[1]}`)
    assert.ok(box.min[0] >= -halfWidth && box.max[0] <= halfWidth, `ancho ${box.min[0]}..${box.max[0]}`)
    assert.ok(box.min[2] >= back - 0.001 && box.max[2] <= front + 0.001, `fondo ${box.min[2]}..${box.max[2]}`)
  })

  test(`stock-${theme}: cajas con arte en UV 0 y oclusión en UV 1`, () => {
    const packaging = gltf.materials.find((material) => material.name === 'Packaging')
    assert.ok(packaging, 'falta el material de las cajas')
    assert.equal(packaging.pbrMetallicRoughness.baseColorTexture.texCoord ?? 0, 0)
    for (const material of gltf.materials) assert.equal(material.occlusionTexture.texCoord, 1, material.name)
    for (const primitive of gltf.meshes[0].primitives) assert.ok(primitive.attributes.TEXCOORD_1)
  })
}

const avatar = readGlb('avatar')

test('avatar: una malla con piel de 4 huesos por vértice, Draco y sin transparencias mezcladas', () => {
  assert.equal(avatar.skins?.length, 1, 'un esqueleto')
  const joints = new Set(avatar.skins[0].joints.map((index) => avatar.nodes[index].name))
  for (const bone of AVATAR_GLB.bones) assert.ok(joints.has(bone), `falta el hueso ${bone}`)
  let triangles = 0
  for (const primitive of avatar.meshes.flatMap((mesh) => mesh.primitives)) {
    triangles += avatar.accessors[primitive.indices].count / 3
    assert.ok(primitive.attributes.JOINTS_0 && primitive.attributes.WEIGHTS_0, 'sin pesos de piel')
    assert.ok(!primitive.attributes.JOINTS_1, 'más de 4 huesos por vértice')
    assert.ok(primitive.extensions?.KHR_draco_mesh_compression, 'sin Draco')
  }
  assert.ok(triangles < AVATAR_GLB.maxTriangles, `${triangles} triángulos`)
  for (const material of avatar.materials) assert.notEqual(material.alphaMode, 'BLEND', material.name)
  for (const name of AVATAR_GLB.opaque) {
    const material = avatar.materials.find((m) => m.name === name)
    assert.ok(material && !material.alphaMode && !material.doubleSided, `${name} opaco y de una cara`)
  }
})

test('avatar: clips Idle y Walk que se repiten (duración exacta del ciclo)', () => {
  const clips = new Map(avatar.animations.map((animation) => [animation.name, animation]))
  for (const [name, duration] of Object.entries(AVATAR_GLB.clips)) {
    const clip = clips.get(name)
    assert.ok(clip, `falta el clip ${name}`)
    const end = Math.max(...clip.samplers.map((sampler) => avatar.accessors[sampler.input].max[0]))
    assert.ok(Math.abs(end - duration) < 1e-3, `${name}: ${end} s`)
  }
})

test('avatar: de pie en y = 0, altura de una persona y mirando hacia -Z', () => {
  const boxes = nodeBounds(avatar)
  const lowest = Math.min(...boxes.map((box) => box.min[1]))
  const highest = Math.max(...boxes.map((box) => box.max[1]))
  assert.ok(Math.abs(lowest) < 0.005, `suela en y = ${lowest.toFixed(4)}`)
  assert.ok(highest > AVATAR_GLB.height[0] && highest < AVATAR_GLB.height[1], `altura ${highest.toFixed(3)} m`)
  // Los ojos quedan delante del centro: el frente del avatar es -Z (avatarMotion.js).
  const [mesh] = avatar.meshes
  const eyes = mesh.primitives.find((p) => avatar.materials[p.material].name === AVATAR_GLB.eyes)
  assert.ok(avatar.accessors[eyes.attributes.POSITION].max[2] < -0.05, 'los ojos miran hacia -Z')
})

test('avatar: la web usa la misma velocidad de ciclo que blender/avatar.py', () => {
  const script = readFileSync(new URL('../blender/avatar.py', import.meta.url), 'utf8')
  const speed = Number(script.match(/WALK = dict\(\s*speed=([\d.]+)/)?.[1])
  assert.equal(speed, AVATAR_MODEL.walkCycleSpeed)
})

// --- H7: puerta, letrero y TV (medidas de blender/door.py, sign.py y tv.py) ---
const boxOf = (gltf, name) => nodeBounds(gltf).find((box) => box.name === name)
const near = (a, b, eps = 0.002) => Math.abs(a - b) < eps

test('puerta: dos hojas de 1,22 m (DOOR) que cierran el hueco de 2,4 m encontrándose en el centro', () => {
  const w = DOOR.leafWidth
  const [left, right] = DOOR.leaves.map(({ name }) => boxOf(models.door, name))
  assert.ok(near(left.min[0], -w) && near(left.max[0], 0, 0.004), `hoja izquierda ${left.min[0]}..${left.max[0]}`)
  assert.ok(near(right.max[0], w) && near(right.min[0], 0, 0.004), `hoja derecha ${right.min[0]}..${right.max[0]}`)
  for (const box of [left, right]) {
    assert.ok(box.min[1] >= 0 && box.max[1] <= DOOR.floorGap + DOOR.leafHeight + 0.001, `alto ${box.min[1]}..${box.max[1]}`)
    // Por dentro de la pared (-Z en la web) y delante de las jambas, que sobresalen 2 cm.
    assert.ok(box.max[2] < -0.02, `hoja en z ${box.min[2]}..${box.max[2]}`)
    // El collider de la hoja (DOOR.leafZ ± leafDepth / 2) envuelve el modelo.
    assert.ok(box.min[2] >= DOOR.leafZ - DOOR.leafDepth / 2 - 0.002, `hoja más gruesa que su collider: ${box.min[2]}`)
    assert.ok(box.max[2] <= DOOR.leafZ + DOOR.leafDepth / 2 + 0.002, `hoja más gruesa que su collider: ${box.max[2]}`)
  }
  // Cada hoja es un nodo con origen en el centro de su base: la web la traslada en X.
  const leaf = models.door.nodes.find((node) => node.name === DOOR.leaves[0].name)
  assert.ok(near(leaf.translation[0], -w / 2) && near(leaf.translation[1], 0))
})

test('cabezal de la puerta: el collider door-header envuelve el nodo Operator (la cámara no lo atraviesa)', () => {
  const operator = boxOf(models.door, 'Operator')
  const collider = STATIC_COLLIDERS.find((c) => c.id === 'door-header')
  assert.ok(collider, 'falta el collider door-header')
  const [cx, cy, cz] = collider.position
  const [hx, hy, hz] = collider.halfExtents
  // Parte interior del cabezal (z ≤ 0 en el GLB): su caja debe quedar dentro del collider.
  const top = Math.max(operator.max[1], DOOR_HEADER.top)
  assert.ok(near(DOOR_HEADER.top, 2.845) && top <= cy + hy + 0.005, `alto: ${operator.max[1]} vs ${cy + hy}`)
  assert.ok(cx - hx <= -DOOR_HEADER.width / 2 && cx + hx >= DOOR_HEADER.width / 2, 'ancho')
  assert.ok(cy - hy <= DOOR_HEADER.bottom - 0.04, 'incluye el sensor bajo el cabezal')
  const wallFace = DOOR.position[2]
  assert.ok(near(cz + hz, wallFace) && near(cz - hz, wallFace - DOOR_HEADER.depth), `fondo ${cz - hz}..${cz + hz}`)
  assert.ok(operator.min[2] >= -DOOR_HEADER.depth - 0.04, `el cabezal entra en la sala más de lo previsto: ${operator.min[2]}`)
  // El avatar (1,77 m) pasa por debajo sin rozarlo.
  assert.ok(cy - hy > 2.4)
})

test('letrero: placa de 4,7 × 1,15 m con origen en su borde inferior, pegada a la pared', () => {
  const [box] = nodeBounds(models.sign)
  assert.ok(near(box.max[0] - box.min[0], 4.7) && near(box.max[1] - box.min[1], 1.15), 'medidas de la placa')
  assert.ok(near(box.min[1], 0) && near(box.min[2], 0), `origen ${box.min}`)
})

test('TV: imagen de 2,4 × 1,35 m (AD_SCREEN_SIZE) con origen en su borde inferior, en la pared', () => {
  const screen = boxOf(models.tv, 'Screen')
  assert.ok(near(screen.max[0] - screen.min[0], 2.4) && near(screen.max[1] - screen.min[1], 1.35), 'imagen')
  assert.ok(near(screen.min[1], 0), `borde inferior en ${screen.min[1]}`)
  const body = boxOf(models.tv, 'TV')
  assert.ok(near(body.min[2], 0) && body.max[2] < 0.1, `fondo ${body.min[2]}..${body.max[2]}`)
})

// --- M5: edificio (blender/building.py) ---
const building = models.building
const buildingScript = readFileSync(new URL('../blender/building.py', import.meta.url), 'utf8')
const pyNumbers = (pattern) => buildingScript.match(pattern)?.[1].split(',').map(Number)

test('edificio: building.py usa las medidas de ROOM y ENTRANCE', () => {
  assert.deepEqual(pyNumbers(/ROOM_W, ROOM_D, ROOM_H, WALL_T = ([\d., ]+)/), [
    ROOM.width,
    ROOM.depth,
    ROOM.height,
    ROOM.wallThickness,
  ])
  assert.deepEqual(pyNumbers(/ENTRANCE_W, ENTRANCE_H = ([\d., ]+)/), [ENTRANCE.width, ENTRANCE.height])
})

test('edificio: hay un panel de luz del techo sobre cada exhibidor', () => {
  const spots = [...buildingScript.match(/PRODUCT_SPOTS = \[(.*)\]/)[1].matchAll(/\(([-\d.]+), ([-\d.]+)\)/g)]
  const blender = spots.map(([, x, y]) => [Number(x), Number(y)])
  // Ejes de Blender: y = -z de la web.
  for (const { id, position } of PRODUCTS) {
    assert.ok(blender.some(([x, y]) => near(x, position[0]) && near(-y, position[2])), `sin panel sobre ${id}`)
  }
})

test('edificio: la envolvente ocupa la huella de las paredes (WALLS) y el piso cubre la sala', () => {
  const shell = boxOf(building, 'Shell')
  const halfX = ROOM.width / 2 + ROOM.wallThickness / 2
  const halfZ = ROOM.depth / 2 + ROOM.wallThickness / 2
  // Zócalo exterior, juntas y remate del pretil sobresalen como mucho 2 cm.
  assert.ok(shell.min[0] <= -halfX && shell.min[0] >= -halfX - 0.021, `x ${shell.min[0]}`)
  assert.ok(shell.max[0] >= halfX && shell.max[0] <= halfX + 0.021, `x ${shell.max[0]}`)
  assert.ok(shell.min[2] <= -halfZ && shell.max[2] >= halfZ && shell.max[2] <= halfZ + 0.021, 'z')
  assert.ok(near(shell.min[1], 0) && shell.max[1] > ROOM.height, `alto ${shell.min[1]}..${shell.max[1]}`)
  for (const wall of WALLS) {
    const [x, , z] = wall.position
    const [sx, , sz] = wall.size
    assert.ok(x - sx / 2 >= shell.min[0] - 0.001 && x + sx / 2 <= shell.max[0] + 0.001, `${wall.id} fuera en x`)
    assert.ok(z - sz / 2 >= shell.min[2] - 0.001 && z + sz / 2 <= shell.max[2] + 0.001, `${wall.id} fuera en z`)
  }
  const floor = boxOf(building, 'Floor')
  const inX = ROOM.width / 2 - ROOM.wallThickness / 2
  const inZ = ROOM.depth / 2 - ROOM.wallThickness / 2
  assert.ok(near(floor.min[0], -inX) && near(floor.max[0], inX), `piso x ${floor.min[0]}..${floor.max[0]}`)
  assert.ok(near(floor.min[2], -inZ) && near(floor.max[2], inZ), `piso z ${floor.min[2]}..${floor.max[2]}`)
  assert.ok(near(floor.min[1], 0) && near(floor.max[1], 0), 'piso a nivel 0')
})

test('edificio: el vidrio de la fachada queda dentro de los colliders de la pared frontal', () => {
  const glass = boxOf(building, 'FacadeGlass')
  const [left, right] = ['wall-front-left', 'wall-front-right'].map((id) => WALLS.find((wall) => wall.id === id))
  for (const wall of [left, right]) {
    const [x, y, z] = wall.position
    const [sx, sy, sz] = wall.size
    // La caja del vidrio (ambos tramos) va de un tramo al otro; se comprueba z y alto en cada uno.
    assert.ok(glass.min[2] >= z - sz / 2 && glass.max[2] <= z + sz / 2, `vidrio en z ${glass.min[2]}..${glass.max[2]}`)
    assert.ok(glass.min[1] >= y - sy / 2 && glass.max[1] <= y + sy / 2, 'alto del vidrio')
    assert.ok(Math.abs(x) + sx / 2 >= Math.max(-glass.min[0], glass.max[0]), 'ancho del vidrio')
  }
  // Nada de vidrio en el hueco de la puerta: empieza fuera de las jambas.
  const frameOuter = Math.max(...ENTRANCE_FRAME.map((part) => part.position[0] + part.size[0] / 2))
  assert.ok(glass.max[0] > frameOuter && glass.min[0] < -frameOuter, 'vidrio a ambos lados')
  assert.ok(glass.max[2] <= DOOR.position[2] + ROOM.wallThickness, 'el vidrio está en el plano de la pared')
})

test('edificio: la marquesina y el marco coinciden con CANOPY y ENTRANCE_FRAME', () => {
  const facade = boxOf(building, 'Facade')
  const [, cy, cz] = CANOPY.position
  const [cw, ch, cd] = CANOPY.size
  assert.ok(near(facade.max[2], cz + cd / 2, 0.01), `vuelo de la marquesina ${facade.max[2]}`)
  assert.ok(facade.max[1] >= cy + ch / 2 && Math.max(-facade.min[0], facade.max[0]) >= cw / 2, 'marquesina')
  const lights = boxOf(building, 'Lights')
  assert.ok(lights.max[1] <= ROOM.height + 0.001, 'las luces cuelgan del techo')
  assert.ok(near(lights.max[2], cz + cd / 2 - 0.15, 0.01), 'panel de luz bajo la marquesina')
})

test('edificio: el porcelanato es una textura que se repite (color, rugosidad y normales)', () => {
  const floorMesh = building.meshes[building.nodes.find((node) => node.name === 'Floor').mesh]
  const material = building.materials[floorMesh.primitives[0].material]
  assert.equal(material.name, 'Porcelain')
  const pbr = material.pbrMetallicRoughness
  for (const texture of [pbr.baseColorTexture, pbr.metallicRoughnessTexture, material.normalTexture]) {
    assert.ok(texture, 'falta una textura del piso')
    const sampler = building.samplers?.[building.textures[texture.index].sampler] ?? {}
    // 33071 = CLAMP_TO_EDGE: con él la textura no se repetiría.
    assert.notEqual(sampler.wrapS, 33071)
    assert.notEqual(sampler.wrapT, 33071)
  }
})

// --- M6: mostrador (blender/counter.py) ---
test('mostrador: el mueble ocupa la caja del collider (COUNTER) y solo la cubierta vuela 5 cm', () => {
  const { width, height, depth } = COUNTER.size
  const body = boxOf(models.counter, 'Counter')
  assert.ok(near(body.max[0], width / 2 + 0.05, 0.003) && near(body.min[0], -width / 2 - 0.05, 0.003), 'ancho')
  assert.ok(near(body.max[2], depth / 2 + 0.05, 0.003) && near(body.min[2], -depth / 2 - 0.05, 0.003), 'fondo')
  assert.ok(near(body.min[1], 0) && near(body.max[1], height, 0.003), `alto ${body.min[1]}..${body.max[1]}`)
  const script = readFileSync(new URL('../blender/counter.py', import.meta.url), 'utf8')
  const dims = script.match(/WIDTH, HEIGHT, DEPTH = ([\d., ]+)/)[1].split(',').map(Number)
  assert.deepEqual(dims, [width, height, depth])
})

test('mostrador: monitor y terminal apoyados sobre la cubierta, con la pantalla del monitor hacia los clientes', () => {
  const top = COUNTER.size.height
  for (const name of ['Monitor', 'Terminal']) {
    const box = boxOf(models.counter, name)
    assert.ok(near(box.min[1], top, 0.003), `${name} apoya en y = ${box.min[1].toFixed(3)}`)
  }
  // Pantalla del quiosco (S4c): delante del soporte (+Z = clientes) y de 0,44 m de ancho (16:10).
  const screen = boxOf(models.counter, 'Screen')
  const monitor = boxOf(models.counter, 'Monitor')
  assert.ok((screen.min[2] + screen.max[2]) / 2 > (monitor.min[2] + monitor.max[2]) / 2 - 0.05, 'mira hacia +Z')
  assert.ok(screen.max[0] - screen.min[0] > 0.35 && screen.max[1] - screen.min[1] > 0.2, 'tamaño de la pantalla')
})

// --- M6: exhibidores (blender/pedestals.py) ---
test('exhibidores: miden lo que PEDESTALS y no pasan del radio del collider', () => {
  const nodes = { standard: 'PedestalStandard', compact: 'PedestalCompact' }
  for (const [kind, { radius, height }] of Object.entries(PEDESTALS)) {
    const box = boxOf(models.pedestals, nodes[kind])
    assert.ok(near(box.min[1], 0, 0.001), `${kind}: base en y = ${box.min[1]}`)
    // La cara superior a la altura exacta: ahí se apoyan el producto y el aro con shader.
    assert.ok(near(box.max[1], height, 0.001), `${kind}: alto ${box.max[1]}`)
    const reach = Math.max(...box.max.filter((_, axis) => axis !== 1), ...box.min.filter((_, axis) => axis !== 1).map(Math.abs))
    assert.ok(near(reach, radius, 0.002), `${kind}: radio ${reach.toFixed(3)}`)
    assert.ok(reach <= radius * 1.05, 'cabe en el collider')
  }
})

test('exhibidores: los dos nodos están en el origen (la web los coloca en cada producto)', () => {
  for (const name of ['PedestalStandard', 'PedestalCompact']) {
    const node = models.pedestals.nodes.find((n) => n.name === name)
    assert.ok(!node.translation && !node.rotation && !node.scale, `${name}: transformación identidad`)
  }
})

// --- M6: exterior (blender/exterior.py) ---
const exteriorScript = readFileSync(new URL('../blender/exterior.py', import.meta.url), 'utf8')

test('exterior: exterior.py usa las medidas de la plaza de sceneConfig (EXTERIOR)', () => {
  assert.equal(Number(exteriorScript.match(/^PLAZA_MARGIN = ([\d.]+)/m)[1]), EXTERIOR.plazaMargin)
  assert.equal(Number(exteriorScript.match(/^PLAZA_DEPTH = ([\d.]+)/m)[1]), EXTERIOR.plazaDepth)
  assert.equal(Number(exteriorScript.match(/^SITE = ([\d.]+)/m)[1]) * 2, EXTERIOR.groundSize)
})

test('exterior: el pavimento de la plaza es justo el rectángulo transitable (PLAZA), a nivel del piso', () => {
  const plaza = boxOf(models.exterior, 'Plaza')
  assert.ok(near(plaza.min[0], PLAZA.minX) && near(plaza.max[0], PLAZA.maxX), `x ${plaza.min[0]}..${plaza.max[0]}`)
  assert.ok(near(plaza.min[2], PLAZA.minZ) && near(plaza.max[2], PLAZA.maxZ), `z ${plaza.min[2]}..${plaza.max[2]}`)
  assert.ok(near(plaza.min[1], 0) && near(plaza.max[1], 0), 'plano en y = 0')
})

test('exterior: jardineras, bolardos y farolas marcan los límites sin invadir la plaza', () => {
  const planters = boxOf(models.exterior, 'Planters')
  const bollards = boxOf(models.exterior, 'Bollards')
  const lamps = boxOf(models.exterior, 'Lamps')
  // Jardineras laterales: su cara interior es el límite lateral y terminan en el frente de la plaza.
  const side = PLAZA_BOUNDARIES.find((wall) => wall.id === 'boundary-right')
  const sideFace = side.position[0] - side.size[0] / 2
  assert.ok(near(sideFace, PLAZA.maxX), 'el límite lateral empieza en el borde de la plaza')
  assert.ok(planters.max[0] > PLAZA.maxX + 0.3 && planters.min[0] < PLAZA.minX - 0.3, 'jardineras a ambos lados')
  assert.ok(planters.max[2] <= PLAZA.maxZ + 0.001, `las jardineras no pasan del frente (z ${planters.max[2]})`)
  // Bolardos, baranda y farolas: delante del límite frontal, a todo lo ancho de la plaza.
  for (const [name, box] of [['bolardos', bollards], ['farolas', lamps]]) {
    assert.ok(box.min[2] >= PLAZA.maxZ, `${name} fuera de la plaza (z ${box.min[2].toFixed(3)})`)
  }
  assert.ok(bollards.min[0] <= PLAZA.minX && bollards.max[0] >= PLAZA.maxX, 'la baranda cierra todo el frente')
})

test('exterior: la calzada queda un bordillo más abajo que la plaza', () => {
  const street = models.exterior.meshes[models.exterior.nodes.find((node) => node.name === 'Street').mesh]
  const { min } = models.exterior.accessors[street.primitives[0].attributes.POSITION]
  assert.ok(near(min[1], -0.15), `calzada en y = ${min[1]}`)
  const curbs = boxOf(models.exterior, 'Curbs')
  assert.ok(curbs.min[2] > PLAZA.maxZ && near(curbs.max[1], 0), 'bordillo al otro lado de la franja, enrasado')
})

test('exterior: losetas y asfalto son texturas que se repiten (color, rugosidad y normales)', () => {
  const gltf = models.exterior
  for (const name of ['Pavers', 'Asphalt']) {
    const material = gltf.materials.find((m) => m.name === name)
    const pbr = material.pbrMetallicRoughness
    for (const texture of [pbr.baseColorTexture, pbr.metallicRoughnessTexture, material.normalTexture]) {
      assert.ok(texture, `${name}: falta una textura`)
      const sampler = gltf.samplers?.[gltf.textures[texture.index].sampler] ?? {}
      assert.notEqual(sampler.wrapS, 33071, `${name}: CLAMP_TO_EDGE`)
      assert.notEqual(sampler.wrapT, 33071, `${name}: CLAMP_TO_EDGE`)
    }
  }
})

test('exterior: las hojas son recorte de alfa a doble cara y los setos apenas asoman a la plaza', () => {
  const gltf = models.exterior
  const leaves = gltf.materials.find((material) => material.name === 'Leaves')
  assert.equal(leaves.alphaMode, 'MASK', 'con BLEND habría que ordenar miles de tarjetas')
  assert.ok(leaves.doubleSided)
  assert.ok(leaves.pbrMetallicRoughness.baseColorTexture, 'sin textura de hojas')
  const box = boxOf(gltf, 'Leaves')
  const planters = boxOf(gltf, 'Planters')
  assert.ok(box.min[1] > 0.2, `hojas hasta y = ${box.min[1].toFixed(2)}`)
  assert.ok(box.max[2] < planters.max[2] + 0.2, 'sin hojas sobre la calle')
})

// --- M6 paso 2: lo que la web espera de cada GLB ---
const sourceOf = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const materialNames = (gltf) => new Set(gltf.materials.map((material) => material.name))

test('web: cada tipo de exhibidor tiene su nodo en pedestals.glb', () => {
  assert.deepEqual(Object.keys(PEDESTAL_MODEL.nodes).sort(), Object.keys(PEDESTALS).sort())
  const names = new Set(models.pedestals.nodes.map((node) => node.name))
  for (const node of Object.values(PEDESTAL_MODEL.nodes)) assert.ok(names.has(node), node)
  assert.equal(PEDESTAL_MODEL.name, 'pedestals')
})

test('web: los materiales que sustituye o filtra la web existen en los GLB del M6', () => {
  assert.equal(COUNTER_MODEL.name, 'counter')
  assert.equal(EXTERIOR_MODEL.name, 'exterior')
  for (const name of EXTERIOR_MODEL.anisotropic) assert.ok(materialNames(models.exterior).has(name), name)
  assert.ok(EXTERIOR_MODEL.paversTint > 0 && EXTERIOR_MODEL.paversTint <= 1, 'tinte de las losetas en (0, 1]')
  assert.ok(materialNames(models.exterior).has('Pavers'), 'Exterior.jsx tiñe el material Pavers')
  const checks = [
    ['components/scene/store/Counter.jsx', models.counter],
    ['components/scene/Exterior.jsx', models.exterior],
    ['components/scene/PedestalBody.jsx', models.pedestals],
  ]
  for (const [file, gltf] of checks) {
    const source = sourceOf(file)
    // Claves de SCREENS / MATERIALS (`Nombre: `) y materiales comparados por nombre.
    const keys = [...source.matchAll(/^ {2}(\w+): [{(]/gm)].map((match) => match[1])
    const compared = [...source.matchAll(/material\.name === '(\w+)'/g)].map((match) => match[1])
    const used = [...keys, ...compared]
    assert.ok(used.length > 0, `${file}: sin sustituciones`)
    for (const name of used) assert.ok(materialNames(gltf).has(name), `${file}: ${name} no está en el GLB`)
  }
})
