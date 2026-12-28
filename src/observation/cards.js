import { species } from '../data.js'
import { thumbnail } from '../resources.js'
import { descriptors } from './captions.js'

export function cards(icon, items) {
  return items.map(
    ({ id, type, title, hash }) =>
      `<a href="${hash}" data-example="${id}-${type}" class="exampleCard">
      <img loading="lazy" src="${thumbnail(id)}" alt="">
      <span><b>${title}</b><small class="${descriptors[type][1]}">${species[id].name} · ${descriptors[type][0]}</small></span>
      <span class="watchIcon">${icon('play')}</span>
    </a>`
  )
}
export function linkCards(items, show) {
  document.querySelectorAll('#examples [data-example]').forEach((link, i) => {
    link.onclick = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      event.preventDefault()
      show(items[i])
    }
  })
}
