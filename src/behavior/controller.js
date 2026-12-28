import { mealPhase } from '../feeding/timeline.js'

// Intent selects a motor programme. The fine-grained state also records
// transitions that occur after motion, e.g. contact in the same fixed tick.
// Locomotion (a.action), gill beats and joint poses remain independent.
export function controller() {
  return { state: 'roam', since: 0, previous: null, changes: 0 }
}
export function intent(w, a) {
  if (a.respawn > 0) return a.swallow > 0 ? 'caught' : 'away'
  if (a.riding) return 'ride'
  if (a.anchored) return a.hold > 0 ? 'retract' : a.feeding > 0 ? 'eat' : 'attached'
  if (a.carrier) return 'board'
  if (a.host && a.host.respawn <= 0) {
    const near = a.food && !a.food.gone && a.food.p.distanceToSquared(a.host.p) < 9
    if (a.panic > 0 || w.time < a.cautiousUntil || !near) return 'escort'
  }
  if (a.release > 0) return 'release'
  if (a.panic > 0 || a.warning > 0) return 'escape'
  if (a.display > 0) return 'display'
  if (a.feeding > 0 && a.scraping) return 'scrape'
  if (a.feeding > 0 && a.strategy === 'knot') return 'knot'
  if (a.routine && !a.feeding && !a.hunting) return a.routine.kind
  if (a.strategy === 'seep') return 'symbiosis'
  if (a.hunting) return 'hunt'
  if (a.handling && a.profile.feeding.transfer === 'ventral' && w.experiment) return 'lift'
  if (a.yieldTime > 0) return 'yield'
  if (a.enticed) return 'inspect'
  if (a.returning && a.returning.respawn <= 0 && a.feeding <= 0) return 'regroup'
  if (a.food && !a.food.gone && !a.feeding) return 'forage'
  if (a.feeding > 0) return 'eat'
  if (a.rest > 0) return 'rest'
  return a.shoal ? 'school' : 'roam'
}

function currentState(w, a) {
  const choice = intent(w, a)
  if (choice === 'hunt') {
    if (a.unseen > 0) return 'search'
    if (a.strike > 0) return 'strike'
    if (a.windup > 0.45 && !a.retry) return 'brace'
    if (a.attempt > 0) return 'retry'
    return 'approach'
  }
  if (choice === 'eat' || choice === 'lift') {
    if (a.handling) {
      const { t } = mealPhase(a.handling)
      return t < a.profile.feeding.path.gather ? 'transfer' : 'process'
    }
    return a.bite > 0 ? 'eat' : 'recover'
  }
  if (a.entering > 0 && choice !== 'away') return 'return'
  return choice
}
export function settleBehavior(w, a) {
  const b = a.behavior
  const next = currentState(w, a)
  if (next === b.state) return
  b.previous = b.state
  b.state = next
  b.since = w.time
  b.changes++
  w.onTransition?.(a, b.previous, b.state)
}

// Called only by the selected hunt programme. All organs count attempts
// the same way and retries stay linked to the initial pursuit.
export function strike(w, a, b, span, delay = 0) {
  a.retry = null
  a.strike = span
  if (delay) a.strikeDelay = delay
  a.attempt++
  w.emit('strike', a, b, { pursuit: a.pursuitId })
}
