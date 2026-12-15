import {
  DEFAULT_LIGHTING,
  DEFAULT_MODE,
  DEFAULT_VIEWPOINT,
  LIGHTING_PRESETS,
  MODE_OPTIONS,
  VIEWPOINTS,
} from '../config/sceneConfig.js'

/**
 * Configuración del usuario guardada en el navegador (localStorage), para que se
 * conserve al recargar la página. Si el almacenamiento no está disponible (modo
 * privado, permisos) o contiene algo inválido, se usan los valores por defecto.
 */
export const SETTINGS_KEY = 'showroom-3d:settings'

export const DEFAULT_SETTINGS = {
  lighting: DEFAULT_LIGHTING,
  viewpoint: DEFAULT_VIEWPOINT,
  // S4c: activado por defecto. Los navegadores exigen un gesto del usuario antes de
  // reproducir audio: el clic en «Entrar» de la bienvenida ya lo es.
  sound: true,
  mode: DEFAULT_MODE, // modo de recorrido (ver sceneConfig.EXPERIENCE_MODES)
}

const browserStorage = () => window.localStorage

const IS_VALID = {
  lighting: (value) => Object.hasOwn(LIGHTING_PRESETS, value),
  viewpoint: (value) => Object.hasOwn(VIEWPOINTS, value),
  sound: (value) => typeof value === 'boolean',
  mode: (value) => Object.hasOwn(MODE_OPTIONS, value),
}

/** Configuración guardada; cada opción ausente o inválida toma su valor por defecto. */
export function loadSettings(getStorage = browserStorage) {
  const settings = { ...DEFAULT_SETTINGS }
  try {
    const saved = JSON.parse(getStorage().getItem(SETTINGS_KEY)) ?? {}
    for (const [key, isValid] of Object.entries(IS_VALID)) {
      if (isValid(saved[key])) settings[key] = saved[key]
    }
  } catch {
    // Sin almacenamiento o con datos dañados: valores por defecto.
  }
  return settings
}

export function saveSettings(settings, getStorage = browserStorage) {
  try {
    getStorage().setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Sin almacenamiento: la configuración dura lo que dure la página.
  }
}
