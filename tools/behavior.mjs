import { test } from 'node:test'
import assert from 'node:assert/strict'
import { species, scenes } from '../src/data.js'
import { profiles, resources, tactics } from '../src/ecology/traits.js'
import { feedingProfile } from '../src/feeding/profile.js'
import { Ecosystem } from '../src/ecology/world.js'
import { Recording } from '../src/ecology/recording.js'
import { mealPhase } from '../src/feeding/timeline.js'
import { processing } from '../src/feeding/processing.js'

test('Each capability has a usable rig, prey, resource, and replay channel', () => {
  const seen = new Set()
  for (const zone of scenes) {
    const w = new Ecosystem(zone)
    const track = new Recording(w)
    for (const a of w.animals) {
      const { id, profile: p } = a
      if (seen.has(id)) continue
      seen.add(id)
      assert(tactics[p.strategy], id)
      assert(
        p.foods.every((k) => resources[k]),
        id
      )
      assert(
        (species[id].prey ?? []).every((k) => species[k]),
        id
      )
      assert(Number.isFinite(a.mouth.lengthSq()) && p.senses.sight > 0, id)
      assert(p.feeding.organ.reach(a, a) > 0, id)
      const fields = track.tracks[a.slot].names
      if (p.feeding.transfer === 'ventral') assert(fields.includes('chew'), id)
      if (p.strategy === 'pincer') assert(a.pincers.length === 2 && fields.includes('clawFold'), id)
      if (p.strategy === 'chain') assert(a.sieve.ports.length, id)
      if (p.strategy === 'veil') assert(a.arms.length, id)
      if (p.strategy === 'collector') assert(a.strands.parts.length, id)
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(profiles).sort())
})
test('Invalid species definitions fail at registration', () => {
  const check = (feeding) => feedingProfile({ ...species.shark, feeding })
  for (const feeding of [
    { oral: [1, 2, NaN] },
    { capture: 'missing' },
    { process: 'missing' },
    { rig: 'hinge' },
    { transfer: 'wrap' },
    { preference: { wood: 2 } },
  ])
    assert.throws(() => check(feeding), /shark:/)
})

test('One phase drives the jaws, ingestion edge and fragment strikes, including nonsequential seeks', () => {
  for (const profile of Object.values(processing)) {
    const h = { profile, prey: {}, phase: {} }
    let previous = 0
    for (let j = 0; j <= 120; j++) {
      h.prey.swallow = profile.span * (1 - j / 120)
      const sample = mealPhase(h)
      assert.equal(sample, mealPhase(h))
      assert(sample.fraction >= previous && sample.fraction <= 1)
      previous = sample.fraction
    }
    assert.equal(h.phase.hits, profile.strokes)
    assert.equal(h.phase.fraction, profile.strokes ? 1 : 0)
    h.prey.swallow = profile.span
    assert.equal(mealPhase(h).hits, 0)
  }
})
