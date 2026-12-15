# Showroom 3D Experience

Proyecto académico individual — *Diseño de Experiencias Web 3D*.
Experiencia web 3D para recorrer un showroom tecnológico, observar seis productos e interactuar con ellos para consultar su información.

## Requisitos

- Node.js **18.18+** (probado con 18.20.8; ver `.nvmrc`)
- npm 10+
- Navegador con WebGL 2 (Chrome, Edge o Firefox recientes)

```bash
nvm use 18.20.8   # con nvm-windows
npm install
npm run dev       # http://localhost:5173
```

## Scripts

| Script            | Descripción                                        |
| ----------------- | -------------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo (Vite)                      |
| `npm run build`   | Build de producción en `dist/`                     |
| `npm run preview` | Sirve el build de producción                       |
| `npm run lint`    | Análisis estático con ESLint                       |
| `npm test`        | Pruebas de colisiones, mobiliario, movimiento, datos, perspectivas y modelos GLB (`node:test`) |
| `npm run model:laptop` | Regenera el portátil con Blender 4.5 (ver `blender/README.md`) |

## Controles

| Acción                  | Control                                   |
| ----------------------- | ----------------------------------------- |
| Moverse                 | `W` `A` `S` `D` o flechas                 |
| Mirar                   | Mantener clic izquierdo y arrastrar       |
| Seleccionar producto    | Clic sobre el producto o su exhibidor     |
| Cerrar panel            | Botón `×` o clic en una zona vacía        |
| Iluminación, perspectiva y sonido | Botón **Configuración**         |
| Volver al inicio        | Botón **Reiniciar recorrido**             |

## Stack

React 19 · Vite 6 · Three.js 0.187 · @react-three/fiber 9 · @react-three/drei 10

## Estructura

```
src/
  App.jsx                 # Navegación bienvenida ↔ showroom
  main.jsx                # Punto de entrada
  components/
    ui/                   # Interfaz 2D: bienvenida, layout, ayuda de controles, panel de producto
    scene/                # Canvas, sala, luces, exhibidores, rótulos y animación
      store/              # Ambientación de tienda: letrero, pantallas, mostrador, estanterías
    products/             # Productos 3D: GLB de Blender (portátil) y geometrías básicas
    camera/               # Cámara principal (posición/orientación inicial)
    navigation/           # Controles en primera persona
  config/                 # Medidas y parámetros: sala, cámara, navegación, animación
  data/                   # Datos de la app, de los productos y distribución de la tienda
  hooks/                  # Teclado, arrastre del mouse, sonido y texturas con liberación de memoria
  utils/                  # Colisiones, perspectivas de cámara, audio, texturas procedurales y assets
  styles/                 # Estilos globales y variables
public/images/            # Renders de los propios modelos 3D (bienvenida y panel)
public/models/            # Modelos GLB exportados desde Blender
blender/                  # Pipeline de modelado: scripts bpy, .blend, texturas horneadas y renders
tests/                    # Pruebas automatizadas (node --test)
docs/                     # Documentación de entregas
```

## Avance por fases

- [x] Fase 1 — Configuración y base de React (pantalla de bienvenida)
- [x] Fase 2 — Escenario 3D (sala, exhibidores, productos, materiales, luces, rótulos)
- [x] Fase 3 — Navegación (teclado, mouse, límites y colisiones)
- [x] Fase 4 — Interacción (selección, resaltado, panel informativo)
- [x] Fase 5 — Animaciones y ajustes visuales (flotación/giro, texturas PBR procedurales)
- [x] Fase 6 — Pruebas y entrega Sprint 1–2 → ver [docs/ENTREGA_SPRINT_1_2.md](docs/ENTREGA_SPRINT_1_2.md)

- [x] Extra — Configuración (wireframe 4): iluminación, perspectivas de cámara, sonido y reinicio del recorrido

Sprint 3–4 (pendiente): modelado en Blender, UV/baking, GLB/GLTF, shaders y WebGPU.
