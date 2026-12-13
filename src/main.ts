import { Play } from './play'
import { village } from './village'
import './style.css'
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { heavens, loadSilk, state, min } from './silk'
import { garden, landscape, palms } from './land'

const canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.8
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(58, 1, 0.065, 470)
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new T.Vector2(), 0.17, 0.13, 0.99)
composer.addPass(bloom)
composer.addPass(
  new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    varying vec2 v;uniform sampler2D tDiffuse;
    void main(){
      vec3 c=texture2D(tDiffuse,v).rgb; c=max(vec3(.0),mix(vec3(dot(c,vec3(.25,.64,.11))),c,1.096));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
      float vignette=1.-.64*dot(v-.5,v-.5);
      gl_FragColor=vec4(c*(vignette+.088*(grain-.5))+.003*grain,1.);
    }`,
  }),
)
composer.addPass(new OutputPass())
let dpi = 1
function detail(scale: number) {
  composer.setPixelRatio(dpi * scale)
  bloom.setSize(innerWidth * dpi * scale * 0.6, innerHeight * dpi * scale * 0.6)
}
function resize() {
  const w = innerWidth,
    h = innerHeight
  dpi = min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)))
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  state.moon.value.set(min(0.245, 0.314 * camera.aspect), 0.247, -1).normalize()
  renderer.setPixelRatio(dpi)
  renderer.setSize(w, h, false)
  composer.setSize(w, h)
  detail(1)
}
window.addEventListener('resize', resize)
resize()
await loadSilk()
heavens(scene)
landscape(scene)
palms(scene)
garden(scene)
village(scene)
const game = new Play(scene, camera, canvas)
let last = performance.now()
let average = 1 / 60,
  lastMove = 0,
  frames = 0
window.addEventListener('resize', () => {
  game.renderScale = 1
})

function tick(t: number) {
  const dt = Math.min(0.12, Math.max(0, (t - last) * 0.001))
  last = t
  state.time.value = t * 0.001
  // Keep the HUD at native resolution. If the frame budget is exceeded,
  // lower only the 3D render target during input, restoring it for stills.
  if (++frames > 3 && game.renderScale === 1) average += (dt - average) * 0.16
  if (game.active) lastMove = t
  const slow = average > 1 / 29 && frames > 6
  const minimum = dpi > 1.4 ? 0.55 : 0.72
  const scale = slow && lastMove && t - lastMove < 650 ? Math.max(minimum, Math.sqrt(0.025 / average)) : 1
  if (Math.abs(scale - game.renderScale) > 0.055 || (scale === 1 && game.renderScale !== 1)) {
    detail(scale)
    game.renderScale = scale
  }
  game.update(dt)
  composer.render()
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
