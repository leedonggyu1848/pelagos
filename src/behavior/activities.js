// Common names for the action log, camera and personal field guide.
// The simulation compresses timing. Soft tissue and habits of extinct
// animals in particular are speculative reconstructions.
export const activities = {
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
