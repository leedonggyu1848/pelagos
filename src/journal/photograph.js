// The two canvases are sampled synchronously before either encoder yields.
// The print keeps the full viewport. A landscape preview is centered around
// the subject, even for a portrait phone or a shot made off-centre.
const encode = (canvas, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('사진을 만들 수 없습니다.'))),
      'image/jpeg',
      quality
    )
  })
function preview(source, point) {
  const { width, height } = source
  const w = Math.min(width, height * 1.62)
  const h = w / 1.62
  const x = Math.min(width - w, Math.max(0, (width * point.x) / innerWidth - w / 2))
  const y = Math.min(height - h, Math.max(0, (height * point.y) / innerHeight - h / 2))
  const thumb = document.createElement('canvas')
  thumb.width = Math.min(500, Math.round(w))
  thumb.height = Math.round(thumb.width / 1.62)
  thumb.getContext('2d').drawImage(source, x, y, w, h, 0, 0, thumb.width, thumb.height)
  return thumb
}
export async function expose(o, row, snapshot) {
  const { point: shot, moments } = snapshot
  const canvas = o.photoCanvas()
  const [image, thumb] = await Promise.all([encode(canvas, 0.95), encode(preview(canvas, row), 0.85)])
  const id = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  return { id, species: shot.species, shot, moments: moments.map((m) => m.behavior), image, thumb }
}
