// Common names for the action log, camera and personal field guide.
// The simulation compresses timing. Soft tissue and habits of extinct
// animals in particular are speculative reconstructions.
export const activities = {
  meet: {
    label: '상대에게 접근',
    priority: 2,
    mode: '상대에게 다가가는 중',
    note: '서로의 위치를 확인하고 가까이 다가갑니다.',
  },
  court: {
    label: '구애',
    priority: 5,
    mode: '구애 중',
    note: '원형 유영, 나란히 헤엄치기, 발광, 부속지 동작으로 신호를 주고받습니다. 종별 구애 방식은 상상으로 재구성했습니다.',
  },
  pair: {
    label: '구애 수락',
    priority: 5,
    mode: '짝과 나란히 유영',
    note: '두 개체가 속도와 방향을 맞추며 나란히 움직입니다.',
  },
  refuse: {
    label: '구애 거절',
    priority: 4,
    mode: '구애를 거절하고 이탈',
    note: '한쪽이 방향을 틀어 벗어나면서 짝짓기 시도가 끝납니다.',
  },
  interrupt: {
    label: '구애 중단',
    priority: 5,
    mode: '경쟁자를 피해 흩어짐',
    note: '근처의 다른 개체가 접근해 두 개체가 서로 거리를 둡니다.',
  },
  territory: {
    label: '영역 방어',
    priority: 4,
    mode: '영역 방어 중',
    note: '가까이 온 같은 종의 개체를 향해 몸을 펼치고 거리를 벌립니다.',
  },
  sleep: {
    label: '수면',
    priority: 3,
    mode: '떠서 수면 중',
    note: '피로가 쌓이면 유영을 줄이고 호흡만 이어 갑니다. 수면 자세와 시간은 압축한 가상의 행동입니다.',
  },
  rest: {
    label: '휴식',
    priority: 2,
    mode: '휴식 중',
    note: '물살을 타거나 바닥에서 멈춰 체력을 회복합니다.',
  },
  wake: {
    label: '잠에서 깨어남',
    priority: 2,
    mode: '잠에서 깨어남',
    note: '휴식을 마치거나 자극을 받으면 지느러미를 움직여 다시 활동합니다.',
  },
  groom: {
    label: '몸단장',
    priority: 3,
    mode: '부속지 손질',
    note: '짧게 멈춰 몸을 틀며 더듬이와 부속지를 번갈아 손질합니다.',
  },
  rub: {
    label: '몸 비비기',
    priority: 3,
    mode: '바닥에 몸 비비기',
    note: '해저에 가까이 다가가 몸을 한쪽으로 기울이고 방향을 바꾸는 행동을 연출했습니다.',
  },
  molt: {
    label: '탈피',
    priority: 5,
    mode: '허물 벗을 준비',
    note: '외골격에서 빠져나오는 과정을 짧게 재구성했습니다. 빈 허물은 물살을 따라 움직입니다.',
  },
  egest: {
    label: '배설',
    priority: 2,
    mode: '배설 중',
    note: '소화가 끝난 뒤 유기물 덩어리가 물살을 따라 가라앉습니다. 다른 생물의 먹이가 될 수도 있습니다.',
  },
}
export const activityDescriptors = Object.fromEntries(
  Object.entries(activities).map(([kind, row]) => [kind, [row.label, 'life', row.priority]])
)
