// The behaviours below are simulation choices, not claims about observed
// reproductive biology, sex, circadian periods or fossil soft tissue.
import { randomSource } from '../geometry.js'

const displayStyles = {
  orbit: [
    'pikaia',
    'marrella',
    'birkenia',
    'gogonasus',
    'falcatus',
    'glass',
    'snailfish',
    'shrimp',
    'ammonite',
  ],
  parallel: [
    'conodont',
    'shark',
    'canobius',
    'palaeoniscum',
    'krill',
    'hirondellea',
    'alicella',
    'grenadier',
    'loganellia',
  ],
  glow: ['lantern', 'hatchet'],
  claws: ['kiwa', 'isopod', 'eurypterus', 'trilobite'],
}
const territorial = new Set([
  'kiwa',
  'trilobite',
  'eurypterus',
  'isopod',
  'gogonasus',
  'hagfish',
  'snailfish',
  'anomalocaris',
  'dunkleo',
  'janassa',
])
const crustaceans = new Set([
  'marrella',
  'krill',
  'shrimp',
  'copepod',
  'isopod',
  'kiwa',
  'kingcrab',
  'hirondellea',
  'alicella',
])
const articulated = new Set([
  ...crustaceans,
  'trilobite',
  'anomalocaris',
  'eurypterus',
  'aegirocassis',
  'opabinia',
])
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
const ventral = new Set(['saca', 'loganellia', 'bothrio', 'grenadier', 'tripod'])
const swimmers = new Set(['shrimp', 'krill', 'alicella', 'hirondellea', 'copepod', 'marrella'])
export function repertoire({ id, strategy, motion, anchored, foods, prey }) {
  const armored = articulated.has(id)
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
  const sleep = !!rest && !armored && (sleepers.has(strategy) || ventral.has(id))
  const groom = armored
    ? swimmers.has(id)
      ? 'antennae'
      : 'brush'
    : low || ventral.has(id) || strategy === 'knot'
      ? 'rub'
      : null
  return Object.freeze({
    vent,
    court: Object.keys(displayStyles).find((k) => displayStyles[k].includes(id)) ?? null,
    territorial: territorial.has(id),
    rest,
    sleep,
    groom,
    molt: armored,
    low,
    cephalopod,
    armored,
    passage: deposit ? 11 : armored ? 14 : cephalopod ? 17 : prey?.length ? 22 : 15,
    nocturnal: ['lantern', 'hatchet', 'shrimp', 'krill', 'copepod', 'glass'].includes(id),
  })
}

// An independent random stream per lifetime. Adding a gesture cannot
// perturb births or food positions by consuming the world's random draw.
export function newLife(a, seed, time = 0) {
  const random = randomSource(
    (seed ^ Math.imul(a.slot + 1, 0x9e3779b1) ^ Math.imul(a.generation, 0x85ebca6b)) >>> 0
  )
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
    courtAfter: time + 7 + random() * 38,
    territoryAfter: time + 14 + random() * 39,
    gut: [],
    ready: 0,
    releaseAfter: time,
    cycle: 0,
  }
}
