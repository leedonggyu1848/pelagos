import { builder, vec, cos, sin, PI, tau } from '../geometry.js'
import { body, sides, clamp } from './forms.js'

// The coxal plates overlap like shingles. They cover seven pairs of
// thoracic legs, including two shorter anterior grasping pairs.
function amphipod(giant) {
  const b = builder()
  const pale = giant ? '#ffe3c3' : '#fceac0'
  const warm = giant ? '#db845c' : '#c18c36'
  const core = giant ? '#92544e' : '#a4793a'
  const wash = (u, v, [x, y, z]) => {
    const mottling =
      0.179 * cos(7.22 * x + 1.16 * cos(8.267 * y)) + 0.136 * sin(11.63 * y + 8.33 * x + 0.749 * z)
    return b.mix(warm, pale, clamp(0.433 + 0.436 * y + mottling))
  }
  const shell = body(
    b,
    giant
      ? [
          [-2.013, -0.401, -0.486, 0.077],
          [-1.849, -0.163, -0.513, 0.157],
          [-1.531, 0.156, -0.369, 0.243],
          [-1.146, 0.491, -0.214, 0.31],
          [-0.546, 0.813, -0.071, 0.407],
          [-0.044, 0.904, 0.059, 0.433],
          [0.516, 0.865, 0.128, 0.401],
          [1.142, 0.707, 0.047, 0.372],
          [1.446, 0.557, 0.031, 0.329],
          [1.758, 0.329, -0.046, 0.226],
          [1.944, 0.122, 0.009, 0.077],
        ]
      : [
          [-2.032, -0.612, -0.704, 0.048],
          [-1.823, -0.344, -0.555, 0.165],
          [-1.525, -0.103, -0.477, 0.198],
          [-1.062, 0.338, -0.168, 0.281],
          [-0.55, 0.598, 0.014, 0.333],
          [-0.137, 0.721, 0.052, 0.356],
          [0.61, 0.688, 0.081, 0.331],
          [1.042, 0.571, 0.13, 0.29],
          [1.496, 0.36, 0.044, 0.239],
          [1.759, 0.193, -0.027, 0.184],
          [1.917, 0.068, 0.021, 0.04],
        ],
    (u, v, p) => b.mix(core, wash(u, v, p), 0.67),
    1,
    79,
    32
  )
  const limits = [-1.893, -1.662, -1.382, -1.077, -0.768, -0.411, -0.002, 0.389, 0.73, 1.042, 1.327, 1.537]
  for (let i = 0; i < limits.length - 1; i++) {
    const x = limits[i],
      w = limits[i + 1] - x
    const skirt = giant
      ? [0.078, 0.073, 0.065, 0.13, 0.187, 0.146, 0.104, 0.107, 0.119, 0.16, 0.166]
      : [0.031, 0.043, 0.061, 0.091, 0.136, 0.181, 0.158, 0.087, 0.091, 0.102, 0.121]
    b.grid(
      16,
      34,
      (u, v) => {
        const theta = (v * 2 - 1) * (2.147 + 0.231 * sin(PI * u))
        const f = (1 - cos(theta)) * 0.5
        const fx = (x + w * 0.5) * 0.231
        const along = x + w * u + fx * f - 0.069 * (1 - u) + 0.059 * f * sin(PI * u)
        const h = 0.028 + 0.061 * Math.sqrt(Math.max(0, sin(PI * u))) + 0.019 * (1 - u)
        const p = shell.at(along, theta, 1, h)
        p[1] -= skirt[i] * f * f * (0.561 + 0.439 * sin(PI * u))
        return p
      },
      (u, v, p) => {
        const edge = Math.min(u, v, 1 - u, 1 - v)
        const bright = b.mix(pale, wash(u, v, p), clamp(edge * 13.71))
        return b.tint(bright, 1 - 0.13 * sin(PI * u) + 0.157 * cos(u * 6.07 + 0.322))
      },
      76
    )
  }
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const x = 1.464 - i * 0.329
      const [yc, ry, rz] = shell.ring(x)
      const h = giant ? 0.323 : 0.231
      // A round tipped coxal plate extends below each thoracic segment.
      b.sail(
        (u, v, q) => {
          const z =
            rz * (0.412 + 0.741 * Math.sin(PI * 0.719 * u)) + 0.038 + (0.019 + 0.022 * sin(PI * u)) * q
          const span = (0.157 + (0.032 * i) / 6) * Math.sqrt(Math.max(0, (1 - u ** 5) * (1 - (1 - u) ** 4)))
          return [
            x + (2 * v - 1) * span + 0.031 * x * (1 - u) + 0.083 * x * u - 0.048 * u,
            yc + 0.34 * ry - u * (1.13 * ry + h),
            s * z,
          ]
        },
        (u, v, p) =>
          b.tint(
            b.mix(pale, wash(u, v, p), clamp(Math.min(1 - u, v, 1 - v) * 14)),
            0.884 + 0.143 * sin(u * 6.1)
          ),
        77,
        16,
        16
      )
    }
    // Mandibles, palps and two independently waving antennae.
    for (let i = 0; i < 5; i++) {
      const x = 1.607 + i * 0.041
      const a = giant ? 0.092 : 0.12
      b.rig((x, y, z, u) => [0.028 * u, 0.033 * u, s * 0.039 * u, i * 1.31])
      b.spine(
        [
          [x, 0.197, s * a],
          [x + 0.042, 0.028, 0.189 * s],
          [x + 0.113, -0.115, 0.151 * s],
          [x + 0.037, -0.197, 0.033 * s],
        ],
        0.069,
        wash,
        1,
        13,
        8
      )
      b.rig(null)
    }
    for (let i = 0; i < 2; i++) {
      const y = 0.113 - 0.109 * i,
        reach = (giant ? 0.661 : 1.495) - 0.16 * i
      b.rig((x, y, z, u) => [0.018 * u, 0.167 * u * u, s * 0.173 * u * u, s * 1.322 + 0.89 * i + 3.111 * u])
      b.tube(
        [
          [1.751, y + 0.011, 0.121 * s],
          [2.033, y - 0.087, 0.136 * s],
          [1.87 + reach * 0.64, y - 0.211 - 0.139 * i, 0.227 * s],
          [1.87 + reach, y - 0.493 - i * 0.355, 0.359 * s],
        ],
        (u) => 0.038 * (1 - u) ** 0.881 * (1.03 + 0.087 * cos(23 * tau * u)),
        (u) => b.mix(warm, pale, 0.561 + 0.231 * cos(23 * u * tau)),
        1,
        8,
        68
      )
      b.rig(null)
    }
    for (let i = 0; i < 7; i++) {
      const x = 1.516 - i * 0.322
      const [yc, ry, rz] = shell.ring(x)
      const h = yc - 0.616 * ry
      const z = rz * 0.721
      const t = i / 6
      const aft = i > 3
      const step = aft ? -0.187 - 0.243 * (i - 4) : 0.146 - 0.036 * i
      const drop = giant ? 0.763 + t * 0.666 : 0.593 + t * 0.392
      const fz = z + 0.121 + 0.119 * t
      b.rig((x, y, z) => {
        const reach = clamp((h - y) / drop)
        return [
          reach * (aft ? 0.183 : 0.116),
          0.052 * reach,
          s * 0.089 * reach,
          1.328 * i + s * 0.884 - 0.182 * y,
        ]
      })
      const root = [x, h + 0.206, s * z]
      const joint = [x + 0.087, h - 0.265, s * fz]
      const elbow = [x + step, h - 0.55 * drop, s * (fz + 0.079)]
      const wrist = [x + step + (aft ? -0.133 : 0.046), h - 0.69 * drop, s * (fz + 0.087)]
      b.tube(
        [root, [x + 0.029, h - 0.091, s * (fz - 0.022)], joint],
        (u) => (giant ? 0.139 : 0.098) * (0.721 + 0.193 * sin(PI * u) + 0.142 * cos(u * 3.14159)),
        wash,
        76,
        10,
        12
      )
      for (const [p, q, r] of [
        [joint, elbow, giant ? 0.105 : 0.074],
        [elbow, wrist, giant ? 0.081 : 0.049],
      ]) {
        b.tube(
          [
            p,
            vec(...p)
              .lerp(vec(...q), 0.36)
              .toArray(),
            q,
          ],
          [r * 0.762, r, r * 0.591],
          (u, v, p) => b.mix(wash(u, v, p), pale, 0.389),
          76,
          10
        )
        b.oval(...p, r * 0.776, r * 0.83, r * 0.82, pale, 76, 8)
        for (let j = 0; j < 3; j++) {
          const v = vec(...p).lerp(vec(...q), 0.233 + j * 0.262)
          b.spike(v.toArray(), [v.x - 0.074, v.y - 0.113, v.z + s * 0.097], 0.009, pale, 1)
        }
      }
      const sign = aft ? 1 : -1
      b.spine(
        [
          wrist,
          [wrist[0] - 0.027 * sign, h - 0.876 * drop, wrist[2] + s * 0.013],
          [wrist[0] + sign * 0.117, h - drop, wrist[2] + s * 0.043],
        ],
        giant ? 0.059 : 0.038,
        pale,
        12,
        13,
        8
      )
      b.rig(null)
    }
    for (let i = 0; i < 3; i++) {
      const x = -0.766 - 0.246 * i,
        y = shell.ring(x)[0] - 0.233
      const z = s * (0.134 + 0.053 * i)
      b.rig((x, y, z, u) => [0.276 * u, 0.143 * u, s * 0.087 * u, 2.096 * i])
      for (const k of sides)
        b.spine(
          [
            [x, y, z],
            [x - 0.121, y - 0.226, z],
            [x - 0.448 - 0.073 * k, y - 0.516 + 0.079 * k, z + 0.054 * s * k],
          ],
          0.052,
          '#e5bc80',
          11,
          9,
          7
        )
      b.rig(null)
      const tail = giant ? -0.337 : -0.53
      const a = [-1.654 - 0.081 * i, tail + 0.081 * i, 0.134 * s]
      for (const k of sides)
        b.spine(
          [
            a,
            [-1.987, tail - 0.051 + 0.094 * i, 0.136 * s],
            [
              -2.421 - 0.106 * i - 0.034 * k,
              tail - 0.599 + 0.167 * i + 0.073 * k,
              (0.102 + 0.069 * i + 0.036 * k) * s,
            ],
          ],
          0.074,
          pale,
          76,
          12,
          8
        )
    }
  }
  return b.geometry()
}

export const alicella = () => amphipod(true)
export const hirondellea = () => amphipod(false)
