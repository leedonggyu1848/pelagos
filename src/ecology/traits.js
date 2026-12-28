import { repertoire } from '../behavior/repertoire.js'
import { feedingProfile } from '../feeding/profile.js'
import { species } from '../data.js'
// Nutrition is satiety per representative particle, not per unit mass.
// A floc of marine snow represents a larger aggregate than a plankter.
export const resources = {
  phyto: { name: '미세조류', sink: 0.042, life: 36, nutrition: 0.105, radius: 0.019 },
  plankton: { name: '동물플랑크톤', sink: 0.042, life: 36, nutrition: 0.14, radius: 0.023 },
  snow: { name: '유기물', sink: 0.155, life: 53, nutrition: 0.17, radius: 0.032 },
  jelly: { name: '해파리류', sink: 0.022, life: 42, nutrition: 0.275, radius: 0.084 },
  microbes: { name: '관 주변 미생물막', sink: 0, life: 47, nutrition: 0.097, radius: 0.034 },
  film: { name: '바닥 생물막', sink: 0, life: 75, nutrition: 0.159, radius: 0.031 },
  wood: { name: '나무 부스러기', sink: 0.113, life: 62, nutrition: 0.097, radius: 0.043 },
  remains: { name: '먹이 잔해', sink: 0.41, life: 68, nutrition: 0.29, radius: 0.082 },
}
export const tactics = {
  suction:
    '가슴지느러미로 제자리를 지키다가 옆새우가 가까워지면 입을 벌립니다. 앞으로 짧게 달려들며 입 바로 앞의 물과 먹이를 함께 빨아들입니다.',
  stilts:
    '바닥을 짚은 채 물살을 향해 몸을 돌립니다. 가까이 지나가는 갑각류를 감지하면 긴 지느러미를 뒤로 접고 짧게 돌진합니다.',
  ride: '가까운 바다돼지를 따라잡아 배 아래에 매달립니다. 배가 고프면 내려와 가라앉은 먹이를 찾습니다.',
  deposit:
    '입 주변 촉수를 진흙에 뻗어 가라앉은 유기물을 집습니다. 관족이 바닥을 밀면 미세한 침전물이 다시 물에 떠오릅니다.',
  knot: '사체에서 떨어지는 먹이 조각을 찾아갑니다. 살점을 물면 꼬리부터 고리를 만들고 매듭을 머리 쪽으로 밀어 먹이를 당깁니다.',
  root: '뿌리가 파고든 뼈에서 영양분을 얻습니다. 주변에 진동이 일면 수염을 오므리고 자극이 잦아들면 다시 펼칩니다.',
  chimney:
    '관 안에서 앞뒤로 오가며 차가운 물을 끌어들입니다. 입 주변의 촉수를 뻗어 세균을 거두고, 큰 동물이 다가오면 다시 관 속으로 들어갑니다.',
  seep: '발바닥의 근육을 물결처럼 움직여 이동합니다. 열수와 바닷물이 알맞게 섞이는 곳을 찾아 머물며 공생 세균에 필요한 물질을 흡수합니다.',
  pincer:
    '해저에 가라앉은 유기물과 먹이 조각을 찾아 더듬습니다. 두 집게 중 하나에 먹이가 닿으면 손가락을 오므려 들어 올립니다.',
  plume:
    '아가미를 펼치면 열수와 찬 바닷물이 섞이는 곳에서 공생 세균에 필요한 물질을 흡수합니다. 자극을 받으면 보호관으로 숨어 공급이 줄어듭니다.',
  escort:
    '해파리 갓 위를 따라가고 주변의 플랑크톤을 찾습니다. 큰 물고기가 다가오면 구완 사이로 접근해 몸을 숨깁니다.',
  veil: '갓을 수축하면서 물을 밀어냅니다. 네 장의 리본처럼 긴 구완은 물살에 휘어지며 닿은 플랑크톤을 붙잡습니다.',
  ink: '두 긴 촉수로 작은 새우를 붙잡습니다. 큰 포식자가 추격하면 먹물을 뿜고, 눈앞에서 다가오는 포식자에게는 분사 추진으로 급후퇴합니다.',
  gulp: '갑각류와 작은 물고기를 향해 입을 크게 벌립니다. 턱을 다물고 물을 내보내면서 늘어났던 목주머니가 천천히 줄어듭니다.',
  paddle:
    '몸을 좌우로 물결치며 쌍을 이룬 다리로 물을 젓습니다. 큰 동물이 다가오면 노란 발광 물질을 내뿜고 헤엄쳐 멀어집니다.',
  upward:
    '머리 위의 해파리류와 작은 먹이가 빛을 가리면 다가갑니다. 거리가 가까워지면 두 눈을 앞으로 돌려 입과 먹잇감의 위치를 맞춥니다.',
  chain:
    '서로 다른 박자로 수축하는 아홉 개체가 번갈아 물을 빨아들입니다. 물을 내뿜을 때 생긴 힘이 모여 군체가 앞으로 나아갑니다.',
  skip: '두 더듬이에서 느껴지는 물살의 차이가 크면 다리를 재빨리 저어 멀어집니다.',
  hover:
    '긴 등지느러미를 물결처럼 움직입니다. 천천히 몸을 세워 위쪽의 작은 갑각류를 찾고, 짧게 가속해 들이마십니다.',
  pursuit: '사냥감을 발견하면 진행 방향을 예측해 접근하고 짧게 가속합니다.',
  row: '넓은 뒷다리로 물을 저어 가까워진 다음 앞다리를 모아 먹잇감을 붙잡습니다.',
  probe: '바닥 가까이로 접근해 긴 앞쪽 기관으로 작은 먹잇감을 붙잡습니다.',
  jet: '천천히 방향을 맞춘 뒤 분사 추진으로 짧게 거리를 좁힙니다.',
  ambush: '움직임을 줄이고 근처를 지나가는 먹잇감에 빠르게 돌진합니다.',
  lure: '등에 유인돌기를 접고 떠 있습니다. 턱을 내밀어 가까운 먹이를 빨아들입니다. 불빛을 향한 먹이의 접근은 가설입니다.',
  envelop: '해저 근처의 작은 갑각류 위로 접근해 팔을 펼쳐 감쌉니다.',
  school: '주변 동료의 방향과 속도에 맞춰 헤엄치며 위험 신호가 퍼지면 무리가 흩어집니다.',
  browse: '가슴지느러미를 저으며 해저에 내려앉은 먹이를 찾아, 부리 모양의 이로 조금씩 뜯습니다.',
  bottom: '바닥의 높낮이를 따라 다니다가 근처에 내려앉은 유기물을 찾습니다.',
  forage: '먹이 냄새나 움직임을 따라가고 위협이 가까워지면 방향을 바꿉니다.',
  jetForage: '먹이를 찾아 천천히 이동하며 포식자가 다가오면 가속해 거리를 벌립니다.',
  drifter: '물살에 몸을 맡기고 가까이 흘러온 작은 먹이를 붙잡습니다.',
  fan: '자루를 바닥에 붙이고 물살에 팔을 펼칩니다. 큰 동물이 스쳐 가면 팔을 접었다가 천천히 다시 펼칩니다.',
  crush:
    '해저를 헤엄치며 완족동물의 껍데기를 찾습니다. 넓은 이로 붙어 있는 먹이를 떼어 내고 큰 껍데기는 한 번 더 누릅니다.',
  valve: '껍데기 틈으로 물을 받아들여 입자를 거릅니다. 진동이 가까워지면 덮개를 닫고 여과를 멈춥니다.',
  filter: '물속에 떠 있는 먹이 입자가 모인 곳을 찾아 헤엄치며 여과 기관을 지나는 먹이를 거릅니다.',
  collector: '천천히 떠다니며 가라앉는 유기물 입자를 긴 실 모양의 기관으로 모읍니다.',
}
// Radius, reach and offset are fractions of body length. Bottom dwellers
// also have a clearance to the tips of the legs or ventral plates.
// The motion parameters represent strategies, not measured speeds.
export const profiles = Object.fromEntries(
  Object.values(species).map((record) => {
    const { id, motion, strategy, foods, sieve, anchored } = record
    return [
      id,
      {
        ...motion,
        feeding: feedingProfile(record),
        life: repertoire(record),
        shellTrial: !!record.shellTrial,
        senses: { sight: { ambush: 3.14, probe: 2.62, envelop: 3.93 }[strategy] ?? 4.53, ...record.senses },
        locomotion: {
          roll: { probe: 0.21, paddle: 0.477, veil: 0.487 }[strategy] ?? 0,
          ...record.locomotion,
        },
        strategy,
        foods,
        sieve,
        anchored: !!anchored,
        symbiosis: strategy === 'root' || strategy === 'plume' || strategy === 'seep',
        low:
          strategy === 'ride' ||
          strategy === 'deposit' ||
          strategy === 'seep' ||
          strategy === 'pincer' ||
          strategy === 'bottom' ||
          strategy === 'crush',
        school: strategy === 'school',
        passive: strategy === 'drifter' || strategy === 'chain' || strategy === 'veil',
      },
    ]
  })
)
