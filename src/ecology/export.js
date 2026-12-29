import { species } from '../data.js'
import { resources } from './traits.js'
import { HISTORY_SECONDS } from './recording.js'

// The replay list intentionally groups events and needs footage on either side.
// Exports cover every observation in the window, including the first and
// last ticks. Keep scalar values only, independent of reusable animal slots.
export class ObservationHistory {
  #entries = []

  #expire(now) {
    const cutoff = now - HISTORY_SECONDS
    while (this.#entries.length && this.#entries[0].time < cutoff) this.#entries.shift()
  }

  record(e) {
    if (!e.subject) return
    this.#expire(e.time)
    this.#entries.push({
      time: e.time,
      clock: e.clock,
      type: e.type,
      subject: e.subject,
      first: e.first,
      partner: e.partner,
      second: e.second,
      kind: e.kind,
      fullness: e.fullness,
      stamina: e.stamina,
      flow: e.flow,
      reason: e.reason,
      pursuit: e.pursuit,
      particle: e.particle,
    })
  }

  rows(now, descriptors, filter) {
    this.#expire(now)
    return this.#entries.filter(
      ({ type }) => descriptors[type] && (filter === 'all' || descriptors[type][1] === filter)
    )
  }
}

function quoted(value) {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"'
}
function individual(key) {
  if (!key) return ''
  const [slot, generation] = key.split(':')
  return 'A' + (Number(slot) + 1) + '-' + generation
}

export function observationCsv(world, rows, descriptors, causes) {
  const { zone } = world
  const header = [
    '장면',
    '수심(m)',
    '수온(°C)',
    '경과 시간(초)',
    '모의 시각',
    '사건',
    '주체',
    '개체 번호',
    '상대',
    '상대 번호',
    '먹이',
    '포만감(%)',
    '지구력(%)',
    '해류(%)',
    '탈출 이유',
    '사냥 번호',
    '먹이 번호',
  ]
  const table = [header]
  for (const e of rows) {
    table.push([
      zone.name,
      zone.depth,
      zone.temp,
      e.time.toFixed(2),
      e.clock,
      descriptors[e.type][0],
      species[e.subject].name,
      individual(e.first),
      e.partner ? species[e.partner].name : '',
      individual(e.second),
      resources[e.kind]?.name,
      e.fullness,
      e.stamina,
      e.flow,
      causes[e.reason],
      e.pursuit || null,
      e.particle,
    ])
  }
  return '\uFEFF' + table.map((row) => row.map(quoted).join(',')).join('\r\n') + '\r\n'
}

export function saveObservations(world, rows, descriptors, causes) {
  const csv = observationCsv(world, rows, descriptors, causes)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = 'Pelagos-' + world.zone.name + '-관찰기록-' + Math.floor(world.time) + 's.csv'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
