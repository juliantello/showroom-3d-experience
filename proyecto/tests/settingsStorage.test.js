import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, SETTINGS_KEY } from '../src/utils/settingsStorage.js'

const fakeStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial))
  return () => ({ getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) })
}

test('sin nada guardado se usan los valores por defecto', () => {
  assert.deepEqual(loadSettings(fakeStorage()), DEFAULT_SETTINGS)
})

test('lo que eligió el usuario se conserva al recargar', () => {
  const storage = fakeStorage()
  const chosen = { lighting: 'night', viewpoint: 'corner', sound: false, mode: 'free' }
  saveSettings(chosen, storage)
  assert.deepEqual(loadSettings(storage), chosen)
})

test('las opciones inválidas se ignoran una a una y los datos dañados no rompen la carga', () => {
  const saved = JSON.stringify({ lighting: 'disco', viewpoint: 'toString', sound: 'no', mode: 'free', extra: 1 })
  assert.deepEqual(loadSettings(fakeStorage({ [SETTINGS_KEY]: saved })), { ...DEFAULT_SETTINGS, mode: 'free' })
  for (const broken of ['{', 'null', '3']) {
    assert.deepEqual(loadSettings(fakeStorage({ [SETTINGS_KEY]: broken })), DEFAULT_SETTINGS)
  }
})

test('si el navegador bloquea el almacenamiento, la aplicación sigue funcionando', () => {
  const blocked = () => {
    throw new Error('SecurityError')
  }
  assert.deepEqual(loadSettings(blocked), DEFAULT_SETTINGS)
  assert.doesNotThrow(() => saveSettings(DEFAULT_SETTINGS, blocked))
})
