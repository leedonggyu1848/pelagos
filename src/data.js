import { layouts } from './fauna/layouts.js'
import { early } from './fauna/early.js'
import { late } from './fauna/late.js'
import { midwater } from './fauna/midwater.js'
import { abyssal } from './fauna/abyssal.js'

// Per-species records are shared by the simulation, guide and renderer.
// motion uses scene units. patch is a normalized skin sample [x, y, w, h].
// view and detailAngle are camera yaw/elevation in radians. Each detail is
// [name, x, y, z, width] in the model's own coordinates before scaling.
const records = [...early, ...late, ...midwater, ...abyssal]
export const species = Object.fromEntries(records.map((s) => [s.id, s]))
if (Object.keys(species).length !== records.length) throw new Error('Duplicate species id')
export const prey = Object.fromEntries(records.filter((s) => s.prey?.length).map((s) => [s.id, s.prey]))

// Simulation indices double as seed offsets. Keep them stable when adding
// dives and sort the navigation separately by geological age or depth.
export const scenes = [
  {
    slug: 'cambrian',
    assembly:
      '캐나다 버지스 셰일에서 나온 동물을 모았습니다. 같은 지층에서 발견돼도 서로 잡아먹었다는 뜻은 아닙니다.',
    name: '캄브리아기',
    en: 'Cambrian Period',
    age: '약 5억 800만 년 전',
    mya: 508,
    depth: 32,
    temp: 23,
    bg: 'cambrian',
    bed: 'reef',
    fog: '#025368',
    optics: 0,
  },
  {
    slug: 'ordovician',
    assembly:
      '모로코 페주아타층의 아이기로카시스와 더 뒤에 살았던 볼리비아의 사카밤바스피스를 함께 배치했습니다.',
    name: '오르도비스기',
    en: 'Ordovician Period',
    age: '약 4억 6,000만 년 전',
    mya: 460,
    depth: 48,
    temp: 21,
    bg: 'reef',
    bed: 'reef',
    fog: '#035162',
    optics: 1,
  },
  {
    slug: 'devonian',
    assembly: '서호주 고고층의 물고기와 약 2천만 년 뒤 북미 클리블랜드 셰일의 포식자를 한 장면에 모았습니다.',
    name: '데본기',
    en: 'Devonian Period',
    age: '약 3억 7,000만 년 전',
    mya: 370,
    depth: 24,
    temp: 25,
    bg: 'gogo-reef',
    bed: 'gorge',
    elevation: 0.117,
    fog: '#08675e',
    optics: 2,
  },
  {
    slug: 'twilight',
    name: '중층 수역',
    en: 'Twilight Zone',
    age: '희미한 빛이 닿는 바다',
    depth: 500,
    temp: 7,
    bg: 'abyss',
    bed: 'open',
    fog: '#062747',
    optics: 3,
  },
  {
    slug: 'midnight',
    name: '점심해층',
    en: 'Midnight Zone',
    age: '햇빛이 닿지 않는 바다',
    depth: 1200,
    temp: 4,
    bg: 'abyss',
    bed: 'open',
    fog: '#031634',
    optics: 4,
  },
  {
    slug: 'vents',
    assembly:
      '여러 열수 분출공에서 보고된 생물과 대륙 사면의 대왕쥐며느리류를 모았습니다. 예티게와의 먹이 경쟁은 가정입니다.',
    name: '심해저',
    en: 'Deep Seafloor',
    age: '열수 분출공 주변',
    depth: 2100,
    temp: 2,
    bg: 'abyss',
    bed: 'vents',
    fog: '#00122a',
    optics: 5,
  },
  {
    slug: 'silurian',
    assembly: '스코틀랜드의 턱 없는 물고기와 더 뒤에 살았던 북미의 바다전갈을 함께 배치했습니다.',
    name: '실루리아기',
    en: 'Silurian Period',
    age: '약 4억 2,500만 년 전',
    mya: 425,
    depth: 13,
    temp: 24,
    bg: 'lagoon',
    bed: 'lagoon',
    fog: '#176356',
    optics: 2,
    elevation: 0.283,
  },
  {
    slug: 'carboniferous',
    assembly: '북미 몬태나의 베어걸치 상어류와 스코틀랜드 등지의 물고기를 함께 배치했습니다.',
    name: '석탄기',
    en: 'Carboniferous Period',
    age: '약 3억 2,000만 년 전',
    mya: 320,
    depth: 37,
    temp: 22,
    bg: 'crinoids',
    bed: 'meadow',
    fog: '#0a5177',
    optics: 2,
    elevation: 0.088,
  },
  {
    slug: 'permian',
    assembly:
      '북미 포스포리아층의 헬리코프리온과 두족류, 더 뒤에 살았던 유럽의 야나사와 팔레오니스쿰을 한 장면에 모았습니다.',
    name: '페름기',
    en: 'Permian Period',
    age: '약 2억 7,000만 년 전',
    mya: 270,
    depth: 72,
    temp: 17,
    bg: 'ramp',
    bed: 'ramp',
    fog: '#07416b',
    optics: 2,
    elevation: 0.061,
  },
  {
    slug: 'edge',
    name: '빛의 경계',
    en: 'Edge of Daylight',
    age: '햇빛이 옅어지는 수층',
    depth: 200,
    temp: 12,
    bg: 'sapphire',
    bed: 'open',
    fog: '#063785',
    optics: 6,
    elevation: 0.013,
  },
  {
    slug: 'veil',
    name: '중층 하부',
    en: 'Lower Mesopelagic',
    age: '유령해파리와 동행하는 물고기',
    depth: 900,
    temp: 5,
    bg: 'violet',
    bed: 'open',
    fog: '#101434',
    optics: 7,
    elevation: 0.024,
  },
  {
    slug: 'fall',
    assembly: '서로 다른 수심에서 관찰한 사체 섭식 동물과 퇴적물 섭식 동물을 함께 배치했습니다.',
    name: '고래의 무덤',
    en: 'Whale Fall',
    age: '뼈에서 이어지는 생태계',
    depth: 3200,
    temp: 2,
    bg: 'plain',
    bed: 'plain',
    fog: '#031126',
    optics: 8,
    elevation: 0.347,
    overviewY: -1.261,
    overviewDistance: 10.91,
  },
  {
    slug: 'hadal',
    assembly:
      '서로 다른 해구에서 관찰된 꼼치류와 옆새우류를 조합했습니다. 실제 먹이의 종은 다를 수 있습니다.',
    name: '초심해 해구',
    en: 'Hadal Trench',
    age: '해양판이 가라앉는 깊은 골짜기',
    depth: 7000,
    temp: 2,
    bg: 'trench',
    bed: 'hadal',
    fog: '#03121e',
    optics: 9,
    elevation: 0.222,
    overviewY: -1.017,
    overviewDistance: 9.834,
  },
].map((scene, index) => ({
  ...scene,
  index,
  layout: layouts[scene.slug],
  list: [...new Set(layouts[scene.slug].map((row) => row.id))],
  main: layouts[scene.slug][0].id,
  deep: !scene.mya,
  pelagic: scene.bed === 'open',
  deepFloor: !scene.mya && scene.bed !== 'open',
}))

export const regions = [
  scenes.filter((s) => !s.deep).sort((a, b) => b.mya - a.mya),
  scenes.filter((s) => s.deep).sort((a, b) => a.depth - b.depth),
]

export const habitatFor = (id) => scenes.find((s) => s.main === id) ?? scenes.find((s) => s.list.includes(id))

export function linkedScene(params) {
  const id =
    params.get('encounter') ||
    params.get('section') ||
    params.get('model') ||
    params.get('compare') ||
    params.get('observe')
  const selected = scenes.find((s) => s.slug === params.get('zone'))
  if (!id || !Object.hasOwn(species, id)) return selected
  if (selected?.list.includes(id)) return selected
  return habitatFor(id)
}
