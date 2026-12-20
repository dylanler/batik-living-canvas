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
import { BATIK_MOODS, type StudioPerf } from './studio'

const canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = BATIK_MOODS.senja.exposure
renderer.info.autoReset = false

const scene = new T.Scene()
const camera = new T.PerspectiveCamera(58, 1, 0.065, 470)
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(
  new T.Vector2(),
  BATIK_MOODS.senja.bloomStrength,
  BATIK_MOODS.senja.bloomRadius,
  BATIK_MOODS.senja.bloomThreshold,
)
composer.addPass(bloom)
composer.addPass(
  new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    varying vec2 v;uniform sampler2D tDiffuse;
    void main(){
      vec3 c=texture2D(tDiffuse,v).rgb; c=max(vec3(.0),mix(vec3(dot(c,vec3(.25,.64,.11))),c,1.105));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
      float vignette=1.-.62*dot(v-.5,v-.5);
      gl_FragColor=vec4(c*(vignette+.082*(grain-.5))+.003*grain,1.);
    }`,
  }),
)
composer.addPass(new OutputPass())

let dpi = 1
let qualityTier: 'ULTRA' | 'HIGH' | 'MEDIUM' = 'ULTRA'
function detail(scale: number) {
  qualityTier = scale >= 0.94 ? 'ULTRA' : scale >= 0.74 ? 'HIGH' : 'MEDIUM'
  composer.setPixelRatio(dpi * scale)
  bloom.setSize(
    Math.max(1, Math.round(innerWidth * dpi * scale * 0.6)),
    Math.max(1, Math.round(innerHeight * dpi * scale * 0.6)),
  )
}
function resize() {
  const w = Math.max(1, innerWidth),
    h = Math.max(1, innerHeight)
  dpi = min(devicePixelRatio || 1, 2, Math.sqrt(3200000 / Math.max(1, w * h)))
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  state.moon.value.set(min(0.245, 0.314 * camera.aspect), 0.247, -1).normalize()
  renderer.setPixelRatio(dpi)
  renderer.setSize(w, h, false)
  composer.setSize(w, h)
  detail(1)
}
window.addEventListener('resize', resize)
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
})
canvas.addEventListener('webglcontextrestored', () => {
  resize()
})
resize()

await loadSilk(renderer.capabilities.getMaxAnisotropy())
heavens(scene)
landscape(scene)
palms(scene)
garden(scene)
village(scene)

const game = new Play(scene, camera, canvas, (s) => {
  const m = BATIK_MOODS[s.mood]
  renderer.toneMappingExposure = s.exposure
  bloom.strength = s.bloom
  bloom.radius = m.bloomRadius
  bloom.threshold = m.bloomThreshold
})

window.addEventListener('resize', () => {
  game.renderScale = 1
})
window.addEventListener('beforeunload', () => {
  game.dispose()
  composer.dispose()
  renderer.dispose()
})

// Smooth Adaptive DPR Governor & ~4Hz __STUDIO_PERF__ telemetry
const samples = new Float32Array(30)
let sampleIdx = 0
let sampleCount = 0
let lastPerfPublish = 0
let scaleCooldown = 0
let last = performance.now()
let lastMove = 0

function tick(t: number) {
  const rawDt = Math.max(0.001, (t - last) * 0.001)
  const dt = Math.min(0.05, rawDt)
  last = t
  state.time.value = t * 0.001

  // Rolling frame-time tracking
  const frameMs = Math.min(120, rawDt * 1000)
  samples[sampleIdx] = frameMs
  sampleIdx = (sampleIdx + 1) % samples.length
  if (sampleCount < samples.length) sampleCount++
  let sum = 0
  for (let i = 0; i < sampleCount; i++) sum += samples[i]
  const avgMs = sum / Math.max(1, sampleCount)

  // Keep HUD at native resolution; smoothly scale only 3D render target if over frame budget
  if (game.active) lastMove = t
  if (scaleCooldown > 0) scaleCooldown -= rawDt
  const activeInput = lastMove > 0 && t - lastMove < 700
  if (sampleCount >= 18 && scaleCooldown <= 0) {
    let targetScale = game.renderScale
    if (avgMs > 22 && activeInput) {
      targetScale = dpi > 1.4 ? 0.68 : 0.78
    } else if (avgMs > 28) {
      targetScale = 0.72
    } else if (avgMs < 14 || !activeInput) {
      targetScale = 1.0
    }
    if (Math.abs(targetScale - game.renderScale) > 0.05) {
      detail(targetScale)
      game.renderScale = targetScale
      scaleCooldown = 1.2
    }
  }

  game.update(dt)
  renderer.info.reset()
  composer.render()

  if (t - lastPerfPublish >= 250 || lastPerfPublish === 0) {
    lastPerfPublish = t
    const info = renderer.info
    const perf: StudioPerf = {
      fps: Math.min(240, Math.round(1000 / Math.max(1, avgMs))),
      frameMs: Number(avgMs.toFixed(2)),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      dpr: Number((dpi * game.renderScale).toFixed(2)),
      qualityTier,
      easterEggsFound: game.studio.foundEggs.size,
      mood: game.studio.settings.mood,
    }
    ;(window as unknown as { __STUDIO_PERF__: StudioPerf }).__STUDIO_PERF__ = perf
    game.studio.updatePerf(perf)
  }

  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
