// Common names for the action log, camera and personal field guide.
// The simulation compresses timing. Soft tissue and habits of extinct
// animals in particular are speculative reconstructions.
export const activities = {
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
