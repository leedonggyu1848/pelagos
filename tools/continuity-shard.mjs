// Each habitat has its own world and recording. Run the habitats assigned
// to this runner on separate cores without splitting a single timeline.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { scenes } from '../src/data.js'

const [index, count] = process.argv.slice(2).map(Number)
assert(Number.isInteger(count) && count > 0 && count <= scenes.length)
assert(Number.isInteger(index) && index >= 0 && index < count)
for (const [i, zone] of scenes.entries()) {
  if (i % count !== index) continue
  const child = fork(new URL('./continuity.mjs', import.meta.url), [], {
    env: { ...process.env, CONTINUITY_ZONE: zone.slug },
  })
  child.on('exit', (code) => {
    if (code !== 0) process.exitCode = 1
  })
}
