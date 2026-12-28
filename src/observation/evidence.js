import { evidence } from '../fauna/evidence.js'

// Links are resolved only on request. The full text of each note is bundled
// with the offline dive, including the qualifications about other species.
export function researchNote(id) {
  const { basis, finding, scope, sources } = evidence[id]
  return `<details class="research">
    <summary>연구 근거 <span>${basis}</span></summary>
    <p>${finding}</p>
    <p><strong>이 장면에서는</strong> ${scope}</p>
    <div>${sources.map(({ label, url }) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('')}</div>
  </details>`
}
