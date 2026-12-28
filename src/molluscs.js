import { builder, cos, sin, tau, PI } from './geometry.js'
import { sides, profile, clamp } from './models/forms.js'
import { shelled } from './models/cephalopods.js'

export function mollusc(id) {
  return id === 'dumbo' ? dumbo() : shelled(id)
}

// The outer bell continues into the arm web as one loft, with scalloped
// radial ridges. Every sucker follows the local phase of its bearing arm.
function dumbo() {
  const b = builder()
  const { rig, eye, grid, mix, oval, sail, tint, geometry } = b
  const peach = '#e2aba3',
    pink = '#d29197',
    white = '#f2caba',
    blue = '#a791ac'
  const ridge = profile([
    [0, 0.002, 1.001, -0.156],
    [0.065, 0.262, 0.972, -0.152],
    [0.131, 0.483, 0.872, -0.121],
    [0.221, 0.649, 0.716, -0.081],
    [0.313, 0.742, 0.486, -0.014],
    [0.423, 0.792, 0.209, 0.007],
    [0.511, 0.869, 0.008, 0.009],
    [0.593, 0.984, -0.157, 0],
    [0.709, 1.12, -0.276, 0],
    [0.85, 1.336, -0.356, 0],
    [1, 1.826, -0.382, 0],
  ])
  function web(u, v, under = 0) {
    const a = v * tau
    const [r, y, x] = ridge(u)
    const t = clamp((u - 0.36) / 0.64)
    const arm = (0.5 + 0.5 * cos(8 * a)) ** (2.4 + 3.64 * t)
    const indent = (0.5 - 0.5 * cos(8 * a)) ** 0.412
    const flare = t ** 2.42 * (0.193 - 0.515 * indent)
    const radius = r + flare + 0.129 * sin(a * 3 + 0.376) * t - 0.027 * under + 0.085 * arm * sin(PI * t)
    const rise =
      0.292 * arm * sin(PI * t) ** 1.13 + 0.143 * sin(3 * a + 0.36) * t ** 1.82 - 0.228 * t ** 11 * arm
    const depth = 0.112 + 0.174 * arm * sin(PI * t) ** 0.79 + 0.051 * arm * t ** 3
    return [x + radius * cos(a), y + rise - depth * under - 0.013 * t * t * sin(15 * a), radius * sin(a)]
  }
  const wave = (u, v) => {
    const f = clamp((u - 0.359) / 0.641)
    return [0.087 * f * cos(v * tau), 0.113 * f ** 1.5, 0.098 * f * sin(v * tau), v * tau * 2 - 2.249 * f]
  }
  rig((x, y, z, u, v) => wave(u, v))
  const skin = (u, v) => {
    const t = clamp((u - 0.33) / 0.67)
    const a = v * tau
    const high = (0.5 + 0.5 * cos(8 * a)) ** 3
    const c = mix(pink, blue, t ** 0.61 * 0.784 * (1 - high))
    return mix(c, white, 0.143 + 0.349 * t * (high + 0.411 * t) + 0.074 * sin(a * 6) * sin(PI * u))
  }
  grid(63, 208, (u, v) => web(u, v), skin, 11, true)
  rig((x, y, z, u, v) => wave(u * 0.464 + 0.536, v))
  grid(
    23,
    208,
    (u, v) => web(0.536 + 0.464 * u, v, 1),
    (u, v) => mix('#ab7273', peach, 0.679 + 0.172 * cos(v * tau * 8)),
    11,
    true
  )
  rig((x, y, z, u, v) => wave(1, v))
  grid(
    12,
    624,
    (u, v) => {
      const p = web(1, v, 0.5 - 0.5 * cos(u * PI))
      const lip = sin(PI * u) * (0.05 + 0.013 * (0.5 + 0.5 * cos(96 * tau * v)) ** 2)
      return [p[0] + lip * cos(v * tau), p[1], p[2] + lip * sin(v * tau)]
    },
    (u, v) =>
      mix(
        peach,
        white,
        0.212 + 0.169 * cos(v * tau * 8) + 0.631 * (0.5 + 0.5 * cos(96 * tau * v)) ** 2 * sin(PI * u) ** 2
      ),
    11,
    true
  )
  rig(null)
  grid(
    14,
    144,
    (u, v) => {
      const [x, y, z] = web(0.536, v, 1)
      return [x * u, y * u - 0.292 * (1 - u) - 0.059 * sin(PI * u), z * u]
    },
    (u, v) => mix('#c08a84', '#b67476', 0.5 + 0.39 * sin(tau * v * 8)),
    11,
    true
  )
  oval(0.067, -0.315, 0, 0.097, 0.044, 0.108, '#66414b', 11, 14)
  for (const s of sides) {
    // Separate, rounded mantle fins with a thick base and a thin, pliable margin.
    rig((x, y, z, u) => [-0.076 * u, 0.23 * u ** 1.293, s * 0.081 * u, 0.164 + u * 0.868])
    sail(
      (u, v, q) => {
        const width = 0.491 * sin(PI * u ** 1.374) ** 0.39 + 0.106 * (1 - u)
        const fold = 0.031 * (v - 0.53) * sin(PI * u)
        return [
          -0.192 - 0.147 * u + (v - 0.5) * 1.72 * width,
          0.588 + 0.498 * u - 0.089 * (v - 0.5) * width + q * (0.164 + 0.052 * (1 - u)) * (1 - u ** 5) + fold,
          s * (0.298 + 0.937 * u + 0.064 * sin(PI * u) + 0.037 * q * (1 - u)),
        ]
      },
      (u, v) => tint(mix(pink, '#f4d0bf', 0.25 + 0.19 * u + 0.181 * cos(v * PI)), 0.818 + 0.221 * u),
      11,
      36,
      36
    )
    rig(null)
    oval(
      0.441,
      0.415,
      s * 0.429,
      0.203,
      0.19,
      0.183,
      (u, v) => mix(pink, peach, 0.13 + 0.091 * cos(v * tau)),
      11,
      29
    )
    eye(0.524, 0.437, s * 0.538, 0.078, '#743f44', s, {
      pupil: 0.734,
      eyelid: '#ae7075',
      deep: 0.539,
      tilt: 0.598,
      aspect: 1.05,
    })
  }
  for (let i = 0; i < 8; i++) {
    const v = i / 8,
      a = v * tau
    // The central depression is geometry and remains visible from below.
    for (let j = 0; j < 14; j++) {
      const u = 0.579 + (0.409 * j) / 13
      const [cx, cy, cz] = web(u, v, 0.988)
      const size = 0.067 - 0.015 * (j / 13) ** 0.756
      const turn = 0.111 + 0.898 * (j / 13) ** 3
      rig(() => wave(u, v))
      grid(
        6,
        10,
        (p, q) => {
          const r = size * [0.022, 0.411, 0.579, 0.766, 0.978, 1.01, 0.692][Math.round(p * 6)]
          const drop = size * [0.144, 0.316, 0.53, 0.582, 0.409, -0.028, -0.66][Math.round(p * 6)]
          const x = r * cos(q * tau),
            z = r * sin(q * tau)
          const offset = drop * sin(turn) + x * cos(turn)
          return [
            cx + offset * cos(a) - z * sin(a),
            cy + x * sin(turn) - drop * cos(turn) - size * 0.043,
            cz + offset * sin(a) + z * cos(a),
          ]
        },
        (u) => mix('#9d6460', '#f9d4bb', Math.min(1, 0.152 + 1.471 * u)),
        11,
        true
      )
    }
    rig(null)
  }
  const g = geometry()
  // Sample the same scalloped rim that carries the suckers. The
  // swimming web can flex independently on each of the eight arms.
  g.userData.web = Array.from({ length: 8 }, (_, i) =>
    [0.85, 1].map((t) => ({
      point: web(t, i / 8, 1),
      joint: wave(t, i / 8),
    }))
  )
  return g
}
