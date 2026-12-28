import { activities, activityDescriptors } from '../behavior/activities.js'
import { species } from '../data.js'
import { resources, tactics } from '../ecology/traits.js'
export function elapsed(time) {
  const secs = Math.max(0, Math.floor(time))
  return String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0')
}
export const name = (a) => species[a.id].name
function hasFinalConsonant(text) {
  return (text.charCodeAt(text.length - 1) - 0xac00) % 28 !== 0
}
export function actionTarget(a) {
  const target = a.mode === '추적 중' ? a.hunting : a.mode === '도피 중' ? a.danger : null
  return target && target.respawn <= 0 ? target : null
}
export function liveAction(a) {
  const target = actionTarget(a)
  if (target) {
    const text = name(target)
    if (a.mode === '도피 중') return text + '에게서 도피 중'
    return text + (hasFinalConsonant(text) ? '을' : '를') + ' 추적 중'
  }
  if (a.mode === '무리 경계') return '주변의 위험 신호에 반응'
  if (a.mode === '먹이 경쟁') return '같은 먹이를 두고 경쟁 중'
  return a.mode
}
function subject(a) {
  const text = name(a)
  return text + (hasFinalConsonant(text) ? '이' : '가')
}
export const descriptors = {
  ...activityDescriptors,
  slip: ['놓침', 'safe', 4],
  jelly: ['해파리 섭식', 'forage', 4],
  scrape: ['생물막 섭식', 'forage', 3],
  scent: ['잔해 냄새 추적', 'forage', 2],
  startle: ['물결 반응', 'safe', 2],
  joinFeed: ['먹이터 합류', 'forage', 2],
  rediscover: ['먹이터 재탐색', 'forage', 2],
  glean: ['떠오른 먹이 섭취', 'forage', 3],
  capture: ['포획', 'hunter', 6],
  escape: ['탈출', 'safe', 5],
  retract: ['방어 수축', 'safe', 4],
  snare: ['구완 섭식', 'forage', 4],
  wood: ['목질 섭식', 'forage', 4],
  ride: ['동승', 'safe', 4],
  shelter: ['해파리 은신', 'safe', 4],
  ink: ['먹물 분사', 'safe', 5],
  spray: ['발광 물질 분비', 'safe', 5],
  flash: ['경계 발광', 'safe', 5],
  display: ['위협 반응', 'safe', 4],
  lure: ['불빛 접근 가설', 'hunter', 5],
  school: ['위험 전파', 'safe', 4],
  rejoin: ['무리 재합류', 'safe', 3],
  chase: ['추적', 'hunter', 4],
  miss: ['빗나감', 'hunter', 3],
  strike: ['돌진', 'hunter', 3],
  compete: ['먹이 경쟁', 'forage', 3],
  scavenge: ['잔해 섭취', 'forage', 4],
  collect: ['유기물 섭취', 'forage', 2],
  filter: ['여과 섭식', 'forage', 3],
  graze: ['플랑크톤 섭취', 'forage', 1],
  jump: ['물살 감지', 'safe', 3],
  evade: ['회피', 'safe', 1],
  arrive: ['새 개체 유입', 'safe', 2],
}
export const escapeCauses = {
  ascent: '새우가 해저에서 멀어져 팔 사이 막으로 덮을 수 있는 높이를 벗어났습니다.',
  wave: '갑작스러운 물결에 포식자가 추격을 멈췄습니다.',
  ride: '어린 왕게가 바다돼지 아래에 숨어 포식자가 추적을 멈췄습니다.',
  ink: '먹물 구름이 시야를 가려 포식자가 먹잇감을 놓쳤습니다.',
  shelter: '먹잇감이 해파리의 구완 사이로 숨어 포식자가 추격을 멈췄습니다.',
  cover: '바위에 시야가 가려져 포식자가 먹잇감을 놓쳤습니다.',
  tired: '포식자가 지쳐 추격을 멈췄습니다.',
  timeout: '추격이 길어지자 포식자가 사냥을 포기했습니다.',
  distance: '두 개체 사이의 거리가 벌어져 추격이 끝났습니다.',
  miss: '연속 돌진을 피한 먹잇감이 빠져나갔습니다.',
  flash: '경계 발광에 놀란 포식자가 추격을 멈췄습니다.',
  threat: '사냥하던 개체도 위협을 느껴 도망쳤습니다.',
}
const eventExplanations = {
  jelly:
    '통안어가 위를 보다가 먹이에 접근하면서 눈을 앞으로 돌립니다. 이 장면의 해파리 모양과 크기는 추정입니다.',
  scrape:
    '바닥에 붙은 생물막을 입으로 긁어 냅니다. 먹은 자리는 햇빛이 충분한 동안 천천히 회복됩니다. 이 먹이와 동작은 추정입니다.',
  scent:
    '물살에 실려 온 냄새를 감지했습니다. 농도 차이와 물살을 따라가다가 냄새가 끊기면 잠시 좌우로 탐색합니다.',
  startle: '관찰 지점에서 퍼진 물결을 감지해 잠시 흩어집니다. 거리와 개체의 민감도에 따라 반응이 달라집니다.',
  joinFeed: '먹이를 먹는 이웃을 발견하고 그 자리로 다가갑니다. 남은 먹이가 없으면 다시 흩어집니다.',
  rediscover: '직전에 먹은 곳과 물살을 기억하고 주변을 선회하다가 다른 먹이를 찾았습니다.',
  glean: '다른 생물이 바닥을 스치며 띄운 유기물 조각을 먹었습니다.',
  wood: '가라앉은 나무에서 떨어진 조각을 먹습니다. 해구옆새우는 소화관에서 식물의 섬유질을 분해할 수 있습니다.',
  ride: '어린 왕게가 긴 관족 사이로 들어가 바다돼지의 몸 아래에 매달렸습니다. 이 모형에서 왕게는 동승 중에 포식자의 눈을 피할 수 있습니다.',
  shelter:
    '브로툴라가 대왕유령해파리의 네 구완 사이로 들어갑니다. 이 모형에서는 이곳에 머무는 동안 포식자가 가까이 와야 발견할 수 있습니다.',
  snare: '넓은 구완에 작은 먹이가 닿았습니다. 입 주위를 둘러싼 네 팔은 움직이는 물을 따라 흔들립니다.',
  ink: '위협을 감지해 먹물을 뿜었습니다. 먹물은 주변 물살을 따라 흩어지며 잠시 시야를 가립니다.',
  capture: '입이나 포획 기관이 먹잇감에 닿았습니다. 흩어진 잔해는 다른 생물의 먹이가 됩니다.',
  retract:
    '주변의 움직임을 감지해 노출된 부분을 오므립니다. 자극이 사라지면 서서히 원래 모습으로 돌아갑니다.',
  spray:
    '큰 동물이 다가오자 다리 끝에서 노란 빛을 내는 점액을 분비합니다. 물살에 흩어지면서 빛이 희미해집니다.',
  flash: '큰 동물이 가까워지자 갓의 가장자리를 따라 푸른빛이 번집니다.',
  rejoin: '위험이 멀어지자 흩어졌던 개체가 주변 동료에게 접근해 함께 헤엄칩니다.',
  school: '위험을 먼저 감지한 개체를 따라 이웃이 잠시 뒤 방향을 틉니다.',
  lure: '빛을 따라 먹잇감이 접근한다고 가정한 장면입니다.',
  chase: '포식자가 먹잇감의 다음 위치를 예상해 거리를 좁힙니다.',
  strike: '순간적인 가속으로 거리를 좁힙니다. 공격을 반복하면 지구력이 줄어듭니다.',
  jump: '더듬이 양쪽에서 느껴지는 후류가 다릅니다. 가슴다리로 물을 밀며 자극이 작은 쪽으로 뛰어 피합니다.',
  evade: '포식자의 접근을 감지해 방향을 급히 바꿉니다.',
  compete: '같은 먹이를 먼저 차지한 개체는 먹이를 삼키고 다른 개체는 물러섭니다.',
  scavenge: '가라앉는 먹이 조각을 찾아 섭취합니다.',
  collect: '물속을 떠다니거나 바닥에 쌓인 유기물을 모아 먹습니다.',
  filter: '여과 기관으로 물속에 떠 있는 먹이 입자를 걸러 냅니다.',
  graze: '물살을 따라 흩어지는 플랑크톤을 먹습니다.',
  arrive:
    '새 개체가 관찰 구역에 들어오거나 비어 있는 해저에 정착합니다. 실제보다 짧은 시간에 개체가 보충됩니다.',
}
// Explain the actual mechanism used for this interaction. The event
// sequence and a recorded cause of escape take precedence over the profile.
const strategyNotes = {
  capture: ['upward', 'suction', 'envelop', 'crush', 'gulp', 'row', 'stilts', 'probe'],
  strike: ['row', 'crush', 'stilts'],
  filter: ['chain', 'fan', 'filter', 'valve'],
  collect: ['deposit', 'pincer', 'collector', 'browse'],
  retract: ['root', 'plume', 'fan', 'valve', 'chimney'],
  scavenge: ['knot', 'pincer'],
}
export function explanation(e) {
  if (activities[e.type]) return activities[e.type].note
  if (e.origin === 'pellet') return '앞서 가라앉은 배설물에서 다른 생물이 유기물을 얻었습니다.'
  if (e.origin === 'strike') return '근처에서 사냥이 일으킨 물살에 작은 생물이 방향을 바꿉니다.'
  if (e.origin === 'mucus')
    return '팔 끝에서 빛나는 점액이 흩어집니다. 관찰된 두 가지 반응 중 더 강한 자극이 필요한 동작입니다. 여기서는 가까운 물결로 접촉을 대신합니다.'
  if (e.origin === 'armTips') return '여덟 팔 끝의 발광 기관이 빛납니다. 물결을 접촉 자극으로 간주했습니다.'
  if (e.type === 'flash' && species[e.a.id].senses?.evasionFlash)
    return '포식자가 돌진할 때 몸의 발광기가 순간적으로 밝아집니다. 도피할 때 보일 수 있는 빛의 변화를 가상으로 연출했습니다.'
  if (e.type === 'flash' && !e.b) return '주변의 물결에 반응해 갓 가장자리로 빛의 고리가 퍼집니다.'
  if (e.type === 'scrape' && e.a.strategy === 'chimney')
    return '입 촉수를 펼쳐 관 주변의 미생물막에서 세균을 모읍니다.'
  if (e.type === 'compete' && e.a.id === 'isopod' && e.b?.id === 'kiwa')
    return '서식지가 다른 대왕등각류와 예티게를 함께 둔 가상 장면입니다. 같은 먹이 조각을 먼저 집은 개체만 먹습니다.'
  if (e.type === 'miss')
    return {
      end: '거리를 좁히지 못해 추격을 멈춥니다.',
      wait: '먹잇감이 다시 가까이 올 때까지 몸을 낮추고 기다립니다.',
      arc: '먹잇감을 지나쳐 크게 돌아서 다시 접근합니다.',
      lead: '먹잇감이 도망갈 쪽으로 앞질러 갑니다.',
      brake: '속도를 늦추고 먹잇감 쪽으로 다시 방향을 맞춥니다.',
    }[e.kind]
  if (e.type === 'slip' && e.kind === 'kick') return '가장자리에 걸린 먹잇감이 몸을 틀어 빠져나갔습니다.'
  if (e.type === 'slip') return '앞부속지 사이로 삼엽충이 빠져나갑니다. 껍데기는 온전하게 남습니다.'
  if (e.type === 'jump' && e.origin === 'bow')
    return '다가오는 생물의 머리 앞에서 물의 흐름이 변했습니다. 더듬이로 변화를 감지한 요각류가 반대쪽으로 도약합니다.'
  if (e.type === 'display')
    return e.a.id === 'angler'
      ? e.origin === 'extend'
        ? '가까운 물결을 위협 신호로 받아들여 입을 벌리고 유인돌기를 펼칩니다.'
        : '유인돌기는 접은 채 입을 크게 벌립니다. 물결을 위협 신호로 가정했습니다.'
      : '물결을 감지해 목주머니에 물을 채우고 몸을 부풀립니다.'
  if (e.type === 'capture') {
    if (e.a.id === 'dumbo') return '팔 사이의 막으로 새우를 덮습니다. 이 사냥 장면은 추정입니다.'
    if (e.a.id === 'angler')
      return '턱을 내밀어 입 가까이 온 먹이를 빨아들입니다. 먹이가 불빛을 따라온다는 설정은 가설입니다.'
    if (e.a.id === 'barreleye')
      return '해파리류 외에도 작은 갑각류를 먹는다고 가정한 포획 장면입니다. 실제 식단은 아직 충분히 알려지지 않았습니다.'
    if (e.a.id === 'anomalocaris')
      return e.b.id === 'trilobite'
        ? '이 실험에서만 껍데기가 세 번에 걸쳐 깨집니다. 일반 해역에서는 삼엽충을 사냥하지 않습니다.'
        : '두 앞부속지로 먹이를 붙잡고 머리 아래의 입판까지 끌어옵니다. 먹이의 종류와 입판의 수축 동작은 추정입니다.'
    if (e.a.id === 'dunkleo')
      return '머리 갑옷이 들리며 입이 벌어지고, 턱판이 맞물려 먹이를 자릅니다. 이 사냥 장면은 추정입니다.'
    if (e.a.id === 'helicoprion')
      return '아래턱의 나선 치열로 부드러운 조직을 당기고 자르는 동작을 재현했습니다.'
    if (e.a.id === 'janassa') return '해저에 붙은 완족동물을 물어 떼어 내는 상황을 가정했습니다.'
  }
  if (e.reason && escapeCauses[e.reason]) return escapeCauses[e.reason]
  if (strategyNotes[e.type]?.includes(e.a.strategy)) return tactics[e.a.strategy]
  if (e.type === 'scavenge' && e.origin === 'whale')
    return '고래 유해에서 떨어져 나온 먹이 조각을 삼켰습니다. 남은 연조직이 줄면 먹이를 구하기 어려워집니다.'
  return eventExplanations[e.type] || ''
}
export function describe(e) {
  const a = name(e.a),
    b = e.b ? name(e.b) : ''
  if (activities[e.type]) return a + ' · ' + activities[e.type].label
  switch (e.type) {
    case 'scent':
      return a + ' · 잔해 냄새 추적'
    case 'miss':
      return a + ' · ' + b + ' 사냥 빗나감'
    case 'slip':
      if (e.kind === 'kick') return a + ' · ' + b + ' 놓침'
      return '아노말로카리스 · 삼엽충 놓치기'
    case 'startle':
      return a + ' · 물결에 반응'
    case 'joinFeed':
      return a + ' · 먹이를 발견한 이웃에게 접근'
    case 'rediscover':
      return a + ' · 먹던 자리에서 다시 섭식'
    case 'glean':
      return a + ' · 떠오른 유기물 섭취'
    case 'capture':
      return a + ' → ' + b + ' 포획'
    case 'escape':
      return a + ' · ' + b + '에게서 탈출'
    case 'retract':
      return a + ' · 방어 수축'
    case 'snare':
      return a + ' · 구완으로 먹이 모으기'
    case 'ride':
      return a + ' · ' + b + ' 아래로 동승'
    case 'shelter':
      return a + ' · 해파리 구완 사이로 진입'
    case 'ink':
      return a + ' · 먹물 분사'
    case 'spray':
      return a + (e.origin === 'mucus' ? ' · 푸른 발광 점액 분비' : ' · 노란 발광 물질 분비')
    case 'flash':
      return a + (e.origin === 'armTips' ? ' · 팔 끝 발광' : ' · 경계 발광')
    case 'rejoin':
      return a + ' · 무리 재합류'
    case 'school':
      return a + ' 무리 · 위험 신호 전파'
    case 'display':
      return (
        a +
        (e.a.id === 'angler'
          ? e.origin === 'extend'
            ? ' · 유인돌기 펼치기'
            : ' · 입 벌리기'
          : ' · 목주머니 부풀리기')
      )
    case 'lure':
      return a + ' → ' + b + ' 유인 가설'
    case 'chase':
      return a + ' → ' + b + ' 추적'
    case 'strike':
      return a + ' → ' + b + (e.a.strategy === 'crush' ? ' 깨물기' : ' 돌진')
    case 'jump':
      return a + ' · 물살 감지와 도약'
    case 'evade':
      return a + ' · 포식자 회피'
    case 'compete':
      return a === b ? a + ' 두 개체의 먹이 경쟁' : a + ' · ' + b + ' 먹이 경쟁'
    case 'scavenge':
      return a + (e.origin === 'whale' ? ' · 고래 유해 섭취' : ' · 먹이 잔해 섭취')
    case 'filter':
      return a + ' · 여과 섭식'
    case 'arrive':
      return a + (e.a.anchored ? ' · 새 개체 정착' : ' · 새 개체 유입')
    default:
      return a + ' · ' + resources[e.kind].name + ' 섭취'
  }
}
function previousCapture(e, events) {
  if (e.type === 'scavenge' && e.pursuit)
    return events.find((x) => x.pursuit === e.pursuit && x.type === 'capture' && x.time <= e.time)
}
export function outcome(e, events) {
  if (e.type === 'escape') return escapeCauses[e.reason]
  const source = previousCapture(e, events)
  if (source)
    return (
      subject(source.a) +
      ' 사냥에 성공한 뒤 ' +
      (e.time - source.time).toFixed(1) +
      '초 만에 ' +
      subject(e.a) +
      ' 잔해를 먹었습니다.'
    )
}
const escapeSummary = {
  ascent: '해저를 벗어나 포획을 피했습니다.',
  wave: '물결에 추격이 멈췄습니다.',
  ride: '바다돼지 아래로 숨었습니다.',
  ink: '먹물이 시야를 가렸습니다.',
  shelter: '해파리의 팔 사이에 숨었습니다.',
  cover: '바위가 시야를 가렸습니다.',
  tired: '포식자가 지쳤습니다.',
  timeout: '긴 추격 끝에 포식자가 포기했습니다.',
  distance: '두 개체의 거리가 벌어졌습니다.',
  miss: '연속 돌진을 피했습니다.',
  flash: '경계 발광에 포식자가 놀랐습니다.',
  threat: '포식자도 위협을 느꼈습니다.',
}
const reasons = {
  compete: '먼저 도착한 개체가 먹었습니다.',
  rejoin: '주변의 위험이 멀어졌습니다.',
  school: '이웃이 위험을 감지했습니다.',
  ink: '먹물로 포식자의 시야를 가립니다.',
  shelter: '해파리의 팔 사이에 숨었습니다.',
  jump: '더듬이로 물살의 변화를 감지했습니다.',
  ride: '바다돼지 아래에 매달려 이동합니다.',
}
export function eventContext(e, events) {
  if (e.type === 'escape') return escapeSummary[e.reason]
  const source = previousCapture(e, events)
  if (source) return '포획 후 ' + (e.time - source.time).toFixed(1) + '초 만에 잔해를 먹었습니다.'
  return reasons[e.type]
}
export function ago(now, time) {
  const seconds = Math.floor(now - time)
  return seconds < 1 ? '방금' : seconds + '초 전'
}
export function shortLine(e) {
  if (!e.b) return name(e.a)
  if (e.type === 'compete') return name(e.a) + (e.a.id === e.b.id ? ' 두 개체' : ' · ' + name(e.b))
  if (e.type === 'school' || e.type === 'rejoin' || (e.type === 'joinFeed' && e.a.id === e.b.id))
    return name(e.a) + ' 무리'
  if (e.type === 'escape' || e.type === 'evade') return name(e.a) + ' ← ' + name(e.b)
  return name(e.a) + ' → ' + name(e.b)
}
