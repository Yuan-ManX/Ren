import { readFileSync } from 'node:fs'
import { format, initial, save, open, edit, inspect, verify, renderPoster } from './score.mjs'

const commands = {
  describe: 'List local operations',
  demo: 'Print the built-in project',
  inspect: '<project> [second]  Print a trace and editable request at t (default 3)',
  edit: '<project> <request.json>  Print a new project using the version from inspect.edit',
  verify: '<project>  Check light samples and poster bytes',
  poster: '<project>  Write raw SVG to stdout'
}
function read(path) {
  if (!path) throw new Error('MISSING_FILE')
  return JSON.parse(readFileSync(path, 'utf8'))
}
async function main([command = 'describe', path, arg, extra]) {
  if (!Object.hasOwn(commands, command) || extra !== undefined ||
      (['describe','demo'].includes(command) && path !== undefined) ||
      (['verify','poster'].includes(command) && arg !== undefined)) throw new Error('INVALID_COMMAND')
  if (command === 'describe') return {format, commands, seconds: '[0,6)', resolution: 0.01,
    target: 'stage.key.intensity', factor: [0, 1], writes: 'stdout only'}
  if (command === 'demo') return save(initial())
  const file = await open(read(path))
  if (command === 'inspect') return inspect(file, Number(arg ?? 3))
  if (command === 'edit') return edit(file, read(arg))
  if (command === 'verify') return verify(file)
  return renderPoster(file)
}

try {
  const output = await main(process.argv.slice(2))
  if (typeof output === 'string') process.stdout.write(output)
  else console.log(JSON.stringify(output))
} catch (error) {
  console.error(JSON.stringify({ok: false, error: error.message, field: error.field}))
  process.exitCode = 1
}
