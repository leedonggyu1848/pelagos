import sharp from 'sharp'
import { readdirSync } from 'node:fs'
const source = (id) =>
  sharp(process.env.GEN + '/' + readdirSync(process.env.GEN).find((f) => f.startsWith('exec-' + id)))
const save = (img, name) => img.webp({ quality: 92 }).toFile('public/art/' + name + '.webp')
for (const [id, name] of Object.entries({
  ee02: 'anomalocaris',
  '7f36': 'cambrian',
  ab46: 'abyss',
  f2dc: 'reef',
}))
  await save(source(id), name)
for (const [id, names, ys] of [
  ['27b9', 'trilobite opabinia pikaia marrella ortho saca', [0, 340, 680, 1024]],
  ['ba72', 'dunkleo shark bothrio ammonite scorpion conodont', [0, 340, 676, 1024]],
  ['fded', 'angler lantern viper shrimp dumbo isopod', [0, 336, 644, 1024]],
]) {
  for (const [i, name] of names.split(' ').entries()) {
    if (name === 'scorpion') continue
    const row = i >> 1
    const {
      data,
      info: { width, height },
    } = await source(id)
      .extract({ left: (i % 2) * 768 + 4, width: 760, top: ys[row] + 3, height: ys[row + 1] - ys[row] - 6 })
      .raw()
      .toBuffer({ resolveWithObject: true })
    const low = id === 'fded' ? 124 : 32
    for (let j = 3; j < data.length; j += 4)
      data[j] = Math.min(255, Math.max(0, ((data[j] - low) * 255) / (228 - low)))
    await save(
      sharp(data, { raw: { width, height, channels: 4 } })
        .trim({ threshold: 8 })
        .resize(580),
      name
    )
  }
}
for (const [id, x, w] of [
  ['comb', 0, 681],
  ['crown', 681, 775],
  ['vampire', 1457, 715],
]) {
  await save(source('0d9a').extract({ left: x, top: 0, width: w, height: 724 }).resize(410), id)
}
