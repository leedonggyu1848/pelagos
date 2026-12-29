import { prey, species } from '../data.js'
import { vec, tau } from '../geometry.js'
import { INNER_LIMIT, LIMIT } from './range.js'
import { clamp } from './habitat.js'
import { foodLabel } from './provisions.js'

const $ = (id) => document.getElementById(id)
const size = 300
const scale = size / (2 * LIMIT)
const screen = (n) => (n + LIMIT) * scale
const world = (n) => clamp(n / scale - LIMIT, -LIMIT, LIMIT)
const water = '#052734'
const mint = '#80f8dc'
const amber = '#ffb581'
const gold = '#ffe385'
const reach = (p) => Math.max(Math.abs(p.x), Math.abs(p.z))
const outerName = (site) => site.name.split(' ')[0] + ' 외곽'
const nearby = (a, site) => (a.p.x - site.x) ** 2 + (a.p.z - site.z) ** 2 < 16

// While every group is inshore, follow the first outgoing school.
// A member that is actually offshore takes priority over a planned route.
function preferMigrant(a, current) {
  if (!current) return true
  if (Math.max(reach(a.p), reach(current.p)) > INNER_LIMIT) return reach(a.p) > reach(current.p)
  if (a.route.progress !== current.route.progress) return a.route.progress > current.route.progress
  return a.route.start < current.route.start
}

// Use the same transported samples the scavengers can detect. The map
// projects all depths, so overlapping scents need not be at equal depth.
function odorCloud(g, samples) {
  g.save()
  g.globalCompositeOperation = 'lighter'
  for (const s of samples) {
    const x = screen(s.p.x),
      z = screen(s.p.z),
      r = scale * s.radius
    const ink = g.createRadialGradient(x, z, 0, x, z, r)
    ink.addColorStop(0, 'rgba(255,149,42,' + Math.min(0.19, s.strength * 0.15) + ')')
    ink.addColorStop(1, 'rgba(255,149,42,0)')
    g.fillStyle = ink
    g.fillRect(x - r, z - r, 2 * r, 2 * r)
  }
  g.restore()
}

function relief(habitat, sites) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2 * size
  const g = canvas.getContext('2d')
  g.scale(2, 2)
  g.fillStyle = water
  g.fillRect(0, 0, size, size)
  if (!habitat.pelagic) {
    for (let i = 0; i < size; i += 2)
      for (let j = 0; j < size; j += 2) {
        const x = world(i),
          z = world(j)
        const h = habitat.height(x, z)
        const relief = clamp(h + 3.6, 0, 3)
        const slope = clamp(h - habitat.height(x - 0.22, z - 0.22), -0.5, 0.5)
        const lightness = 13 + relief * 5 + slope * 11
        g.fillStyle = 'hsl(193 54% ' + lightness + '%)'
        g.fillRect(i, j, 2, 2)
      }
  }
  g.lineWidth = 0.6
  g.strokeStyle = '#97e9f325'
  for (let i = 1; i < 8; i++) {
    const p = (size * i) / 8
    g.beginPath()
    g.moveTo(0, p)
    g.lineTo(size, p)
    g.moveTo(p, 0)
    g.lineTo(p, size)
    g.stroke()
  }
  // The inner basin and the offshore destinations are fixed. Only
  // the animals and the selected observation point change each frame.
  g.strokeStyle = '#f9da8ebd'
  g.lineWidth = 1
  g.setLineDash([5, 4])
  g.strokeRect(screen(-INNER_LIMIT), screen(-INNER_LIMIT), 2 * INNER_LIMIT * scale, 2 * INNER_LIMIT * scale)
  g.setLineDash([])
  g.strokeStyle = '#9be7ef85'
  for (const { outer } of sites) {
    g.beginPath()
    g.arc(screen(outer.x), screen(outer.z), 4 * scale, 0, tau)
    g.stroke()
  }
  g.font = '600 11px sans-serif'
  g.fillStyle = '#c6f1edb3'
  g.fillText('N', 12, 20)
  return canvas
}

function dot(g, x, z, r, color) {
  g.beginPath()
  g.arc(screen(x), screen(z), r, 0, tau)
  g.fillStyle = color
  g.fill()
}

export class Survey {
  constructor(ocean, ui) {
    this.ocean = ocean
    this.ui = ui
    this.last = -Infinity
  }
  open() {
    const o = this.ocean
    const { icon } = this.ui
    const { sites, offshore } = o.world
    const buttons = sites.map((s, i) => {
      const inner = `<button data-site="${i}">${s.name}<b></b></button>`
      const outer = `<button data-station="${i}">${outerName(s)}<b></b></button>`
      return offshore ? inner + outer : inner
    })
    this.ui.open(
      'survey',
      '해역 지도',
      `
    <div class="mapHeader"><span>${o.zone.name} · <b id="mapCount"></b></span><button id="mapWeb">${icon('route')}먹이망</button><button id="mapSettings">${icon('sliders-horizontal')}개체 수 조절</button></div>
    <div class="mapView">
    <canvas id="chart" role="img" width="600" height="600" tabindex="0" aria-label="실시간 해역 지도. 누르거나 방향키를 써서 시점을 옮기세요."></canvas>
    <div class="mapLegend"><span>생물</span><span>포식자</span><span>먹이</span><span>관찰 지점</span></div>
    </div>
    <div class="mapInfo"><span id="mapPlace"></span><b id="mapHere"></b></div>
    <div class="mapActions"><button id="mapGo">${icon('focus')}이곳에서 관찰</button><button id="mapFollow">${icon('orbit')}가까운 생물 추적</button></div>
    <div class="mapActions"><button id="mapOuter">${icon('scan')}외곽 관찰 <b id="mapOutside"></b></button><button id="mapMigrate">${icon('route')}회유 개체 추적</button></div>
    <div class="mapActions"><button id="mapFeed">${icon('wheat')}${foodLabel(o.foodType)} 주기</button><button id="mapPulse">${icon('waves')}물결 보내기</button></div>
    <div class="mapSites">${buttons.join('')}</div>
    ${o.world.odor ? '<label class="mapOdor"><input type="checkbox" id="mapOdor" checked> 잔해 냄새가 퍼진 범위 표시</label>' : ''}
    <p class="note">외곽 관찰 버튼의 숫자는 금색 점선 밖에 있는 생물 수입니다. ${offshore ? '방향을 고르지 않으면 생물이 가장 많은 외곽 먹이터로 이동합니다. 각 원 안의 생물 수에는 회유 개체도 포함됩니다.' : '외곽 관찰을 누르면 멀리 나간 회유 개체 주변을 볼 수 있습니다. 먹이터를 먼저 선택하면 그 방향의 바깥 원으로 이동합니다. 개체 수 조절에서 외곽 상주 개체를 추가할 수 있습니다.'}</p>
    `
    )
    const chart = $('chart')
    this.g = chart.getContext('2d')
    this.g.scale(2, 2)
    this.bed = relief(o.habitat, sites)
    this.sites = [...document.querySelectorAll('[data-site]')]
    this.stations = [...document.querySelectorAll('[data-station]')]
    const point = o.destination || o.controls.target
    this.point = vec(clamp(point.x, -LIMIT, LIMIT), 0, clamp(point.z, -LIMIT, LIMIT))
    this.name = o.destination ? '선택 지점' : '현재 시점'
    this.index = -1
    this.outer = false
    if (o.destination && reach(this.point) > INNER_LIMIT) {
      const i = sites.findIndex(({ outer }) => outer.x === point.x && outer.z === point.z)
      this.name = i >= 0 ? outerName(sites[i]) : '외곽 관찰'
      if (offshore && i >= 0) {
        this.index = i
        this.outer = true
      }
    }
    this.sites.forEach((b, i) => (b.onclick = () => this.select(sites[i].x, sites[i].z, i)))
    this.stations.forEach(
      (b, i) => (b.onclick = () => this.select(sites[i].outer.x, sites[i].outer.z, i, true))
    )
    const locate = (e) => {
      const rect = chart.getBoundingClientRect()
      this.select(
        world(((e.clientX - rect.left) / rect.width) * size),
        world(((e.clientY - rect.top) / rect.height) * size)
      )
    }
    chart.onpointerdown = (e) => {
      chart.setPointerCapture(e.pointerId)
      locate(e)
    }
    chart.onpointermove = (e) => {
      if (chart.hasPointerCapture(e.pointerId)) locate(e)
    }
    chart.onkeydown = (e) => {
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!dir) return
      e.preventDefault()
      this.select(this.point.x + dir[0], this.point.z + dir[1])
    }
    $('mapWeb').onclick = () => this.ui.web(this.nearest?.id || o.focus.id)
    $('mapSettings').onclick = this.ui.settings
    const follow = (animal) => {
      if (!animal || animal.respawn > 0) return this.update(performance.now(), true)
      o.track(animal, true)
      this.ui.focus()
      this.ui.close()
    }
    $('mapFollow').onclick = () => follow(this.nearest)
    $('mapMigrate').onclick = () => follow(this.migrant)
    $('mapOuter').onclick = () => this.visitOffshore(this.index, this.migrant)
    $('mapGo').onclick = () => {
      o.exploreAt(this.point.x, this.point.z)
      this.ui.close()
    }
    $('mapFeed').onclick = () => this.act('feed')
    $('mapPulse').onclick = () => this.act('pulse')
    this.update(performance.now(), true)
  }
  visitOffshore(index = -1, migrant = null) {
    const { sites, animals, offshore } = this.ocean.world
    let point = sites[index]?.outer
    if (!point && offshore) {
      let most = 0
      for (const { outer } of sites) {
        const count = animals.filter((a) => a.respawn <= 0 && nearby(a, outer)).length
        if (count > most) {
          most = count
          point = outer
        }
      }
    }
    point ??= migrant && reach(migrant.p) > INNER_LIMIT ? migrant.p : (migrant?.route.site ?? sites[0]).outer
    this.ocean.exploreAt(point.x, point.z)
    this.ui.close()
  }
  select(x, z, index = -1, outer = false) {
    this.index = index
    this.outer = outer
    this.point.set(clamp(x, -LIMIT, LIMIT), 0, clamp(z, -LIMIT, LIMIT))
    const site = this.ocean.world.sites[index]
    this.name = outer ? outerName(site) : site?.name || '선택 지점'
    this.ocean.exploreAt(this.point.x, this.point.z)
    this.update(performance.now(), true)
  }
  act(type) {
    const o = this.ocean
    const { x, z } = this.point
    o.exploreAt(x, z)
    const point = o.destination.clone()
    if (this.nearest && this.nearest.p.distanceToSquared(point) < 15) point.y = this.nearest.p.y
    if (type === 'feed') {
      point.y += 0.26
      o.feedAt(point)
    } else if (!o.world.pulse(point)) {
      this.ui.toast('첫 물결이 퍼진 뒤 다시 보낼 수 있습니다')
      if (!o.running) this.ui.play()
      return
    }
    if (!o.running) this.ui.play()
    this.ui.close()
    this.ui.toast(this.name + (type === 'feed' ? ' · 먹이 공급' : ' · 물결이 퍼집니다'))
  }
  update(now, force = false) {
    if (!force && now - this.last < 100) return
    this.last = now
    const { world: w, camera, controls } = this.ocean
    const g = this.g
    const active = w.animals.filter((a) => a.respawn <= 0)
    $('mapCount').textContent = active.length + '마리'
    g.drawImage(this.bed, 0, 0, size, size)
    if (w.odor && $('mapOdor').checked) odorCloud(g, w.odor.samples)
    g.lineWidth = 1
    w.sites.forEach((site, i) => {
      const count = active.filter((a) => nearby(a, site)).length
      const b = this.sites[i]
      b.lastElementChild.textContent = count + '마리'
      b.setAttribute('aria-pressed', this.index === i && !this.outer)
      const station = this.stations[i]
      if (station) {
        const n = active.filter((a) => nearby(a, site.outer)).length
        station.lastElementChild.textContent = n + '마리'
        station.setAttribute('aria-pressed', this.index === i && this.outer)
      }
      g.strokeStyle = this.index === i ? mint : '#b7eeec5a'
      g.setLineDash([3, 4])
      g.beginPath()
      g.arc(screen(site.x), screen(site.z), 4 * scale, 0, tau)
      g.stroke()
      if (this.index === i) {
        g.beginPath()
        g.moveTo(screen(site.x), screen(site.z))
        g.lineTo(screen(site.outer.x), screen(site.outer.z))
        g.stroke()
      }
      g.setLineDash([])
      if (this.index === i) {
        g.beginPath()
        g.arc(screen(site.outer.x), screen(site.outer.z), 4 * scale, 0, tau)
        g.stroke()
      }
    })
    for (const f of w.field.food) if (!f.gone) dot(g, f.p.x, f.p.z, f.origin === 'offer' ? 2 : 1.26, gold)
    let nearest = null,
      migrant = null,
      outside = 0,
      d2 = 16
    for (const a of active) {
      if (reach(a.p) > INNER_LIMIT) outside++
      if (a.route && !a.entering && !a.captor && !a.riding && preferMigrant(a, migrant)) migrant = a
      const d = (this.point.x - a.p.x) ** 2 + (this.point.z - a.p.z) ** 2
      if (d < d2) {
        nearest = a
        d2 = d
      }
      const color = prey[a.id] ? amber : mint
      const x = screen(a.p.x),
        z = screen(a.p.z)
      g.strokeStyle = color
      g.lineWidth = 1.2
      g.beginPath()
      g.moveTo(x, z)
      g.lineTo(x + 5 * a.axis.x, z + 5 * a.axis.z)
      g.stroke()
      dot(g, a.p.x, a.p.z, clamp(1.6 + a.length * 0.69, 1.6, 4.5), color)
    }
    this.migrant = migrant
    $('mapMigrate').disabled = !migrant
    $('mapOutside').textContent = outside + '마리'
    this.nearest = nearest
    $('mapFollow').disabled = !nearest
    if (nearest) {
      g.strokeStyle = '#fff'
      g.beginPath()
      g.arc(screen(nearest.p.x), screen(nearest.p.z), 6, 0, tau)
      g.stroke()
    }
    const { x, z } = this.point
    const angle = Math.atan2(controls.target.z - camera.position.z, controls.target.x - camera.position.x)
    g.save()
    g.translate(screen(x), screen(z))
    g.rotate(angle)
    g.strokeStyle = '#f3ffff'
    g.lineWidth = 1.6
    g.beginPath()
    g.arc(0, 0, 10, 0, tau)
    g.stroke()
    g.beginPath()
    g.moveTo(14, -4)
    g.lineTo(20, 0)
    g.lineTo(14, 4)
    g.fillStyle = 'white'
    g.fill()
    g.restore()
    $('mapPlace').textContent = this.name
    $('mapHere').textContent = nearest ? species[nearest.id].name + ' · ' + nearest.mode : '주변에 생물 없음'
  }
}
