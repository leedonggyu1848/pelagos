// Create a labelled field plate from the studio's own WebGL captures.
// Run "node tools/study.mjs /tmp/views" and then "node tools/plate.mjs /tmp/views".
import { chromium } from 'playwright'
import { species, scenes } from '../src/data.js'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const folder = process.argv[2]
if (!folder) throw new Error('Provide the folder of screenshots from tools/study.mjs')
const embed = (file, type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
const font = embed(
  join(
    'dist/assets',
    readdirSync('dist/assets').find((f) => f.startsWith('Pretendard'))
  ),
  'font/woff2'
)
const logo = readFileSync('public/shell.svg', 'utf8')
const specimens = Object.values(species)
function group(deep, title) {
  const members = specimens.filter((s) =>
    scenes.some((area) => area.deep === deep && area.list.includes(s.id))
  )
  const rows = members
    .map((s) => {
      const source = embed(join(folder, s.id + '.png'), 'image/png')
      const n = String(specimens.indexOf(s) + 1).padStart(2, '0')
      return `<figure><img src="${source}" alt="${s.name}"><figcaption><b>${n}</b>${s.name} <i>${s.latin}</i></figcaption></figure>`
    })
    .join('')
  return `<h2>${title}<small>${members.length}종</small></h2><section>${rows}</section>`
}
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 860 },
    deviceScaleFactor: 2,
    offline: true,
  })
  await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8">
 <style>
 @font-face{font-family:P;src:url(${font}) format("woff2");font-weight:100 900}
 *{margin:0}body{background:#041621;color:#fff;font:500 19px P,sans-serif;padding:36px 40px 29px}
 header,h1,h2,figcaption,footer{display:flex;align-items:center}
 header{gap:20px}svg{width:48px}
 h1{font-size:34px;letter-spacing:-1.3px}
 strong{letter-spacing:5px;font-size:23px;border-right:1px solid #315562;padding-right:24px}
 header span{margin-left:auto;color:#acccd7;font-size:17px}
 h2{gap:14px;color:#8cf5df;font-size:24px;margin:30px 0 14px;letter-spacing:-.6px}
 h2:after{content:"";flex:1;height:1px;background:#244450}
 small{font-size:16px;color:#92b5c0;letter-spacing:0;font-weight:500}
 section{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
 figure{position:relative;overflow:hidden;border-radius:11px;box-shadow:0 0 0 1px #7890b51c}
 img{display:block;width:100%;margin:-1.28% 0}
 figcaption{padding:12px 15px 13px;gap:11px;background:#09212c;font-weight:700;letter-spacing:-.6px}
 b{color:#81decf;font-weight:600;font-size:14px;letter-spacing:1px;font-variant-numeric:tabular-nums}
 i{margin-left:auto;font:italic 16px Georgia,serif;color:#adc7d1;letter-spacing:-.2px}
 footer{color:#98b7c3;font-size:16px;justify-content:space-between;margin-top:26px}
 </style>
 <header>${logo}<strong>PELAGOS</strong><h1>고생대와 심해의 생물</h1><span>3D 표본실 &nbsp; / &nbsp; 21종</span></header>
 ${group(false, '고생대')}${group(true, '현대 심해')}
 <footer><span>모든 표본은 브라우저에서 렌더링한 3D 모델입니다. 세부 관찰을 위해 크기를 개별 조정했습니다.</span><span>V　표본실　 · 　D　세부 확대　 · 　L　조명</span></footer>
 </html>`)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode()))
  })
  await page.screenshot({
    fullPage: true,
    path: process.argv[3] || 'Pelagos-21.jpg',
    quality: 93,
    type: 'jpeg',
  })
} finally {
  await browser.close()
}
