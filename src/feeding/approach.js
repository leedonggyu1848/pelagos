import { strike } from '../behavior/controller.js'
import { overBed } from '../ecology/benthic.js'
import { clamp } from '../ecology/habitat.js'
import { vec } from '../geometry.js'

// Predict from the mouth, using seconds of lead and a fraction of burst
// speed. A vertical mouth offset matters when aiming at a moving target.
const faces = (cosine, near, wait) => (w, a, b, d, front) =>
  (front > cosine || d < near) && a.attackTime > wait
const predict = (speed, min, max) => (a, d) => clamp(d / speed, min, max)
const pace = (before, during) => (a, active) => a.profile.burst * (active ? during : before)

const pursuit = {
  range: (a) => 1.03 + 0.23 * a.length,
  ready: faces(0.58, 0.56, 0.28),
  lead: (a, d) => clamp(d / (a.profile.burst + 0.5), 0.04, 0.83) * 0.81,
  compensate: true,
  span: 0.61,
  delay: 1.57,
  pilotSpan: 0.68,
  pilotReach: 0.29,
  speed: pace(0.67, 1),
  approach: () => '추적 중',
  attack: '돌진',
}
const ambush = {
  ...pursuit,
  range: () => 2.65,
  ready: faces(0.58, 0.56, 0.09),
  span: 0.67,
  wait: true,
  approach: () => '매복 중',
  speed: (a, active) => (active ? a.profile.burst : 0.32),
}
const patterns = {
  pursuit,
  ambush,
  jet: { ...pursuit, span: 0.79 },
  lure: { ...ambush, attack: '턱을 내밀어 흡입', pilotSpan: ambush.span },
  gulp: {
    ...pursuit,
    range: () => 1.686,
    span: 0.819,
    attack: '큰입으로 삼키기',
    align: (a) => {
      a.goal.y += 0.071 * a.length * a.grip
    },
  },
  envelop: {
    ...pursuit,
    range: () => 1.48,
    ready: (w, a, b) => b.p.y < a.p.y - 0.07 * a.length && overBed(w, a, b.p) && a.attackTime > 0.28,
    span: 0.81,
    pilotSpan: 0.81,
    pilotReach: 0.53,
    align: (a, b, active) => {
      a.goal.y = b.p.y + a.length * (active ? 0.18 : 0.32)
    },
    speed: pace(0.56, 0.87),
    approach: () => '먹이 위로 하강',
    attack: '팔 사이 막으로 덮기',
  },
  suction: {
    ...pursuit,
    range: (a) => 0.248 * a.length + 0.429,
    ready: faces(0.469, 0.463, 0.113),
    lead: predict(3.198, 0.036, 0.599),
    span: 0.465,
    pilotSpan: 0.465,
    pilotReach: 0.31,
    delay: 1.03,
    speed: pace(0.583, 0.915),
    approach: () => '가슴지느러미로 접근',
    attack: '입을 벌려 흡입',
  },
  stilts: {
    ...pursuit,
    range: () => Infinity,
    ready: (w, a, b, d, front) => a.attempt === 0 && a.attackTime > 0.111 && (front > 0.14 || d < 0.61),
    lead: predict(2.79, 0.035, 0.328),
    compensate: false,
    span: 0.624,
    delay: 0,
    speed: (a, active) => (active ? a.profile.burst : a.profile.cruise),
    approach: () => '지느러미 접기',
    attack: '짧은 돌진',
  },
  upward: {
    ...pursuit,
    range: () => 1.187,
    ready: (w, a, b, d, front) => a.gaze > 0.716 && (front > 0.34 || d < 0.52),
    lead: predict(2.86, 0.043, 0.55),
    span: 0.548,
    delay: 1.14,
    speed: pace(0.468, 0.948),
    approach: (a) => (a.gaze < 0.71 ? '위쪽을 주시' : '눈을 앞으로 회전'),
    attack: '먹이 흡입',
  },
  crush: {
    ...pursuit,
    range: () => 0.52,
    ready: faces(0.36, 0.295, 0.19),
    lead: null,
    compensate: false,
    span: 0.85,
    delay: 1.34,
    speed: (a, active, d) => a.profile.burst * clamp(0.94 * d, 0.31, 0.861),
    approach: () => '완족동물 접근',
    attack: '껍데기 깨물기',
  },
  hover: {
    ...pursuit,
    range: () => 1.414,
    ready: faces(0.416, 0.55, 0.17),
    lead: predict(2.7, 0.076, 0.64),
    compensate: false,
    span: 0.558,
    delay: 1.046,
    speed: pace(0.597, 0.914),
    approach: () => '먹이층 접근',
    attack: '먹이 흡입',
  },
}
for (const p of Object.values(patterns)) Object.freeze(p)
export function approachPattern(strategy, override) {
  if (override != null && !Object.hasOwn(patterns, override)) return null
  return patterns[override ?? strategy] ?? pursuit
}

const offset = vec()
export function intercept(w, a) {
  if (a.unseen > 0) {
    a.goal.copy(a.observed).addScaledVector(a.observedVelocity, Math.min(a.unseen, 0.45))
    a.action = 'search'
    a.mode = '시야에서 놓침'
    return a.profile.cruise * 1.42
  }
  const b = a.hunting
  const p = a.profile.feeding.pattern
  const d = offset.subVectors(b.p, a.mouth).length()
  const front = offset.dot(a.axis) / Math.max(0.01, d)
  const range = p.range(a)
  if (a.strike <= 0 && a.strikeDelay <= 0 && d < range && p.ready(w, a, b, d, front))
    strike(w, a, b, p.span, p.delay)
  const active = a.strike > 0
  a.goal.copy(b.p)
  if (p.lead) a.goal.addScaledVector(b.vel, p.lead(a, d))
  if (p.compensate) a.goal.y -= a.profile.offset * a.length
  p.align?.(a, b, active)
  if (p.wait && !active && d > range) a.goal.lerp(a.p, 0.54)
  a.action = active ? 'strike' : p.wait ? 'wait' : 'chase'
  a.mode = active ? p.attack : p.approach(a)
  return p.speed(a, active, d)
}
