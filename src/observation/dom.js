import { ago, elapsed } from './captions.js'

export const $ = (id) => document.getElementById(id)
export const setText = (el, text) => {
  if (el && el.textContent !== String(text)) el.textContent = text
}
export function eventTime(now, at) {
  return `<time data-at="${at}" title="시작 후 ${elapsed(at)}">${ago(now, at)}</time>`
}
export function updateTimes(box, now) {
  for (const time of box.querySelectorAll('time[data-at]')) {
    setText(time, ago(now, Number(time.dataset.at)))
  }
}
