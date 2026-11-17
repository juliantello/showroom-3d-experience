# Showroom 3D Experience

Proyecto académico individual — *Diseño de Experiencias Web 3D*.
Experiencia web 3D para recorrer un showroom tecnológico, observar productos y consultar su información.

## Requisitos

- Node.js **18.18+** (probado con 18.20.8; ver `.nvmrc`)
- npm 10+

```bash
nvm use 18.20.8   # con nvm-windows
npm install
npm run dev       # http://localhost:5173
```

## Scripts

| Script            | Descripción                          |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Servidor de desarrollo (Vite)        |
| `npm run build`   | Build de producción en `dist/`       |
| `npm run preview` | Sirve el build de producción         |
| `npm run lint`    | Análisis estático con ESLint         |

## Stack

React 19 · Vite 6 · Three.js 0.187 · @react-three/fiber 9 · @react-three/drei 10

## Estructura

```
src/
  App.jsx                 # Navegación bienvenida ↔ showroom
  main.jsx                # Punto de entrada
  components/
    ui/                   # Interfaz 2D (bienvenida, layout, paneles)
    scene/                # Canvas, sala, luces, exhibidores y rótulos
    products/             # Modelos 3D de los productos (geometrías básicas)
    camera/               # Cámara principal (posición/orientación inicial)
    navigation/           # Controles en primera persona
  config/                 # Medidas de la sala, cámara, navegación y exhibidores
  data/                   # Datos de la app y de los productos
  hooks/                  # Teclado (WASD/flechas) y arrastre del mouse
  utils/                  # Colisiones (límites de sala y exhibidores)
  styles/                 # Estilos globales y variables
```

## Avance por fases

- [x] Fase 1 — Configuración y base de React (pantalla de bienvenida)
- [ ] Fase 2 — Escenario 3D
- [ ] Fase 3 — Navegación
- [ ] Fase 4 — Interacción
- [ ] Fase 5 — Animaciones y ajustes visuales
- [ ] Fase 6 — Pruebas y entrega
