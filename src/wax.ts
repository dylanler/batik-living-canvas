import * as T from 'three'
import { V, map, Point, state, sin, cos, max, min, rnd, TAU } from './silk'
import { land } from './land'

const glowColor = `
  uniform vec4 weights;
  uniform float time;
  vec3 molten(){
    return vec3(1.,.46,.059)*(weights.x+weights.y)+weights.z*vec3(1.,.094,.57)+weights.w*vec3(.06,.96,1.);
  }
`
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
          vec3 axis=normalize(cross(cameraPosition-position,tangentDir));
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
  segment(p: Point, q: Point, ra: number, rb: number, offset: number) {
    const d = q.clone().sub(p),
      span = d.length()
    if (span < 0.0001) return
    for (let i = 0; i < 6; i++) {
      const first = i === 0 || i === 1 || i === 3
      const point = first ? p : q
      const j = (this.cursor * 6 + i) * 9
      this.data.set(
        [
          point.x,
          point.y,
          point.z,
          d.x,
          d.y,
          d.z,
          [1, -1, -1, 1, -1, 1][i],
          first ? ra : rb,
          first ? offset : offset + span,
        ],
        j,
      )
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
  dot(p: Point, r: number, type = 0, born = state.time.value) {
    this.positions.set([p.x, p.y, p.z], this.cursor * 3)
    this.info.set([r, type, born], this.cursor * 3)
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
  last?: Point
  manual?: Point
  bloomDistance = 0
  travel = 0
  constructor(
    scene: T.Scene,
    readonly sound: () => void,
  ) {
    const flies = new Sparks(scene, 1050)
    for (let i = 0; i < 1050; i++) {
      const x = rnd(-24, 25),
        z = rnd(-24, 30)
      flies.dot(V(x, floorAt(x, z) + rnd(0.1, 5), z), rnd(0.05, 0.264), 2, -rnd(0, 15))
    }
    this.history = new Ribbons(scene, 6500)
    this.stream = new Ribbons(scene, 150)
    this.motes = new Sparks(scene, 2304)
    this.spray = new Sparks(scene, 94)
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
    if (rnd() < 0.31)
      this.motes.dot(
        q.clone().add(V(rnd(-0.18, 0.18), rnd(-0.08, 0.22), rnd(-0.15, 0.15))),
        rnd(0.05, 0.2),
      )
  }
  stroke(x: number, y: number, camera: T.Camera) {
    const dir = V((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.15)
      .unproject(camera)
      .sub(camera.position)
      .normalize()
    const p = V()
    // Ray march the same height field used for the mesh, stopping in midair
    // when painting the sky, so the marks remain in reach of the spirit.
    for (let d = 1; d <= 6.7; d += 0.044) {
      p.copy(camera.position).addScaledVector(dir, d)
      if (p.y <= floorAt(p.x, p.z)) {
        p.y = floorAt(p.x, p.z)
        break
      }
    }
    if (this.manual) {
      const start = this.manual,
        steps = Math.ceil(start.distanceTo(p) / 0.06)
      let last = start
      for (let i = 1; i <= steps; i++) {
        const q = start.clone().lerp(p, i / steps)
        q.y = max(q.y, floorAt(q.x, q.z))
        this.mark(last, q)
        last = q
      }
    } else {
      this.motes.dot(p, 0.53, 1)
      this.sound()
    }
    this.manual = p
  }
  update(nozzle: Point, direction: number, moving: boolean, airborne: boolean, pixels: number) {
    const t = state.time.value
    resolution.value = pixels
    const axis = V(0, 1, 0)
    const endpoint = nozzle.clone().add(V(-0.18, -1.6, 1.65).applyAxisAngle(axis, direction))
    if (!airborne) endpoint.y = floorAt(endpoint.x, endpoint.z) + 0.035
    if (this.last && moving) {
      const from = this.last
      const n = Math.ceil(from.distanceTo(endpoint) / 0.08)
      let prev = from
      for (let i = 1; i <= n; i++) {
        const p = from.clone().lerp(endpoint, i / n)
        this.mark(prev, p)
        prev = p
      }
    }
    this.last = endpoint
    const point = (v: number, branch: number) => {
      const p = nozzle.clone().lerp(endpoint, v)
      const arc = sin(v * Math.PI)
      const d = sin(v * TAU + 0.24 + 0.25 * sin(t * 1.56)) * arc
      return p.add(
        V(
          1.77 * d + 0.49 * arc + 0.14 * branch * arc,
          0.17 * sin(v * TAU * 1.55 + t * 0.6) * arc + 0.095 * branch * arc,
          0.65 * arc + 0.2 * d * branch,
        ).applyAxisAngle(axis, direction),
      )
    }
    this.stream.cursor = 0
    this.spray.cursor = 0
    for (let j = 0; j < 3; j++) {
      let prev = nozzle
      for (let i = 1; i <= 50; i++) {
        const v = i / 50
        const next = point(v, [0, -1, 1][j])
        const r = j === 0 ? 0.118 : 0.038
        this.stream.segment(prev, next, r, r, v * 4)
        prev = next
      }
    }
    for (let i = 0; i < 92; i++) {
      const v = (i / 92 + t * 0.19) % 1
      const pt = point(v, 0).add(
        V(sin(i * 3.7), sin(i * 874), cos(i * 19.2)).multiplyScalar(0.32 * sin(v * 3.14) * cos(256 * i)),
      )
      this.spray.dot(pt, 0.073 + 0.091 * (sin(i * 56) + 1) * 0.5)
    }
    this.spray.dot(nozzle, 0.55)
    this.spray.dot(endpoint, 0.42)
  }
}
