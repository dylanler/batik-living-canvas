import * as T from 'three'
import { V, map, Point, state, sin, cos, max, min, rnd, TAU } from './silk'
import { land } from './land'

const glowColor = `
  uniform vec4 weights;
  uniform float time, uMoonPulse;
  vec3 molten(){
    vec3 base = vec3(1.,.46,.059)*(weights.x+weights.y)+weights.z*vec3(1.,.094,.57)+weights.w*vec3(.06,.96,1.);
    return base * (1.0 + uMoonPulse * 0.42);
  }
`

const SEG_SIDE = [1, -1, -1, 1, -1, 1]
const BRANCH_OFF = [0, -1, 1]
const _axis = new T.Vector3(0, 1, 0)
const _d = new T.Vector3()
const _end = new T.Vector3()
const _p = new T.Vector3()
const _q = new T.Vector3()
const _prev = new T.Vector3()
const _next = new T.Vector3()
const _off = new T.Vector3()
const _dir = new T.Vector3()
const _spark = new T.Vector3()

// Quads expanded perpendicular to the eye let thin trails retain their
// taper at any angle. A circular buffer recycles the oldest marks first.
class Ribbons {
  geom = new T.BufferGeometry()
  data: Float32Array
  cursor = 0
  size = 0
  constructor(
    scene: T.Scene,
    readonly count: number,
  ) {
    this.data = new Float32Array(count * 6 * 9)
    const buffer = new T.InterleavedBuffer(this.data, 9).setUsage(T.DynamicDrawUsage)
    for (const [name, n, offset] of [
      ['position', 3, 0],
      ['tangentDir', 3, 3],
      ['info', 3, 6],
    ] as const) {
      this.geom.setAttribute(name, new T.InterleavedBufferAttribute(buffer, n, offset))
    }
    this.geom.setDrawRange(0, 0)
    const m = new T.ShaderMaterial({
      uniforms: state,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec3 tangentDir,info;
        varying vec2 tex;
        void main(){
          vec3 cr=cross(cameraPosition-position,tangentDir);
          vec3 axis=cr*inversesqrt(max(1e-7,dot(cr,cr)));
          vec3 p=position+axis*info.x*info.y;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          tex=info.xz;
        }`,
      fragmentShader:
        glowColor +
        `
        varying vec2 tex;
        void main(){
          float t=abs(tex.x);
          float shimmer=.77+.23*sin(tex.y*14.-time*4.);
          float light=exp(-t*t*8.)+.9*exp(-t*t*68.);
          gl_FragColor=vec4(molten()*vec3(2.05,1.6,.88)*light*shimmer,1.);
        }`,
    })
    const obj = new T.Mesh(this.geom, m)
    obj.frustumCulled = false
    scene.add(obj)
  }

  // Zero-GC direct typed-array write
  segment(p: Point, q: Point, ra: number, rb: number, offset: number) {
    const dx = q.x - p.x
    const dy = q.y - p.y
    const dz = q.z - p.z
    const span = Math.hypot(dx, dy, dz)
    if (span < 0.0001) return
    const data = this.data
    const base = this.cursor * 54
    for (let i = 0; i < 6; i++) {
      const first = i === 0 || i === 1 || i === 3
      const pt = first ? p : q
      const j = base + i * 9
      data[j] = pt.x
      data[j + 1] = pt.y
      data[j + 2] = pt.z
      data[j + 3] = dx
      data[j + 4] = dy
      data[j + 5] = dz
      data[j + 6] = SEG_SIDE[i]
      data[j + 7] = first ? ra : rb
      data[j + 8] = first ? offset : offset + span
    }
    this.cursor = (this.cursor + 1) % this.count
    this.size = min(this.count, this.size + 1)
    this.geom.setDrawRange(0, this.size * 6)
    this.geom.getAttribute('position').needsUpdate = true
  }
}

class Sparks {
  geo = new T.BufferGeometry()
  positions: Float32Array
  info: Float32Array
  cursor = 0
  constructor(
    scene: T.Scene,
    readonly capacity: number,
  ) {
    this.positions = new Float32Array(capacity * 3)
    this.info = new Float32Array(capacity * 3)
    this.geo.setAttribute('position', new T.BufferAttribute(this.positions, 3))
    this.geo.setAttribute('info', new T.BufferAttribute(this.info, 3))
    const obj = new T.Points(
      this.geo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...state, flower: { value: map.bloom }, pixels: resolution },
        vertexShader: `
        uniform float time,pixels;
        attribute vec3 info;
        varying vec2 data;
        void main(){
          float age=max(0.,time-info.z);
          float r=info.x;
          float fade=.7+.3*sin(2.8*age+position.x*32.);
          vec3 p=position;
          if(info.y==1.){
            r*=smoothstep(0.,.56,age);
            fade=1.;
          }else if(info.y==2.){
            p+=vec3(sin(age*1.25+p.y),cos(age*1.27+p.x),cos(age+p.z))*.3;
          }
          vec4 mv=viewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(pixels*r/max(.1,-mv.z),.01,160.);
          data=vec2(fade,info.y);
        }
      `,
        fragmentShader:
          glowColor +
          `
        varying vec2 data;
        uniform sampler2D flower;
        void main(){
          vec2 p=gl_PointCoord.xy-.5;
          float r=length(p);
          if(data.y==1.){
            vec4 f=texture2D(flower,p+.5);
            gl_FragColor=vec4(molten()*(.18+1.89*f.r)+f.g*.17,f.a*.96);
          }else{
            float a=exp(-r*8.)+.91*(1.-smoothstep(.0,.32,abs(p.x)+abs(p.y)+abs(p.x*p.y)*32.));
            gl_FragColor=vec4(molten()*vec3(2.4,1.9,1.5),data.x*a);
          }
        }
      `,
      }),
    )
    obj.frustumCulled = false
    obj.renderOrder = 3
    scene.add(obj)
  }

  // Zero-GC direct typed-array write
  dot(p: Point, r: number, type = 0, born = state.time.value) {
    const k = this.cursor * 3
    this.positions[k] = p.x
    this.positions[k + 1] = p.y
    this.positions[k + 2] = p.z
    this.info[k] = r
    this.info[k + 1] = type
    this.info[k + 2] = born
    this.cursor = (this.cursor + 1) % this.capacity
    this.geo.getAttribute('position').needsUpdate = true
    this.geo.getAttribute('info').needsUpdate = true
  }
}

const resolution = { value: 900 }
const floorAt = (x: number, z: number) => max(0, land(x, z)) + 0.103

export class Wax {
  history: Ribbons
  stream: Ribbons
  motes: Sparks
  spray: Sparks
  hasLast = false
  lastPos = V()
  hasManual = false
  manualPos = V()
  bloomDistance = 0
  travel = 0
  constructor(
    scene: T.Scene,
    readonly sound: () => void,
    readonly onSizzle?: () => void,
  ) {
    const flies = new Sparks(scene, 1050)
    for (let i = 0; i < 1050; i++) {
      const x = rnd(-24, 25),
        z = rnd(-24, 30)
      _spark.set(x, floorAt(x, z) + rnd(0.1, 5), z)
      flies.dot(_spark, rnd(0.05, 0.264), 2, -rnd(0, 15))
    }
    this.history = new Ribbons(scene, 6500)
    this.stream = new Ribbons(scene, 150)
    this.motes = new Sparks(scene, 2304)
    this.spray = new Sparks(scene, 94)
  }

  get manual(): boolean {
    return this.hasManual
  }

  clearManual() {
    this.hasManual = false
  }

  resetTrail() {
    this.hasLast = false
  }

  // Stamp a blooming Batik hibiscus & golden wax lotus ring around a world point
  castFloralRing(origin: Point) {
    const petals = 12
    const rad = 2.65
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * TAU
      const a1 = ((i + 1) / petals) * TAU
      _p.set(origin.x + cos(a0) * rad, floorAt(origin.x + cos(a0) * rad, origin.z + sin(a0) * rad) + 0.08, origin.z + sin(a0) * rad)
      _q.set(origin.x + cos(a1) * rad, floorAt(origin.x + cos(a1) * rad, origin.z + sin(a1) * rad) + 0.08, origin.z + sin(a1) * rad)
      this.history.segment(_p, _q, 0.145, 0.145, this.travel)
      this.travel += 1.3
      this.motes.dot(_p, 0.56, 1)
    }
  }

  mark(p: Point, q: Point) {
    const dist = q.distanceTo(p)
    if (dist < 0.004) return
    this.history.segment(p, q, 0.118, 0.118, this.travel)
    this.travel += dist
    this.bloomDistance += dist
    if (this.bloomDistance > 1.22) {
      this.bloomDistance = 0
      this.motes.dot(q, rnd(0.32, 0.67), 1)
      this.sound()
    }
    if (rnd() < 0.31) {
      _spark.set(q.x + rnd(-0.18, 0.18), q.y + rnd(-0.08, 0.22), q.z + rnd(-0.15, 0.15))
      this.motes.dot(_spark, rnd(0.05, 0.2))
    }
  }

  stroke(x: number, y: number, camera: T.Camera) {
    _dir
      .set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.15)
      .unproject(camera)
      .sub(camera.position)
      .normalize()
    // Ray march the same height field used for the mesh, stopping in midair
    // when painting the sky, so the marks remain in reach of the spirit.
    for (let d = 1; d <= 6.7; d += 0.044) {
      _p.copy(camera.position).addScaledVector(_dir, d)
      const fl = floorAt(_p.x, _p.z)
      if (_p.y <= fl) {
        _p.y = fl
        break
      }
    }
    if (this.hasManual) {
      const steps = Math.max(1, Math.ceil(this.manualPos.distanceTo(_p) / 0.06))
      _prev.copy(this.manualPos)
      for (let i = 1; i <= steps; i++) {
        _q.copy(this.manualPos).lerp(_p, i / steps)
        _q.y = max(_q.y, floorAt(_q.x, _q.z))
        this.mark(_prev, _q)
        _prev.copy(_q)
      }
      this.onSizzle?.()
    } else {
      this.motes.dot(_p, 0.53, 1)
      this.sound()
      this.onSizzle?.()
    }
    this.manualPos.copy(_p)
    this.hasManual = true
  }

  private evalBranch(nozzle: Point, endpoint: Point, v: number, branch: number, t: number, direction: number, out: Point) {
    out.copy(nozzle).lerp(endpoint, v)
    const arc = sin(v * Math.PI)
    const d = sin(v * TAU + 0.24 + 0.25 * sin(t * 1.56)) * arc
    _off
      .set(
        1.77 * d + 0.49 * arc + 0.14 * branch * arc,
        0.17 * sin(v * TAU * 1.55 + t * 0.6) * arc + 0.095 * branch * arc,
        0.65 * arc + 0.2 * d * branch,
      )
      .applyAxisAngle(_axis, direction)
    out.add(_off)
  }

  update(nozzle: Point, direction: number, moving: boolean, airborne: boolean, pixels: number) {
    const t = state.time.value
    resolution.value = pixels
    _d.set(-0.18, -1.6, 1.65).applyAxisAngle(_axis, direction)
    _end.copy(nozzle).add(_d)
    if (!airborne) _end.y = floorAt(_end.x, _end.z) + 0.035

    if (this.hasLast && moving) {
      const n = Math.max(1, Math.ceil(this.lastPos.distanceTo(_end) / 0.08))
      _prev.copy(this.lastPos)
      for (let i = 1; i <= n; i++) {
        _q.copy(this.lastPos).lerp(_end, i / n)
        this.mark(_prev, _q)
        _prev.copy(_q)
      }
    }
    this.lastPos.copy(_end)
    this.hasLast = true

    this.stream.cursor = 0
    this.spray.cursor = 0
    for (let j = 0; j < 3; j++) {
      const br = BRANCH_OFF[j]
      const r = j === 0 ? 0.118 : 0.038
      _prev.copy(nozzle)
      for (let i = 1; i <= 50; i++) {
        const v = i / 50
        this.evalBranch(nozzle, _end, v, br, t, direction, _next)
        this.stream.segment(_prev, _next, r, r, v * 4)
        _prev.copy(_next)
      }
    }
    for (let i = 0; i < 92; i++) {
      const v = (i / 92 + t * 0.19) % 1
      this.evalBranch(nozzle, _end, v, 0, t, direction, _spark)
      const sc = 0.32 * sin(v * 3.14) * cos(256 * i)
      _spark.x += sin(i * 3.7) * sc
      _spark.y += sin(i * 874) * sc
      _spark.z += cos(i * 19.2) * sc
      this.spray.dot(_spark, 0.073 + 0.091 * (sin(i * 56) + 1) * 0.5)
    }
    this.spray.dot(nozzle, 0.55)
    this.spray.dot(_end, 0.42)
  }
}
