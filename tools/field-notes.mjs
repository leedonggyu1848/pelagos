// Keep the printed guide and the offline observation panels in sync.
import { readFileSync, writeFileSync } from 'node:fs'
import { regions, species } from '../src/data.js'
import { evidence } from '../src/fauna/evidence.js'
import { highlights, mealHighlights } from '../src/ecology/highlights.js'
const zones = regions.flat()
const base = 'https://leedonggyu1848.github.io/pelagos/'
const count = zones.flatMap(highlights).length
const meals = zones.flatMap(mealHighlights).length
const records = Object.values(species)
const subjects = records.length
const links = new Set(Object.values(evidence).flatMap((e) => e.sources.map((s) => s.url)))
const link = (label, path) => '[' + label + '](' + base + '#' + path + ')'
const watch = (e) => link(e.title, e.hash.slice(1))
const row = (fields) => '| ' + fields.join(' | ') + ' |'
const place = (z) => link(z.name, 'zone=' + z.slug)
const time = (z) => (z.deep ? z.depth.toLocaleString('en-US') + ' m' : z.age)
const specimen = (id) => link(species[id].name, 'model=' + id)
const actions = [
  '# ' + zones.length + '개 해역에서 만나는 ' + count + '가지 행동',
  '',
  '해역 이름을 누르면 관찰을 시작합니다. 행동을 선택하면 앞뒤 상황을 느린 속도로 살펴볼 수 있습니다. 재생 막대를 당기고 화면을 돌려 보세요. **Esc**로 실시간 관찰에 돌아갑니다.',
  '',
  '오프라인에서는 **O → 생태 관찰 → 이 해역의 대표 행동**을 여세요. 처음 열 때 별도 환경의 30~46초를 계산합니다. 관찰 중인 해역의 시간과 포식 설정, 개체 수, 기록은 유지됩니다.',
  '',
]
for (const [i, group] of regions.entries()) {
  actions.push(
    i ? '## 현대 심해' : '## 고생대',
    '',
    '| 해역 | 장면 1 | 장면 2 | 장면 3 |',
    '| --- | --- | --- | --- |'
  )
  for (const zone of group)
    actions.push(row([place(zone) + '<br>' + time(zone), ...highlights(zone).map(watch)]))
  actions.push('')
}
actions.push(
  '## 입과 먹이의 움직임을 가까이 보는 ' + meals + '개 장면',
  '',
  '화면의 **섭식 확대**나 **Z**로 이 해역의 추천 장면과 최근 섭식 기록을 엽니다. 위 표와 겹치는 장면이 있습니다. **A**로 구도를 바꾸고 **D**로 접촉 직전으로 돌아갑니다. **L**로 먹는 구간을 반복하고 쉼표와 마침표로 조금씩 이동합니다. 주황 눈금은 껍데기가 깨지거나 먹이가 잘리는 순간입니다.',
  '',
  '| 해역 | 추천 섭식 장면 |',
  '| --- | --- |'
)
for (const z of zones) actions.push(row([place(z), mealHighlights(z).map(watch).join(' · ')]))
const lab = 'zone=cambrian&encounter=anomalocaris&event='
actions.push(
  '',
  '## 삼엽충 껍데기로 비교하기',
  '',
  '같은 위치와 속도에서 ' +
    link('단단한 껍데기를 놓치는 경우', lab + 'slip') +
    '와 ' +
    link('세 번에 걸쳐 부수는 가상 실험', lab + 'crush') +
    '을 비교하세요. 두 실험은 격리돼 있고 일반 해역의 먹이망과 통계에 영향을 주지 않습니다. [앞부속지 생체역학 연구](https://doi.org/10.1098/rspb.2023.0638)는 아노말로카리스가 단단한 껍데기를 깨기 어려웠을 것으로 봅니다.',
  '',
  '## 단면을 볼 수 있는 생물',
  '',
  '표본을 드래그해 반대쪽을 보거나 **X**로 안팎을 번갈아 볼 수 있습니다. **D**로 특징이 잘 드러나는 위치까지 확대합니다. 단면은 내부 구조를 이해하기 위한 모식도입니다.',
  '',
  '| 생물 | 관찰 부위 |',
  '| --- | --- |'
)
for (const item of records.filter((s) => s.section)) {
  actions.push(row([link(item.name, 'section=' + item.id), item.section.replace(/ 보기$/, '')]))
}
actions.push(
  '',
  '[조작법과 실행 방법](../README.md) · [종별 근거와 한계](./evidence.md) · [해역별 노트](./field.md) · [표본 사진](../Pelagos-63.jpg)'
)
const notes = [
  '# ' + subjects + '종의 먹이와 행동을 정한 근거',
  '',
  '도감과 먹이망의 **연구 근거**에서 같은 내용을 읽을 수 있습니다. 각 종의 첫 문단은 관찰이나 분석 결과를, 둘째 문단은 이를 장면에 적용한 방식과 한계를 설명합니다. 인용한 자료는 중복을 빼고 ' +
    links.size +
    '개입니다.',
  '',
  '관찰 수심과 지질 연대는 대표값입니다. 식성은 먹이의 정확한 종까지 확인할 수 있는 경우가 드물어 같은 먹이군의 생물로 대체한 곳이 있습니다. 이동 속도와 포식 성공률, 발광 세기와 반응 시간에는 연출을 위한 설정이 들어갑니다.',
  '',
  '[행동과 섭식 장면](./encounters.md) · [해역별 관찰 노트](./field.md) · [조작법](../README.md)',
]
const shown = new Set()
for (const z of zones) {
  notes.push(
    '',
    '## ' + z.name + ' · ' + time(z),
    '',
    z.assembly || '서식 지역과 수심이 다른 생물도 함께 배치했습니다.'
  )
  for (const id of z.list) {
    if (shown.has(id)) continue
    shown.add(id)
    const { basis, finding, scope, sources } = evidence[id]
    notes.push(
      '',
      '### ' + specimen(id) + ' · *' + species[id].latin + '*',
      '',
      '**' + basis + '**　' + finding,
      '',
      '**장면에 적용한 방식**　' + scope,
      '',
      sources
        .map((s) => '[' + s.label + '](' + s.url.replaceAll('(', '%28').replaceAll(')', '%29') + ')')
        .join(' · ')
    )
  }
}
if (shown.size !== subjects) throw Error('Missing species in the field guide')
for (const [path, lines] of [
  ['docs/encounters.md', actions],
  ['docs/evidence.md', notes],
]) {
  const data = lines.join('\n') + '\n'
  if (process.argv.includes('--check')) {
    if (data !== readFileSync(path, 'utf8')) throw Error(path + ' is stale. Run npm run notes.')
  } else writeFileSync(path, data)
}
console.log(
  count,
  'interactions,',
  meals,
  'feeding scenes,',
  subjects,
  'species,',
  links.size,
  'source links'
)
