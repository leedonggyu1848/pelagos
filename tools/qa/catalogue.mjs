// Assemble the test matrix from the same catalogues as the guide, field
// journal and isolated tank. This script reads data only. It never opens a dive.
import assert from 'node:assert/strict'
import { regions, species, habitatFor } from '../../src/data.js'
import { habitats } from '../../src/catalogue.js'
import { profiles, resources } from '../../src/ecology/traits.js'
import { feedingGrounds } from '../../src/ecology/range.js'
import { highlights, mealHighlights } from '../../src/ecology/highlights.js'
import { relations } from '../../src/ecology/relations.js'
import { particleMeal } from '../../src/ecology/meal-events.js'
import { label, rare, topics, recordable } from '../../src/journal/notes.js'
import { exercises, partners } from '../../src/lab/tank.js'

const zones = regions.flat()
const animals = Object.values(species)
const name = (id) => species[id].name
const base = 'https://leedonggyu1848.github.io/pelagos/'
const lab = 'https://github.com/leedonggyu1848/pelagos/blob/main/docs/expedition.md#격리-수조'
const place = (z) => base + '#zone=' + z.slug
const observe = (z, id) => place(z) + '&observe=' + id
const site = (z) => (z.deep ? z.depth.toLocaleString('en-US') + ' m' : z.name)
const sheets = {}
function table(title, prefix, expected, priority = 'P1') {
  const rows = (sheets[title] = [])
  return {
    row(group, test, start, steps, result, link) {
      const key = prefix + '-' + String(rows.length + 1).padStart(expected > 99 ? 3 : 2, '0')
      const values = [key, priority, group, test, start, steps, result, link]
      assert(
        values.every((v) => typeof v === 'string' && v.trim()),
        key + ' 항목 누락'
      )
      rows.push(values)
    },
    check() {
      assert.equal(rows.length, expected, title + ' 범위가 바뀌었습니다. 검사 기준과 문서를 갱신하세요.')
    },
  }
}

const areas = table('해역', 'SEA', 13)
const models = table('표본', 'SP', 63)
const webs = table('먹이망', 'NET', 81, 'P2')
const events = table('대표 행동', 'ACT', 39)
const meals = table('섭식 확대', 'MEAL', 33)
const notes = table('추천 관찰', 'NOTE', 262, 'P2')
const trials = table('실험 수조', 'TANK', 330, 'P2')

function nutrition(zone, id) {
  const p = profiles[id]
  if (p.strategy === 'root') return ['고래 뼛속 영양분']
  if (p.symbiosis) return ['공생 세균의 유기물']
  return p.foods.filter((k) => k !== 'phyto' || zone.depth <= 200).map((k) => resources[k].name)
}

for (const z of zones) {
  const locations = feedingGrounds(z)
    .map((s) => s.name)
    .join(' · ')
  const names = z.list.map(name).join(' · ')
  areas.row(
    z.deep ? '심해' : '고생대',
    z.name + '\n' + z.age,
    `기본 56마리\n${site(z)} · ${name(z.main)}`,
    '모의 환경 → B 현재 서식지 → M 지도에서 네 지점 선택\n' + locations,
    `${z.depth.toLocaleString('en-US')} m · ${z.temp} °C · ${z.list.length}종\n${names}`,
    place(z)
  )
  for (const id of z.list) {
    const entries = relations(z, id).map(([role, ids]) => role + '  ' + ids.map(name).join(' · '))
    const food = nutrition(z, id)
    if (food.length) entries.push('영양원  ' + food.join(' · '))
    webs.row(
      site(z),
      name(id),
      z.name + '\n기본 개체 수로 시작',
      'N → 이 종을 선택한다. 아래 관계와 영양원을 대조하고 연결된 종과 도감을 연다.',
      entries.join('\n') || '중심 종과 개체 수만 표시되며 임의로 추가된 관계가 없다.',
      observe(z, id)
    )
  }
}
assert.equal(animals.filter((s) => s.section).length, 7)
for (const s of animals) {
  const where = habitats(s.id)
  const section = s.section ? 'X로 ' + s.section + ' 전환 후 복귀.' : '단면 버튼은 숨김.'
  models.row(
    s.group,
    s.name + '\n' + s.latin,
    s.diet + '\n' + where.map(site).join(' · '),
    '비교 화면에서 이름과 원화 대조 → D → 회전 → R → X → Esc.',
    '확대 부위  ' + s.detail[0] + '\n' + section + ' 전신·부위가 잘리지 않고 관절과 표면이 이어진다.',
    base + '#compare=' + s.id
  )
}

// A shared URL can start in the observatory even when the same example
// appears in Meals. Exercise the actual card in each panel independently.
const actionChecks = {
  capture: '먹잇감과 접촉한 뒤 입 쪽으로 이송된다.',
  school: '가까운 동료부터 시차를 두고 흩어진다.',
  scavenge: '바닥의 잔해가 섭식 기관에 닿은 후 줄어든다.',
  filter: '펼친 여과 기관에 입자가 들어간다.',
  rejoin: '위협에서 멀어진 개체가 동료에게 돌아온다.',
  strike: '사냥감 쪽으로 몸을 맞춘 뒤 돌진한다.',
  escape: '먹잇감이 이탈하며 해당 추적이 끝난다.',
  collect: '가라앉은 유기물을 거두는 순간이 보인다.',
  graze: '접촉한 플랑크톤만 섭취한다.',
  retract: '고정점이 유지되며 노출 부위가 접힌다.',
  jump: '물살이 닿은 뒤 도약한다.',
  spray: '다리 쪽에서 밝은 입자가 퍼진다.',
  jelly: '눈을 앞으로 돌려 해파리류를 삼킨다.',
  shelter: '해파리의 네 팔 사이로 피신한다.',
  snare: '구완에 입자가 걸려 이동한다.',
  ink: '먹물 구름으로 추격자의 시야가 차단된다.',
  lure: '불빛으로 접근하는 장면에 가설임을 알린다.',
  flash: '갓 가장자리의 빛이 순차적으로 퍼진다.',
  compete: '서로 같은 먹이에 접근하고 한쪽이 양보한다.',
  ride: '관족 사이를 잡고 숙주와 함께 이동한다.',
  wood: '침목에서 나온 조각을 거둬들인다.',
  scrape: '입 촉수가 관 주변의 미생물막에 닿는다.',
}
for (const z of zones) {
  for (const [sheet, list] of [
    [events, highlights(z)],
    [meals, mealHighlights(z)],
  ]) {
    const closeup = sheet === meals
    assert.equal(new Set(list.map((e) => e.hash)).size, list.length)
    for (const e of list) {
      assert(z.list.includes(e.id) && actionChecks[e.type], e.hash)
      const pair = name(e.id) + (e.partner ? ' · 상대 ' + name(e.partner) : '')
      sheet.row(
        site(z),
        e.title,
        pair + '\n' + label(e.type),
        closeup
          ? '장면 종료 → Z → 같은 제목 선택 → A로 접점 확인 → D → L로 반복.'
          : '장면 종료 → O → 이 해역의 대표 행동 → 같은 제목 선택 → 0.25배속 재생.',
        actionChecks[e.type] +
          (closeup
            ? ' 접촉 구간을 다른 구도와 반복에서도 놓치지 않는다.'
            : ' 사건명과 주체가 맞고 종료 후 O로 복귀한다.'),
        base + e.hash
      )
    }
  }
}

// Only a real sighting can unlock a note. Each shortcut leads to a live
// organism even if an easier demonstration also exists in the replay menu.
const court = { claws: '부속지 신호', orbit: '원형 유영', parallel: '나란히 유영', glow: '발광 신호' }
const fieldHints = {
  capture: '포식을 켜고 추적 대상과 포획 기관이 닿는 순간을 본다.',
  territory: '같은 종 두 마리가 마주 볼 때 함께 보이게 둔다.',
  molt: '허물을 벗을 준비부터 실제 분리까지 지켜본다.',
  egest: '섭취 뒤 몸 뒤쪽에서 입자가 떨어질 때까지 본다.',
  startle: '화면에 충분히 보일 때 W. 위협 표시만 나오면 2초 뒤 다시 보낸다.',
  collect: '유기물을 뿌리고 이 개체가 거두는 순간을 본다.',
  graze: '플랑크톤을 뿌리고 섭취 순간을 가까이 본다.',
  sleep: '자극 없이 따라가며 피로와 수면 자세를 확인한다.',
  scrape: '바닥이나 관의 생물막을 긁어 모으는 순간을 본다.',
  filter: '여과 기관이 펼쳐졌을 때 플랑크톤을 뿌린다.',
  retract: '펼쳐진 상태에서 P로 자극하고 수축을 본다.',
  display: '섭식 중이 아닐 때 W로 위협 반응을 관찰한다.',
  jump: '주변 유영종이 지나갈 때 물살에 반응하는 도약을 본다.',
  jelly: '자연 먹이를 켜고 작은 해파리류를 삼킬 때를 본다.',
  ink: '포식을 켜고 추격 중 먹물을 뿜는 개체를 따라간다.',
  snare: '네 팔과 먹이가 만나는 순간까지 화면에 둔다.',
  shelter: '대왕유령해파리의 팔 사이에 들어가 숨는 모습을 본다.',
  scavenge: '고래 사체 주변에서 잔해를 공급하고 섭취를 본다.',
  ride: '바다돼지에 올라타 함께 이동하는 순간을 본다.',
  wood: '침목에서 떨어진 나무 부스러기를 먹는 순간을 본다.',
}
function hint(id, kind) {
  if (kind === 'collect' && id === 'vampire')
    return '유기물을 뿌리고 실 모양 기관에 걸린 입자를 거두는 순간을 본다.'
  if (kind === 'court') return court[profiles[id].life.court] + ' 중 두 마리를 한 화면에 둔다.'
  if (kind === 'flash')
    return id === 'lantern'
      ? '포식을 켜고 도피 중 번쩍이는 개체를 지켜본다.'
      : '가까이서 W를 눌러 갓 가장자리의 빛을 본다.'
  if (kind === 'spray')
    return id === 'vampire'
      ? '바로 옆에서 W를 눌러 팔 끝에서 나오는 발광 점액을 본다.'
      : '위협을 피할 때 다리 끝에서 밝은 입자가 나오는 순간을 본다.'
  return fieldHints[kind]
}
for (const { id } of animals) {
  const zone = habitatFor(id)
  assert.equal(new Set(topics[id]).size, topics[id].length)
  for (const kind of topics[id]) {
    assert(recordable(kind) && hint(id, kind), id + '/' + kind)
    if (kind === 'capture') assert(species[id].prey.some((other) => zone.list.includes(other)))
    const badge = rare(kind) ? '희귀' : '일반'
    notes.row(
      site(zone),
      name(id) + '\n' + label(kind) + ' · ' + badge,
      '실시간 추적 · 미목격 상태\n' + zone.name,
      hint(id, kind) + ' J로 확인.',
      `내 도감 → ${name(id)}에서 ‘${label(kind)}’ 자물쇠가 풀리고 첫 목격이 남는다.` +
        (rare(kind) ? ' 희귀 필터에도 보인다.' : ''),
      observe(zone, id)
    )
  }
}

const outcomes = {
  contact: '시작부터 포획이 성립한다. 먹잇감이 포획 기관을 따라 입 쪽으로 이동한다.',
  egest: '준비 후 유기물이 몸에서 분리된다. 배설 횟수가 한 번 오른다.',
  rest: '호흡을 유지하고 유영을 줄이거나 바닥에서 쉬다가 복귀한다.',
  sleep: '활동을 줄이고 수면 자세를 유지한다. 시간이 지나면 깨어난다.',
  groom: '멈추고 몸을 틀며 양쪽 부속지를 번갈아 손질한다.',
  rub: '바닥 가까이 몸을 기울이고 방향을 바꿔 비빈다.',
  molt: '준비 뒤 허물이 떨어져 나와 물살에 움직인다.',
  court: '구애 신호를 주고받고 두 개체가 나란히 이동한다.',
  refuse: '구애 후 한쪽이 방향을 바꿔 이탈한다.',
  interrupt: '경쟁자 접근 후 기존 두 개체가 흩어진다.',
  territory: '같은 종을 마주 보고 몸을 펼친 뒤 거리를 벌린다.',
}

// Match tools/lab.mjs: a staged outcome is identified by the subject,
// task, partner and food. Repeated habitats do not multiply the same task.
const staged = new Set()
for (const { id } of animals) {
  for (const z of habitats(id)) {
    for (const [task, title] of Object.entries(exercises(z, id))) {
      if (['free', 'hunt', 'flee'].includes(task)) continue
      const options = partners(z, id, task)
      const foods = task === 'particle' ? species[id].foods : ['']
      for (const other of task === 'contact' ? options : options.slice(0, 1)) {
        for (const food of foods) {
          const key = [id, task, other, food].join('/')
          if (staged.has(key)) continue
          staged.add(key)
          const target = other ? '상대 ' + name(other) : '상대 없음'
          const menu = food ? '\n먹이 ' + resources[food].name : ''
          const result = food
            ? `기본 조건에서 1초 안에 ${label(particleMeal(species[id], food))} 동작이 보인다. 입자가 중복 소모되지 않는다.`
            : outcomes[task]
          trials.row(
            site(z),
            name(id) + '\n' + title,
            z.name + ' · ' + target + menu,
            '기본 배치와 시드 737 → 지정 행동과 상대 선택 → 조건 적용 → 0.5배속 재생.',
            result,
            lab
          )
        }
      }
    }
  }
}
for (const sheet of [areas, models, webs, events, meals, notes, trials]) sheet.check()
process.stdout.write(JSON.stringify(sheets))
