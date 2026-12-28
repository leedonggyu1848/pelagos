// Print the exact P0 rows used by the spreadsheet, with space for handwritten results.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const md = readFileSync('docs/qa/checklist.md', 'utf8')
const links = Object.fromEntries(
  [...md.matchAll(/^\[([\w-]+)\]: (https:\/\/\S+)$/gm)].map(([, id, url]) => [id, url])
)
const rows = md
  .split('\n')
  .filter((line) => line.includes('| P0 |'))
  .map((line) => {
    const [link, , , name, start, steps, expect] = line
      .slice(1, -1)
      .split('|')
      .map((s) => s.trim())
    const [, id, ref] = link.match(/^\[(SM-\d+)\]\[([\w-]+)\]$/)
    assert(links[ref] && expect)
    return { id, url: links[ref], name, start, steps, expect }
  })
assert.equal(rows.length, 16)
const font = readFileSync(
  'node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2',
  'base64'
)
const logo = readFileSync('public/shell.svg', 'utf8').replace('#86f4e0', '#007b74')
const esc = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const row = (entry) => `
  <section>
    <div class="item">
      <a href="${esc(entry.url)}">${entry.id}</a>
      <strong>${esc(entry.name)}</strong>
      <small>${esc(entry.start)}</small>
    </div>
    <div class="test">
      <p>${esc(entry.steps)}</p>
      <p><b>확인</b> ${esc(entry.expect)}</p>
    </div>
    <div class="mark">
      <div><i></i>통과 <i></i>실패</div>
      <div><i></i>차단 <i></i>해당 없음</div>
      <div class="memo">메모</div>
    </div>
  </section>`

const sheet = (page, title, tip) => `
  <article>
    <header>
      <div class="logo">${logo} PELAGOS <span>QA</span></div>
      <div>빠른 점검　 /　 P0　　<b>0${page}</b>　/　02</div>
    </header>
    <h1>${title}</h1>
    <div class="meta"><b>버전</b><b>기기 · 브라우저</b><b>담당자</b><b>확인일</b></div>
    <div class="head"><span>검사 항목 · 시작 조건</span><span>실행 순서와 통과 기준</span><span>판정 · 결함 ID</span></div>
    ${rows
      .slice((page - 1) * 8, page * 8)
      .map(row)
      .join('')}
    <aside>${tip}</aside>
    <footer>
      <span>검사 ID를 누르면 시작 화면이 열립니다. 결과는 QA 시트에 옮겨 적으세요.</span>
      <a href="https://github.com/leedonggyu1848/pelagos/tree/main/docs/qa">전체 QA 시트 열기 ↗</a>
    </footer>
  </article>`

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ offline: true })
  await p.emulateMedia({ media: 'print' })
  await p.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><title>PELAGOS · 빠른 점검 16개</title><style>
    @page {size: A4 portrait; margin:0}
    @font-face{font-family:Field;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}
    *{box-sizing:border-box}
    body,h1,p{margin:0}
    body{font:13px/1.4 Field,sans-serif;color:#0c3148;-webkit-print-color-adjust:exact;word-break:keep-all}
    article{width:210mm;height:296mm;padding:10mm 11mm 8mm;break-after:page;display:flex;flex-direction:column}
    article:last-child{break-after:auto}
    header,footer,.logo,.mark div{display:flex;align-items:center}
    header,footer{justify-content:space-between;color:#476275}
    header{font-size:12px}
    header b{color:#007b74;font-size:16px}
    .logo{font-size:16px;font-weight:810;letter-spacing:3px;color:#102f45}
    .logo svg{width:31px;height:31px;margin-right:9px}
    .logo span{border-left:1px solid #a7bbc5;letter-spacing:1px;color:#087b70;padding-left:12px;margin-left:9px}
    h1{font-size:27px;margin:8px 0 13px;letter-spacing:-.5px}
    .meta{display:grid;grid-template-columns:1.1fr 1.6fr 1fr 1fr;gap:16px;margin-bottom:18px}
    .meta b{border-bottom:1px solid #acc4cf;font-size:11px;font-weight:600;color:#526e7d;padding:6px 0}
    section,.head{display:grid;grid-template-columns:23% 58% 19%;align-items:center}
    .head{height:30px;background:#0b3148;color:white;font-size:12px;font-weight:620}
    .head span{padding-left:10px}
    section{flex:1;border-bottom:1px solid #ccdee6}
    .item,.test,.mark{padding:0 10px}
    a,b{color:#00756c;font-weight:740}
    strong,small{display:block}
    strong{font-size:14px;margin:2px 0 4px;line-height:1.2}
    small{font-size:11.5px;color:#496476;line-height:1.25}
    .item a{font-size:11px;letter-spacing:.8px}
    .test{border-left:1px solid #dfe9ee;font-size:13px;line-height:1.33}
    .test p+p{color:#355569;margin-top:5px}
    .mark{font-size:11px;line-height:1.1;color:#28485a}
    .mark div+div{margin-top:8px}
    i{display:inline-block;width:11px;height:11px;margin-right:4px;border:1px solid #7696a7;border-radius:2px}
    i+i{margin-left:11px}
    .mark .memo{padding:7px 0;color:#627b8a;border-bottom:1px solid #c3d6de;font-size:10px}
    aside{padding:9px 12px;margin-top:14px;background:#e6f7f3;color:#085f59;font-weight:620;font-size:12.5px}
    footer{font-size:11px;margin-top:13px}
  </style><body>
  ${sheet(1, '탐험과 관찰', 'WebGL 2와 하드웨어 가속을 확인하세요. 개인 일지 보호를 위해 별도 테스트 프로필과 기본 설정으로 시작합니다.')}
  ${sheet(2, '섭식과 생활, 해양 탐사 일지', 'SM-11~14는 같은 프로필에서 이어서 진행하세요. 실시간 관찰 중에만 목격이 기록됩니다.')}
  </body></html>`)
  await p.evaluate(() => document.fonts.ready)
  const fits = await p.evaluate(() =>
    [...document.querySelectorAll('section')].every((cell) =>
      [...cell.children].every((c) => c.offsetHeight <= cell.offsetHeight && c.scrollWidth <= c.clientWidth)
    )
  )
  assert(fits, 'P0 문구가 행 높이를 초과합니다.')
  await p.pdf({
    path: 'docs/qa/Pelagos-quick.pdf',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
  })
} finally {
  await browser.close()
}
