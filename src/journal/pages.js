import { habitats, findSpecies } from '../catalogue.js'
import { scenes, regions, species } from '../data.js'
import { resources } from '../ecology/traits.js'
import { elapsed } from '../observation/captions.js'
import { summary, gallery } from './ledger.js'
import { topics, rare, label, noteText } from './notes.js'

const zones = Object.fromEntries(scenes.map((z) => [z.slug, z]))
const index = Object.keys(species)
const byDate = (a, b) => b.date - a.date
const count = (n) => String(n).padStart(2, '0')
export const escapeText = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const icon = (key) => `<i data-lucide="${key}"></i>`
export const date = (value, full = false) => {
  const d = new Date(value)
  return (
    [d.getFullYear(), count(d.getMonth() + 1), count(d.getDate())].join('.') +
    (full ? ' · ' + count(d.getHours()) + ':' + count(d.getMinutes()) + ':' + count(d.getSeconds()) : '')
  )
}
const n = (value) => value.toLocaleString('ko-KR')
const place = (point) => zones[point.zone].name
const depth = (value) => n(value) + ' m'
const button = (action, text, symbol, style = '', id = '') =>
  `<button class="j-button ${style}" data-j="${action}" data-id="${id}">${icon(symbol)}${text}</button>`
const title = (text, size) =>
  `<h3 class="j-caption">${text}${size == null ? '' : ' <span>' + size + '</span>'}</h3>`
const portrait = (id, photo, large = false) =>
  photo
    ? `<img data-picture="${photo.id}" ${large ? 'data-full' : ''} alt="${species[id].name} 촬영 사진" loading="lazy">`
    : `<img data-plate="${id}" alt="" loading="lazy">`
const empty = (message, hint, image) =>
  `<div class="j-empty">${icon(image)}<b>${message}</b><p>${hint}</p></div>`
const info = (id) => species[id]
function card(book, id) {
  const entry = book.entries.get(id)
  const cover = book.photos.get(entry?.cover)
  const notes = entry && Object.keys(entry.notes).length
  const detail = cover ? '대표 사진' : entry ? '첫 발견 ' + date(entry.first.date) : habitats(id)[0].name
  return `<button class="j-card ${entry ? '' : 'unseen'}" data-j="species" data-id="${id}">
    <span class="j-picture">${portrait(id, cover)}
      <span class="j-code">${count(index.indexOf(id) + 1)}</span>
      ${!entry ? '<span class="j-lock">' + icon('lock-keyhole') + '미발견</span>' : notes ? '<span class="j-count">' + icon('eye') + notes + '</span>' : ''}
    </span>
    <span class="j-card-title">${info(id).name}</span>
    <span class="j-detail">${cover ? icon('camera') : ''}${detail}</span>
  </button>`
}

export function metadata(p) {
  const target = Object.hasOwn(species, p.target)
    ? species[p.target].name
    : Object.hasOwn(resources, p.target)
      ? resources[p.target].name
      : null
  const fields = [
    ['해역', place(p)],
    ['수심', depth(p.depth)],
    ['수온', p.temperature + ' °C'],
    ['행동', p.mode || label(p.behavior)],
    ['관찰 시각', date(p.date, true)],
    ['해역 시계', p.clock],
    ['잠수 경과', elapsed(p.simulationTime)],
    ['개체', p.individual.split(':').map(count).join(' · ')],
  ]
  if (target) fields.push(['상호작용', target])
  return `<dl class="j-facts">${fields.map(([name, value]) => `<div><dt>${name}</dt><dd>${escapeText(value)}</dd></div>`).join('')}</dl>`
}

const photoCard = (book, p) => `<button class="j-photo" data-j="photo" data-id="${p.id}">
   <span class="j-picture">${portrait(p.species, p)}${book.entries.get(p.species)?.cover === p.id ? '<span class="j-badge">' + icon('star') + '대표</span>' : ''}</span>
   <span class="j-card-title">${info(p.species).name}<small>${date(p.shot.date)}</small></span>
   <span class="j-detail">${place(p.shot)} · ${escapeText(p.shot.mode || label(p.shot.behavior))}</span>
</button>`
const badges = (p) =>
  p.moments.length
    ? `<div class="j-chips">${p.moments.map((kind) => `<span class="${rare(kind) ? 'rare' : ''}">${label(kind)}</span>`).join('')}</div>`
    : ''
export function photoPreview(p, options) {
  return `<div class="j-inspection">
    <div class="j-print"><img data-picture="${p.id}" data-full alt="${info(p.species).name} 촬영 사진"></div>
    <div class="j-description">
      <span class="j-kicker">${options.kicker}</span><h3>${info(p.species).name}</h3><i>${info(p.species).latin}</i>
      ${badges(p)}${metadata(p.shot)}
      <div class="j-choices">${options.actions}</div>
    </div>
  </div>`
}
export function photograph(book, p, deleting) {
  const cover = book.entries.get(p.species)?.cover === p.id
  const actions = deleting
    ? `<p class="j-warning">이 사진을 삭제하면 되돌릴 수 없습니다. 목격 기록은 남습니다.</p>
    ${button('confirmDelete', '사진 삭제', 'trash-2', 'danger')}${button('cancelDelete', '취소', 'x')}`
    : `${cover ? '<div class="j-inuse">' + icon('star') + '내 도감 대표 사진</div>' : button('cover', '대표 사진으로 지정', 'star', 'fill')}
    <div class="j-together">${button('download', '사진 저장', 'download')}${button('delete', '삭제', 'trash-2')}</div>`
  return photoPreview(p, { kicker: '촬영 기록', actions })
}
function note(sample, shot, showName = false) {
  const { behavior: kind, species: id } = sample
  return `<details class="j-note" name="witness" data-species="${id}" data-behavior="${kind}" ${rare(kind) ? 'data-rare' : ''}>
    <summary>
      ${showName ? `<span class="j-avatar">${portrait(id, shot)}</span>` : ''}
      <span class="j-grow"><b>${showName ? info(id).name + ' · ' : ''}${label(kind)}${rare(kind) ? '<em>희귀</em>' : ''}</b>
      <small>${date(sample.date)} · ${place(sample)} · ${depth(sample.depth)}</small></span>
      <span class="j-kind">${shot ? icon('camera') : ''}${icon('play')}영상</span>${icon('chevron-right')}
    </summary>
    <div class="j-body">
      <div class="j-screen"></div>
      <p>${escapeText(noteText(sample))}</p>
      <small>첫 목격 · ${date(sample.date, true)} · ${sample.temperature} °C · 해역 시계 ${sample.clock}</small>
      <div class="j-together">${showName ? button('species', '내 도감', 'book-open', '', id) : ''}
        ${shot ? button('photo', '사진 보기', 'camera', '', shot.id) : ''}</div>
    </div>
  </details>`
}
const missing = (kind) =>
  `<div class="j-missing">${icon('lock-keyhole')}${label(kind)}${rare(kind) ? '<em>희귀</em>' : ''}<small>미목격</small></div>`

export function profile(book, id, zone) {
  const entry = book.entries.get(id)
  const cover = book.photos.get(entry?.cover)
  const photos = gallery(book, id)
  const record = Object.values(entry?.notes || {}).sort(byDate)
  const unseen = topics[id].filter((k) => !entry?.notes[k])
  const habitatsHere = habitats(id)
  const first = entry?.first
  const travel = habitatsHere.includes(zone) ? zone : habitatsHere[0]
  const elsewhere = travel !== zone
  return `<div class="j-profile">
    <div class="j-hero">
      <div class="j-feature ${entry ? '' : 'unseen'}">
        ${cover ? `<button data-j="photo" data-id="${cover.id}">${portrait(id, cover, true)}</button>` : portrait(id)}
        <span class="j-badge">${cover ? icon('star') + '대표 사진' : entry ? '참고 그림' : icon('lock-keyhole') + '미발견'}</span>
      </div>
      <div class="j-description">
        <span class="j-kicker">SPECIES · ${count(index.indexOf(id) + 1)} / ${index.length}</span>
        <h3>${info(id).name}</h3><i>${info(id).latin}</i>
        <p>${habitatsHere.map((z) => z.name).join(' · ')}</p>
        ${
          first
            ? `<div class="j-first">
          <strong>첫 발견</strong>${date(first.date, true)}<br>${place(first)} · ${depth(first.depth)} · ${first.temperature} °C
          <small>${n(entry.visits)}회 관찰 · 최근 ${date(entry.last.date)}</small></div>`
            : '<p class="j-advice">현장에서 생물이 잘 보이도록 가까이 다가가 잠시 지켜보세요. 처음 발견하면 자동으로 기록합니다.</p>'
        }
        <div class="j-together">${button('visit', elsewhere ? travel.name + ' 이동' : '관찰하러 가기', 'focus', 'fill')}
        ${!elsewhere ? button('focusCamera', '촬영하기', 'camera') : ''}</div>
        ${elsewhere ? '<small class="j-advice">해역을 옮기면 현재 해역의 다시 보기 기록이 초기화됩니다. 탐사 일지는 유지됩니다.</small>' : ''}
      </div>
    </div>
    ${title('내 사진', photos.length)}
    ${photos.length ? `<div class="j-gallery">${photos.map((p) => photoCard(book, p)).join('')}</div>` : '<p class="j-advice">처음 저장한 사진이 대표 사진이 됩니다. 사진을 열어 언제든 바꿀 수 있습니다.</p>'}
    ${title('관찰 기록', record.length)}
    <div class="j-notes">${record
      .map((s) =>
        note(
          s,
          photos.find((p) => p.moments.includes(s.behavior))
        )
      )
      .join('')}
    ${unseen.map(missing).join('')}</div>
    <p class="j-advice">자물쇠는 아직 보지 못한 추천 행동입니다. 다른 행동도 목격하면 기록됩니다. 해역 환경과 행동은 모의 설정이며 고생물의 모습과 습성은 추정입니다.</p>
  </div>`
}

const tabs = { catalog: '내 도감', album: '사진첩', notes: '관찰 기록' }
const filterChoices = {
  catalog: { all: '모든 생물', found: '발견', unseen: '미발견', blank: '사진 없는 종' },
  album: { all: '모든 사진', cover: '대표 사진', rare: '희귀 행동' },
  notes: { all: '모든 행동', rare: '희귀 행동', shot: '촬영한 행동', seen: '목격만 한 행동' },
}
const options = (values, key) =>
  Object.entries(values)
    .map(([k, name]) => `<option value="${k}" ${key === k ? 'selected' : ''}>${name}</option>`)
    .join('')
function progress(book) {
  const stats = summary(book)
  const total = index.length
  const rareNotes = [...book.entries.values()].reduce(
    (v, e) => v + Object.keys(e.notes).filter(rare).length,
    0
  )
  const metric = (title, value, max) =>
    `<div><span>${title}</span><strong>${n(value)}</strong>${max ? `<small> / ${max}</small>` : ''}</div>`
  return `<div class="j-progress">
    ${metric('발견한 종', stats.species, total)}<div class="j-bar"><div style="width:${(100 * stats.species) / total}%"></div></div>
    ${metric('탐사 해역', stats.sites, scenes.length)}${metric('희귀 행동', rareNotes)}${metric('내 사진', stats.photos)}
  </div>`
}
export function home(book, filters) {
  const { tab, zone, filter, search } = filters
  const where = { all: '전체 해역', ...Object.fromEntries(regions.flat().map((z) => [z.slug, z.name])) }
  return `${progress(book)}
  <div class="j-tools">
    <div class="j-tabs" role="group" aria-label="일지 분류">${Object.entries(tabs)
      .map(
        ([id, name]) => `<button data-j="tab" data-id="${id}" aria-pressed="${id === tab}">${name}</button>`
      )
      .join('')}</div>
    <div class="j-filters">
      <label>${icon('search')}<input type="search" id="j-search" placeholder="생물 검색" aria-label="내 도감 검색" value="${escapeText(search)}" autocomplete="off"></label>
      <select id="j-zone" aria-label="해역 선택">${options(where, zone)}</select>
      <select id="j-filter" aria-label="기록 필터">${options(filterChoices[tab], filter)}</select>
    </div>
  </div>
  <div class="j-scroll" id="j-results"></div>`
}

export function results(book, filters, current) {
  const { tab, zone, filter, search } = filters
  const matches = search.trim() ? new Set(findSpecies(search, current).map((row) => row.id)) : null
  const match = (id) => !matches || matches.has(id)
  const anywhere = zone === 'all'
  const here = (sample) => anywhere || sample.zone === zone
  const photos = gallery(book)
  const fallback = empty('조건에 맞는 기록이 없습니다.', '다른 이름이나 해역으로 검색해 보세요.', 'search')
  if (tab === 'album') {
    const selected = photos.filter(
      (p) =>
        match(p.species) &&
        here(p.shot) &&
        (filter === 'all' ||
          (filter === 'cover' ? book.entries.get(p.species)?.cover === p.id : p.moments.some(rare)))
    )
    if (!photos.length)
      return empty('첫 사진을 남겨 보세요.', '촬영 모드에서 생물을 선택하고 셔터를 눌러 보세요.', 'camera')
    return selected.length
      ? `<div class="j-gallery">${selected.map((p) => photoCard(book, p)).join('')}</div>`
      : fallback
  }
  if (tab === 'notes') {
    const selected = []
    let count = 0
    for (const e of book.entries.values())
      for (const sample of Object.values(e.notes)) {
        count++
        if (!match(e.species) || !here(sample) || (filter === 'rare' && !rare(sample.behavior))) continue
        const shot = photos.find((p) => p.species === e.species && p.moments.includes(sample.behavior))
        if ((filter === 'shot' && !shot) || (filter === 'seen' && shot)) continue
        selected.push({ sample, shot })
      }
    if (!count)
      return empty(
        '행동을 처음 목격하면 기록이 열립니다.',
        '생물을 따라가며 섭식과 구애를 관찰해 보세요. 다시 보기는 기록에 포함되지 않습니다.',
        'eye'
      )
    selected.sort((a, b) => byDate(a.sample, b.sample))
    return selected.length
      ? `<div class="j-notes">${selected.map(({ sample, shot }) => note(sample, shot, true)).join('')}</div>`
      : fallback
  }
  const ids = index.filter((id) => {
    if (!match(id) || (!anywhere && !zones[zone].list.includes(id))) return false
    const e = book.entries.get(id)
    if (filter === 'blank') return !!e && !e.cover
    if (filter === 'unseen') return !e
    if (filter === 'found') return !!e
    return true
  })
  const found = (id) => book.entries.get(id)?.first.date || 0
  ids.sort((a, b) => found(b) - found(a))
  if (!ids.length) return fallback
  const stats = anywhere
    ? ''
    : `<p class="j-intro">${zones[zone].name}에서 직접 발견한 생물 ${zones[zone].list.filter((id) => book.entries.get(id)?.sites[zone]).length} / ${zones[zone].list.length}종</p>`
  const prompt = book.entries.size
    ? ''
    : '<p class="j-intro">탐사 화면에서 생물이 잘 보이도록 가까이 다가가면 첫 발견이 자동으로 기록됩니다.</p>'
  return stats + prompt + `<div class="j-grid">${ids.map((id) => card(book, id)).join('')}</div>`
}

export function manage(store) {
  const stats = summary(store.book)
  let bytes = 0
  for (const { image, thumb } of store.book.photos.values()) bytes += image.size + thumb.size
  return `<div class="j-manage">
    ${title('저장 위치')}
    ${store.warning ? `<p class="j-warning">${store.warning}</p>` : ''}
    <p>이 주소로 접속한 브라우저에 일지와 사진을 자동으로 저장합니다. 서버에는 전송하지 않습니다. 다른 기기나 오프라인 파일로 옮기려면 백업 파일을 사용하세요.</p>
    <p>비공개 창을 닫거나 사이트 데이터를 삭제하면 기록이 사라질 수 있습니다. 브라우저가 저장 공간을 정리하기 전에 주기적으로 백업해 두세요.</p>
    <div class="j-storage">${stats.species}종 · ${stats.visits}회 관찰 · 행동 ${stats.notes}건 · 촬영한 행동 ${stats.captured}건<br>사진 ${stats.photos}장 · ${(bytes / 1048576).toFixed(1)} MB</div>
    ${title('백업과 복원')}
    <p>발견한 생물, 관찰 기록과 사진 원본을 .pelagos 파일 하나로 저장합니다. 복원하면 기존 기록과 합치고, 중복 사진은 건너뜁니다. 같은 종의 관찰 횟수는 두 기록 중 큰 값을 사용합니다.</p>
    <div class="j-together">${button('backup', '백업 저장', 'download', 'fill')}${button('restore', '파일 복원', 'upload')}</div>
    <input type="file" id="j-file" hidden accept=".pelagos,application/octet-stream">
    ${title('관찰하는 방법')}
    <p>생물에 가까이 다가가 약 0.5초 동안 지켜보세요. 같은 종이 계속 보이면 한 번으로 셉니다. 시야에서 15초 이상 사라졌다가 다시 관찰하거나 해역을 새로 열면 횟수가 늘어납니다.</p>
    <p>현재 해역 화면에 보이는 행동만 목격으로 남습니다. 구애는 두 마리가 함께 보일 때 기록합니다. 3D 표본, 실험 수조, 다시 보기는 제외합니다. 수심은 모의 해역의 기준 수심에서 생물의 높이를 뺀 값이며 수온은 해역의 설정값입니다.</p>
    <p>J 탐사 일지 · K 촬영 모드 · C 현재 화면을 PNG로 저장</p>
  </div>`
}
