// Read back the rendered vertices. This tests the actual shader (including
// low-detail meshes' shared vertex attributes) without duplicating it in JS.
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'

const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.route('http://models.test/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>',
      })
    if (!/^\/(src|node_modules\/three\/build)\/[a-z0-9./-]+\.js$/i.test(path)) return route.abort()
    return route.fulfill({
      path: fileURLToPath(new URL('..' + path, import.meta.url)),
      contentType: 'text/javascript',
    })
  })
  await page.goto('http://models.test/')
  await page.evaluate(async () => {
    const { modelFor } = await import('/src/models/library.js')
    const { species } = await import('/src/data.js')
    const { livingMaterial } = await import('/src/shaders.js')
    const { setSurface } = await import('/src/models/material.js')
    const gl = document.createElement('canvas').getContext('webgl2')
    const program = gl.createProgram()
    function compile(type, source) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    compile(
      gl.VERTEX_SHADER,
      `#define attribute in
      #define varying out
      in vec3 position,normal,color;
      in vec2 uv;
      const mat4 modelMatrix=mat4(1.),projectionMatrix=mat4(1.),viewMatrix=mat4(1.);
    ` + livingMaterial({}, 0, 0).vertexShader
    )
    compile(gl.FRAGMENT_SHADER, 'out vec4 color; void main(){color=vec4(1.);}')
    gl.transformFeedbackVaryings(program, ['wpos'], gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.enable(gl.RASTERIZER_DISCARD)
    const buffers = {},
      destination = gl.createBuffer()
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    const sites = {}
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i)
      sites[name.split('[')[0]] = gl.getUniformLocation(program, name)
    }
    window.prepare = (id) => {
      const geometry = modelFor(id, [id])
      const { attributes } = geometry
      const m = livingMaterial({ time: { value: 0 } }, species[id].bend, 0)
      setSurface(m, id, {})
      m.uniforms.pose.value = species[id].pose || 0
      for (const [name, attr] of Object.entries(attributes)) {
        const i = gl.getAttribLocation(program, name)
        if (i < 0) continue
        gl.bindBuffer(gl.ARRAY_BUFFER, (buffers[name] ??= gl.createBuffer()))
        gl.bufferData(gl.ARRAY_BUFFER, attr.array, gl.STATIC_DRAW)
        gl.enableVertexAttribArray(i)
        const type = attr.isFloat16BufferAttribute
          ? gl.HALF_FLOAT
          : attr.array instanceof Uint8Array
            ? gl.UNSIGNED_BYTE
            : attr.array instanceof Uint16Array
              ? gl.UNSIGNED_SHORT
              : gl.FLOAT
        gl.vertexAttribPointer(i, attr.itemSize, type, attr.normalized, 0, 0)
      }
      const { data, width, height } = m.uniforms.ribbons.value?.image ?? {
        data: new Float32Array(32),
        width: 2,
        height: 4,
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data)
      const n = attributes.position.count
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, destination)
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, n * 12, gl.STREAM_READ)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, destination)
      const pose = (sample) => {
        for (const [key, loc] of Object.entries(sites)) {
          if (key === 'ribbons') continue
          const value = sample[key] ?? m.uniforms[key]?.value ?? 0
          if (typeof value === 'number') gl.uniform1f(loc, value)
          else {
            const items = value.toArray?.() ?? value
            const width = key === 'feet' ? 3 : key === 'webLift' ? 1 : items.length
            gl['uniform' + width + 'fv'](loc, items)
          }
        }
        gl.beginTransformFeedback(gl.POINTS)
        gl.drawArrays(gl.POINTS, 0, n)
        gl.endTransformFeedback()
        const xyz = new Float32Array(n * 3)
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, xyz)
        const error = gl.getError()
        if (error || !xyz.every(Number.isFinite))
          throw Error(
            id + ' invalid vertex pass ' + error + ' at ' + xyz.findIndex((x) => !Number.isFinite(x))
          )
        return xyz
      }
      return { pose, n, geometry, material: m, ...attributes }
    }
  })
  // Opposite earlier and later turns bend the trunk behind a stable
  // skull. Measure the real vertices, including a pupil and its socket.
  const bend = await page.evaluate(() => {
    const { pose, position, kind, joint, n } = window.prepare('lantern')
    const left = pose({ turns: [0, 0, 0, 0] })
    const right = pose({ turns: [0.86, -0.69, 1, 0.27] })
    let pupil = 0,
      socket = 0,
      tail = 0,
      trunk = 0
    for (let j = 0; j < n; j++) {
      const x = position.getX(j)
      const dz = right[3 * j + 2] - left[3 * j + 2]
      if (x < -2.41) tail = Math.max(tail, dz)
      if (Math.abs(x - 0.15) < 0.2) trunk = Math.min(trunk, dz)
      if (kind.getX(j) === 2 && joint.getW(j) > 48)
        pupil = Math.max(pupil, Math.abs(right[3 * j] - left[3 * j]))
      if (kind.getX(j) === 8 && x > 1.45) socket = Math.max(socket, Math.abs(dz))
    }
    return { pupil, socket, tail, trunk }
  })
  assert(
    bend.pupil > 0.011 && bend.socket < 0.0001 && bend.trunk < -0.004 && bend.tail > 0.12,
    JSON.stringify(bend)
  )
  console.log('Pupil, socket, forebody and tail deformation passed', bend)
  const signal = await page.evaluate(() => {
    const { pose, n } = window.prepare('kiwa')
    const idle = pose({})
    const neutral = pose({ activity: [0, 0, 0, 0] })
    const raised = pose({ activity: [0, 0, 0, 1] })
    let lift = 0,
      offset = 0
    for (let i = 0; i < n; i++) {
      lift = Math.max(lift, raised[3 * i + 1] - neutral[3 * i + 1])
      offset = Math.max(offset, Math.abs(idle[3 * i + 1] - neutral[3 * i + 1]))
    }
    return { lift, offset }
  })
  assert(signal.lift > 0.19 && signal.offset < 0.00001, JSON.stringify(signal))
  console.log('Social display raises the front appendages and is neutral in the studio', signal)
  const ingestion = await page.evaluate(() => {
    const { pose, position, n } = window.prepare('shark')
    const neutral = pose({})
    const brace = pose({ meal: [1, 0, 0, 0], cycle: 3.9 })
    const recoil = pose({ meal: [1, 0.8, 0, 0], cycle: 3.9 })
    const lift = pose({ meal: [0, 0, 0.9, 0] })
    const belly = pose({ meal: [0, 0, 0, 0.9] })
    let fore = 0,
      aft = 0,
      tail = 0,
      lip = 0
    for (let j = 0; j < n; j++) {
      const x = position.getX(j),
        y = j * 3 + 1
      if (x > 1.78) lip = Math.max(lip, Math.abs(neutral[y] - lift[y]))
      if (Math.abs(x - 0.96) < 0.18) fore = Math.max(fore, belly[y] - lift[y])
      if (Math.abs(x - 0.04) < 0.18) aft = Math.max(aft, lift[y] - belly[y])
      if (x < -1.3) tail = Math.max(tail, Math.abs(brace[y + 1] - recoil[y + 1]))
    }
    return { fore, aft, tail, lip }
  })
  assert(
    ingestion.lip < 0.0001 && ingestion.fore > 0.03 && ingestion.aft > 0.03 && ingestion.tail > 0.008,
    JSON.stringify(ingestion)
  )
  console.log('Recoil, fixed lips and ordered throat and abdomen pulses passed', ingestion)
  const fixed = await page.evaluate(() => {
    const stats = {}
    for (const id of ['platycrinites', 'riftia', 'pompeii', 'osedax', 'neospirifer']) {
      const { pose, position: p, kind, n } = window.prepare(id)
      let roots = 0,
        drift = 0,
        wall = 0,
        crossings = 0
      for (let k = 0; k <= 12; k++) {
        const x = 0.184,
          z = -0.132
        const result = pose({ bite: k / 12, cycle: k * 1.31, lean: [x, z], fan: [1, 0] })
        for (let j = 0; j < n; j++) {
          const y = p.getY(j),
            s = kind.getX(j)
          const a = result[3 * j],
            b = result[3 * j + 1],
            c = result[3 * j + 2]
          const fixed =
            id === 'neospirifer'
              ? s === 36
              : id === 'osedax'
                ? s === 66
                : id === 'pompeii'
                  ? s === 8
                  : y < -1.7
          if (fixed) {
            roots++
            drift = Math.max(drift, Math.hypot(a - p.getX(j), b - y, c - p.getZ(j)))
          }
          if (id === 'riftia' && (s === 54 || s === 56) && b < 0.84) {
            const t = Math.min(1, Math.max(0, (b + 0.73) / 1.92))
            const amount = 4 * t * t * (3 - 2 * t)
            wall = Math.max(wall, Math.hypot(a - x * amount, c - z * amount))
            crossings++
          }
          if (id === 'pompeii' && s >= 62 && s <= 64 && b < -0.164) {
            wall = Math.max(wall, Math.hypot(a, c))
            crossings++
          }
        }
      }
      stats[id] = { roots, drift, wall, crossings }
    }
    return stats
  })
  for (const [id, { roots, drift, wall, crossings }] of Object.entries(fixed)) {
    assert(roots > 0 && drift < 1e-5, id + ' moved its attached base by ' + drift)
    if (id === 'pompeii' || id === 'riftia')
      assert(crossings > 0 && wall < (id === 'pompeii' ? 0.23 : 0.16), id + ' tube penetration ' + wall)
  }
  console.log('Rendered roots, hinges and tube clearances passed at 13 contractions in strong crossflow')

  const glow = await page.evaluate(async () => {
    const { Mesh, Vector3 } = await import('three')
    const { scenes } = await import('/src/data.js')
    const { referenceRun } = await import('/src/ecology/highlights.js')
    const { Habitat } = await import('/src/ecology/habitat.js')
    const { pose, attachPose } = await import('/src/ecology/visuals.js')
    const { Ecosystem } = await import('/src/ecology/world.js')
    const { Recording } = await import('/src/ecology/recording.js')
    const result = {}
    for (const [id, slug, gland] of [
      ['tomopteris', 'twilight', 47],
      ['vampire', 'midnight', 11],
    ]) {
      const zone = scenes.find((z) => z.slug === slug)
      const habitat = new Habitat(zone)
      let track
      if (id === 'tomopteris') track = await referenceRun({ world: { zone, habitat } })
      else {
        const w = new Ecosystem(zone, habitat)
        const squid = w.animals.find((a) => a.id === id)
        track = new Recording(w)
        for (let i = 0; i < 10; i++) {
          if (i === 6) w.pulse(squid.p)
          w.tick()
          track.write()
        }
      }
      const g = window.prepare(id)
      const { min, max } = g.geometry.boundingBox
      const v = new Vector3()
      let tips = 0,
        gap = 0
      for (const e of track.world.events) {
        if (e.type !== 'spray' || e.a.id !== id) continue
        const a = track.objects[e.a.slot]
        const mesh = (a.mesh = new Mesh(g.geometry, g.material))
        mesh.userData.full = g.geometry
        mesh.scale.setScalar(a.length / (max.x - min.x))
        attachPose(a)
        const view = track.read(e.time)
        pose(a, view.alpha, e.time, habitat)
        mesh.updateMatrix()
        const xyz = g.pose({ time: e.time })
        // Compare the gland or arm surface on the frame of emission.
        for (const drop of e.spray) {
          let nearest = Infinity
          for (let i = 0; i < g.n; i++) {
            if (g.kind.getX(i) !== gland) continue
            v.fromArray(xyz, i * 3).applyMatrix4(mesh.matrix)
            nearest = Math.min(nearest, v.distanceTo(drop.p))
          }
          tips++
          gap = Math.max(gap, nearest / a.length)
        }
      }
      result[id] = { tips, gap }
    }
    return result
  })
  for (const [id, { tips, gap }] of Object.entries(glow)) {
    assert(
      tips >= (id === 'tomopteris' ? 12 : 8) && gap < 0.01,
      id + ' luminous droplets missed rendered tips by ' + gap
    )
    console.log(id, tips, 'spray origins within 1% of body length of the rendered tips')
  }

  const bottom = await page.evaluate(async () => {
    const { Mesh, Vector3 } = await import('three')
    const { scenes } = await import('/src/data.js')
    const { seabed } = await import('/src/terrain.js')
    const { referenceRun, mealHighlights, matchingEvent } = await import('/src/ecology/highlights.js')
    const { Habitat } = await import('/src/ecology/habitat.js')
    const { pose, attachPose } = await import('/src/ecology/visuals.js')
    const { localMouth } = await import('/src/ecology/anatomy.js')
    const results = {}
    for (const [slug, ids] of [
      ['fall', ['hagfish', 'grenadier']],
      ['permian', ['janassa']],
      ['vents', ['dumbo']],
    ]) {
      const zone = scenes.find((z) => z.slug === slug)
      const habitat = new Habitat(zone)
      seabed({}, zone.index, habitat)
      const track = await referenceRun({ world: { zone, habitat } })
      for (const id of ids) {
        const event = matchingEvent(
          track,
          mealHighlights(zone).find((shot) => shot.id === id)
        )
        const a = track.objects[event.a.slot],
          g = window.prepare(id)
        const mesh = (a.mesh = new Mesh(g.geometry, g.material))
        mesh.userData.full = g.geometry
        const { min, max } = g.geometry.boundingBox
        mesh.scale.setScalar(a.length / (max.x - min.x))
        attachPose(a)
        const v = new Vector3(),
          anchor = new Vector3()
        let contact = Infinity,
          clearance = Infinity,
          drift = 0,
          held = 0
        for (let frame = -36; frame <= (id === 'hagfish' ? 147 : 75); frame++) {
          const time = event.time + frame / 30,
            view = track.read(time)
          pose(a, view.alpha, time, habitat)
          mesh.updateMatrix()
          if (id === 'hagfish') {
            localMouth(a, v, g.material.uniforms)
              .multiplyScalar(a.length)
              .applyQuaternion(mesh.quaternion)
              .add(mesh.position)
            if (!frame) anchor.copy(v)
            if (a.grip > 0.82) {
              held++
              drift = Math.max(drift, v.distanceTo(anchor) / a.length)
            }
          }
          const xyz = g.pose({ time })
          const shrimp = !frame && id === 'dumbo' && track.objects[event.b.slot]
          for (let i = 0; i < g.n; i++) {
            v.fromArray(xyz, i * 3).applyMatrix4(mesh.matrix)
            clearance = Math.min(clearance, (v.y - habitat.height(v.x, v.z)) / a.length)
            if (shrimp) contact = Math.min(contact, v.distanceTo(shrimp.p) / shrimp.length)
          }
        }
        results[id] = { clearance, drift, held, contact }
      }
    }
    return results
  })
  for (const [id, result] of Object.entries(bottom))
    assert(result.clearance > -0.002, id + ' buried by ' + -result.clearance)
  assert(bottom.hagfish.held > 25 && bottom.hagfish.drift < 0.01, 'Hagfish slipped while pulling the knot')
  assert(bottom.dumbo.contact < 0.22, 'Arm web missed the shrimp at capture')
  console.log('Rendered jaw, barbel, web and knot clearance in four feeding scenes passed')
  const probes = await page.evaluate(async () => {
    const { probeBed, FIRST_TENTACLE } = await import('/src/ecology/tentacles.js')
    const { Mesh, Vector3 } = await import('three')
    const v = new Vector3(),
      target = new Vector3()
    const bed = { toeHeight: (x, z) => 0.043 * x - 0.061 * z }
    const result = {}
    for (const id of ['seapig', 'elpidia']) {
      const { pose, geometry, material, position, kind, n } = window.prepare(id)
      const mesh = new Mesh(geometry, material)
      const { tips } = geometry.userData.tentacles
      const span = geometry.boundingBox.max.x - geometry.boundingBox.min.x
      mesh.position.y = (id === 'elpidia' ? 0.185 : 0.238) * span + 0.06
      mesh.rotation.set(0.061, 0, 0.043, 'YXZ')
      const ends = tips.map((tip) => {
        let index = -1,
          nearest = Infinity
        for (let j = 0; j < n; j++) {
          if (kind.getX(j) !== 11) continue
          const gap = v.fromBufferAttribute(position, j).distanceTo(tip)
          if (gap < nearest) {
            index = j
            nearest = gap
          }
        }
        return index
      })
      const contacts = new Set()
      let raised = 0,
        error = 0,
        low = Infinity
      const u = material.uniforms
      for (let k = 0; k <= 20; k++) {
        const time = k * 0.113
        u.bite.value = k === 20 ? 0.95 : 0
        probeBed(geometry, u, time, mesh, bed)
        const vertices = pose({ time })
        for (let i = 0; i < ends.length; i++) {
          v.fromArray(vertices, 3 * ends[i])
          target.fromArray(u.feet.value, 3 * (FIRST_TENTACLE + i)).add(tips[i])
          error = Math.max(error, target.distanceTo(v) / span)
          v.applyQuaternion(mesh.quaternion).add(mesh.position)
          const gap = (v.y - bed.toeHeight(v.x, v.z)) / span
          low = Math.min(low, gap)
          if (gap < 0.015) contacts.add(i)
          if (k === 20 && gap > 0.06) raised++
        }
      }
      result[id] = { contacts: contacts.size, raised, error, low }
    }
    return result
  })
  for (const [id, stats] of Object.entries(probes)) {
    assert(stats.low >= 0 && stats.contacts === 10 && stats.raised === 10, id + ' missed a probe or lift')
    assert(stats.error < 0.001, id + ' lost contact between feeding tentacle and particle')
  }
  console.log('All 20 feeding tentacles touch the slope and lift food to the mouth')
  const gallery = await page.evaluate(async () => {
    const { species } = await import('/src/data.js')
    const { demonstrate } = await import('/src/models/demonstration.js')
    const { studioAngles, studioCenter, studioFit, studioRotation } = await import('/src/models/framing.js')
    const { Mesh, Vector3 } = await import('three')
    // Include full gape, full withdrawal, alternating strokes and the
    // narrow peak of the abdominal flick. Detail views intentionally crop.
    const times = [
      0, 0.25, 0.78, 1.1, 1.52, 1.85, 2.4, 2.72, 3.2, 3.45, 3.82, 4.1, 4.39, 4.52, 4.63, 4.77, 4.95, 5.2,
      5.48, 5.98,
    ]
    let checks = 0
    for (const id of Object.keys(species)) {
      const { pose, geometry, material } = window.prepare(id)
      const u = material.uniforms
      u.studio.value = 1
      u.bend.value *= 0.743
      const mesh = new Mesh(geometry, material)
      studioRotation(id, mesh.rotation)
      const center = studioCenter(geometry, id)
      const inv = mesh.quaternion.clone().invert()
      const views = []
      for (const angle of ['guide', 'side', 'head', 'above', 'under']) {
        const [yaw, pitch] = studioAngles(id, angle)
        const dir = new Vector3().setFromSphericalCoords(1, Math.PI / 2 - pitch, yaw)
        const h = new Vector3().crossVectors(new Vector3(0, 1, 0), dir).normalize()
        const v = new Vector3().crossVectors(dir, h)
        for (const aspect of [0.64, 1.8, 2.42]) {
          const dist = studioFit(mesh, dir, { fov: 22, aspect }, id)
          const f = 1 / Math.tan((Math.PI * 11) / 180)
          const x = h
            .clone()
            .applyQuaternion(inv)
            .multiplyScalar(f / aspect)
          const y = v.clone().applyQuaternion(inv).multiplyScalar(f)
          views.push({ angle, aspect, dist, d: dir.clone().applyQuaternion(inv), x, y })
        }
      }
      for (const time of times) {
        demonstrate(id, geometry, u, time)
        const xyz = pose({})
        for (const { angle, aspect, dist, d, x, y } of views) {
          for (let i = 0; i < xyz.length; i += 3) {
            const p = xyz[i] - center.x,
              q = xyz[i + 1] - center.y,
              r = xyz[i + 2] - center.z
            const depth = dist - (p * d.x + q * d.y + r * d.z)
            if (
              Math.abs(p * x.x + q * x.y + r * x.z) > depth ||
              Math.abs(p * y.x + q * y.y + r * y.z) > depth
            )
              throw Error([id, 'clipped', angle, aspect, time, 'vertex', i / 3].join(' '))
          }
          checks++
        }
      }
    }
    return checks
  })
  console.log(gallery, 'animated specimen views within frame')
} finally {
  await browser.close()
}
