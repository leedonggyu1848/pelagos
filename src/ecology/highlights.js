import { Ecosystem, STEP } from './world.js'
import { Recording } from './recording.js'
import { Habitat } from './habitat.js'

// These are event predicates, not scripted positions or movement keyframes.
// Every entry is verified against the default ecosystem in tools/highlights.mjs.
const choices = {
  cambrian: [
    ['anomalocaris', 'capture', '마렐라를 낚아채는 부속지'],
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
    ['dunkleo', 'capture', '판피어의 턱에 걸린 암모노이드'],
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
    ['janassa', 'capture', '해저에서 완족동물 깨물기'],
  ],
  edge: [
    ['salp', 'filter', '사슬을 이뤄 물속 입자 거르기'],
    ['copepod', 'jump', '후류를 감지한 요각류의 도약'],
    ['krill', 'school', '산갈치를 피하는 크릴 무리'],
  ],
  twilight: [
    ['tomopteris', 'spray', '다리 끝에서 흩어지는 노란 빛'],
    ['barreleye', 'capture', '위를 보던 눈과 작은 먹잇감'],
    ['shrimp', 'escape', '바이퍼피시의 긴 추격에서 탈출'],
  ],
  veil: [
    ['brotula', 'shelter', '해파리의 구완 사이로 숨기'],
    ['phantom', 'snare', '물살에 흔들리는 팔로 섭식'],
    ['pelican', 'capture', '크게 벌어지는 입과 목주머니'],
  ],
  midnight: [
    ['glass', 'ink', '추격을 끊는 먹물 구름'],
    ['angler', 'lure', '불빛에 이끌린 샛비늘치'],
    ['crown', 'flash', '갓 가장자리를 도는 경계의 빛'],
  ],
  vents: [
    ['riftia', 'retract', '관 안으로 사라지는 붉은 아가미'],
    ['dumbo', 'capture', '귀 모양 지느러미와 새우 사냥'],
    ['isopod', 'compete', '예티게와 벌이는 잔해 경쟁', 'capture'],
  ],
  fall: [
    ['kingcrab', 'ride', '바다돼지의 관족 사이에 동승'],
    ['hagfish', 'scavenge', '몸을 꼬아 고래 유해 떼기', 'whale'],
    ['osedax', 'retract', '뼈에 붙은 채 몸 움츠리기'],
  ],
  hadal: [
    ['snailfish', 'capture', '가까운 옆새우를 빨아들이는 입'],
    ['hirondellea', 'wood', '가라앉은 나무 조각 섭취'],
    ['elpidia', 'collect', '관족으로 걸으며 침전물 수집'],
  ],
}

export function highlights(zone) {
  return choices[zone.slug].map(([id, type, title, origin]) => ({
    id,
    type,
    title,
    origin,
    hash: '#zone=' + zone.slug + '&encounter=' + id + '&event=' + type,
  }))
}

export function matchingEvent(track, item) {
  const events = track.world.events
    .filter(
      (e) =>
        e.a?.id === item.id &&
        e.type === item.type &&
        track.available(e) &&
        (!item.origin || (item.origin === 'capture' ? !!e.pursuit : e.origin === item.origin))
    )
    .reverse()
  // Leave room for approach and follow-through when a behavior repeats.
  return events.find((e) => e.time > 4.8 && e.time < track.latest - 2.45) || events.at(-1)
}

// One independent default run per visited zone, created only on demand.
// Reuse fixed terrain and rendering handles. Time, wakes, prey, seed,
// animal state, resource pools, event log and recording remain separate.
export async function referenceRun(live, yieldFrame) {
  const zone = live.world.zone
  const world = new Ecosystem(zone, new Habitat(zone, live.world.habitat))
  const track = new Recording(world)
  for (const actor of track.objects) {
    const model = live.objects[actor.slot]
    for (const key of ['mesh', 'scale', 'beatOffset', 'lamp', 'halo', 'threadMesh']) actor[key] = model[key]
  }
  const duration = zone.slug === 'edge' ? 46 : zone.slug === 'veil' ? 36 : 30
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
