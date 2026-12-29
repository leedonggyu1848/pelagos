// Compare the same named encounters, even when their times have changed.
// Run from the repository root and redirect stdout to regenerate the table.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { scenes, species } from '../src/data.js'
import { seabed } from '../src/terrain.js'
import { Habitat } from '../src/ecology/habitat.js'
import { shellExperiment } from '../src/ecology/experiment.js'
import { drive } from '../src/ecology/anatomy.js'
import { highlights, mealHighlights, matchingEvent, referenceRun } from '../src/ecology/highlights.js'

const original = new Map()
// Keep the original motion measurements separate from the partner expected
// in today's seeded run. A dive can change which approaching animal sets
// off a response. The table has no quoted or multiline fields.
const csv = readFileSync(new URL('./fixtures/motion-scenes.csv', import.meta.url), 'utf8')
for (const line of csv.trimEnd().split(/\r?\n/).slice(1)) {
  const fields = line.split(',')
  assert.equal(fields.length, 11)
  original.set(fields.at(-1), fields)
}

function sample(track, event, hash, title) {
  const saved = original.get(hash)
  assert(saved && event, 'Missing encounter ' + hash)
  original.delete(hash)
  const a = track.objects[event.a.slot]
  const b = event.b && track.objects[event.b.slot]
  const identity = [
    track.world.zone.slug,
    species[a.id].name,
    a.id,
    event.type,
    title ?? saved[4],
    b ? species[b.id].name : '',
  ]
  assert.deepEqual(identity, saved.slice(0, 6), hash)
  const peak = [0, 0, a.stroke ? 0 : null]
  let previous, prey, end
  let beat = 0,
    turn = 0
  for (let tick = -42; tick <= 73; tick++) {
    const time = event.time + tick / 30
    if (time < 0 || time > track.latest) continue
    track.read(time)
    const now = [drive(a), a.grip, a.stroke?.x]
    if (previous) {
      for (let i = 0; i < now.length; i++)
        if (now[i] != null) peak[i] = Math.max(peak[i], Math.abs(now[i] - previous[i]))
    }
    previous = now
    if (event.type !== 'capture' || tick < 0 || b.swallow <= 0 || b.portion <= 0.2) continue
    if (prey) {
      beat += Math.abs(b.heartbeat - prey.beat)
      turn += Math.abs(b.yaw - prey.yaw)
    }
    prey = { beat: b.heartbeat, yaw: b.yaw }
    end = tick / 30
  }
  const state = event.settled == null ? '' : event.settled ? '착저' : '부유'
  const row = [
    ...identity,
    saved[9],
    saved[6],
    event.time,
    saved[7],
    peak[0],
    peak[2],
    saved[8],
    peak[1],
    end,
    prey && beat,
    prey && turn,
    state,
    hash,
  ]
  console.log(row.map((v) => (typeof v === 'number' ? +v.toFixed(4) : v)).join(','))
}

console.log(
  '\uFEFF해역,주체,id,사건,장면,현재 상대,기존 상대,기존 시각(초),새 시각(초),기존 drive 최대 변화,새 drive 최대 변화,' +
    '추진력 최대 변화,기존 grip 최대 변화,새 grip 최대 변화,포획 후 관측 끝(초),먹이 기본 위상 누적 변화(rad),' +
    '먹이 수평 방향 누적 변화(rad),입자 착저 여부,재생 주소 조각'
)
for (const zone of scenes) {
  const habitat = new Habitat(zone)
  if (!zone.pelagic) {
    const bed = seabed({}, zone.index, habitat)
    bed.geometry.dispose()
    bed.material.dispose()
  }
  const live = { world: { zone, habitat } }
  const track = await referenceRun(live)
  const shots = new Map([...highlights(zone), ...mealHighlights(zone)].map((item) => [item.hash, item]))
  for (const item of shots.values()) sample(track, matchingEvent(track, item), item.hash, item.title)
  if (zone.slug !== 'cambrian') continue
  for (const result of ['crush', 'slip']) {
    const trial = shellExperiment(live, result)
    const event = trial.world.events.find((e) => e.type === (result === 'crush' ? 'capture' : 'slip'))
    sample(trial, event, '#zone=cambrian&encounter=anomalocaris&event=' + result)
  }
}
assert.equal(original.size, 0, 'Some reference scenes were never visited')
