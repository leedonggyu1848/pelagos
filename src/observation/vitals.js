import { $, setText } from './dom.js'
import { name, actionTarget, liveAction } from './captions.js'
import { resources, profiles, tactics } from '../ecology/traits.js'
function interaction(a) {
  if (a.routine?.partner)
    return [a.routine.pair.guard ? '영역 경쟁 상대' : '구애 상대', name(a.routine.partner)]
  if (a.life && (a.routine?.kind === 'sleep' || a.routine?.kind === 'rest'))
    return ['피로도', Math.round(a.life.fatigue * 100) + '%']
  const b = a.hunting || a.danger || a.enticed || a.lureTarget || a.rival || a.returning
  if (b && b.respawn <= 0 && b !== actionTarget(a)) {
    return [
      a.hunting
        ? '추적 대상'
        : a.danger
          ? '위험 요인'
          : a.enticed
            ? '발광 유인'
            : a.rival
              ? '경쟁 상대'
              : a.returning
                ? '합류할 동료'
                : '유인 대상',
      name(b),
    ]
  }
  if (a.strategy === 'gulp') return ['목주머니 팽창', Math.round(a.inflation * 100) + '%']
  if (a.profile.countershade) return ['배의 발광 세기', Math.round(a.radiance * 100) + '%']
  if (a.strategy === 'upward') return ['눈의 회전각', Math.round((180 * a.gaze) / Math.PI) + '°']
  if (a.carrier) return [a.riding ? '은신처' : '접근 중', name(a.carrier)]
  if (a.passenger) return ['함께 이동', name(a.passenger)]
  if (a.host) return [a.hiddenAmongArms ? '은신처' : '동행 생물', name(a.host)]
  if (a.anchored) return ['펼친 정도', Math.round(100 * (1 - a.grip)) + '%']
  if (a.food && !a.food.gone) return ['선택한 먹이', resources[a.food.kind].name]
  return ['섭식 횟수', a.meals + '회']
}
export function bodyPanel(a) {
  return `<div class="gauges">
    <div>${a.profile.symbiosis ? '영양 상태' : '포만감'} <div><i id="fullBar"></i></div><b id="fullVal"></b></div>
    <div>${a.profile.symbiosis ? '교환율' : '지구력'} <div><i id="energyBar"></i></div><b id="energyVal"></b></div>
    </div><p class="strategy">${tactics[profiles[a.id].strategy]}</p>`
}
export function updateBody(a, running) {
  if (!$('fullVal')) return
  setText($('liveLabel'), running ? '현재 행동' : '멈춘 순간')
  setText($('behavior'), liveAction(a))
  const [key, value] = interaction(a)
  setText($('relationKey'), key)
  setText($('relationName'), value)
  const f = Math.round(100 * a.satiety),
    e = Math.round(100 * (a.profile.symbiosis ? a.exchange : a.endurance))
  $('fullBar').style.width = f + '%'
  $('energyBar').style.width = e + '%'
  setText($('fullVal'), f + '%')
  setText($('energyVal'), e + '%')
}
