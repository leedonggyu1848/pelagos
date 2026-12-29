// The behaviours below are simulation choices, not claims about observed
// reproductive biology, sex, circadian periods or fossil soft tissue.
import { randomSource } from '../geometry.js'

const squid = new Set(['jet', 'jetForage', 'ink', 'envelop', 'collector'])
const sleepers = new Set([
  'school',
  'hover',
  'upward',
  'ambush',
  'pursuit',
  'suction',
  'lure',
  'gulp',
  'browse',
  'stilts',
  'envelop',
  'ink',
  'knot',
  'crush',
])
const options = new Set(['exoskeleton', 'court', 'territorial', 'groom', 'sleep', 'nocturnal'])
const styles = new Set(['orbit', 'parallel', 'glow', 'claws'])
const cleaning = new Set(['antennae', 'brush', 'rub'])
export function repertoire({ id, strategy, motion, anchored, foods, prey, life = {} }) {
  const invalid = (msg) => {
    throw Error(id + ': ' + msg)
  }
  for (const [key, value] of Object.entries(life)) {
    if (!options.has(key)) invalid('unknown life trait ' + key)
    if (key === 'court') {
      if (!styles.has(value)) invalid('unknown courtship display')
    } else if (key === 'groom') {
      if (!cleaning.has(value)) invalid('unknown grooming mode')
    } else if (typeof value !== 'boolean') invalid('expected a boolean for ' + key)
  }
  if (anchored && (life.territorial || life.court || life.exoskeleton || life.groom))
    invalid('attached species cannot move to perform these actions')
  const armored = !!life.exoskeleton
  const drift = ['drifter', 'chain', 'veil'].includes(strategy)
  const deposit = strategy === 'deposit'
  const low = deposit || ['bottom', 'pincer', 'ride', 'crush', 'seep'].includes(strategy)
  const cephalopod = squid.has(strategy)
  // Vent position in the same normalized model frame as the mouth.
  const outlet = !anchored && (foods.length || prey?.length) && !['drifter', 'veil'].includes(strategy)
  const vent = !outlet
    ? null
    : deposit
      ? [-0.48, 0.035, 0]
      : cephalopod
        ? [0.09, -motion.radius * 0.87, 0.025]
        : strategy === 'chain'
          ? [-0.48, 0.01, 0]
          : armored || low
            ? [-0.4, -motion.radius * 0.52, 0]
            : [-0.088, -motion.radius * 0.95, 0]
  const rest =
    anchored || drift || ['ride', 'escort', 'seep'].includes(strategy)
      ? null
      : low
        ? 'bed'
        : strategy === 'stilts'
          ? 'perch'
          : ['pursuit', 'school', 'filter'].includes(strategy)
            ? 'glide'
            : 'hover'
  if (life.sleep && !rest) invalid('sleeping requires a resting posture')
  const sleep = !!rest && (life.sleep ?? (!armored && sleepers.has(strategy)))
  const groom = life.groom ?? (armored ? 'brush' : low || strategy === 'knot' ? 'rub' : null)
  return Object.freeze({
    vent,
    preyOnly: !!prey?.length && !foods.length,
    court: life.court ?? null,
    territorial: !!life.territorial,
    rest,
    sleep,
    groom,
    molt: armored,
    low,
    cephalopod,
    armored,
    passage: deposit ? 11 : armored ? 14 : cephalopod ? 17 : prey?.length ? 22 : 15,
    nocturnal: !!life.nocturnal,
  })
}

// An independent random stream per lifetime. Adding a gesture cannot
// perturb births or food positions by consuming the world's random draw.
export function newLife(a, seed, time = 0) {
  const random = randomSource(
    (seed ^ Math.imul(a.slot + 1, 0x9e3779b1) ^ Math.imul(a.generation, 0x85ebca6b)) >>> 0
  )
  // Hunters with no particulate food can spend their initial reserves
  // before the first display. Give them an earlier chance to meet.
  // Readiness, threats and the cooldown after a meeting still apply.
  const early = a.profile.life.preyOnly
  const traits = Object.freeze({
    bold: random(),
    gregarious: random(),
    tempo: 0.83 + 0.34 * random(),
    phase: random(),
  })
  return {
    random,
    traits,
    fatigue: 0.18 + 0.59 * random(),
    sleepAfter: time + 8 + random() * 28,
    groomAfter: time + 10 + random() * 37,
    moltAfter: time + 52 + random() * 135,
    courtAfter: time + (early ? 2 + random() * 9 : 7 + random() * 38),
    territoryAfter: time + (early ? 3 + random() * 11 : 14 + random() * 39),
    gut: [],
    ready: 0,
    releaseAfter: time,
    cycle: 0,
  }
}
