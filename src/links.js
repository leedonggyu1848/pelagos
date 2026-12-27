// Fragments work both on Pages under a project prefix and on file://.
// replaceState keeps keyboard navigation out of the browser's Back stack.
export function markZone(zone) {
  history.replaceState(history.state, '', '#zone=' + zone.slug)
}

export function returnToZone(zone, ...keys) {
  const params = new URLSearchParams(location.hash.slice(1))
  if (keys.some((key) => params.has(key))) markZone(zone)
}
