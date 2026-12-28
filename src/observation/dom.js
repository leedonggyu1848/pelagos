export const $ = (id) => document.getElementById(id)
export const setText = (el, text) => {
  if (el && el.textContent !== String(text)) el.textContent = text
}
