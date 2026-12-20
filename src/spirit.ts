import * as T from 'three'
import { Cloth, V, cream, gold, ink, fabric, curve, sin, cos, TAU, lerp } from './silk'

export class Spirit {
  root = new T.Group()
  dress = new T.Group()
  arms = [new T.Group(), new T.Group()]
  legs = [new T.Group(), new T.Group()]
  tip = new T.Object3D()
  stride = 0
  constructor(scene: T.Scene) {
    const robe = (tex = '', sway = '', rim = 0) => fabric(tex, sway, rim, true)
    scene.add(this.root)
    this.root.add(this.dress)
    this.root.scale.setScalar(1.12)
    const trim = new Cloth(),
      silk = new Cloth(),
      sash = new Cloth(),
      rosette = new Cloth()
    const hair = 0x100e22,
      scarf = 0xea2724,
      skin = 0xd5854c
    // Elliptical rings of pleated silk, wider at the back for the train.
    const skirt = (u: number, v: number) => {
      const a = TAU * (u - 0.25),
        w = 1 - v
      const fold = 1 + w * (0.069 * sin(11 * a + v * 4) + 0.12 * sin(6 * a + 2 * v))
      return V(
        (0.17 + w * (0.51 + 0.15 * w)) * cos(a) * fold - 0.14 * w * w,
        1.38 - w * 1.18 + 0.063 * sin(a * 4 + 1.6) * w * w,
        (0.137 + w * w * 0.6) * sin(a) * fold + 0.32 * w * w,
      )
    }
    silk.patch(72, 21, skirt, 0xffffff, (u, v) => 0.94 + 0.18 * cos(12 * TAU * u + v * 3), 3)
    for (const v of [0.006, 0.083, 0.097, 0.948])
      trim.tube(
        curve(80, (u) => skirt(u, v)),
        0.013,
        gold,
        1.32,
        4,
      )
    for (let i = 0; i < 12; i++)
      trim.tube(
        curve(14, (v) => skirt((i + 0.5) / 12, v)),
        0.006,
        gold,
        1.13,
        4,
      )
    const body = (u: number, v: number) => {
      const a = TAU * (u - 0.25)
      return V(
        cos(a) * (0.165 + 0.149 * v - 0.052 * sin(v * Math.PI)),
        1.35 + v * 0.51,
        sin(a) * (0.131 + 0.031 * v),
      )
    }
    silk.patch(32, 7, body, 0xffffff, 1.08, 2)
    trim.oval(V(0, 1.84, 0), V(0.31, 0.105, 0.169), ink)
    trim.tube([V(0, 1.84, 0), V(0, 2.05, 0)], 0.089, skin)
    for (let i = 0; i < 4; i++)
      trim.tube(
        curve(44, (u) => V(0.181 * cos(TAU * u), 1.342 + 0.036 * i, 0.15 * sin(TAU * u))),
        0.025,
        i % 3 ? scarf : gold,
        1.28,
      )
    trim.oval(V(0, 1.41, 0.168), V(0.074, 0.076, 0.03), cream, 1.38)
    trim.oval(V(0, 2.078, -0.041), V(0.164, 0.202, 0.149), skin)
    trim.oval(V(0, 2.128, 0.023), V(0.193, 0.213, 0.184), hair, 1, 28)
    trim.oval(V(0, 2.324, 0.086), V(0.146, 0.119, 0.123), hair, 1, 24)
    for (let i = 0; i < 16; i++) {
      trim.tube(
        curve(12, (t) => {
          const a = i * 0.39 + 0.27 * sin(t * Math.PI)
          return V(
            0.194 * sin(a) * sin(t * Math.PI),
            2.128 - 0.207 * cos(t * Math.PI),
            0.023 + 0.184 * cos(a) * sin(t * Math.PI),
          )
        }),
        0.005,
        0x493042,
      )
    }
    for (let i = 0; i < 3; i++)
      trim.tube(
        curve(32, (u) => V(0.149 * cos(u * TAU), 2.246 + i * 0.021, 0.079 + 0.135 * sin(u * TAU))),
        0.011,
        gold,
        1.18,
      )
    for (let j = -2; j <= 2; j++) {
      const end = V(0.17 * j, 2.45 - 0.056 * Math.abs(j), 0.1)
      trim.tube([V(0, 2.2, 0.066), end], 0.009, gold, 1.43)
      trim.oval(end, V(0.026, 0.035, 0.027), cream, 1.32, 8)
    }
    for (const s of [-1, 1]) {
      trim.tube([V(s * 0.174, 2.059, 0), V(0.18 * s, 1.921, 0.027)], 0.009, gold)
      trim.oval(V(0.18 * s, 1.921, 0.027), V(0.022, 0.043, 0.021), cream, 1.5)
    }
    rosette.patch(
      5,
      5,
      (u, v) => V(-0.191 + (u - 0.5) * 0.227, 2.174 + (v - 0.5) * 0.231, 0.142 + u * 0.05),
      0xffffff,
      1.15,
    )
    // Draped collar and two fluttering selendang tails
    for (let i = 0; i < 4; i++)
      trim.tube(
        curve(28, (u) =>
          V(0.323 * cos(u * TAU), 1.834 + i * 0.028 - 0.103 * sin(u * TAU), 0.185 * sin(u * TAU)),
        ),
        0.052,
        i === 3 ? gold : scarf,
        0.86,
      )
    for (const j of [0, 1]) {
      const ribbon = (u: number, v: number) => {
        const w = (v - 0.5) * (0.19 + j * 0.07 + 0.093 * sin(u * 7))
        return V(
          -0.18 - 2.03 * u - 0.57 * j * u,
          1.79 - 0.46 * u + 0.22 * sin(u * 6.48 - j * 1.23) * u * 2 + w * (0.87 + 0.38 * sin(10 * u)),
          0.13 + 1.22 * u + 0.37 * sin(u * 5 + j * 0.75) + j * 0.14 + w * 0.87,
        )
      }
      sash.patch(48, 6, ribbon, j ? 0xed8227 : 0xde1026, (u, v) => 0.94 + 0.19 * sin(u * 10 + v * 4))
      for (const f of [0, 0.12, 0.93, 1])
        sash.tube(
          curve(52, (u) => ribbon(u, f)),
          0.008,
          cream,
          1.22,
          4,
        )
      for (let k = 0; k < 39; k++)
        sash.oval(ribbon((k + 0.5) / 39, 0.76), V(0.012, 0.012, 0.012), gold, 1.29, 6)
    }
    const flutter =
      'wp.y+=.15*sin(time*1.96+position.x*4.2)*max(0.,-position.x-.23);wp.z+=.081*sin(time*2.6+position.x*5.2)*position.x;'
    sash.add(this.dress, robe('', flutter, 0.14))
    const billow = 'wp.x+=.109*sin(time*2.+position.y*4.+position.z*3.)*max(0.,1.2-position.y);'
    trim.add(this.dress, robe('', billow, 0.26))
    silk.add(this.dress, robe('cloth', billow, 0.16))
    rosette.add(this.dress, robe('hibiscus'))
    for (let i = 0; i < 2; i++) {
      const s = 2 * i - 1
      const arm = this.arms[i],
        leg = this.legs[i]
      this.dress.add(arm, leg)
      arm.position.set(s * 0.23, 1.828, 0)
      leg.position.set(s * 0.1, 1.11, 0)
      const detail = new Cloth(),
        sleeve = new Cloth()
      const joint = V(0.32 * s, -0.33, 0.044)
      const hand = i ? V(0.776, -0.28, -0.036) : V(-0.571, -0.55, 0.16)
      const outline = (u: number, v: number) => {
        const a = TAU * u
        const p =
          v < 0.5 ? joint.clone().multiplyScalar(v * 2) : joint.clone().lerp(hand, (v - 0.5) * 1.79)
        const w = 0.114 + 0.166 * v * v
        return p.add(V(s * w * sin(a) * (0.73 - v * 0.61), w * (sin(a) - v * 0.47), w * cos(a) * 0.68))
      }
      sleeve.patch(24, 16, outline, 0xffffff, 1.08)
      for (const f of [0.06, 0.91, 0.98, 1])
        detail.tube(
          curve(24, (u) => outline(u, f)),
          0.014,
          gold,
          1.32,
        )
      detail.oval(hand, V(0.105, 0.063, 0.065), skin)
      if (i) {
        const q = (x: number, y: number) => hand.clone().add(V(x, y, 0))
        detail.tube([q(-0.091, -0.18), q(0.116, 0.24)], 0.029, 0xfba442, 1.13)
        detail.tube([q(-0.099, -0.19), q(-0.063, -0.12)], 0.038, cream, 1.27)
        detail.oval(q(0.143, 0.24), V(0.126, 0.092, 0.094), 0xc88226, 1.16)
        detail.tube(
          curve(24, (u) => q(0.142 + 0.116 * cos(TAU * u), 0.292).add(V(0, 0, 0.085 * sin(TAU * u)))),
          0.019,
          gold,
          1.24,
        )
        detail.tube(
          [q(0.17, 0.23), q(0.31, 0.22), q(0.42, 0.11), q(0.47, 0.16)],
          (t) => lerp(0.048, 0.014, t),
          gold,
          1.93,
        )
        this.tip.position.copy(q(0.47, 0.16))
        arm.add(this.tip)
      }
      sleeve.add(arm, robe('cloth', '', 0.25))
      detail.add(arm, robe('', '', 0.23))
      const boot = new Cloth()
      boot.tube([V(), V(0, -0.59, 0.045), V(0.025 * s, -0.99, 0.055)], 0.075, ink)
      boot.oval(V(0.025 * s, -1.04, 0.02), V(0.082, 0.066, 0.174), 0xb74220)
      boot.add(leg, robe('', '', 0.22))
    }
  }
  animate(t: number, dt: number, speed: number, lift: number, bank = 0) {
    this.stride += dt * (speed * 7.2)
    const step = sin(this.stride) * speed
    const breath = 0.018 * sin(t * 2.15)
    this.dress.position.y = 0.038 * sin(t * 1.7) + 0.031 * Math.abs(step) + breath
    this.dress.rotation.x = -speed * 0.085 - lift * 0.115
    this.dress.rotation.z = lerp(this.dress.rotation.z, -bank * (0.14 + lift * 0.16), 1 - Math.exp(-dt * 8))
    for (let i = 0; i < 2; i++) {
      const side = 2 * i - 1
      this.legs[i].rotation.x = side * step * 0.23 - lift * 0.13
      this.arms[i].rotation.x = 0.052 * sin(t * 2.4 + i) - side * step * 0.31
      this.arms[i].rotation.z = side * (lift * 0.34 + 0.057 * sin(t * 1.58 + i) + breath * 1.2)
    }
  }
}
