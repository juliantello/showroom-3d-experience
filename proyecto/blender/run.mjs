// Ejecuta uno o varios scripts del pipeline de modelado con Blender en segundo plano.
// Uso: node blender/run.mjs laptop.py [phone.py …] [--no-render]
// Ruta de Blender: variable de entorno BLENDER_PATH, o la instalación
// estándar de Blender 4.5, o `blender` en el PATH.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const candidates = [
  process.env.BLENDER_PATH,
  'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
].filter(Boolean)
const blender = candidates.find((candidate) => existsSync(candidate)) ?? 'blender'

const args = process.argv.slice(2).filter((arg) => arg !== '--')
const scripts = args.filter((arg) => arg.endsWith('.py'))
const options = args.filter((arg) => !arg.endsWith('.py'))
if (scripts.length === 0) {
  console.error('Uso: node blender/run.mjs <script.py> [otro.py …] [--no-render]')
  process.exit(1)
}

const failed = []
for (const script of scripts) {
  const started = Date.now()
  const result = spawnSync(
    blender,
    ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, script), '--', ...options],
    { stdio: 'inherit' },
  )
  if (result.error) {
    console.error(`No se pudo ejecutar Blender (${blender}): ${result.error.message}`)
    console.error('Define BLENDER_PATH con la ruta de blender.exe.')
    process.exit(1)
  }
  if (result.status !== 0) failed.push(script)
  console.log(`== ${script}: ${result.status === 0 ? 'OK' : 'ERROR'} (${((Date.now() - started) / 1000).toFixed(0)} s)`)
}
if (failed.length) console.error(`Fallaron: ${failed.join(', ')}`)
process.exit(failed.length ? 1 : 0)
