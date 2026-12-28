import { Ecosystem, STEP } from './world.js'
import { isMeal } from './meal-events.js'
import { Recording } from './recording.js'
import { Habitat } from './habitat.js'

// These are event predicates, not scripted positions or movement keyframes.
// Every entry is verified against the default ecosystem in tools/highlights.mjs.
const choices = {
  cambrian: [
    ['anomalocaris', 'capture', '마렐라를 낚아채는 부속지', null, 'marrella'],
    ['pikaia', 'school', '무리를 따라 퍼지는 경계 신호'],
    ['trilobite', 'scavenge', '사냥 뒤 가라앉은 잔해', 'capture'],
  ],
  ordovician: [
    ['aegirocassis', 'filter', '빗살에 걸린 먹이 입자'],
    ['ortho', 'capture', '곧은 껍데기를 단 두족류의 추격'],
    ['conodont', 'rejoin', '위험이 지난 뒤 무리에 합류'],
  ],
  silurian: [
    ['eurypterus', 'strike', '헤엄다리를 저어 돌진'],
    ['birkenia', 'escape', '바다전갈의 공격에서 탈출'],
    ['loganellia', 'collect', '바닥 가까이에서 먹이 수집'],
  ],
  devonian: [
    ['dunkleo', 'capture', '상어를 붙잡아 자르는 턱판'],
    ['shark', 'escape', '포식자가 먹잇감이 될 때'],
    ['conodont', 'school', '흩어지는 코노돈트 무리'],
  ],
  carboniferous: [
    ['platycrinites', 'retract', '접근을 감지하고 접히는 팔'],
    ['stethacanthus', 'capture', '작은 물고기를 뒤쫓는 상어'],
    ['platycrinites', 'filter', '팔을 펼쳐 먹이 거르기'],
  ],
  permian: [
    ['helicoprion', 'capture', '나선형 이빨과 두족류의 만남'],
    ['neospirifer', 'retract', '위험 앞에서 닫히는 패각'],
    ['janassa', 'capture', '바닥의 완족동물 떼어 내기'],
  ],
  edge: [
    ['salp', 'filter', '사슬을 이뤄 물속 입자 거르기'],
    ['copepod', 'jump', '후류를 감지한 요각류의 도약'],
    ['krill', 'school', '산갈치를 피하는 크릴 무리'],
  ],
  twilight: [
    ['tomopteris', 'spray', '다리 끝에서 흩어지는 노란 빛'],
    ['barreleye', 'jelly', '눈을 돌려 작은 해파리 삼키기'],
    ['lantern', 'escape', '바이퍼피시의 긴 추격에서 탈출', null, 'viper'],
  ],
  veil: [
    ['brotula', 'shelter', '해파리의 구완 사이로 숨기'],
    ['phantom', 'snare', '물살에 흔들리는 팔로 섭식'],
    ['pelican', 'capture', '크게 벌어지는 입과 목주머니'],
  ],
  midnight: [
    ['glass', 'ink', '추격을 끊는 먹물 구름'],
    ['angler', 'lure', '불빛 유인 가설과 샛비늘치', null, 'lantern'],
    ['crown', 'flash', '갓 가장자리를 도는 경계의 빛'],
  ],
  vents: [
    ['riftia', 'retract', '관 안으로 사라지는 붉은 아가미'],
    ['dumbo', 'capture', '해저로 내려와 새우 덮기'],
    ['isopod', 'compete', '예티게와 벌이는 잔해 경쟁', 'capture', 'kiwa'],
  ],
  fall: [
    ['kingcrab', 'ride', '바다돼지의 관족 사이에 동승'],
    ['hagfish', 'scavenge', '몸을 꼬아 고래 유해 떼기', 'whale'],
    ['osedax', 'retract', '뼈에 붙은 채 몸 움츠리기', null, 'shrimp'],
  ],
  hadal: [
    ['snailfish', 'capture', '가까운 옆새우를 빨아들이는 입'],
    ['hirondellea', 'wood', '가라앉은 나무 조각 섭취'],
    ['elpidia', 'collect', '관족으로 걸으며 침전물 수집'],
  ],
}

// Additional close-ups come from the same recording as the three
// featured behaviors. An entry may be shared directly by its event URL.
const feeding = {
  cambrian: [['wiwaxia', 'collect', '바닥을 훑으며 유기물 줍기']],
  ordovician: [['saca', 'collect', '해저에 가라앉은 먹이 찾기']],
  devonian: [['gogonasus', 'capture', '코노돈트를 기다리다 덮치는 순간']],
  twilight: [
    ['viper', 'capture', '긴 송곳니로 물고기 낚아채기'],
    ['lantern', 'graze', '샛비늘치가 플랑크톤을 삼키는 순간'],
  ],
  midnight: [
    ['angler', 'capture', '매복한 심해아귀가 입을 벌리는 순간'],
    ['shrimp', 'graze', '새우가 작은 동물플랑크톤을 찾는 순간'],
  ],
  vents: [
    ['pompeii', 'scrape', '열수 굴뚝에서 입 촉수로 세균 모으기'],
    ['isopod', 'scavenge', '바닥에 내려앉은 잔해 먹기'],
  ],
  silurian: [['birkenia', 'graze', '물속에 뜬 먹이 삼키기']],
  carboniferous: [['falcatus', 'capture', '작은 상어의 재빠른 습격']],
  edge: [['krill', 'graze', '크릴이 플랑크톤을 만날 때']],
  fall: [
    ['grenadier', 'scavenge', '고래 사체 주변의 청소동물'],
    ['seapig', 'collect', '바다돼지가 훑고 간 자리'],
  ],
}

export function highlights(zone) {
  return entries(zone, choices[zone.slug])
}

export function mealHighlights(zone) {
  return [...highlights(zone).filter(isMeal), ...entries(zone, feeding[zone.slug] || [])]
}

function entries(zone, options) {
  return options.map(([id, type, title, origin, partner]) => ({
    id,
    type,
    title,
    origin,
    partner,
    // The same event type may also occur on a sinking particle.
    settled: type === 'collect' || type === 'wood' || type === 'scavenge',
    hash: '#zone=' + zone.slug + '&encounter=' + id + '&event=' + type,
  }))
}

export function matchingEvent(track, item) {
  if (!item.type) {
    const encounters = track.world.events
      .filter((e) => (e.a?.id === item.id || e.b?.id === item.id) && track.available(e))
      .reverse()
    return (
      encounters.find((e) => e.type === 'capture' && e.a.id === item.id) ||
      encounters.find((e) => e.type === 'escape' && e.b.id === item.id) ||
      encounters.find((e) => e.type === 'chase')
    )
  }
  const events = track.world.events
    .filter(
      (e) =>
        e.a?.id === item.id &&
        e.type === item.type &&
        (!item.settled || e.settled) &&
        (!item.partner || e.b?.id === item.partner) &&
        track.available(e) &&
        (!item.origin || (item.origin === 'capture' ? !!e.pursuit : e.origin === item.origin))
    )
    .reverse()
  // Leave room for approach and follow-through when a behavior repeats.
  return events.find((e) => e.time > 4.8 && e.time < track.latest - 2.45) || events.at(-1)
}

// Reproducible starting seeds chosen for the guide. They produce all of a
// zone's featured events through the same contact solver. Nothing about
// the timing, tracks or results is prescribed.
export function referenceSeed(zone) {
  return (
    {
      cambrian: 83169,
      ordovician: 81213,
      silurian: 80497,
      devonian: 223768,
      permian: 86576,
      edge: 86680,
      twilight: 83893,
      veil: 78132,
      midnight: 81731,
      vents: 103774,
    }[zone.slug] ?? 77813 + zone.index
  )
}
// One independent reference run per visited zone, created only on demand.
// Reuse fixed terrain and rendering handles. Time, wakes, prey, seed,
// animal state, resource pools, event log and recording remain separate.
export async function referenceRun(live, yieldFrame) {
  const zone = live.world.zone
  const world = new Ecosystem(zone, new Habitat(zone, live.world.habitat), referenceSeed(zone))
  const track = new Recording(world)
  const duration = { midnight: 33, veil: 30, twilight: 34, devonian: 33, permian: 31 }[zone.slug] ?? 30
  const steps = Math.round(duration / STEP)
  let start = performance.now()
  for (let step = 0; step < steps; ++step) {
    world.tick()
    track.write()
    if (yieldFrame && step % 8 === 0 && performance.now() - start >= 8) {
      if (!(await yieldFrame(step / steps))) return null
      start = performance.now()
    }
  }
  return track
}
