import * as T from 'three'
import { Cloth, V, cream, gold, fabric, curve, sin, cos, TAU, state } from './silk'
import { BATIK_MOODS, type BatikMoodId } from './studio'

const _obj = new T.Object3D()

interface RainDrop {
  x: number
  y: number
  z: number
  vy: number
  vx: number
  scale: number
}

interface MandalaPulse {
  mesh: T.Mesh
  mat: T.ShaderMaterial
  age: number
  active: boolean
}

export class BatikWorldFX {
  wauGroup = new T.Group()
  wauPos = V(8, 12, -26)
  catGroup = new T.Group()
  private catHead = new T.Group()
  private catTail!: T.Mesh
  catPos = V(-7.2, 4.1, -8.3)
  catHappy = 0

  private beams: T.ShaderMaterial[] = []
  private beamMeshes: T.Mesh[] = []
  private rain!: T.InstancedMesh
  private rainMat!: T.MeshBasicMaterial
  private rainDrops: RainDrop[] = []
  private rainAmount = 0
  private beamBaseAlpha = 0.11
  private atmosphere = 1.0
  private mandalas: MandalaPulse[] = []

  constructor(scene: T.Scene) {
    this.buildWauBulan(scene)
    this.buildKampungCat(scene)
    this.buildMoonBeams(scene)
    this.buildMonsoonRain(scene)
    this.buildMandalaPool(scene)
  }

  private buildWauBulan(scene: T.Scene) {
    // Handcrafted Kelantan Wau Bulan painted in authentic living Batik shader!
    const kite = new Cloth()
    const accent = new Cloth()
    const ribbons = new Cloth()

    // Iconic swept Kelantan Wau Bulan upper wings (royal crimson-gold batik)
    kite.patch(
      28,
      8,
      (u, v) => {
        const s = (u - 0.5) * 2 // -1..1
        const a = Math.abs(s)
        const x = s * 3.25
        // Wing curves gracefully up at tips and dips softly at waist
        const topEdge = 0.95 + sin(a * Math.PI) * 0.65 - a * a * 0.12
        const botEdge = -0.18 + a * a * 0.55 - sin(a * Math.PI) * 0.16
        const y = botEdge + v * (topEdge - botEdge)
        const z = -a * a * 0.36 + sin(v * Math.PI) * 0.12
        return V(x, y, z)
      },
      0xc92038,
      (_, v) => 0.94 + 0.24 * v,
    )

    // Tapered central batik waist connecting wings to the crescent tail
    kite.patch(
      12,
      6,
      (u, v) => {
        const s = (u - 0.5) * 2
        const w = 0.46 + 0.22 * cos((v - 0.5) * Math.PI)
        return V(s * w, -0.1 - v * 1.15, 0.04)
      },
      0x14335e,
      1.05,
    )

    // Iconic Crescent Moon tail ("Bulan") in glowing saffron-gold & crimson
    kite.patch(
      28,
      6,
      (u, v) => {
        const ang = -Math.PI * 0.72 + u * Math.PI * 1.44
        const thick = (1 - Math.pow(Math.abs(u - 0.5) * 2, 2.2)) * 0.62 + 0.12
        const r = 1.25 + v * thick
        return V(sin(ang) * r * 1.38, -1.55 - cos(ang) * r * 0.86, -0.04 * v)
      },
      0xf5a623,
      (_, v) => 1.05 + 0.2 * v,
    )

    // Molten golden wax contours, wingtips & spine
    accent.tube([V(0, 1.45, 0.06), V(0, -2.55, 0.04)], 0.05, gold, 1.5, 6)
    accent.tube(
      curve(28, (u) => {
        const s = (u - 0.5) * 2
        const a = Math.abs(s)
        return V(s * 3.25, 0.95 + sin(a * Math.PI) * 0.65 - a * a * 0.12, -a * a * 0.36 + 0.05)
      }),
      0.046,
      cream,
      1.55,
      5,
    )
    accent.tube(
      curve(28, (u) => {
        const ang = -Math.PI * 0.72 + u * Math.PI * 1.44
        const thick = (1 - Math.pow(Math.abs(u - 0.5) * 2, 2.2)) * 0.62 + 0.12
        const r = 1.25 + thick
        return V(sin(ang) * r * 1.38, -1.55 - cos(ang) * r * 0.86, 0.02)
      }),
      0.044,
      cream,
      1.55,
      5,
    )
    accent.oval(V(0, 0.45, 0.1), V(0.26, 0.32, 0.08), cream, 1.65, 10)

    // Trailing golden & crimson songket tail ribbons fluttering in the sea breeze
    for (const side of [-1, 1]) {
      ribbons.patch(
        18,
        2,
        (u, v) =>
          V(
            side * (3.1 - u * 0.35) + (v - 0.5) * 0.15,
            0.85 - u * 2.5,
            -0.3 - u * 2.1 + sin(u * 6) * 0.22,
          ),
        side > 0 ? 0xffb842 : 0xea3c42,
        1.2,
      )
    }

    kite.add(this.wauGroup, fabric('cloth', '', 0.42, true))
    accent.add(this.wauGroup, fabric('', '', 0.55, true))
    ribbons.add(
      this.wauGroup,
      fabric('', 'wp.x+=sin(time*3.2+wp.y*1.4)*.24*st.x;wp.z+=cos(time*2.7+wp.y*1.8)*.2*st.x;', 0.34, true),
    )

    this.wauGroup.scale.setScalar(0.76)
    scene.add(this.wauGroup)
  }

  private buildKampungCat(scene: T.Scene) {
    // Stylized Batik Kucing Oren perched proudly on the front verandah of the main Terengganu stilted house!
    // House #1 is at (-8.45, -10, turn = 0.63, scale = 1.06, elevation = 3.02)
    // Porch front right corner in local house space ≈ (1.45, 0.72, 2.55)
    const x = -8.45,
      z = -10,
      turn = 0.63,
      s = 1.06,
      elev = 3.02
    const lx = 1.38,
      ly = 0.7,
      lz = 2.52
    const wx = x + s * (lx * cos(turn) + lz * sin(turn))
    const wy = elev + s * ly
    const wz = z + s * (lz * cos(turn) - lx * sin(turn))
    this.catPos.set(wx, wy, wz)
    this.catGroup.position.copy(this.catPos)
    this.catGroup.rotation.y = turn + 0.22

    const body = new Cloth()
    const head = new Cloth()
    const tail = new Cloth()
    const oren = 0xeb8428
    const darkStripe = 0x9b3e12

    // Sitting plump batik body + cream chest + paws
    body.oval(V(0, 0.26, 0), V(0.24, 0.29, 0.23), oren, 1.08, 12)
    body.oval(V(0, 0.24, 0.14), V(0.16, 0.22, 0.12), cream, 1.15, 10)
    for (const sx of [-0.1, 0.1]) {
      body.oval(V(sx, 0.05, 0.19), V(0.065, 0.045, 0.09), cream, 1.1, 8)
    }
    // Golden wax collar around the kampung cat
    body.tube(
      curve(16, (u) => V(0.17 * cos(u * TAU), 0.44, 0.16 * sin(u * TAU))),
      0.018,
      gold,
      1.45,
      4,
    )

    // Head with triangular ears & bright golden eyes
    head.oval(V(0, 0, 0), V(0.2, 0.18, 0.19), oren, 1.12, 12)
    head.oval(V(0, -0.04, 0.15), V(0.095, 0.065, 0.07), cream, 1.18, 8)
    for (const sx of [-0.08, 0.08]) {
      head.oval(V(sx, 0.025, 0.165), V(0.032, 0.034, 0.02), gold, 1.75, 8)
      head.tube([V(sx * 1.4, 0.12, 0.0), V(sx * 1.65, 0.31, -0.02)], (u) => 0.065 * (1 - u * 0.85), darkStripe, 1.05, 4)
    }
    // Curled batik tail
    tail.tube(
      curve(12, (u) => V(-0.18 * sin(u * 2.2), 0.12 + u * 0.44, -0.18 - sin(u * Math.PI) * 0.16)),
      0.036,
      oren,
      1.1,
      5,
    )

    body.add(this.catGroup, fabric('', '', 0.35, true))
    this.catHead.position.set(0, 0.56, 0.05)
    head.add(this.catHead, fabric('', '', 0.38, true))
    this.catGroup.add(this.catHead)
    this.catTail = tail.add(this.catGroup, fabric('', '', 0.35, true))

    scene.add(this.catGroup)
  }

  private buildMoonBeams(scene: T.Scene) {
    // Painterly diagonal moonlight shafts spilling from the Batik celestial moon over the bay
    const layouts = [
      { x: 16, y: 18, z: -48, rotZ: -0.34, w: 18, h: 48 },
      { x: 4, y: 16, z: -40, rotZ: -0.26, w: 14, h: 44 },
      { x: 26, y: 17, z: -36, rotZ: -0.4, w: 16, h: 42 },
    ]
    for (const cfg of layouts) {
      const mat = new T.ShaderMaterial({
        uniforms: {
          ...state,
          uBeamAlpha: { value: 0.11 },
        },
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float time, uBeamAlpha;
          uniform vec4 weights;
          varying vec2 vUv;
          void main() {
            float cone = exp(-pow((vUv.x - 0.5) * (2.6 + (1.0 - vUv.y) * 1.4), 2.0));
            float fade = smoothstep(0.0, 0.38, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
            float shimmer = 0.78 + 0.22 * sin(vUv.x * 16.0 + time * 0.45 + vUv.y * 5.0);
            vec3 base = vec3(1.0, 0.72, 0.34) * (weights.x + weights.y)
                      + vec3(1.0, 0.48, 0.72) * weights.z
                      + vec3(0.35, 0.88, 1.0) * weights.w;
            gl_FragColor = vec4(base * shimmer, cone * fade * uBeamAlpha);
          }
        `,
      })
      const mesh = new T.Mesh(new T.PlaneGeometry(cfg.w, cfg.h), mat)
      mesh.position.set(cfg.x, cfg.y, cfg.z)
      mesh.rotation.z = cfg.rotZ
      mesh.updateMatrix()
      mesh.matrixAutoUpdate = false
      scene.add(mesh)
      this.beams.push(mat)
      this.beamMeshes.push(mesh)
    }
  }

  private buildMonsoonRain(scene: T.Scene) {
    this.rainMat = new T.MeshBasicMaterial({
      color: 0xaeeeff,
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    const count = 90
    this.rain = new T.InstancedMesh(new T.PlaneGeometry(0.025, 1.15), this.rainMat, count)
    this.rain.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.rain.frustumCulled = false
    this.rain.visible = false
    for (let i = 0; i < count; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 34,
        y: Math.random() * 20,
        z: (Math.random() - 0.5) * 34,
        vy: -13 - Math.random() * 6,
        vx: -2.2 - Math.random() * 1.1,
        scale: 0.7 + Math.random() * 0.7,
      })
    }
    scene.add(this.rain)
  }

  private buildMandalaPool(scene: T.Scene) {
    // 3 reusable expanding molten wax Batik Mandala rings (zero runtime allocations!)
    const ringGeo = new T.PlaneGeometry(1, 1)
    ringGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 3; i++) {
      const mat = new T.ShaderMaterial({
        uniforms: {
          ...state,
          uAge: { value: 1 },
        },
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float time, uAge;
          uniform vec4 weights;
          varying vec2 vUv;
          void main() {
            float r = length(vUv);
            float a = atan(vUv.y, vUv.x);
            float petal = 0.78 + 0.1 * sin(a * 12.0 + time * 2.4) + 0.04 * cos(a * 24.0 - time * 3.0);
            float ring1 = exp(-pow((r - petal) * 18.0, 2.0));
            float ring2 = exp(-pow((r - petal * 0.62) * 24.0, 2.0)) * 0.7;
            float dots = smoothstep(0.65, 0.95, sin(a * 24.0)) * exp(-pow((r - petal * 0.82) * 26.0, 2.0));
            float alpha = (ring1 + ring2 + dots) * (1.0 - uAge) * smoothstep(0.0, 0.12, uAge);
            vec3 col = vec3(1.5, 0.92, 0.28) * (weights.x + weights.y)
                     + vec3(1.5, 0.35, 0.82) * weights.z
                     + vec3(0.28, 1.35, 1.65) * weights.w;
            gl_FragColor = vec4(col, alpha * 0.92);
          }
        `,
      })
      const mesh = new T.Mesh(ringGeo, mat)
      mesh.visible = false
      mesh.renderOrder = 4
      scene.add(mesh)
      this.mandalas.push({ mesh, mat, age: 1, active: false })
    }
  }

  castMandala(origin: T.Vector3) {
    let slot = this.mandalas[0]
    for (let i = 0; i < this.mandalas.length; i++) {
      if (!this.mandalas[i].active) {
        slot = this.mandalas[i]
        break
      }
      if (this.mandalas[i].age > slot.age) slot = this.mandalas[i]
    }
    slot.active = true
    slot.age = 0
    slot.mesh.position.set(origin.x, origin.y + 0.22, origin.z)
    slot.mesh.scale.setScalar(1.2)
    slot.mesh.visible = true
    slot.mat.uniforms.uAge.value = 0
  }

  applyMood(moodId: BatikMoodId, atmosphere: number) {
    const m = BATIK_MOODS[moodId]
    this.atmosphere = atmosphere
    this.rainAmount = m.rainAmount
    this.beamBaseAlpha = m.beamAlpha
    this.rainMat.opacity = Math.min(0.42, 0.3 * m.rainAmount * Math.max(0.4, atmosphere))
    this.rain.visible = m.rainAmount > 0.01 && atmosphere > 0.1
  }

  update(dt: number, t: number, heroPos: T.Vector3) {
    // Soaring Kelantan Wau Bulan kite framed cleanly in the indigo sky left of the moon
    const orbit = t * 0.2
    this.wauPos.set(
      -2.6 + sin(orbit) * 4.2,
      9.8 + sin(orbit * 2.0) * 1.15 + cos(t * 0.7) * 0.3,
      -34.0 + cos(orbit) * 3.8,
    )
    this.wauGroup.position.copy(this.wauPos)
    this.wauGroup.rotation.set(
      0.14 + sin(t * 1.1) * 0.07,
      0.18 + cos(orbit) * 0.24,
      -0.14 + sin(orbit * 2.0) * 0.16,
    )

    // Kampung cat gentle breathing, head tilt & swaying tail
    if (this.catHappy > 0) this.catHappy = Math.max(0, this.catHappy - dt * 1.3)
    const hop = sin(this.catHappy * Math.PI * 3) * this.catHappy
    this.catGroup.position.y = this.catPos.y + Math.max(0, hop * 0.16)
    this.catHead.rotation.z = sin(t * 1.4) * 0.08 + hop * 0.25
    this.catHead.rotation.y = sin(t * 0.65) * 0.24
    this.catTail.rotation.y = sin(t * 2.6 + this.catHappy * 7) * 0.28

    // Volumetric moonbeams subtle shimmer
    const showBeams = this.atmosphere > 0.08
    for (let i = 0; i < this.beams.length; i++) {
      this.beamMeshes[i].visible = showBeams
      if (showBeams) {
        this.beams[i].uniforms.uBeamAlpha.value =
          this.beamBaseAlpha * this.atmosphere * (0.88 + 0.12 * sin(t * 0.65 + i * 2.1))
      }
    }

    // Monsoon rain centered softly around the Spirit
    if (this.rain.visible && this.rainAmount > 0.01) {
      for (let i = 0; i < this.rainDrops.length; i++) {
        const d = this.rainDrops[i]
        d.y += d.vy * dt
        d.x += d.vx * dt
        if (d.y < -1) {
          d.y = 18 + Math.random() * 4
          d.x = (Math.random() - 0.5) * 34
          d.z = (Math.random() - 0.5) * 34
        }
        _obj.position.set(heroPos.x + d.x, heroPos.y + d.y - 4, heroPos.z + d.z)
        _obj.rotation.set(0, 0, -0.17)
        _obj.scale.set(1, d.scale, 1)
        _obj.updateMatrix()
        this.rain.setMatrixAt(i, _obj.matrix)
      }
      this.rain.instanceMatrix.needsUpdate = true
    }

    // Update active expanding Wax Mandalas
    for (let i = 0; i < this.mandalas.length; i++) {
      const m = this.mandalas[i]
      if (!m.active) continue
      m.age += dt * 0.52
      if (m.age >= 1) {
        m.active = false
        m.mesh.visible = false
        continue
      }
      m.mat.uniforms.uAge.value = m.age
      const radius = 1.4 + m.age * 16.5
      m.mesh.scale.setScalar(radius)
      m.mesh.rotation.y = m.age * 1.15
    }
  }

  dispose() {
    this.rain.geometry.dispose()
    this.rainMat.dispose()
    for (const b of this.beams) b.dispose()
    for (const m of this.mandalas) {
      m.mesh.geometry.dispose()
      m.mat.dispose()
    }
  }
}
