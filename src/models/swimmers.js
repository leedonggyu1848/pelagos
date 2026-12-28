import { builder, PI, tau, sin, cos } from '../geometry.js'
import { body, clamp, blade, caudal, sides, profile } from './forms.js'

export function narrow(id) {
  const pika = id === 'pikaia'
  const b = builder()
  const { mix, geometry, eye, oval, tube, rig } = b
  const back = pika ? '#3c7f93' : '#37546f',
    sideskin = pika ? '#889aab' : '#8e9eab'
  const ivory = pika ? '#e4c6b0' : '#c1b8a8'
  const paint = (u, v, p) => {
    const h = cos(v * tau)
    const c = mix(back, sideskin, 0.69 - 0.257 * h)
    return mix(c, ivory, 0.431 * clamp(-h * 1.53) + 0.127 * sin(17.2 * p[0]) ** 4)
  }
  const stations = pika
    ? [
        [-2.595, -0.32, -0.321, 0.002],
        [-2.377, -0.132, -0.271, 0.036],
        [-1.619, 0.156, -0.128, 0.069],
        [-0.833, 0.225, -0.163, 0.087],
        [-0.133, 0.248, -0.196, 0.103],
        [0.744, 0.186, -0.207, 0.118],
        [1.36, 0.139, -0.179, 0.094],
        [1.9, 0.142, -0.044, 0.071],
        [2.22, 0.148, 0.061, 0.04],
        [2.279, 0.109, 0.108, 0.001],
      ]
    : [
        [-2.44, 0.116, 0.115, 0.002],
        [-2.1, 0.159, 0.075, 0.028],
        [-1.39, 0.182, -0.076, 0.078],
        [-0.615, 0.17, -0.147, 0.117],
        [0.34, 0.112, -0.242, 0.153],
        [1.21, 0.157, -0.145, 0.135],
        [1.716, 0.177, -0.085, 0.119],
        [2.145, 0.126, -0.026, 0.081],
        [2.199, 0.079, -0.007, 0.055],
      ]
  const shape = body(b, stations, paint, pika ? 21 : 10, 60, 24)
  // Notochord and chevron-shaped muscle blocks under a pearly integument.
  for (const s of sides) {
    const points = Array.from({ length: 52 }, (_, i) => {
      const x = -2.361 + (i * 4.362) / 51
      const [y, h, w] = shape.ring(x)
      return [x, y - 0.036 * h, s * w]
    })
    tube(points, pika ? 0.005 : 0.004, pika ? '#dfb69e' : '#b5c8d2', 18, 5)
    if (pika) {
      // The segmented region is dorsal after the reorientation of
      // Mussini et al. (2024). Thin the repeated septa with distance.
      for (let j = 0; j < 100; j++) {
        b.fringe(j)
        const x = -2.413 + j * 0.042
        const path = Array.from({ length: 9 }, (_, i) => {
          const t = i / 4 - 1
          const dx = 0.053 * cos(2.77 * t) - 0.043 * t
          return shape.at(x + dx, 1.183 + t * 0.91, s, 0.0012)
        })
        tube(
          path,
          (u) => 0.0009 + 0.0036 * sin(PI * u) ** 0.63,
          (u, v) => mix('#caa592', '#f4dac6', 0.62 * sin(PI * u)),
          18,
          5
        )
      }
      b.detail()
      // Two anterior tentacles. Eye spots are not supported by the
      // specimens. The branches point away from the ventral gut.
      oval(2.203, 0.103, s * 0.032, 0.085, 0.041, 0.036, '#8ba4ad', 18, 12)
      rig((x, y, z) => {
        const f = clamp((x - 2.234) / 0.328)
        return [0.009 * f, 0.036 * f, 0.047 * f * s, 3 * f + 0.88 * s]
      })
      tube(
        [
          [2.222, 0.11, s * 0.031],
          [2.309, 0.159, s * 0.079],
          [2.403, 0.171, s * 0.126],
          [2.504, 0.131, s * 0.16],
          [2.562, 0.094, s * 0.191],
        ],
        (u) => 0.018 - 0.014 * u,
        '#efbf94',
        18,
        7,
        18
      )
      rig(null)
      for (let j = 0; j < 9; j++) {
        const x = 1.986 - j * 0.069
        const [rx, y, z] = shape.at(x, 0.68, s)
        const h = 0.095 + 0.072 * sin((PI * (j + 1)) / 10)
        const mid = [rx - 0.024, y + 0.55 * h, z + s * 0.027]
        tube(
          [[rx, y, z], mid, [rx - 0.078, y + h, z + s * 0.049]],
          (u) => 0.016 - 0.012 * u,
          '#e9ad8c',
          18,
          6,
          7
        )
        b.detail('mid')
        tube([mid, [rx + 0.006, y + 0.93 * h, z + s * 0.059]], (u) => 0.01 - 0.007 * u, '#eabc9b', 18, 5)
        b.detail()
      }
    } else {
      eye(...shape.on(1.948, 0.07, s, -0.006), 0.038, '#c18b53', s, {
        pupil: 0.66,
        deep: 0.41,
        eyelid: '#947867',
      })
      for (let i = 0; i < 2; i++) {
        const x = 2.123 + 0.039 * i
        oval(x, 0.053, s * 0.042, 0.021, 0.038, 0.026, '#aa7765', 8, 11)
      }
    }
  }
  const finTone = (u, v) =>
    mix('#728892', pika ? '#a3bcbe' : '#b4a89f', 0.219 + 0.424 * u + 0.17 * cos(PI * 5 * v))
  // Continuous median folds meet the dorsal and ventral contour all the way
  // along the ribbon, including the tapered tip behind the last myomere.
  function fold(stations, s) {
    const edge = profile(stations)
    const x0 = stations[0][0],
      x1 = stations.at(-1)[0]
    b.sail(
      (u, v, q) => {
        const x = x0 + (x1 - x0) * v
        const [y, h] = shape.ring(x)
        const skin = y + s * h
        const end = edge(x)[0]
        const width = Math.max(0, s * (end - skin))
        const tip = skin + s * width
        return [
          x - 0.059 * u * width,
          skin - s * h * 0.31 + (tip - skin + s * h * 0.31) * u,
          q * (0.35 * h + 0.011) * (1 - u ** 0.77),
        ]
      },
      finTone,
      18,
      12,
      72
    )
  }
  if (pika) {
    fold(
      [
        [-2.581, -0.31],
        [-2.231, 0.041],
        [-1.893, 0.198],
        [-1.363, 0.467],
        [-0.972, 0.326],
        [-0.765, 0.221],
      ],
      1
    )
    fold(
      [
        [-2.593, -0.312],
        [-2.122, -0.255],
        [-1.673, -0.206],
        [-1.191, -0.234],
        [-0.254, -0.292],
        [0.442, -0.285],
        [1.354, -0.173],
      ],
      -1
    )
  } else {
    fold(
      [
        [-2.087, 0.146],
        [-1.851, 0.175],
        [-1.464, 0.342],
        [-1.059, 0.424],
        [-0.149, 0.251],
        [0.645, 0.157],
        [1.294, 0.146],
      ],
      1
    )
    const oral = (r) =>
      Array.from({ length: 29 }, (_, i) => [2.198, 0.042 + r * cos((i * tau) / 28), r * sin((i * tau) / 28)])
    tube(oral(0.059), 0.016, ivory, 8, 8)
    oval(2.197, 0.042, 0, 0.008, 0.053, 0.053, '#271710', 0, 12)
    for (let i = 0; i < 11; i++) {
      const t = (i * tau) / 11
      b.spike(
        [2.205, 0.041 + cos(t) * 0.048, sin(t) * 0.048],
        [2.23, 0.041 + 0.025 * cos(t), 0.025 * sin(t)],
        0.008,
        ivory,
        12
      )
    }
  }
  return geometry()
}

export function shark() {
  const b = builder()
  const { mix, tint, tube, eye, oval, geometry } = b
  const stations = [
    [-2.234, 0.009, 0.008, 0.002],
    [-2.089, 0.072, -0.061, 0.052],
    [-1.861, 0.119, -0.106, 0.103],
    [-1.609, 0.144, -0.113, 0.145],
    [-1.248, 0.189, -0.187, 0.199],
    [-0.638, 0.304, -0.271, 0.29],
    [-0.152, 0.411, -0.388, 0.363],
    [0.365, 0.457, -0.404, 0.377],
    [1.03, 0.409, -0.35, 0.352],
    [1.514, 0.327, -0.288, 0.299],
    [1.826, 0.245, -0.195, 0.251],
    [2.109, 0.161, -0.092, 0.19],
    [2.321, 0.119, -0.011, 0.094],
    [2.411, 0.061, 0.051, 0.003],
  ]
  const pigment = (u, v, p) => {
    const h = cos(v * tau),
      x = p[0]
    const a = clamp(1 - Math.abs((x + 0.128) / 1.87) ** 3)
    const stripe = (0.5 + 0.5 * cos(24.5 * x - 2.09 * h + 0.46 * sin(15 * x))) ** 1.73 * a
    const c = mix('#526877', '#132b42', clamp(0.14 + 0.412 * h + stripe * 0.81))
    const fall = clamp((0.1 - h) * 1.47) ** 1.31
    return tint(mix(c, '#d0c1ac', 0.88 * fall), 0.922 + 0.148 * sin(x * 11 + h) ** 4)
  }
  const shape = body(b, stations, pigment, 22, 108, 48)
  const finPaint = (u, v) => mix('#192d40', '#475b71', 0.286 + 0.289 * v + 0.093 * sin(u * 16))
  caudal(
    b,
    [
      [-0.583, -2.398, -2.398],
      [-0.496, -2.368, -2.212],
      [-0.301, -2.272, -1.996],
      [-0.089, -2.244, -1.747],
      [0.048, -2.268, -1.617],
      [0.216, -2.341, -1.912],
      [0.443, -2.582, -2.17],
      [0.633, -2.806, -2.524],
      [0.69, -2.813, -2.813],
    ],
    (u, v) => mix('#35404a', '#69727a', 0.47 * (1 - v) + 0.23 * cos(tau * u)),
    0.123
  )
  blade(
    b,
    [
      [0, -0.236, 0.699, 0.332, 0, 0.121],
      [0.196, -0.183, 0.527, 0.462, 0, 0.082],
      [0.537, -0.107, 0.358, 0.652, 0, 0.047],
      [0.871, -0.144, 0.113, 0.852, 0, 0.022],
      [0.96, -0.162, -0.017, 0.908, 0, 0.011],
      [1, -0.137, -0.137, 0.924, 0, 0],
    ],
    finPaint
  )
  blade(
    b,
    [
      [0, -1.325, -0.761, 0.142, 0, 0.061],
      [0.484, -1.227, -0.973, 0.248, 0, 0.04],
      [1, -1.293, -1.293, 0.356, 0, 0],
    ],
    finPaint,
    { n: 13, m: 14 }
  )
  blade(
    b,
    [
      [0, -1.436, -0.942, -0.107, 0, 0.043],
      [0.47, -1.341, -1.15, -0.183, 0, 0.022],
      [1, -1.41, -1.41, -0.266, 0, 0],
    ],
    finPaint,
    { n: 10, m: 12 }
  )
  for (const s of sides) {
    blade(
      b,
      [
        [0, 0.53, 1.157, -0.16, 0.238, 0.071],
        [0.214, 0.402, 1.084, -0.269, 0.446, 0.058],
        [0.489, 0.359, 0.881, -0.439, 0.705, 0.045],
        [0.839, 0.303, 0.566, -0.701, 0.961, 0.024],
        [0.968, 0.243, 0.392, -0.779, 1.064, 0.014],
        [1, 0.269, 0.269, -0.789, 1.084, 0],
      ],
      finPaint,
      { s, wave: 0.145, phase: 1.527 }
    )
    blade(
      b,
      [
        [0, -0.713, -0.26, -0.194, 0.144, 0.053],
        [0.526, -0.695, -0.485, -0.389, 0.306, 0.037],
        [1, -0.714, -0.714, -0.545, 0.413, 0],
      ],
      finPaint,
      { s, wave: 0.071, phase: 0.968, n: 15, m: 13 }
    )
    for (let j = 0; j < 5; j++) {
      const x = 1.126 + 0.072 * j
      const path = Array.from({ length: 14 }, (_, i) => {
        const t = i / 13
        return shape.on(x - 0.028 * sin(t * PI), 0.127 - t * (0.365 - j * 0.012), s, 0.004)
      })
      tube(path, (u) => 0.002 + 0.012 * sin(PI * u) ** 0.51, '#08111c', 0, 8)
      tube(
        path.map(([x, y, z]) => [x + 0.023, y, z + s * 0.006]),
        (u) => 0.019 * sin(PI * u) ** 0.63,
        '#677481',
        8,
        8
      )
    }
    const lip = Array.from({ length: 19 }, (_, i) => {
      const u = i / 18
      return shape.on(1.822 + 0.277 * u, -0.119 + 0.055 * u - 0.013 * cos(PI * u), s, 0.002)
    })
    tube(lip, (u) => 0.002 + 0.023 * sin(PI * u) ** 0.57, '#30171a', 0, 8)
    oval(...shape.on(1.774, -0.174, s, -0.066), 0.284, 0.069, 0.114, '#c1af9d', 0, 26, 0.191)
    eye(...shape.on(2.052, 0.086, s, -0.007), 0.047, '#947b48', s, {
      eyelid: '#625c53',
      tilt: 0.37,
      deep: 0.41,
    })
    oval(...shape.on(2.284, 0.025, s, -0.002), 0.026, 0.01, 0.008, '#262327', 8, 9, 0.39)
  }
  return geometry()
}
