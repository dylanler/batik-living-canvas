import * as T from 'three'

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const TAU = Math.PI * 2
export const { sin, cos, abs, max, min, sqrt } = Math
export const { lerp, clamp, smoothstep } = T.MathUtils
let seed = 7193
export const rnd = (a = 0, b = 1) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return a + ((b - a) * seed) / 4294967296
}

export const map: Record<string, T.Texture> = {}
export const state = {
  time: { value: 0 },
  weights: { value: new T.Vector4(1, 0, 0, 0) },
  moon: { value: V(0.245, 0.247, -1).normalize() },
  dye: { value: new T.Texture() },
  hero: { value: V() },
  uAtmo: { value: 1.0 },
  uRimBoost: { value: 1.15 },
  uMoodTint: { value: V(1, 1, 1) },
  uMoonPulse: { value: 0.0 },
}
export async function loadSilk(maxAniso = 4) {
  const loader = new T.TextureLoader()
  await Promise.all(
    ['dye', 'sky', 'frond', 'leaf0', 'leaf1', 'hibiscus', 'bloom', 'cloth'].map(async (name) => {
      const tex = await loader.loadAsync('/art/' + name + (name === 'dye' ? '.png' : '.webp'))
      tex.wrapS = T.RepeatWrapping
      if (name === 'dye' || name === 'cloth') tex.wrapT = T.RepeatWrapping
      tex.anisotropy = name === 'cloth' || name === 'dye' ? maxAniso : Math.min(4, maxAniso)
      map[name] = tex
    }),
  )
  state.dye.value = map.dye
}

const uniforms = `
uniform float time, uAtmo, uRimBoost, uMoonPulse;
uniform vec4 weights;
uniform vec3 moon, hero, uMoodTint;
uniform sampler2D dye, plate;
varying vec2 st;
varying vec3 wp, ink, norm;
`

// All plates and hand-mixed pigments enter in artist's RGB. Convert to HDR
// after dye separation so the hot resist lines can spill into the bloom pass.
export const bath = `
vec3 dip(vec3 c){
  float cool = max(c.b,c.g);
  float red = max(c.r-cool,0.);
  float night = max(c.b-c.g,0.);
  float light = min(min(c.g,c.r),c.b);
  vec3 ruby=vec3(c.b*1.22,c.g*.27,c.b*.4)+vec3(.4,.04,.08)*night;
  vec3 jade=vec3(c.b*.08,c.b*1.04,c.g*.82+.14*c.b);
  vec3 black=vec3(.12,.19,.27)*c.b+vec3(0.,.77,1.)*max(0.,c.g-.34)*1.25;
  vec3 saffron=vec3(1.12,.62,.05)*red+vec3(.95,.46,.08)*c.g+vec3(.31,.56,.7)*light;
  float warm = smoothstep(-.09,.13,c.r-c.b);
  vec3 pink=vec3(1.13*c.r,.28*c.g+.17*c.r,.64*c.r+.2*c.g)+vec3(.0,.45,.25)*light;
  vec3 cyan=vec3(.04*c.r, .85*c.r, c.r)+light*vec3(.58,.2,.26);
  vec3 pigment = weights.x*c+weights.y*mix(ruby,saffron,warm)+
    weights.z*mix(jade,pink,warm)+weights.w*mix(black,cyan,warm);
  pigment *= uMoodTint;
  return pigment*pigment*.98 + .004*pigment;
}
vec3 haze(vec3 c,float depth){
  float mist=1.-exp(-max(0.,depth-14.)*.011*uAtmo);
  vec3 air=mix(vec3(.14,.42,.58),vec3(1.,.66,.38),smoothstep(66.,190.,depth)*.84);
  return mix(c,air,clamp(mist*.83,0.,.92));
}
float vein(float v,float w){
  return 1.-smoothstep(w,w+max(.001,fwidth(v)),abs(v));
}
`

export function paint(fragment: string, name = '', vertex = '', params: T.ShaderMaterialParameters = {}) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...state, plate: { value: map[name] || state.dye.value } },
    vertexShader:
      uniforms +
      `
      attribute vec3 pigment;
      void main(){
        st=uv; ink=pigment;
        wp=(modelMatrix*vec4(position,1.)).xyz;
        norm=mat3(modelMatrix)*normal;
        ${vertex}
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:
      uniforms +
      bath +
      `
      void main(){
        float depth=length(wp-cameraPosition);
        ${fragment}
        gl_FragColor=vec4(dip(c), 1.);
      }`,
    ...params,
  })
}
export function heavens(scene: T.Scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(400, 48, 28),
    paint(
      `
    vec3 d=normalize(wp-cameraPosition);
    vec2 uv=vec2(.5+atan(d.x,-d.z)/6.283185, .272727+asin(d.y)*.926);
    float bend=sin(uv.x*87.96459-time*.18)*.014 +sin(uv.x*37.69911+time*.08)*.052;
    uv.y+=bend*smoothstep(.27,.6,uv.y);
    uv.x+=sin(uv.y*12.+time*.17)*.0016;
    float grain=texture2D(dye,uv*vec2(11.,1.7)).r;
    uv.y+=.009*(grain-.5)*sin(time*.23+uv.x*150.7964);
    vec3 c=texture2D(plate,uv).rgb;
    c=mix(c,vec3(.036,.074,.21)+.08*grain,smoothstep(.92,1.2,uv.y));
    c+=max(c.r-.69,0.)*vec3(.54,.28,.03)*sin(time*1.2+grain*26.+uv.x*200.);
    // Warm haze just above the sea blends the two plates in aerial views.
    c=mix(vec3(.98,.66,.39),c,smoothstep(-.085,.045,d.y));
    float r=distance(d,moon);
    float a=atan(d.y-moon.y,d.x-moon.x);
    float m=r+.0013*grain;
    float halo=exp(-r*10.)*(1.+.45*uMoonPulse);
    c+=vec3(.72,.37,.04)*halo;
    float circles=vein(m-.084,.0006)+.6*vein(m-.091,.00036)+.47*vein(m-.112,.00038);
    circles+=vein(m-.103,.0016)*smoothstep(.53,.77,sin(a*72.+time*.16));
    circles+=vein(m-.135,.0012)*smoothstep(.72,.98,sin(a*54.));
    circles+=vein(m-(.16+.05*sin(time*2.2)),.0014)*uMoonPulse;
    c=mix(c,vec3(1.5,1.02,.39),clamp(circles*.94,0.,1.));
    vec3 disk=vec3(1.82,1.17,.36)*(1.+.2*uMoonPulse)+grain*.21+texture2D(dye,d.xy*3.).r*vec3(.0,.14,.38);
    c=mix(c,disk,1.-smoothstep(.072,.074,m));
  `,
      'sky',
      'wp+=cameraPosition;',
      { side: T.BackSide, depthWrite: false },
    ),
  )
  sky.frustumCulled = false
  sky.renderOrder = 99
  sky.updateMatrix()
  sky.matrixAutoUpdate = false
  scene.add(sky)
}

// Indexed patches share a single draw call per fabric. Axial curves and
// extrusions describe everything from woven roof ridges to skirt hems.
export type Point = T.Vector3
export class Cloth {
  pos: number[] = []
  uv: number[] = []
  idx: number[] = []
  colors: number[] = []
  vertex(p: Point, u: number, v: number, tint: number, light = 1) {
    this.pos.push(p.x, p.y, p.z)
    this.uv.push(u, v)
    this.colors.push(
      ((tint >> 16) / 255) * light,
      (((tint >> 8) & 255) / 255) * light,
      ((tint & 255) / 255) * light,
    )
  }
  patch(
    n: number,
    m: number,
    form: (u: number, v: number) => Point,
    tint: number,
    light: number | ((u: number, v: number) => number) = 1,
    repeat = 1,
  ) {
    const base = this.pos.length / 3
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          v = j / m
        this.vertex(form(u, v), u * repeat, v, tint, typeof light === 'number' ? light : light(u, v))
        const k = base + j * (n + 1) + i
        if (i * j) this.idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
      }
  }
  quad(a: Point, b: Point, c: Point, d: Point, color: number, l = 1) {
    const i = this.pos.length / 3
    this.vertex(a, 0, 0, color, l)
    this.vertex(b, 1, 0, color, l)
    this.vertex(c, 1, 1, color, l)
    this.vertex(d, 0, 1, color, l)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  tube(path: Point[], r: number | ((u: number) => number), tint: number, l = 1, n = 6) {
    let dir = V(0, 0, 1)
    const frames = path.map((p, i) => {
      const axis = path[min(i + 1, path.length - 1)]
        .clone()
        .sub(path[max(0, i - 1)])
        .normalize()
      if (abs(dir.dot(axis)) > 0.995) dir = V(1, 0, 0)
      const b = axis.clone().cross(dir).normalize()
      dir = b.clone().cross(axis)
      return { dir, b, p }
    })
    this.patch(
      n,
      path.length - 1,
      (u, v) => {
        const { dir, b, p } = frames[Math.round(v * (path.length - 1))]
        const rad = typeof r === 'number' ? r : r(v)
        return p
          .clone()
          .addScaledVector(dir, rad * cos(TAU * u))
          .addScaledVector(b, rad * sin(TAU * u))
      },
      tint,
      l,
    )
  }
  oval(center: Point, r: Point, tint: number, l = 1, n = 16) {
    this.patch(
      n,
      n / 2,
      (u, v) =>
        V(cos(TAU * u) * sin(v * Math.PI), -cos(v * Math.PI), sin(TAU * u) * sin(v * Math.PI))
          .multiply(r)
          .add(center),
      tint,
      l,
    )
  }
  geometry() {
    const g = new T.BufferGeometry()
    for (const [name, a, n] of [
      ['position', this.pos, 3],
      ['uv', this.uv, 2],
      ['pigment', this.colors, 3],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(a, n))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    return g
  }
  // Group nearby triangles by index. All tiles share their GPU attributes
  // but each has a tight bounding sphere for frustum culling & static matrices.
  tiles(parent: T.Object3D, material: T.Material, width = 17) {
    const source = this.geometry()
    const buckets = new Map<number, number[]>()
    const a = this.idx,
      pos = this.pos
    for (let i = 0; i < a.length; i += 3) {
      const p = a[i] * 3
      const k = Math.floor(pos[p] / width) + Math.floor(pos[p + 2] / width) * 2048
      let bucket = buckets.get(k)
      if (!bucket) {
        bucket = []
        buckets.set(k, bucket)
      }
      bucket.push(a[i], a[i + 1], a[i + 2])
    }
    const point = V()
    for (const indices of buckets.values()) {
      const g = new T.BufferGeometry()
      g.attributes = source.attributes
      g.setIndex(indices)
      const box = new T.Box3()
      for (const j of indices) box.expandByPoint(point.fromArray(pos, j * 3))
      g.boundingSphere = box.expandByScalar(0.2).getBoundingSphere(new T.Sphere())
      const mesh = new T.Mesh(g, material)
      mesh.updateMatrix()
      mesh.matrixAutoUpdate = false
      parent.add(mesh)
    }
  }
  add(parent: T.Object3D, material: T.Material = fabric()) {
    const mesh = new T.Mesh(this.geometry(), material)
    parent.add(mesh)
    return mesh
  }
}
export const gold = 0xffb842,
  cream = 0xffe495,
  ink = 0x091632
export function fabric(tex = '', sway = '', rim = 0, spirit = false) {
  return paint(
    `
    ${
      spirit
        ? ''
        : `
      vec3 sight=hero+vec3(0.,1.45,0.)-cameraPosition;
      float ratio=dot(wp-cameraPosition,sight)/dot(sight,sight);
      float gap=distance(wp,cameraPosition+sight*ratio);
      if(ratio<1.01 && (gap<1.33*ratio+.19 || depth<1.05)) discard;
    `
    }
    vec3 normal=normalize(norm+vec3(1e-5,1e-5,1e-5));
    vec3 eye=normalize(cameraPosition-wp+vec3(1e-5));
    float edge=pow(clamp(1.-abs(dot(normal,eye)),0.,1.),2.6);
    float moonRim=max(0.,dot(normal,moon))*edge;

    vec3 c=ink;
    ${
      tex
        ? `vec4 layer=texture2D(plate,st);
      if(layer.a<.42)discard;
      c*=layer.rgb;
    `
        : ''
    }
    vec3 stain=texture2D(dye,vec2(wp.x*.39+wp.z*.21,wp.y*.27+sin(time*.47+wp.x)*.018)).rgb;
    float sheen=.93+.16*abs(dot(normal,normalize(vec3(.51,.86,-.75))));
    c*=sheen+dot(stain-.5,vec3(.22,.25,.19));
    c+=vec3(.96,.62,.19)*edge*(${rim.toFixed(2)}*uRimBoost + .045*uRimBoost);
    c+=vec3(1.,.78,.34)*moonRim*(.22*uRimBoost + .32*uMoonPulse);
    c=haze(c,depth);
  `,
    tex,
    sway,
  )
}
export const curve = (n: number, fn: (t: number) => Point) =>
  Array.from({ length: n + 1 }, (_, i) => fn(i / n))
