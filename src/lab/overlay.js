import { vec } from '../geometry.js'
import { localMouth } from '../ecology/anatomy.js'
import { mealPhase } from '../feeding/timeline.js'

export function overlays(canvas, readout, form) {
  const ctx = canvas.getContext('2d')
  const option = (name) => form.elements[name].checked
  let trail
  let world
  return function update(o) {
    if (world !== o.world) {
      world = o.world
      trail = world.animals.map(() => [])
    }
    const [a, b] = o.animals
    const phase = a.handling ? mealPhase(a.handling) : null
    const span = b ? a.profile.feeding.organ.reach(a, b) : 0
    const distance = b ? a.mouth.distanceTo(b.p) : a.food ? a.mouth.distanceTo(a.food.p) : null
    readout.textContent =
      world.ticks +
      'f  ·  ' +
      world.time.toFixed(3) +
      ' s   /   ' +
      a.behavior.state +
      '   ' +
      a.mode +
      '\n' +
      '턱 ' +
      a.grip.toFixed(2) +
      '  ·  간격 ' +
      (distance?.toFixed(3) ?? '—') +
      '  ·  진행 ' +
      (phase ? Math.round(phase.t * 100) + '%' : '—') +
      '  ·  ' +
      (world.events[0]?.type ?? '—') +
      '\n피로 ' +
      Math.round(a.life.fatigue * 100) +
      '% · 소화 중 ' +
      a.life.gut.length +
      '건 · 배설 ' +
      world.stats.egestions +
      '회'
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    o.camera.updateMatrixWorld()
    const xy = (p) => {
      const q = p.clone().project(o.camera)
      return [((q.x + 1) * innerWidth) / 2, ((1 - q.y) * innerHeight) / 2]
    }
    function dot(p, color, size = 4, ring = false) {
      ctx.beginPath()
      ctx.arc(...xy(p), size, 0, Math.PI * 2)
      ctx.fillStyle = ctx.strokeStyle = color
      if (ring) ctx.stroke()
      else ctx.fill()
    }
    function line(row, color) {
      if (!row.length) return
      ctx.beginPath()
      ctx.moveTo(...xy(row[0]))
      for (let i = 1; i < row.length; i++) ctx.lineTo(...xy(row[i]))
      ctx.strokeStyle = color
      ctx.stroke()
    }
    for (const actor of o.animals) {
      if (!actor.mesh.visible) continue
      const { mesh, length, slot } = actor
      const row = trail[slot]
      if (!row.length || row.at(-1).distanceToSquared(mesh.position) > 0.0001) row.push(mesh.position.clone())
      if (row.length > 120) row.shift()
      const color = ['#76fff2', '#ffad71', '#e4afff'][slot]
      const at = (p) => p.multiplyScalar(length).applyQuaternion(mesh.quaternion).add(mesh.position)
      const mouth = at(localMouth(actor, vec(), mesh.material.uniforms))
      if (option('paths')) line(row, color)
      if (option('sight')) {
        const target =
          actor.hunting?.p ??
          actor.food?.p ??
          actor.danger?.p ??
          actor.routine?.partner?.p ??
          mouth.clone().addScaledVector(actor.axis, length * 0.42)
        ctx.setLineDash([4, 5])
        line([mouth, target], '#fff1a0')
        ctx.setLineDash([])
      }
      if (option('contact')) {
        const radius = slot || actor.routine?.pair ? actor.radius : span || actor.radius
        const point = slot || actor.routine?.pair ? mesh.position : mouth
        const depth = Math.max(0.1, -point.clone().applyMatrix4(o.camera.matrixWorldInverse).z)
        dot(
          point,
          color,
          Math.min(2000, (radius * innerHeight * o.camera.projectionMatrix.elements[5]) / (2 * depth)),
          true
        )
      }
      if (option('joints')) {
        const oral = at(vec(...actor.profile.feeding.oral))
        line([mesh.position, oral, mouth], color)
        dot(mesh.position, color, 2)
        dot(oral, '#ffd27f')
        if (actor.profile.life.vent) dot(at(vec(...actor.profile.life.vent)), '#e49e52', 4, true)
        dot(mouth, color)
        for (const p of actor.pincers ?? []) dot(p.tip, '#fff')
        for (const arm of actor.arms ?? []) line(arm.current, color)
        if (actor.gait)
          for (const [j, foot] of actor.gait.feet.entries()) {
            dot(
              at(
                vec()
                  .fromArray(mesh.material.uniforms.feet.value, 3 * j)
                  .add(foot.rest)
              ),
              color,
              2
            )
          }
      }
    }
    if (option('contact')) for (const f of world.field.food) if (!f.gone) dot(f.p, '#fbdc81', 6, true)
  }
}
