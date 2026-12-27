import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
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
const src = entry('.js').replace(/<\/script/gi, '<\\/script')
const html = read(directory + 'index.html')
  .replace(/<link rel="preload"[^>]+>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replaceAll('./shell.svg', icon)
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<script>window.pelagosVisibility="' +
      readFileSync(directory + 'visibility.bin').toString('base64') +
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
console.log('Pelagos.html', Math.round(html.length / 1024) + ' KiB')
