import { DataTexture, LinearFilter, RGFormat } from 'three'

// Integrate the obstructed part of the upper hemisphere above each cell.
// A slope s = tan(elevation) blocks sin²(elevation) of the diffuse
// irradiance along its azimuth. No ray marching is done during a frame.
const margin = 19
export function horizonMap(field, resolution) {
  const width = Math.sqrt(field.length)
  const pixels = new Uint8Array(field.length * 2)
  const slopes = new Float32Array(field.length)
  // Padding lets each of the eight passes run without inner bounds
  // checks. Missing cells subtend no angle, even at a trench wall.
  const row = width + margin * 2
  const padded = new Float32Array(row * row).fill(-Infinity)
  for (let z = 0; z < width; z++)
    padded.set(field.subarray(width * z, width * (z + 1)), (z + margin) * row + margin)
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue
      const d = dz * row + dx
      const inverse = resolution / Math.hypot(dx, dz)
      let i = 0
      for (let z = 0; z < width; ++z) {
        let k = (z + margin) * row + margin
        for (let x = 0; x < width; ++x, ++i, ++k) {
          const y = field[i] + 0.026
          const horizon =
            inverse *
            Math.max(
              0,
              padded[k + d] - y,
              (padded[k + 2 * d] - y) * 0.5,
              (padded[k + 4 * d] - y) * 0.25,
              (padded[k + 7 * d] - y) / 7,
              (padded[k + 12 * d] - y) / 12,
              (padded[k + 19 * d] - y) / 19
            )
          const s2 = horizon * horizon
          slopes[i] += s2 / (1 + s2)
        }
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    pixels[2 * i] = Math.round((255 * slopes[i]) / 8)
    // The green channel locates this shade in height. A frond or an
    // elevated ledge above the same x,z footprint must not be darkened.
    pixels[2 * i + 1] = Math.min(255, Math.max(0, Math.round((field[i] + 6) * 25.5)))
  }
  const texture = new DataTexture(pixels, width, width, RGFormat)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

export function shadeGround(material, habitat) {
  const horizon = horizonMap(habitat.heightField, habitat.resolution)
  material.defines.GROUND_LIGHT = 1
  material.uniforms.horizon = { value: horizon }
  // Origins coincide and the height field includes both endpoints.
  material.uniforms.groundScale = { value: habitat.resolution / horizon.image.width }
  material.addEventListener('dispose', () => horizon.dispose())
}
