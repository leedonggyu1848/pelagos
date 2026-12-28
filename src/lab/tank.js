// Developer-only two-body fixture. Never mutates the canonical layouts,
// the diet table or any live dive. 'contact' starts at the first collision;
// 'hunt' lets the animals approach (and miss) on their own.
import { activities } from '../behavior/activities.js'
import { beginCare } from '../behavior/maintenance.js'
import { beginRoutine } from '../behavior/routines.js'
import { species } from '../data.js'
import { Ecosystem } from '../ecology/world.js'
import { profiles } from '../ecology/traits.js'
import { resolveHunts, startChase, updateMouth } from '../ecology/encounters.js'
import { settleBehavior, strike } from '../behavior/controller.js'
import { withdraw } from '../ecology/sessile.js'

export function exercises(zone, id) {
  const p = profiles[id]
  const options = { free: '자율 행동', flee: p.anchored ? '방어 수축' : '도주' }
  if (species[id].prey?.some((other) => zone.list.includes(other))) {
    options.hunt = '사냥 시작'
    options.contact = '포획 접점에서 시작'
  }
  if (p.foods.length) options.particle = '먹이 입자 섭취'
  if (p.life.vent) options.egest = activities.egest.label
  if (p.life.rest) {
    const type = p.life.sleep ? 'sleep' : 'rest'
    options[type] = activities[type].label
  }
  if (p.life.groom) {
    const type = p.life.groom === 'rub' ? 'rub' : 'groom'
    options[type] = activities[type].label
  }
  if (p.life.molt) options.molt = activities.molt.label
  return options
}

export function partners(zone, id, task) {
  if (task === 'hunt' || task === 'contact')
    return species[id].prey.filter((other) => zone.list.includes(other))
  return ['', ...zone.list]
}

function entry(zone, id, x, y, z, yaw) {
  const row = zone.layout.find((r) => r.id === id)
  if (profiles[id].anchored) return { ...row }
  return { id, x, y, z, yaw, length: row.length ?? row.smallest + 0.28 * row.spread }
}

export function tank(zone, habitat, config) {
  const { id, other, task, x, y, z, yaw, dx, dy, dz, turn, satiety, endurance, seed } = config
  if (
    !zone.list.includes(id) ||
    !Object.hasOwn(exercises(zone, id), task) ||
    !partners(zone, id, task).includes(other)
  )
    throw new Error('이 해역에서 실행할 수 없는 조합입니다.')
  const layout = [entry(zone, id, x, y, z, yaw)]
  if (other) layout.push(entry(zone, other, x + dx, y + dy, z + dz, turn))
  const w = new Ecosystem({ ...zone, layout }, habitat, seed)
  w.lab = true
  w.field.food.length = 0
  w.field.nextPatch = w.field.nextBloom = w.field.fall = Infinity
  const [a, b] = w.animals
  a.satiety = satiety
  a.endurance = endurance
  a.life.fatigue = config.fatigue ?? a.life.fatigue
  if (task === 'egest') {
    a.life.ready = 0.32
    beginRoutine(w, a, 'egest', 1.75)
  }
  if (['sleep', 'rest', 'groom', 'rub', 'molt'].includes(task)) beginCare(w, a, task, beginRoutine, true)
  if (task === 'free') a.cooldown = 0
  if (task === 'flee') {
    if (a.anchored) withdraw(w, a, b)
    else {
      a.alarmDirection.copy(a.axis)
      a.panic = 1.52
      a.startled = w.time
      a.dodge = 1
    }
  }
  if (task === 'particle') {
    const kind = config.food
    if (!a.profile.foods.includes(kind)) throw new Error('식단에 없는 먹이입니다.')
    const p = (a.pincers?.[0].tip ?? a.arms?.[0].current[2] ?? a.mouth).clone()
    const f = w.field.add(p, kind, 'offer')
    if (kind === 'microbes') f.owner = a
    if (a.low || kind === 'film') {
      f.settled = true
      p.y = habitat.height(p.x, p.z) + 0.036
    }
    f.before.copy(p)
    a.food = f
  }
  if (task === 'hunt' || task === 'contact') {
    startChase(w, a, b)
    if (task === 'contact') {
      a.grip = ['suction', 'gulp'].includes(a.strategy) ? 0.84 : -0.36
      if (b.anchored) a.p.add(b.p.clone().sub(a.mouth))
      if (a.strategy === 'envelop') a.p.y = habitat.height(a.p.x, a.p.z) + 0.25 * a.length
      updateMouth(a)
      a.lastMouth.copy(a.mouth)
      if (!b.anchored) b.p.copy(a.mouth)
      b.lastPosition.copy(b.p)
      updateMouth(b)
      b.lastMouth.copy(b.mouth)
      strike(w, a, b, 0.6, 1.2)
      resolveHunts(w)
    }
  }
  for (const actor of w.animals) settleBehavior(w, actor)
  return w
}
