// Tuning values are expressed in the simulation's relative distance/time units.
// They encode contrasting strategies, not measured species-specific speeds.
const traits = {
  //                cruise, sprint, yaw rate, body radius, mouth reach, mouth height, preferred layer, strategy
  anomalocaris: [0.42, 2.76, 1.43, 0.108, 0.365, -0.13, -0.12, 'pursuit'],
  opabinia: [0.39, 1.75, 2.15, 0.086, 0.547, -0.062, -1.32, 'probe'],
  pikaia: [0.66, 2.64, 4.4, 0.061, 0.38, 0, 0.37, 'school'],
  trilobite: [0.158, 0.43, 1.67, 0.155, 0.315, -0.06, -3, 'bottom'],
  marrella: [0.33, 1.9, 3.4, 0.105, 0.25, -0.07, -1.73, 'forage'],
  ortho: [0.38, 2.58, 1.04, 0.105, 0.347, -0.03, -0.15, 'jet'],
  saca: [0.43, 1.25, 2.57, 0.115, 0.396, -0.05, -1.81, 'forage'],
  conodont: [0.69, 2.8, 4.76, 0.049, 0.38, 0, 0.43, 'school'],
  dunkleo: [0.47, 2.93, 1.17, 0.171, 0.382, -0.025, -0.28, 'pursuit'],
  shark: [0.71, 2.91, 2.48, 0.106, 0.376, -0.04, 0.14, 'pursuit'],
  bothrio: [0.24, 0.91, 1.94, 0.106, 0.369, -0.037, -3, 'bottom'],
  ammonite: [0.32, 1.47, 1.31, 0.289, 0.38, -0.052, -0.4, 'jetForage'],
  viper: [0.39, 3.61, 1.86, 0.091, 0.408, -0.013, 0.1, 'ambush'],
  comb: [0.158, 0.42, 0.84, 0.405, 0.02, -0.46, 0.03, 'drifter'],
  lantern: [0.69, 2.97, 4.7, 0.094, 0.399, 0, 0.4, 'school'],
  angler: [0.14, 3.07, 1.37, 0.19, 0.322, -0.029, -0.12, 'lure'],
  shrimp: [0.41, 2.87, 5.12, 0.086, 0.25, -0.03, -0.6, 'forage'],
  crown: [0.118, 0.31, 0.84, 0.34, 0.0, -0.43, -0.35, 'drifter'],
  vampire: [0.29, 1.05, 1.6, 0.227, 0.39, -0.15, -0.61, 'collector'],
  dumbo: [0.29, 1.56, 1.94, 0.258, 0.095, -0.146, -0.69, 'envelop'],
  isopod: [0.18, 0.48, 1.65, 0.193, 0.29, -0.08, -3, 'bottom'],
}
// Clearance to the tips of the legs or the ventral plates. A wide hard
// shell has a much larger avoidance radius than its height above the bed.
export const bedClearance = { trilobite: 0.081, bothrio: 0.114, isopod: 0.184 }
export const diets = {
  plankton: ['pikaia', 'conodont', 'lantern', 'comb', 'crown', 'ammonite', 'shrimp'],
  snow: ['marrella', 'shrimp', 'vampire', 'saca', 'trilobite', 'isopod', 'bothrio'],
  remains: ['marrella', 'shrimp', 'isopod', 'trilobite', 'bothrio', 'saca'],
}
export const resources = {
  plankton: { name: '플랑크톤', sink: 0.042, life: 36, nutrition: 0.14, radius: 0.023 },
  snow: { name: '유기물', sink: 0.155, life: 53, nutrition: 0.17, radius: 0.032 },
  remains: { name: '먹이 잔해', sink: 0.41, life: 68, nutrition: 0.29, radius: 0.082 },
}
export const tactics = {
  pursuit: '사냥감을 발견하면 진행 방향을 예측해 접근하고 짧게 가속합니다.',
  probe: '바닥 가까이로 접근해 긴 앞쪽 기관으로 작은 먹잇감을 붙잡습니다.',
  jet: '천천히 방향을 맞춘 뒤 분사 추진으로 짧게 거리를 좁힙니다.',
  ambush: '움직임을 줄이고 근처를 지나가는 먹잇감에 빠르게 돌진합니다.',
  lure: '빛에 이끌린 먹잇감이 입 가까이 다가오면 순간적으로 덮칩니다.',
  envelop: '해저 근처의 작은 갑각류 위로 접근해 팔을 펼쳐 감쌉니다.',
  school: '주변 동료의 방향과 속도에 맞춰 헤엄치며 위험 신호가 퍼지면 무리가 흩어집니다.',
  bottom: '바닥의 높낮이를 따라 다니다가 근처에 내려앉은 유기물을 찾습니다.',
  forage: '먹이 냄새나 움직임을 따라가고 위협이 가까워지면 방향을 바꿉니다.',
  jetForage: '먹이를 찾아 천천히 이동하며 포식자가 다가오면 가속해 거리를 벌립니다.',
  drifter: '물살에 몸을 맡기고 가까이 흘러온 작은 먹이를 붙잡습니다.',
  collector: '천천히 떠다니며 가라앉는 유기물 입자를 긴 실 모양의 기관으로 모읍니다.',
}
export const profiles = Object.fromEntries(
  Object.entries(traits).map(([id, row]) => {
    const [cruise, burst, turn, radius, reach, offset, layer, strategy] = row
    const foods = Object.keys(diets).filter((kind) => diets[kind].includes(id))
    return [
      id,
      {
        cruise,
        burst,
        turn,
        radius,
        reach,
        offset,
        layer,
        strategy,
        foods,
        clearance: bedClearance[id],
        low: strategy === 'bottom',
        school: strategy === 'school',
        passive: strategy === 'drifter',
      },
    ]
  })
)
