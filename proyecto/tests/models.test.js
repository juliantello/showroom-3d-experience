import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { PRODUCTS, getPedestal } from '../src/data/products.js'
import { SHELF_SIZE, SHELF_THEMES, VITRINE_INTERIOR } from '../src/data/storeLayout.js'
import { AVATAR_MODEL } from '../src/config/sceneConfig.js'
import { DOOR, DOOR_HEADER } from '../src/data/buildingLayout.js'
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
