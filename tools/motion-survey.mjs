// A longer, optional check for rare deflections and jumps outside the
// reference scenes. Emit the same columns as docs/motion-results-measurements.csv.
import assert from 'node:assert/strict'
import { scenes, species } from '../src/data.js'
import { seabed } from '../src/terrain.js'
import { Ecosystem, STEP } from '../src/ecology/world.js'
import { Habitat } from '../src/ecology/habitat.js'

const counts = [56, 12, 96]
const rows = new Map()
function record(id, population) {
  const key = population + '/' + id
  if (!rows.has(key))
    rows.set(key, {
      zones: new Set(),
      actions: new Set(),
      ticks: 0,
      moving: 0,
      sideward: 0,
      streak: [0, '', '', ''],
      jump: [-1],
      bank: 0,
      ride: 0,
      flip: 0,
      capped: 0,
    })
  return rows.get(key)
}

for (const zone of scenes) {
  const h = new Habitat(zone)
  if (!h.pelagic) {
    const m = seabed({}, zone.index, h)
    m.geometry.dispose()
    m.material.dispose()
  }
  for (const population of counts) {
    const w = Ecosystem.live(zone, new Habitat(zone, h), { population })
    const subjects = w.animals.map((a) => ({
      a,
      row: record(a.id, population),
      beat: a.heartbeat,
      streak: 0,
    }))
    const seconds = population === 56 ? 180 : 60
    for (let tick = 0; tick < seconds / STEP; tick++) {
      w.tick()
      for (const subject of subjects) {
        const { a, row } = subject
        const frequency = (a.heartbeat - subject.beat) / STEP
        subject.beat = a.heartbeat
        if (a.respawn > 0 || a.entering > 0 || w.time < 3) {
          subject.streak = 0
          continue
        }
        row.ticks++
        row.zones.add(zone.slug)
        row.actions.add(a.action)
        // Preserve the degree conversion used for the original survey.
        row.bank = Math.max(row.bank, Math.abs(a.bank) * 57.296)
        const jump = a.p.distanceTo(a.lastPosition) / a.length
        if (jump > row.jump[0]) row.jump = [jump, zone.slug, w.time, a.slot, a.mode]
        if (a.riding || a.anchored || a.flip > 0) {
          if (a.riding) row.ride++
          else if (!a.anchored) row.flip++
          subject.streak = 0
          continue
        }
        if (a.profile.stride && frequency > 9.3999) row.capped++
        const dx = a.p.x - a.lastPosition.x,
          dz = a.p.z - a.lastPosition.z
        const travel = Math.hypot(dx, dz)
        const moving = travel / STEP > 0.5 * a.profile.cruise
        if (moving) row.moving++
        const forward = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)
        if (moving && forward < travel * Math.SQRT1_2) {
          row.sideward++
          const span = ++subject.streak * STEP
          if (span > row.streak[0]) row.streak = [span, zone.slug, w.time, a.slot]
        } else subject.streak = 0
      }
    }
  }
  console.error(zone.slug, 'sampled', counts.join('/'))
}

function field(v) {
  if (typeof v === 'number') return +v.toFixed(4)
  return /[",\r\n]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v
}
console.log(
  '\uFEFF생물,id,설정 개체 수,해역,유효 틱,방향 비교 틱,45도 초과 틱,45도 초과 비율(%),' +
    '최장 연속(초),최장 종료 해역,최장 종료(초),최장 슬롯,최대 이동(몸길이/틱),최대 이동 해역,' +
    '최대 이동 시각(초),최대 이동 슬롯,당시 표시 상태,최대 좌우 기울기 절댓값(도),동승 틱,' +
    '의도적 역추진 틱,보행 주기 상한 틱,관측 행동'
)
for (const [id, animal] of Object.entries(species)) {
  for (const count of counts) {
    const r = record(id, count)
    assert(r.ticks > 0 && r.jump[0] >= 0, id + ' missing observations at ' + count)
    const values = [
      animal.name,
      id,
      count,
      [...r.zones].join(' '),
      r.ticks,
      r.moving,
      r.sideward,
      r.moving ? (100 * r.sideward) / r.moving : '',
      ...(r.moving ? r.streak : ['', '', '', '']),
      ...r.jump,
      r.bank,
      r.ride,
      r.flip,
      r.capped,
      [...r.actions].join(' '),
    ]
    console.log(values.map(field).join(','))
  }
}
