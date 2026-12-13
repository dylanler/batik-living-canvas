import * as T from 'three'
import { Cloth, V, gold, ink, fabric, rnd, cos, sin, abs, curve, Point } from './silk'
import { land } from './land'

const timber = 0x512031,
  brass = 0xcb713a,
  shadow = 0x25182c
export function village(scene: T.Scene) {
  const frame = new Cloth(),
    pattern = new Cloth()
  function house(x: number, z: number, turn: number, s: number, elevation?: number) {
    const y = elevation ?? land(x, z) + s * 1.21
    const p = (a: number, b: number, d: number) =>
      V(x + s * (a * cos(turn) + d * sin(turn)), y + s * b, z + s * (d * cos(turn) - a * sin(turn)))
    const beam = (a: Point, b: Point, w = 0.045, h = brass, l = 1) => frame.tube([a, b], s * w, h, l, 5)
    const wall = (a: number, b: number, c: number, d: number, m: number, n: number, h: number, l = 1) =>
      frame.quad(p(a, m, b), p(c, m, d), p(c, n, d), p(a, n, b), h, l)
    for (const u of [-2.33, 0, 2.33]) {
      for (const v of [-2.44, 0.65, 2.53]) {
        beam(p(u, -4, v), p(u, 2.32, v), 0.099, shadow)
        beam(p(u + 0.076, -3, v + 0.041), p(u + 0.076, 2.32, v + 0.041), 0.016, gold)
        for (let i = 0; i < 3; i++) beam(p(u, 1.94 + i * 0.09, v), p(u, 1.98 + i * 0.09, v), 0.13, gold)
      }
    }
    frame.quad(p(-2.5, 0, -2.56), p(2.5, 0, -2.56), p(2.5, 0, 2.66), p(-2.5, 0, 2.66), timber)
    for (const u of [-1, 1]) {
      wall(2.33 * u, -2.5, 2.33 * u, 1.1, 0, 2.32, timber)
      wall(-2.33, u === 1 ? 1.1 : -2.5, 2.33, u === 1 ? 1.1 : -2.5, 0, 2.32, timber)
      for (let i = 0; i <= 25; i++) {
        const f = i / 25
        beam(p(2.34 * u, -2.5 + 3.6 * f, 0), p(2.34 * u, -2.5 + 3.6 * f, 2.25), 0.016, brass, 0.64)
        beam(p(f * 4.66 - 2.33, 0, 1.12), p(f * 4.66 - 2.33, 2.3, 1.12), 0.022, brass, 0.73)
      }
      wall(u * 2.53, -2.57, u * 2.53, 2.66, -0.18, 0, shadow)
      wall(-2.53, 2.66, 2.53, 2.66, -0.18, 0, shadow)
      beam(p(2.53 * u, -0.04, -2.57), p(2.53 * u, -0.04, 2.66), 0.035, gold)
      beam(p(-2.53, -0.04, 2.66), p(2.53, -0.04, 2.66), 0.034, gold)
      for (const v of [-2.5, 1.12]) {
        const q = (a: number, b: number) => p(u * 1.36 + a, b, v + (v < 0 ? -0.03 : 0.03))
        windowPanel(q)
      }
      for (const v of [-1.61, 0.05]) {
        windowPanel((a, b) => p(u * 2.37, b, v + a))
      }
      for (let i = 0; i <= 11; i++) {
        const a = 2.4 * u,
          d = 1.18 + i * 0.131
        beam(p(a, 0, d), p(a, 0.64, d), 0.03, timber)
        if (i < 8)
          beam(p(u * (0.64 + 0.235 * i), 0, 2.6), p(u * (0.64 + 0.235 * i), 0.64, 2.6), 0.044, brass)
      }
      beam(p(2.4 * u, 0.66, 1.12), p(2.4 * u, 0.66, 2.61), 0.047, gold)
      beam(p(0.61 * u, 0.66, 2.6), p(2.4 * u, 0.66, 2.61), 0.047, gold)
      for (const v of [-2.66, 2.66]) {
        frame.quad(p(0, 2.2, v), p(2.46 * u, 2.2, v), p(0, 4.53, v), p(0, 4.53, v), 0x42192d)
        for (let i = 0; i < 10; i++) {
          const r = i * 0.21
          beam(p(r * u, 2.28, v * 1.01), p(r * u, 4.41 - 0.95 * r, v * 1.01), 0.02, brass)
        }
        beam(p(-2.66, 2.25, v), p(2.66, 2.25, v), 0.07, gold)
        beam(p(0, 4.39, v), p(0.53 * u, 5.12, v), 0.046, gold)
        frame.oval(p(0, 3.11, v * 1.02), V(0.427, 0.427, 0.08).multiplyScalar(s), gold, 1.43)
        beam(p(-0.45, 3.11, v * 1.11), p(0.45, 3.11, v * 1.11), 0.039, timber)
        beam(p(0, 2.65, v * 1.11), p(0, 3.57, v * 1.11), 0.039, timber)
      }
      // Tiled planes flare out at the tips of the eaves.
      const roof = (a: number, b: number) =>
        p(u * a * 2.91, 4.41 - 2.36 * a - 0.38 * sin(a * Math.PI) + 0.33 * b ** 4, b * 3.06)
      frame.patch(
        14,
        12,
        (a, b) => roof(a, 2 * b - 1),
        0x102953,
        (a) => 0.88 + 0.18 * cos(a * 22),
      )
      for (let i = 0; i <= 16; i++) {
        const a = i / 16
        frame.tube(
          curve(14, (t) => roof(a, t * 2 - 1)),
          s * 0.024,
          i % 4 === 0 ? 0xd0874c : 0x32878b,
          0.88,
          4,
        )
      }
      for (let i = 0; i <= 26; i++) {
        const b = i / 13 - 1
        frame.tube(
          curve(8, (a) => roof(a, b)),
          s * (i % 26 === 0 ? 0.065 : 0.014),
          i % 26 === 0 ? gold : 0xaa724c,
          1.05,
          4,
        )
        if (i % 2 === 0) frame.oval(roof(1, b), V(0.045, 0.14, 0.057).multiplyScalar(s), gold, 1, 6)
      }
      frame.tube(
        curve(16, (t) => roof(0, t * 2 - 1)),
        0.066 * s,
        gold,
      )
      beam(p(u * 1.96, 2.22, 2.28), p(u * 1.96, 1.93, 2.28), 0.022)
      frame.oval(p(u * 1.96, 1.78, 2.28), V(0.14, 0.21, 0.14).multiplyScalar(s), 0xff9330, 1.84)
    }
    wall(-0.56, 1.21, 0.56, 1.21, 0.0, 1.99, shadow)
    wall(-0.34, 1.23, 0.34, 1.23, 0.04, 1.84, 0xff9623, 1.42)
    for (let i = 0; i < 10; i++) {
      beam(p(-0.63, -i * 0.18, 2.64 + i * 0.22), p(0.63, -i * 0.18, 2.64 + i * 0.22), 0.147, timber)
      beam(
        p(-0.63, 0.109 - i * 0.18, 2.72 + i * 0.22),
        p(0.63, 0.109 - i * 0.18, 2.72 + i * 0.22),
        0.022,
        gold,
      )
    }
    function windowPanel(q: (a: number, b: number) => Point) {
      frame.quad(q(-0.56, 0.47), q(0.56, 0.47), q(0.56, 1.83), q(-0.56, 1.83), 0xffab35, rnd(1.12, 1.35))
      for (const dx of [-0.58, -0.28, 0, 0.28, 0.58]) beam(q(dx, 0.42), q(dx, 1.86), 0.04, shadow)
      for (const dy of [0.44, 1.07, 1.59, 1.85]) beam(q(-0.6, dy), q(0.6, dy), 0.034, shadow)
    }
  }
  house(-8.45, -10, 0.63, 1.06, 3.02)
  house(-5.72, -19, 0.4, 0.83, 1.82)
  house(-10.54, -24, 0.25, 0.91, 1.71)
  house(-11.1, 9, 1, 1.14)
  house(5.2, 19, -2.9, 0.97)
  house(-4.1, 24, 2.45, 0.94)
  for (let i = 0; i < 6; i++) house(-15 - i * 2.84, -33 - i * 4.45, 0.9, 0.93)
  for (let i = 0; i < 17; i++) {
    const x = -6 + i * 0.54,
      z = -17.34
    frame.quad(
      V(x, 1.06, z),
      V(x + 0.49, 1.06, z),
      V(x + 0.49, 1.06, z + 1.62),
      V(x, 1.06, z + 1.62),
      brass,
      rnd(0.47, 0.77),
    )
    if (i % 4 === 0)
      for (const gap of [0.05, 1.58]) {
        frame.tube([V(x, -1, z + gap), V(x, 1.42, z + gap)], 0.105, timber)
        frame.oval(V(x, 1.43, z + gap), V(0.109, 0.087, 0.109), gold, 1.21, 8)
      }
  }
  function boat(x: number, z: number, s: number, angle: number, sail = false) {
    const p = (a: number, b: number, d: number) =>
      V(x + (a * cos(angle) + d * sin(angle)) * s, b * s, z + (d * cos(angle) - a * sin(angle)) * s)
    const q = (u: number, v: number, k: number) =>
      p(
        3 * u * (0.83 + 0.17 * v),
        -0.16 + 0.74 * v + abs(u) ** 4 * (0.62 + 0.32 * v),
        k * 0.69 * (1 - u * u) * (0.51 + 0.49 * v),
      )
    for (const k of [-1, 1]) {
      frame.patch(24, 4, (u, v) => q(2 * u - 1, v, k), 0x7c2431)
      for (const j of [0.32, 0.52, 0.82, 1])
        frame.tube(
          curve(26, (t) => q(2 * t - 1, j, k)),
          s * 0.034,
          j === 0.52 ? 0x22c4bc : gold,
        )
      frame.tube([q(k, 1, 0), p(k * 3.23, 1.98, 0.0)], s * 0.069, gold)
    }
    frame.patch(24, 1, (u, v) => q(u * 2 - 1, 0.92, v * 2 - 1), ink)
    if (sail) {
      frame.tube([p(-0.47, 0, 0), p(-0.47, 5.57, 0)], s * 0.039, brass)
      frame.patch(
        8,
        12,
        (u, v) =>
          p(-0.39 + (1 - v) * u * 2.41, 1 + 4.36 * v + u * (1 - v) * 0.72, 0.48 * sin(v * Math.PI)),
        0xffcc71,
      )
      pattern.patch(
        4,
        8,
        (u, v) =>
          p(-0.52 - (1 - v) * u * 1.46, 1.16 + 3.3 * v + 0.6 * u * (1 - v), 0.38 * sin(v * Math.PI)),
        0xffffff,
      )
      frame.quad(p(-0.46, 5.58, 0), p(0.68, 5.31, 0), p(-0.46, 5.12, 0), p(-0.46, 5.12, 0), 0xff3232)
    }
  }
  boat(10.3, -25, 0.99, 0.26, true)
  boat(-1.54, -22, 0.66, -0.48)
  boat(-0.8, -45, 0.89, -0.27, true)
  boat(23, -10, 1.24, 0.83, true)
  boat(27, 9, 1.14, -0.47)
  boat(15, 6, 0.93, -0.47)
  frame.tiles(scene, fabric('', '', 0.064))
  pattern.add(scene, fabric('cloth', 'wp.z+=.092*st.x*sin(time+wp.y*2.);'))
}
