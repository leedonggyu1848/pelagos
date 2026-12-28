import { clamp, smoothstep } from '../ecology/habitat.js'
import { processing } from './processing.js'

// The remaining time on the captured body is the only running clock.
// Sample once per tick, including the contact tick and jumps in a lab.
export function mealPhase(handling) {
  const { profile, prey, phase } = handling
  if (phase.remaining === prey.swallow) return phase
  phase.remaining = prey.swallow
  const t = (phase.t = clamp(1 - prey.swallow / profile.span, 0, 1))
  const stroke = clamp((t - 0.15) / 0.77, 0, 1) * profile.strokes
  const f = (phase.stroke = stroke % 1)
  phase.load = smoothstep(t, 0, 0.18) * (1 - smoothstep(t, 0.88, 1))
  phase.hits = Math.min(profile.strokes, Math.floor(stroke + 0.47))
  // A moving whorl still draws prey in as the jaw reopens.
  const progress =
    Math.floor(stroke) +
    (profile === processing.whorl
      ? 0.62 * smoothstep(f, 0.24, 0.58) + 0.38 * smoothstep(f, 0.73, 1)
      : smoothstep(f, 0.38, 0.68))
  phase.fraction = profile.strokes ? progress / profile.strokes : 0
  return phase
}
