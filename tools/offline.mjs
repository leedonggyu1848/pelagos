import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { build } from 'vite'
import { species } from '../src/data.js'

const read = (f) => readFileSync(f, 'utf8')
const uri = (type, f) => 'data:' + type + ';base64,' + readFileSync(f).toString('base64')
const directory = 'dist/'
const files = readdirSync(directory + 'assets')
const entry = (ext) => {
  const matches = files.filter((f) => f.endsWith(ext))
  if (matches.length !== 1)
    throw new Error('Standalone HTML requires a single ' + ext + ' bundle. Found ' + matches.length)
  return read(directory + 'assets/' + matches[0])
}
const css = entry('.css').replace(
  /url\((?:\.\.\/|\.\/|\/)?(?:assets\/)?([\w.-]+\.woff2)\)/g,
  (_, f) => 'url(' + uri('font/woff2', directory + 'assets/' + f) + ')'
)
const images = Object.fromEntries(
  readdirSync(directory + 'art')
    .filter((n) => n.endsWith('.webp'))
    .map((f) => [f.slice(0, -5), uri('image/webp', directory + 'art/' + f)])
)
const ids = Object.keys(species)
const lighting = Buffer.concat(ids.map((id) => readFileSync(directory + 'visibility/' + id + '.bin')))
mkdirSync(directory + 'thumb/', { recursive: true })
for (const id of ids) {
  await sharp(directory + 'art/' + id + '.webp')
    .resize(180, 108, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(directory + 'thumb/' + id + '.webp')
}
const icon = uri('image/svg+xml', directory + 'shell.svg')
const licenses = [
  'three/LICENSE',
  'lucide/LICENSE',
  '@fontsource-variable/manrope/LICENSE',
  'pretendard/dist/LICENSE.txt',
]
  .map((f) => f + '\n' + read('node_modules/' + f))
  .join('\n\n')
writeFileSync('dist/THIRD_PARTY.txt', licenses)
const { output } = await build({ mode: 'standalone', logLevel: 'error', build: { write: false } })
const scripts = output.filter((asset) => asset.type === 'chunk')
if (scripts.length !== 1 || scripts[0].imports.length || scripts[0].dynamicImports.length)
  throw new Error('The portable edition must be a self-contained script')
const src = scripts[0].code.replace(/<\/script/gi, '<\\/script')
const html = read(directory + 'index.html')
  .replace(/<link rel="(?:module)?preload"[^>]+>/g, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replaceAll('./shell.svg', icon)
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<script>window.pelagosVisibility="' +
      lighting.toString('base64') +
      '";window.pelagosResources=' +
      JSON.stringify(images) +
      '</script>\n<script type="module">' +
      src +
      '</script>'
  )
  .replace(
    '</body>',
    () => '<script type="text/plain" id="third-party-licenses">' + licenses + '</script></body>'
  )
writeFileSync('Pelagos.html', html)
console.log('Pelagos.html', Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
