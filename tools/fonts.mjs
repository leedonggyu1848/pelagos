import { readFileSync, readdirSync } from 'node:fs'

// Retain the publisher's original font files and Unicode ranges. Only include
// ranges used by application text, including Korean names in the guide.
export function guideFonts() {
  return {
    name: 'pelagos-guide-fonts',
    apply: 'build',
    enforce: 'pre',
    transform(css, id) {
      if (!id.endsWith('/pretendardvariable-dynamic-subset.css')) return
      const paths = readdirSync('src', { recursive: true })
        .filter((path) => /\.(?:js|css)$/.test(path))
        .map((path) => 'src/' + path)
      const text = ['index.html', ...paths].map((path) => readFileSync(path, 'utf8')).join('')
      const points = Array.from(new Set(text), (character) => character.codePointAt(0))
      return css.replace(/@font-face\s*\{[^}]+\}/g, (face) => {
        const ranges = face.match(/unicode-range:\s*([^;]+)/i)?.[1]
        if (!ranges) return face
        const used = ranges.split(',').some((range) => {
          const [first, last = first] = range
            .trim()
            .slice(2)
            .split('-')
            .map((code) => parseInt(code, 16))
          return points.some((c) => c >= first && c <= last)
        })
        return used ? face : ''
      })
    },
  }
}
