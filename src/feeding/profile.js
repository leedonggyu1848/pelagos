import { approachPattern } from './approach.js'
import { transfers } from './transfer.js'
import { captureOrgans } from './capture.js'
import { processing } from './processing.js'

// Shared strategy defaults, refined by the species record. Contact is at
// the tool tip. oral is the destination inside the head in body lengths.
const methods = {
  probe: { capture: 'probe', transfer: 'fold', oral: [0.215, -0.055, 0], maxPrey: 0.95 },
  lure: { capture: 'lure', transfer: 'inhale', process: 'draw' },
  suction: { capture: 'suction', transfer: 'inhale' },
  gulp: { capture: 'pouch', transfer: 'reservoir', oral: [0.274, -0.069, 0] },
  envelop: { capture: 'web', transfer: 'wrap', oral: [0.016, -0.081, 0] },
  ink: { capture: 'tentacles', transfer: 'reel', oral: [0.136, 0.004, 0] },
  jet: { capture: 'tentacles', transfer: 'reel', oral: [0.23, -0.008, 0] },
  crush: { process: 'detach', transfer: 'lift' },
}

export function feedingProfile({ id, strategy, feeding, motion, sieve, foods, prey, anchored }) {
  const spec = {
    capture: 'jaw',
    transfer: 'direct',
    process: 'gulp',
    oral: [motion.reach - 0.068, motion.offset, 0],
    maxPrey: 0.84,
    rig: 'fixed',
    setTime: strategy === 'lure' || strategy === 'suction' ? 0.1 : strategy === 'envelop' ? 0.26 : 0.18,
    brake: strategy === 'ambush' || strategy === 'lure' ? 0.34 : strategy === 'jet' ? 0.21 : 0.15,
    biteSpan: strategy === 'pincer' ? 0.72 : 0.37,
    ...methods[strategy],
    ...feeding,
  }
  const problem = (detail) => {
    throw new Error(id + ': ' + detail)
  }
  if (!Object.hasOwn(captureOrgans, spec.capture)) problem('unknown capture organ')
  if (!Object.hasOwn(processing, spec.process)) problem('unknown processing method')
  if (!Object.hasOwn(transfers, spec.transfer)) problem('unknown transfer')
  if (!['fixed', 'shield', 'basket', 'whorl', 'hinge', 'mandible'].includes(spec.rig))
    problem('unknown jaw rig')
  if (spec.rig === 'hinge' && !(spec.lever > 0)) problem('invalid hinge lever')
  const required = transfers[spec.transfer].organ
  if (required && !required.includes(spec.capture))
    problem(spec.transfer + ' incompatible with ' + spec.capture)
  if (!Array.isArray(spec.oral) || spec.oral.length !== 3 || !spec.oral.every(Number.isFinite))
    problem('invalid oral anchor')
  if (!(spec.biteSpan > 0 && spec.maxPrey > 0 && spec.setTime > 0 && spec.brake >= 0 && spec.brake < 1))
    problem('invalid feeding limits')
  if (strategy === 'chain' && !sieve) problem('chain requires filter')
  if (!foods.length && !prey?.length && !['root', 'plume', 'seep'].includes(strategy))
    problem('no nutrition source')
  if (spec.preference && Object.keys(spec.preference).some((kind) => !foods.includes(kind)))
    problem('preference outside diet')
  if (anchored && prey?.length) problem('attached hunter requires a stationary capture rule')
  spec.pattern = approachPattern(strategy, spec.approach)
  if (!spec.pattern) problem('unknown approach')
  spec.path = transfers[spec.transfer]
  spec.organ = captureOrgans[spec.capture]
  return Object.freeze(spec)
}
