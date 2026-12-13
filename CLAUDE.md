# Showroom 3D Experience — contexto para Claude

Proyecto académico individual (*Diseño de Experiencias Web 3D*). Código en `proyecto/`
(React 19 · Vite 6 · Three.js 0.187 · R3F 9 · Drei 10 · @react-three/rapier 2).
Repositorio: https://github.com/juliantello/showroom-3d-experience — rama de trabajo `sprint-3`.

Documento maestro de Sprint 3 y 4 (historias HU16–HU29, criterios de aceptación, prompt original):
`proyecto/docs/Contexto_y_Prompt_Claude_Showroom_3D_Sprints_3_y_4.docx`. Entrega anterior: `proyecto/docs/ENTREGA_SPRINT_1_2.md`.

## Reglas de trabajo (obligatorias)

1. **Proteger lo que ya funciona**: no reconstruir ni reemplazar funcionalidades de los Sprint 1 y 2.
   El modo "Vista libre" en primera persona (`PlayerControls` + `utils/collision.js`) se conserva.
2. **Hitos H1–H12 aprobados uno a uno.** Antes de cada hito: objetivo, archivos, decisiones,
   riesgos y pruebas → esperar aprobación explícita. Después: resumen, archivos, comandos con
   resultados reales, pasos de prueba manual y pendientes. Nunca empezar el siguiente hito sin aprobación.
3. **Commits manuales**: Claude NO ejecuta `git commit` ni `git push`. Al cerrar un hito entrega un
   bloque `git add …` + `git commit -m "…"` en español para que el usuario lo ejecute.
4. No afirmar que algo funciona sin haberlo ejecutado o verificado (`npm test`, `npm run lint`, `npm run build`).
5. Al cerrar cada hito, **actualizar la sección "Estado actual" de este archivo** (así el contexto
   viaja con el repositorio entre equipos).

## Decisiones técnicas tomadas (2026-12-01)

- Física con `@react-three/rapier`, solo en modo avatar (o con `?fisica` en la URL para ver colliders).
  Se carga con `lazy()`; los colliders fijos se generan desde datos en `src/physics/colliderLayout.js`.
- Avatar: controlador de personaje **cinemático** con cápsula (no cuerpo dinámico).
  Modelo final: **RobotExpressive** (CC0, ejemplos de three.js) — se integra en el H6.
- Modos (`EXPERIENCE_MODES` en `src/config/sceneConfig.js`): `avatar` (por defecto) y `free`; se cambian en Configuración.
- Lógica pura y testeable en `src/utils/` y `src/physics/`; pruebas con `node:test` en `proyecto/tests/`.
- Puerta corrediza de dos hojas en el hueco `ENTRANCE` de la fachada (H7).

## Hitos

| Hito | Contenido | Estado |
| ---- | --------- | ------ |
| H1–H2 | Exterior, fachada con hueco de entrada, acera, vista exterior | Hecho (commit `55c6e5a`) |
| H3 | Rapier + colliders fijos generados desde datos, `?fisica` | Hecho (commit `6d5d151`) |
| H4 | Avatar provisional (cápsula), movimiento cinemático, cámara de seguimiento provisional, selector de modo | **Implementado, sin commit** |
| H5 | Cámara en tercera persona completa (órbita + colisión de cámara) | Pendiente |
| H6 | Sustituir cápsula por RobotExpressive con animaciones idle/walk | Pendiente |
| H7 | Puerta corrediza automática con sensor y collider coordinado | Pendiente |
| H8–H12 | Sprint 4: proximidad, tecla E, panel, animaciones por producto, inspección, optimización y presentación (HU23–HU29) | Pendiente — concretar el plan con el usuario |

## Estado actual (actualizar al cerrar cada hito)

- Fecha: 2026-12-12. Rama `sprint-3`.
- H4 implementado en el árbol de trabajo: `components/avatar/` (AvatarController, AvatarPlaceholder),
  `utils/avatarMotion.js`, `tests/avatar.test.js`, y cambios en Experience, PhysicsLayer, PlayerControls,
  SettingsDialog, ControlsHelp, ShowroomLayout y `sceneConfig.js` (`AVATAR`, `MODE_OPTIONS`, modo por defecto = avatar).
- Verificado el 2026-12-12: `npm test` → 51/51 pruebas pasan; `npm run lint` sin errores.
- Falta: prueba manual de H4 en el navegador, aprobación del usuario y su commit; luego proponer el H5.

## Comandos

```bash
cd proyecto
npm install
npm run dev     # http://localhost:5173  (añadir ?fisica para ver colliders)
npm test
npm run lint
npm run build
```

Node 18.18+ (ver `proyecto/.nvmrc`).
