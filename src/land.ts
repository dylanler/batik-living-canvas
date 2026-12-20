import * as T from 'three'
import { V, TAU, rnd, sin, cos, abs, max, smoothstep, Cloth, paint, fabric, gold, curve } from './silk'

export const shore = (z: number) =>
  8.4 +
  3.8 * smoothstep(z, -8, 0) +
  z * 0.53 +
  1.5 * sin(z * 0.22) +
  9 * smoothstep(-z, 24, 46) * sin(z * 0.19)
export const pathX = (z: number) =>
  -1.72 * sin(z * 0.45) - 0.016 * z * z * smoothstep(-z, 6, 19) + 0.1 * z
export function land(x: number, z: number) {
  let h =
    3.08 +
    0.12 * z +
    0.23 * sin(z * 0.34) +
    0.27 * sin(x * 0.67 + z * 0.13) +
    0.45 * sin(x * 0.29 - z * 0.27) -
    0.31 * sin(z * 0.15)
  h += smoothstep(abs(x), 4, 27) * (2.8 + 2.86 * sin(x * 0.35 + z * 0.09))
  h += smoothstep(z, 6, 30) * (3.7 + 2.6 * cos(x * 0.34 - z * 0.21))
  h += smoothstep(-x, 14, 50) * (6.4 + 3.9 * sin(z * 0.31) + 3 * cos(x * 0.39))
  h += smoothstep(-z, 17, 52) * (3.3 + 1.9 * sin(x * 0.43))
  const coast = shore(z) - x
  return (
    max(0.8, h) * smoothstep(coast, -1.1, 7.3) + 0.25 * sin(coast * 0.58) * smoothstep(coast, 0, 3) - 0.32
  )
}
const field = `
  vec2 p=wp.xz;
  float path=-1.72*sin(p.y*.45)-.016*p.y*p.y*smoothstep(6.,19.,-p.y)+.10*p.y;
  vec3 wash=texture2D(dye,p*.052).rgb;
  float x=p.x-path+wash.r*.25-.125;
  float dist=abs(x)+smoothstep(14.,26.,-p.y)*2.;
  float u=sin(x*2.+p.y*.52+wash.r*12.);
  vec3 marks=texture2D(dye,vec2(.19*x+.009*u+.03*wash.r,.19*p.y+time*.012)).rgb;
  vec3 bed=mix(vec3(.027,.08,.218),vec3(.065,.56,.51),wash.r*.94+marks.b*.44-.14);
  float brocade=sin(31.*wash.r+wp.y*3.+sin(time*.4+p.x)*.11);
  bed+=vec3(.15,.21,.1)*brocade;
  bed+=vec3(.68,.49,.1)*vein(brocade,.04)*.58;
  vec3 lane=mix(vec3(.21,.18,.30),vec3(.91,.54,.23),.52+u*.14+(wash.r-.5)*.75);
  float strand=sin(11.*x+u*.37+wash.r*8.+marks.g*1.5+time*.14);
  lane+=vec3(.98,.7,.23)*(.35*vein(strand,.05)+.1*strand);
  float edge=dist-1.29-.26*sin(p.y*.53+3.);
  vec3 c=mix(lane,bed,smoothstep(-.22,.16,edge));
  c+=(marks.g+marks.b-1.)*.32;
  c+=vec3(1.,.63,.14)*(.79*vein(edge,.022)+.57*vein(edge+.133,.009)+.36*vein(edge-.17,.014));
  c*=1.-.61*exp(-dot(p-hero.xz,p-hero.xz)*1.47)*exp(-abs(wp.y-hero.y));
  c=mix(c,vec3(.98,.65,.28),.83*exp(-wp.y*4.));
  c=haze(c,depth);
`
const water = `
  vec2 p=wp.xz;
  vec3 ray=normalize(wp-cameraPosition);
  float t=time*.16;
  vec3 flow=texture2D(dye,p*vec2(.028,.032)+vec2(.0,t*.06)).rgb;
  vec2 swell=vec2(p.y*.21+sin(p.x*.82+t)*.017+flow.x*.05,p.x*.19);
  vec3 marks=texture2D(dye,swell+vec2(-t*.061,t*.094)).rgb;
  float curl=sin(flow.x*24.+marks.b*3.+wp.z*3.+t*.45);
  float strip=sin(p.y*7.+flow.b*9.+t);
  vec3 c=mix(vec3(.036,.25,.44),vec3(.17,.83,.82),.55+curl*.13+flow.g*.47-.27);
  c+=.45*(marks.g-.47)+.11*strip;
  float center=distance(normalize(ray.xz),normalize(moon.xz));
  center+=.035*flow.r;
  float reflection=exp(-center*15.1)*(1.+1.9*(marks.g-.5)+.35*strip+.4*curl);
  c=mix(c, vec3(1.1,.64,.21),clamp(reflection*1.12,0.,1.));
  c+=vec3(0.47,.32,.07)*smoothstep(.57,.8,reflection);
  c+=vec3(.62,.6,.37)*vein(curl,.07)*marks.r;
  c+=vec3(.51,.65,.68)*smoothstep(.6,.87,marks.g);
  c+=vec3(.96,.72,.32)*vein(strip,.038)*(0.24+0.36*uMoonPulse)*smoothstep(45.,6.,depth);
  c=mix(c,vec3(.98,.66,.39),smoothstep(82.,262.,depth));
`
export function landscape(scene: T.Scene) {
  const terrain = new Cloth()
  terrain.patch(
    270,
    318,
    (u, v) => {
      const x = -81 + u * 143,
        z = -97 + v * 174
      return V(x, land(x, z), z)
    },
    0xffffff,
  )
  terrain.tiles(scene, paint(field), 25)
  const sea = new T.Mesh(
    new T.PlaneGeometry(650, 650, 90, 90).rotateX(-Math.PI / 2),
    paint(
      water,
      '',
      `
    wp.y+=.047*sin(wp.x*.8+time*.7)*sin(wp.z*2.+time*.74);
  `,
    ),
  )
  sea.updateMatrix()
  sea.matrixAutoUpdate = false
  scene.add(sea)
  mountains(scene)
}

function mountains(scene: T.Scene) {
  // Nested ridgelines with narrow, contrasting layers of wax along their crests
  const ridges = new Cloth()
  for (let i = 0; i < 4; i++) {
    const rad = [63, 85, 118, 162][i]
    const ridge = (u: number, v: number) => {
      const a = u * TAU
      let h =
        12 +
        6 * sin(a * 7 + i * 4) +
        4 * sin(a * 14 + 2 * i) +
        1.4 * sin(a * 36 + i) +
        0.6 * sin(a * 79) +
        0.28 * sin(a * 240)
      h *= 0.62 + i * 0.32
      h *= 0.085 + 0.915 * smoothstep(2 * abs(sin((a - 0.32) / 2)), 0.11, 0.59)
      // Channels break up the seaward side into separate islands.
      h -= smoothstep(cos(a - 0.34), 0.79, 0.96) * (2.21 + 1.8 * cos(19 * a - i * 4))
      const r = rad - (1 - v) * (13 + 6 * sin(a * 8 + i)) + sin(a * 31) * 1.48
      return V(sin(a) * r, (h + 2) * v - 2, -cos(a) * r)
    }
    ridges.patch(
      1100,
      6,
      ridge,
      [0x092648, 0x124068, 0x1b5984, 0x316593][i],
      (u, v) => 0.65 + v * 0.54 + 0.12 * sin(60 * u),
    )
    ridges.patch(
      774,
      2,
      (u, v) => {
        const p = ridge(u, 1)
        p.y -= v * (p.y + 2)
        p.x *= 1 + 0.063 * v
        p.z *= 1 + 0.063 * v
        return p
      },
      0x102e54,
    )
    for (let k = 0; k < 3; k++) {
      ridges.patch(
        1100,
        1,
        (u, v) => {
          const p = ridge(u, 0.998 - 0.095 * k + v * 0.007)
          p.x *= 0.999
          p.z *= 0.999
          return p
        },
        k === 0 ? 0xe49a50 : 0x489599,
      )
    }
  }
  ridges.tiles(
    scene,
    paint(`
    vec3 d=texture2D(dye,wp.xz*.024+wp.y*.016).rgb;
    float sw=sin(wp.y*2.+d.r*37.+.18*time);
    vec3 c=ink*(.75+.42*d.g+.3*d.r+.12*sw);
    c+=vec3(.12,.19,.16)*vein(sw,.03);
    c=haze(c,depth*.78);
  `),
    60,
  )
}

export function garden(scene: T.Scene) {
  const leaves = [new Cloth(), new Cloth()],
    flowers = new Cloth(),
    blooms = new Cloth(),
    stems = new Cloth()
  const greens = [0x198d83, 0x13667b, 0x0c3653, 0x0b6569, 0xb6923f, 0xffbd51]
  function bush(x: number, z: number, r: number, count: number, bright = 1) {
    const y = land(x, z) - 0.09
    if (y < -0.07) return
    for (let i = 0; i < count; i++) {
      const a = rnd(0, TAU),
        h = r * rnd(0.53, 1.37),
        w = rnd(0.34, 0.69)
      const tx = cos(a),
        tz = sin(a),
        len = rnd(0.28, 1.19)
      const axis = rnd(-0.88, 0.88),
        shade = bright * rnd(0.57, 1.08)
      const leaf = leaves[i % 2]
      leaf.patch(
        1,
        3,
        (u, v) =>
          V(
            x + tx * len * v * h + (u - 0.5) * h * w * cos(axis),
            y + h * (v * 1.43 - 0.56 * v * v),
            z + tz * len * v * h + (u - 0.5) * h * w * sin(axis),
          ),
        0xffffff,
        (_, v) => shade * (0.55 + 0.49 * v),
      )
    }
  }
  function hibiscus(x: number, z: number, size: number, y: number, a: number, lit = 1, tilt = 0.24) {
    const top = V(x, land(x, z) + y, z)
    stems.tube([V(x - 0.15, land(x, z) - 0.2, z), top], 0.026, 0xc99a44, 0.66, 4)
    const rot = new T.Euler(-tilt, a, rnd(-0.76, 0.73), 'YXZ')
    flowers.patch(
      5,
      5,
      (u, v) => {
        const m = u - 0.5,
          n = v - 0.5
        return V(m * size, n * size, (m * m + n * n) * size * 0.4)
          .applyEuler(rot)
          .add(top)
      },
      0xffffff,
      lit,
    )
  }
  for (let i = 0; i < 25600; i++) {
    const x = rnd(-38, 28),
      z = rnd(-47, 39),
      y = land(x, z)
    const dist = abs(x - pathX(z))
    if (y < 0.16 || (dist < 1.38 && z > -20)) continue
    const h = rnd(0.12, 0.68)
    const a = rnd(0, TAU)
    const hue = greens[Math.floor(rnd(0, 6))]
    for (let j = 0; j < 3; j++) {
      const w = rnd(0.021, 0.087),
        dx = 0.18 * cos(a + j),
        dz = 0.18 * sin(a + j)
      const p = V(x, y - 0.09, z)
      const n = stems.pos.length / 3
      stems.vertex(p, 0, 0, 0x09243c)
      stems.vertex(V(x + w, y + h * 0.67, z + w), 1, 0.5, hue, 0.68)
      stems.vertex(V(x + dx, y + h, z + dz), 0, 1, hue)
      stems.idx.push(n, n + 1, n + 2)
    }
  }
  for (let i = 0; i < 1800; i++) {
    const x = rnd(-27, 21),
      z = rnd(-36, 24)
    if (abs(x - pathX(z)) < 2.1 || land(x, z) < 0.14) continue
    const r = rnd(0.31, 1.2)
    bush(x, z, r, 6)
    if (i % 4 === 0) hibiscus(x, z, r * 0.88, r * 1.11, rnd(-1.25, 1.25), rnd(0.7, 1.07), rnd(0.2, 0.97))
  }
  for (let i = 0; i < 840; i++) {
    const z = rnd(-19, 16),
      x = pathX(z) + rnd(1.65, 5.2) * (i % 2 === 0 ? 1 : -1)
    const r = rnd(0.13, 0.51),
      y = land(x, z) + 0.35
    if (y < 0.35) continue
    if (i % 4 === 0) hibiscus(x, z, r, y - land(x, z) + rnd(0.02, 0.38), rnd(-0.81, 0.81))
    else
      blooms.patch(
        1,
        1,
        (u, v) => V(x + (u - 0.5) * r, y + v * r * 0.72, z - v * r * 0.68),
        0xffffff,
        rnd(0.6, 1.35),
      )
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) bush(s * rnd(2.5, 6), rnd(1.6, 5.4), rnd(0.85, 1.64), 8)
  }
  for (const [x, z, r, y] of [
    [-4.52, 2.4, 2.02, 1.67],
    [-2.98, 2.95, 1.2, 1.23],
    [-5.6, 0.1, 1.42, 2.26],
    [4.67, 2.75, 1.98, 1.52],
    [3.31, 3.18, 1.48, 1.21],
    [5.88, 0.42, 1.41, 1.68],
    [-3.04, -1.45, 1.05, 1.17],
    [3.95, -3.3, 1.24, 1.16],
    [-4.71, -7, 1.21, 1.12],
  ]) {
    hibiscus(x, z, r, y, -x * 0.098, 1.04)
    bush(x, z, r * 0.99, 12)
  }
  const wind = 'wp.x+=sin(wp.x*1.07+wp.z*.74+time*1.43)*.056*st.y;'
  flowers.tiles(scene, fabric('hibiscus', wind))
  blooms.tiles(scene, fabric('bloom', wind))
  leaves.forEach((leaf, i) => leaf.tiles(scene, fabric('leaf' + i, wind)))
  stems.tiles(scene, fabric('', wind))
}
export function palms(scene: T.Scene) {
  const trunks = new Cloth(),
    fronds = new Cloth()
  function palm(x: number, z: number, h: number, bend: number, side: number) {
    const ground = land(x, z) - 0.28
    const at = (v: number) =>
      V(x + bend * (v * v - 0.13 * sin(v * Math.PI)), ground + h * v, z + side * v * v)
    trunks.tube(curve(15, at), (v) => h * (0.013 + 0.017 * (1 - v) ** 2), 0x191530, 0.87, 9)
    for (let i = 0; i < 22; i++) {
      const v = i / 22
      trunks.tube(
        [at(v), at(v + 0.008)],
        h * (0.014 + 0.017 * (1 - v) ** 2),
        0x965638,
        rnd(0.58, 0.92),
        8,
      )
    }
    for (const s of [-1, 1])
      trunks.tube(
        curve(12, (v) => at(v).add(V(s * h * (0.013 + 0.017 * (1 - v) ** 2), 0, 0.02))),
        h * 0.0019,
        gold,
        0.87,
        4,
      )
    const top = at(1)
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + x,
        l = h * rnd(0.27, 0.46)
      const up = i < 7 ? rnd(0.85, 1.48) : rnd(-0.16, 0.74)
      const dir = V(cos(a), 0, sin(a))
      const s = V(-sin(a), rnd(0.32, 0.95), cos(a)).normalize()
      const end = rnd(0.63, 1.23)
      const spine = (v: number) =>
        top
          .clone()
          .addScaledVector(dir, l * v)
          .add(V(0, l * (up * v - end * v * v), 0))
      fronds.patch(
        10,
        1,
        (u, v) => spine(u).addScaledVector(s, (v - 0.5) * l * 0.53),
        0xffffff,
        rnd(0.68, 1.09),
      )
      if (h > 6) trunks.tube(curve(10, spine), (v) => (1.2 - v) * 0.025, gold, 0.76, 3)
    }
    for (let i = 0; i < 5; i++)
      trunks.oval(
        top.clone().add(V(rnd(-0.26, 0.26), -0.18, rnd(-0.27, 0.27))),
        V(0.16, 0.234, 0.163),
        0xa96027,
        0.77,
        8,
      )
  }
  palm(-9.1, -3.7, 9.36, 2.05, -0.85)
  palm(-10.4, -4.8, 7.8, -0.88, 0.65)
  palm(9.54, -2.5, 10.65, -1.92, -0.26)
  palm(8.48, -3.4, 7.13, 1.28, -1.3)

  palm(-4, -19, 6.95, 1.26, -0.66)
  for (let i = 0; i < 103; i++) {
    const z = rnd(-68, 42),
      x = shore(z) - rnd(0.66, 25)
    if ((abs(x) < 14 && z > -26 && z < 9) || land(x, z) < 0.23 || abs(x - pathX(z)) < 2.4) continue
    palm(x, z, rnd(3.9, 10.6), rnd(-2.1, 2.1), rnd(-1.25, 1.25))
  }
  trunks.tiles(scene, fabric('', '', 0.1))
  fronds.tiles(scene, fabric('frond', 'wp.y+=st.x*st.x*sin(time*1.05+wp.x+wp.z)*.16;'))
}
