// Capture the real offline WebGL replay against its simulation clock.
// Requires Chrome and ffmpeg. Neither is required to run Pelagos itself.
import { chromium } from 'playwright'
import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { WaterSound } from '../src/audio.js'
const fps = 24
const shots = [
  [
    'cambrian',
    'anomalocaris',
    'capture',
    0.57,
    1.66,
    0.5,
    '아노말로카리스',
    '앞부속지로 마렐라를 잡아 배 쪽의 둥근 입으로 옮깁니다.',
    '화석을 바탕으로 한 추정',
  ],
  [
    'cambrian',
    'anomalocaris',
    'slip',
    0.52,
    1.45,
    0.5,
    '삼엽충을 놓치는 경우',
    '단단한 등껍데기가 앞부속지 사이로 빠져나갑니다.',
    '비교 실험  1 / 2',
  ],
  [
    'cambrian',
    'anomalocaris',
    'crush',
    0.52,
    2.1,
    0.5,
    '삼엽충 껍데기를 부순다면?',
    '화석 연구로는 어려웠을 동작입니다. 이 실험에서만 껍데기가 세 번에 걸쳐 깨집니다.',
    '가상 실험  2 / 2',
  ],
  [
    'devonian',
    'dunkleo',
    'capture',
    0.51,
    1.97,
    0.5,
    '둔클레오스테우스',
    '머리 갑옷과 아래턱을 함께 벌려 먹이를 물고 턱판으로 자릅니다.',
    '턱의 기능을 바탕으로 한 추정',
  ],
  [
    'permian',
    'helicoprion',
    'capture',
    0.47,
    2.01,
    0.5,
    '헬리코프리온',
    '턱을 여닫을 때마다 나선형 이빨이 두족류를 안쪽으로 당겨 자릅니다.',
    '턱의 기능을 바탕으로 한 추정',
  ],
  [
    'midnight',
    'angler',
    'capture',
    0.58,
    1.15,
    0.5,
    '심해아귀',
    '턱을 앞으로 내밀고 가까운 먹이를 빨아들이는 수조 관찰을 참고했습니다.',
    '수조 관찰을 바탕으로 한 재현',
  ],
  [
    'hadal',
    'snailfish',
    'capture',
    0.54,
    0.99,
    0.5,
    '마리아나꼼치',
    '입 바로 앞의 옆새우를 물과 함께 빨아들입니다.',
    '해구의 섭식 관찰을 바탕으로 한 재현',
  ],
]
const folder = mkdtempSync(join(tmpdir(), 'pelagos-film-'))
const silent = join(folder, 'video.mp4'),
  pcm = join(folder, 'audio.pcm')
const out = resolve(process.argv[2] || 'Pelagos-feeding.mp4')
const url = pathToFileURL(resolve('Pelagos.html')).href
const browser = await chromium.launch({ channel: 'chrome' })
const cues = []
let frames = 0
const encoder = spawn(
  'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-vf',
    'format=yuv420p',
    '-c:v',
    'libx264',
    '-crf',
    '20',
    '-preset',
    'fast',
    silent,
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] }
)
const encoded = once(encoder, 'close')
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  await page.goto(url)
  await page.locator('#loading').waitFor({ state: 'detached' })
  await page.locator('#play').click()
  for (const [index, [zone, id, event, lead, after, rate, title, caption, basis]] of shots.entries()) {
    await page.goto(url + '#zone=' + zone + '&encounter=' + id + '&event=' + event)
    await page.locator('body.macroReplay').waitFor({ state: 'attached' })
    const info = await page.evaluate(
      async (labels) => {
        const $ = (id) => document.getElementById(id)
        const pct = (el) => parseFloat(el.style.left) / 100
        const mark = pct($('replayMark'))
        const duration = 2.45 / (1 - mark)
        if (Math.abs(duration - parseFloat($('replayTotal').textContent)) > 0.06)
          throw Error('Incomplete replay')
        const marks = [...document.querySelectorAll('#biteMarks i')].map((el) => (pct(el) - mark) * duration)
        const canvas = document.createElement('canvas')
        canvas.width = 1280
        canvas.height = 720
        const c = canvas.getContext('2d', { alpha: false })
        const seek = $('replaySeek')
        seek.step = 'any'
        const { title, caption, basis, index, count, event, rate } = labels
        await document.fonts.load('650 35px "Pretendard Variable"', title + caption + basis)
        const accent = event === 'crush' ? '#ffc08b' : '#8df3e3'
        const shade = c.createLinearGradient(0, 0, 0, 720)
        for (const [at, opacity] of [
          [0, 0.63],
          [0.18, 0],
          [0.65, 0],
          [0.89, 0.64],
          [1, 0.9],
        ])
          shade.addColorStop(at, 'rgba(3,13,22,' + opacity + ')')
        function label(text, x, y, size, color, weight = 550, spacing = 0) {
          c.font = weight + ' ' + size + 'px "Manrope Variable","Pretendard Variable",sans-serif'
          c.fillStyle = color
          c.letterSpacing = spacing + 'px'
          c.shadowColor = 'rgba(0,12,22,.85)'
          c.shadowBlur = 6
          c.fillText(text, x, y, 1188)
          c.shadowBlur = 0
        }
        window.frameAt = async ({ t, progress }) => {
          seek.value = 1000 * (mark + t / duration)
          seek.dispatchEvent(new Event('input'))
          await new Promise(requestAnimationFrame)
          c.drawImage($('world'), 0, 0, 1280, 720)
          c.fillStyle = shade
          c.fillRect(0, 0, 1280, 720)
          label('PELAGOS', 44, 55, 20, '#f4fdfc', 800, 4)
          label('0' + (index + 1) + '    /    0' + count, 203, 54, 17, accent, 650)
          c.textAlign = 'right'
          label(basis + '     ·     ' + rate + '×', 1234, 54, 20, accent, 680)
          c.textAlign = 'left'
          label(title, 44, 621, 40, 'white', 720)
          label(caption, 46, 666, 24, '#e4f1f1', 510)
          const x = 46,
            width = 1188
          c.fillStyle = '#fff3'
          c.fillRect(x, 692, width, 3)
          c.fillStyle = accent
          c.fillRect(x, 692, width * progress, 3)
          for (const m of marks)
            c.fillRect(x + (width * (m + labels.lead)) / (labels.lead + labels.after) - 1.5, 687, 3, 13)
          return canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
        }
        return { marks, name: $('replayName').textContent }
      },
      { title, caption, basis, index, count: shots.length, event, rate, lead, after }
    )
    console.log((frames / fps).toFixed(2), info.name, info.marks)
    if (event === 'crush' && info.marks.length !== 3) throw Error('Missing fractures')
    const start = frames / fps
    cues.push([event === 'slip' ? 'escape' : 'capture', false, 0, 1.5, rate, start + lead / rate])
    for (const hit of info.marks)
      cues.push(['fracture', event === 'crush', 0, 1.3, rate, start + (lead + hit) / rate])
    const n = Math.round(((lead + after) * fps) / rate)
    for (let i = 0; i < n; i++) {
      const data = await page.evaluate((args) => window.frameAt(args), {
        t: -lead + (i * rate) / fps,
        progress: i / (n - 1),
      })
      if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain')
      if (errors.length) throw errors[0]
      frames++
    }
    await page.keyboard.press('Escape')
    await page.locator('body.replaying').waitFor({ state: 'detached' })
  }
  encoder.stdin.end()
  if ((await encoded)[0] !== 0) throw Error('Video encoding failed')
  // Render synchronized water and bite sounds with the game's own audio graph.
  await page.addScriptTag({ content: 'window.WaterSound=' + WaterSound.toString() })
  const track = await page.evaluate(
    async ({ length, cues }) => {
      const ctx = new OfflineAudioContext(2, length, 48000)
      const sound = new window.WaterSound()
      sound.start(ctx)
      clearInterval(sound.interval)
      sound.master.gain.value = 0.47
      for (const cue of cues) sound.schedule(...cue)
      const rendered = await ctx.startRendering()
      const data = new DataView(new ArrayBuffer(length * 4))
      for (let side = 0; side < 2; side++) {
        const values = rendered.getChannelData(side)
        for (let i = 0; i < length; i++)
          data.setInt16(4 * i + side * 2, Math.max(-32767, Math.min(32767, values[i] * 32767)), true)
      }
      const bytes = new Uint8Array(data.buffer)
      let result = ''
      for (let i = 0; i < bytes.length; i += 24576)
        result += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)))
      return result
    },
    { length: Math.round((48000 * frames) / fps), cues }
  )
  writeFileSync(pcm, Buffer.from(track, 'base64'))
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    silent,
    '-f',
    's16le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-i',
    pcm,
    '-af',
    'afade=in:d=0.17,afade=out:st=' + (frames / fps - 0.48) + ':d=0.47',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    out,
  ])
  console.log(out, frames, 'frames', frames / fps, 's')
} finally {
  if (encoder.exitCode == null) encoder.kill()
  await browser.close()
  rmSync(folder, { recursive: true, force: true })
}
