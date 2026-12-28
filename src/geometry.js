// Swimmers face local +X, rooted specimens grow along +Y.
// The last four vertex attributes encode the excursion and phase of a joint.
import * as T from 'three'
// Preserve full-precision positions for picking and the baked visibility
// signature. Half floats retain subpixel joint motion and HDR pigments.
// Keep offline geometry bakes in float32 irrespective of the Node runtime.
const compact = typeof WebGL2RenderingContext !== 'undefined' && typeof Float16Array !== 'undefined'
const Appearance = compact ? T.Float16BufferAttribute : T.Float32BufferAttribute
export const { sin, cos, PI, pow, abs, sqrt } = Math,
  tau = 2 * PI
export const vec = (x, y, z) => new T.Vector3(x, y, z)
export function randomSource(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function builder() {
  const xyz = [],
    colors = [],
    indices = [],
    styles = [],
    motion = [],
    coords = [],
    seams = [],
    feet = [],
    rocks = [],
    patches = []
  const cache = new Map()
  let joint = null
  let range = 'far'
  // Like rig(), this affects only patches built until the next reset.
  // Keep the full mesh (including hidden anatomy) intact in every case.
  function detail(limit = 'far') {
    range = limit
  }
  function fringe(i) {
    // Preserve a stable subset of each row when its spacing falls below
    // one pixel. Never change the random stream or the near-mesh topology.
    detail(i % 4 === 0 ? 'far' : i % 2 === 0 ? 'mid' : 'near')
  }
  function color(c) {
    if (typeof c === 'object') return c
    if (!cache.has(c)) cache.set(c, new T.Color(c))
    return cache.get(c)
  }
  function tint(c, s) {
    return color(c).clone().multiplyScalar(s)
  }
  function mix(a, b, s) {
    return color(a).clone().lerp(color(b), s)
  }
  function rig(f) {
    joint = f
  }
  // A walking chain shares one toe target, with zero influence at its root.
  // Negative joint slots below the ribbon indices are reserved for feet.
  function leg(tip, phase, weight) {
    const index = feet.length
    feet.push({ tip: vec(...tip), phase })
    rig((x, y, z, u) => [weight(x, y, z, u), phase, Math.sign(z), -64 - index])
  }
  function grid(n, m, point, paint, kind = 0, wrap = false) {
    if (!Number.isInteger(kind) || kind < 0 || kind > 255) throw new Error('Invalid surface code ' + kind)
    const start = xyz.length / 3,
      k = m + 1
    patches.push([start, n, m, kind, range])
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < k; j++) {
        if (wrap && j === m) {
          const index = start + i * k
          seams.push(index, index + m)
          for (const [arr, n] of [
            [xyz, 3],
            [colors, 3],
            [styles, 1],
            [motion, 4],
          ]) {
            for (let l = 0; l < n; l++) arr.push(arr[index * n + l])
          }
          coords.push(Math.round((i / n) * 65535), 65535)
          continue
        }
        const u = i / n,
          v = j / m,
          p = point(u, v, i, j)
        const c = color(typeof paint === 'function' ? paint(u, v, p) : paint)
        coords.push(Math.round(u * 65535), Math.round(v * 65535))
        xyz.push(...p)
        colors.push(c.r, c.g, c.b)
        styles.push(kind)
        motion.push(...(joint ? joint(...p, u, v) : [0, 0, 0, 0]))
        if (i < n && j < m) {
          const a = start + i * k + j,
            b = start + i * k + ((j + 1) % k)
          indices.push(a, b, a + k, b, b + k, a + k)
        }
      }
  }
  // Only solid outcrops carry weight. Decorative fragments, sponges
  // and fronds can have the very same material as the underlying rock.
  function rock(...args) {
    grid(...args)
    rocks.push(patches.at(-1))
  }
  function oval(cx, cy, cz, a, b, c, paint, kind = 0, n = 16, rot = 0) {
    const cs = cos(rot),
      sn = sin(rot)
    grid(
      Math.ceil(n * 0.65),
      n,
      (u, v) => {
        const x = -a * cos(PI * u),
          y = b * sin(PI * u) * cos(tau * v)
        return [cx + x * cs - y * sn, cy + x * sn + y * cs, cz + c * sin(PI * u) * sin(tau * v)]
      },
      paint,
      kind,
      true
    )
  }
  function hull(rings, paint, kind = 0, m = 24) {
    // x, vertical center, vertical radius, lateral radius, optional z
    grid(
      rings.length - 1,
      m,
      (_, v, i) => {
        const [x, y, h, w, z = 0] = rings[i]
        return [x, y + h * cos(tau * v), z + w * sin(tau * v)]
      },
      paint,
      kind,
      true
    )
  }
  function tube(path, radius, paint, kind = 0, m = 8, n = 0) {
    let ps = path.map((p) => vec(...p))
    if (n) ps = new T.CatmullRomCurve3(ps).getPoints(n)
    if (Array.isArray(radius) && radius.length !== ps.length) {
      throw new RangeError(
        'Expected a tube radius for each of ' + ps.length + ' path samples, received ' + radius.length
      )
    }
    let axis = vec(0, 0, 1)
    const frames = ps.map((p, i) => {
      const tangent = ps[Math.min(i + 1, ps.length - 1)]
        .clone()
        .sub(ps[Math.max(0, i - 1)])
        .normalize()
      if (abs(tangent.dot(axis)) > 0.997) axis = vec(0, 1, 0)
      const y = axis.clone().cross(tangent).normalize()
      axis = tangent.clone().cross(y).normalize()
      return [y, axis]
    })
    grid(
      ps.length - 1,
      m,
      (u, v, i) => {
        const r = typeof radius === 'function' ? radius(u) : Array.isArray(radius) ? radius[i] : radius
        return ps[i]
          .clone()
          .addScaledVector(frames[i][0], r * cos(tau * v))
          .addScaledVector(frames[i][1], r * sin(tau * v))
          .toArray()
      },
      paint,
      kind,
      true
    )
  }
  function spike(a, b, r, paint, kind = 0) {
    tube([a, b], [r, 0.0005], paint, kind, 7)
  }
  // A shallow scleral socket, a striated iris and a convex cornea. All catch
  // the same world-space light as the head. No painted dots on the pupil.
  function eye(x, y, z, r, iris = '#af854a', s = 1, opts = {}) {
    const { pupil = 0.61, deep = 0.56, eyelid = '#473833', tilt = 0.12, aspect = 0.96, elevation = 0 } = opts
    const up = sin(elevation),
      across = cos(elevation)
    const sections = []
    for (let i = 0; i <= 8; i++) {
      const r = (pupil * i) / 8
      sections.push([r, 0.864 - 0.499 * r * r, i < 7 ? '#020609' : '#091219'])
    }
    sections.push(
      [pupil + 0.014, 0.864 - 0.499 * pupil * pupil, iris],
      [0.82, 0.535, iris],
      [0.88, 0.484, iris],
      [0.927, 0.445, '#19130f'],
      [0.965, 0.432, '#2c2017'],
      [1.039, 0.457, eyelid],
      [1.115, 0.368, eyelid],
      [1.211, 0.183, eyelid],
      [1.341, -0.321, eyelid]
    )
    function ring(radius, h, v) {
      const a = tau * v,
        dx = r * radius * cos(a),
        dy = r * radius * sin(a) * aspect
      const dz = (r * h * deep) / 0.6 - tilt * dx
      return [x + dx + r * h * tilt, y + dy * across + dz * up, z + s * (dz * across - dy * up)]
    }
    const saved = joint
    // Encode eye radius only for an otherwise unrigged eye. Leave the
    // eyelid fixed and preserve any existing articulated eye stalk.
    for (const [lo, hi, kind] of [
      [0, 8, 2],
      [8, 13, 13],
      [13, 17, 8],
    ]) {
      if (!saved) joint = kind === 8 ? null : () => [0, 0, 0, 48 + r * 16]
      grid(
        hi - lo,
        36,
        (u, v, i) => ring(...sections[i + lo].slice(0, 2), v),
        (u, v) => sections[lo + Math.round(u * (hi - lo))][2],
        kind,
        true
      )
    }
    joint = saved
  }
  // A round-ended flexible rib in a closed sheet. At t=0 and t=1 its
  // cross-section vanishes, so both sides share the exact same silhouette.
  function sail(profile, paint, kind = 9, n = 28, m = 26) {
    grid(
      n,
      m,
      (u, v) => {
        const a = tau * v
        return profile(u, 0.5 + 0.5 * cos(a), sin(a))
      },
      (u, v, p) => (typeof paint === 'function' ? paint(u, 0.5 + 0.5 * cos(tau * v), p) : paint),
      kind,
      true
    )
  }
  function spine(path, r, paint, kind = 12, n = 8, m = 9) {
    tube(path, (t) => r * (0.009 + 0.991 * (1 - t) ** 0.86), paint, kind, m, n)
  }
  function geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new Appearance(colors, 3))
    g.setAttribute('kind', new T.Uint8BufferAttribute(styles, 1))
    g.setAttribute('uv', new T.Uint16BufferAttribute(coords, 2, true))
    g.setAttribute('joint', new Appearance(motion, 4))
    g.userData.patches = patches
    if (rocks.length) g.userData.rocks = rocks
    if (feet.length) g.userData.feet = feet
    g.setIndex(indices)
    g.computeVertexNormals()
    const normal = g.attributes.normal
    const a = vec(),
      b = vec()
    for (let i = 0; i < seams.length; i += 2) {
      const left = seams[i],
        right = seams[i + 1]
      a.fromBufferAttribute(normal, left).add(b.fromBufferAttribute(normal, right)).normalize()
      normal.setXYZ(left, a.x, a.y, a.z)
      normal.setXYZ(right, a.x, a.y, a.z)
    }
    if (compact) g.setAttribute('normal', new Appearance(normal.array, 3))
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
  return {
    grid,
    rock,
    oval,
    hull,
    tube,
    spike,
    spine,
    sail,
    eye,
    rig,
    leg,
    detail,
    fringe,
    tint,
    mix,
    geometry,
  }
}
