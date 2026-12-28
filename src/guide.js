import { findSpecies, habitatLabel, habitats } from './catalogue.js'
import { species } from './data.js'
import { relations } from './ecology/relations.js'
import { thumbnail } from './resources.js'

const $ = (id) => document.getElementById(id)

export class FieldGuide {
  constructor({ icon, paint, openPanel, follow, study, cover }) {
    this.cover = cover
    this.icon = icon
    this.paint = paint
    this.openPanel = openPanel
    this.follow = follow
    this.study = study
    this.rows = new Map()
    this.browseAll = false
    this.reset()
  }
  reset() {
    this.query = ''
    this.all = this.browseAll
    this.selected = null
    this.scroll = 0
  }
  open(zone, restore) {
    if (!restore) this.reset()
    this.zone = zone
    this.openPanel(
      'library',
      '생물 도감',
      `<div class="lookup">
        <div class="searchBar">${this.icon('search')}
          <input type="search" id="guideSearch" placeholder="이름 · 학명 · 서식지 · 행동" aria-label="생물 검색" autocomplete="off" spellcheck="false" enterkeyhint="go">
          <button id="clearSearch" aria-label="검색어 지우기" hidden>${this.icon('x')}</button>
        </div>
        <div class="filters"><button id="habitat"></button><button id="all"></button></div>
        <div id="travelNotice" class="travelNote" hidden>해역을 옮기면 관찰 기록이 초기화됩니다. 탐사 일지는 유지됩니다. 3D 표본은 이동 없이 볼 수 있습니다.</div>
      </div>
      <div class="resultCount" id="resultCount" role="status"></div>
      <div class="entries" id="results"></div>
      <div id="emptyGuide" hidden>
        <p>조건에 맞는 생물이 없습니다.</p>
        <button id="expandSearch" class="secondary"></button>
      </div>
      <p class="note">생물의 크기는 관찰을 위해 조정했습니다. 고생물의 색과 행동은 추정한 모습이며, 수심과 수온은 장면별 설정값입니다. 같은 시대의 여러 서식지를 한 장면에 담았습니다.</p>`
    )
    const input = $('guideSearch')
    input.value = this.query
    input.oninput = () => {
      // A new query covers every dive. An explicit scope stays in force
      // while editing the query and clearing restores the browsing scope.
      if (!this.query.trim()) this.all = true
      this.query = input.value
      if (!this.query.trim()) this.all = this.browseAll
      this.render()
    }
    const clear = () => {
      input.value = ''
      input.oninput()
      input.focus()
    }
    input.onkeydown = (e) => {
      if (e.isComposing || e.keyCode === 229) return
      if (e.key === 'Enter') {
        e.preventDefault()
        $('results').querySelector('[data-species]')?.click()
      } else if (e.key === 'Escape' && this.query) {
        e.preventDefault()
        e.stopPropagation()
        clear()
      }
    }
    $('clearSearch').onclick = clear
    $('habitat').onclick = () => this.scope(false)
    $('all').onclick = () => this.scope(true)
    this.render()
    if (restore) {
      $('panel').scrollTop = this.scroll
      this.rows.get(this.selected)?.main.focus({ preventScroll: true })
    }
  }
  scope(all) {
    if (!this.query.trim()) this.browseAll = all
    this.all = all
    this.render()
  }
  render() {
    const found = findSpecies(this.query, this.zone)
    const here = found.filter((item) => item.local)
    if (!this.query.trim()) {
      const ids = this.zone.list
      here.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    }
    const items = this.all ? found : here
    $('travelNotice').hidden = !items.some((item) => !item.local)
    $('clearSearch').hidden = !this.query
    $('habitat').textContent = this.zone.name + ' · ' + here.length + '종'
    $('habitat').setAttribute('aria-label', '현재 서식지 ' + $('habitat').textContent)
    $('all').textContent = '전체 · ' + found.length + '종'
    for (const btn of [$('habitat'), $('all')]) {
      const active = this.all === (btn.id === 'all')
      btn.classList.toggle('selected', active)
      btn.setAttribute('aria-pressed', active)
    }
    $('resultCount').textContent = (this.all ? '전체' : '현재 서식지') + ' 검색 결과 ' + items.length + '종'
    $('emptyGuide').hidden = !!items.length
    $('expandSearch').textContent = found.length
      ? '모든 서식지에서 ' + found.length + '종 보기'
      : '검색 초기화'
    $('expandSearch').onclick = () => (found.length ? this.scope(true) : $('clearSearch').click())
    const size = this.rows.size
    $('results').replaceChildren(...items.map((item) => this.entry(item)))
    if (this.rows.size > size) this.paint()
    $('panel').scrollTop = 0
  }
  refreshCovers() {
    for (const [id, { main }] of this.rows) this.updateCover(id, main)
  }
  updateCover(id, main) {
    const src = this.cover?.(id)
    const img = main.querySelector('img')
    if (src) {
      if (img.src !== src) img.src = src
      img.classList.add('personal')
    } else if (img.classList.contains('personal')) {
      img.src = thumbnail(id)
      img.classList.remove('personal')
    }
  }
  entry({ id, zone }) {
    // Reuse the decoded thumbnail and the buttons across keystrokes. In
    // the standalone file the thumbnail source can be a long data URI.
    if (!this.rows.has(id)) {
      const { name, latin } = species[id]
      const row = document.createElement('div')
      row.className = 'entry'
      row.innerHTML = `<button data-species="${id}">
        <img loading="lazy" src="${thumbnail(id)}" alt="">
        <span>${name}<i>${latin}</i><small></small></span>
      </button>
      <button data-study-id="${id}" aria-label="${name} 3D 표본 보기" title="3D 표본 보기">${this.icon('orbit')}3D</button>`
      row.lastElementChild.onclick = () => this.study.open(id)
      this.rows.set(id, { row, main: row.firstElementChild, label: row.querySelector('small') })
    }
    const { row, main, label } = this.rows.get(id)
    this.updateCover(id, main)
    const more = habitats(id).length - 1
    const travel = zone !== this.zone
    const place = zone.deep ? zone.name + ' · ' + habitatLabel(zone) : zone.name
    label.textContent = travel
      ? place + ' 이동'
      : this.all
        ? place + (more ? ' 외 ' + more + '곳' : '')
        : more
          ? '다른 서식지 ' + more + '곳'
          : ''
    label.hidden = !label.textContent
    if (travel) main.setAttribute('aria-describedby', 'travelNotice')
    else main.removeAttribute('aria-describedby')
    main.onclick = () => {
      this.scroll = $('panel').scrollTop
      this.selected = id
      this.follow(id, zone)
      $('back')?.focus({ preventScroll: true })
    }
    return row
  }
}

export function relatedLinks(id, zone, icon) {
  return relations(zone, id)
    .map(([role, ids]) => {
      const rows = ids.map((other) => {
        const label = species[other].name
        return (
          '<button data-related="' +
          other +
          '" aria-label="' +
          role +
          ' ' +
          label +
          ' 관찰">' +
          label +
          icon('chevron-right') +
          '</button>'
        )
      })
      return '<div class="relations"><span>' + role + '</span><div>' + rows.join('') + '</div></div>'
    })
    .join('')
}

export function locations(id, current) {
  const zones = habitats(id)
  if (zones.length < 2) return ''
  const links = zones.map(
    (place) =>
      `<button data-location="${place.slug}" aria-pressed="${place === current}" ${place === current ? 'disabled' : ''}>${habitatLabel(place)}</button>`
  )
  return (
    '<div class="locations" role="group" aria-label="서식지 이동">' +
    links.join('') +
    '</div><div class="travelNote">해역을 옮기면 관찰 기록이 초기화됩니다.</div>'
  )
}
