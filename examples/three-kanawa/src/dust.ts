import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type DataTexture,
  Points,
  PointsMaterial,
} from 'three'
import { seamAt } from './joint.ts'

const GRAINS = 90
const LIFE = 1.3

/** What a blow shakes out of the seam: the same puff every time, from wherever the joint is. */
export function createDust(soft: DataTexture) {
  let state = 5
  const random = () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
  const grains = Array.from({ length: GRAINS }, () => {
    const [x, y] = seamAt(random())
    return {
      from: [x, y, 0.52],
      speed: [(random() - 0.5) * 1.1, random() * 0.9 - 0.1, 0.3 + random() * 1.5],
      life: LIFE * (0.45 + random() * 0.55),
      bright: 0.4 + random() * 1.1,
    }
  })
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(GRAINS * 3), 3)
  const color = new BufferAttribute(new Float32Array(GRAINS * 3), 3)
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  const material = new PointsMaterial({
    map: soft,
    size: 0.075,
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.raycast = () => {}
  return {
    points,
    /** Show the puff as it is so many seconds after a blow. */
    at(age: number) {
      points.visible = age < LIFE
      if (!points.visible) return
      // The air stops them almost at once. Then they sink.
      const carried = (1 - Math.exp(-age * 6)) / 6
      grains.forEach(({ from, speed, life, bright }, i) => {
        position.setXYZ(
          i,
          from[0] + speed[0] * carried,
          from[1] + speed[1] * carried - 0.09 * age * age,
          from[2] + speed[2] * carried,
        )
        const left = Math.max(0, 1 - age / life) ** 2 * bright
        color.setXYZ(i, left, left * 0.66, left * 0.36)
      })
      position.needsUpdate = true
      color.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
