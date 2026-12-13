import * as T from 'three'
import { V, state, clamp, max, lerp, sin, cos } from './silk'
import { land } from './land'
import { Spirit } from './spirit'
import { Coast } from './sound'
import { Wax } from './wax'

const $ = <E extends HTMLElement = HTMLButtonElement>(selector: string) =>
  document.querySelector<E>(selector)!
const mode = (btn: HTMLElement, active: boolean, label: string) => {
  btn.setAttribute('aria-pressed', String(active))
  btn.title = label
  btn.setAttribute('aria-label', label)
}
const ground = (x: number, z: number) => max(land(x, z), 0) + 0.125
const keys = new Set<string>()
const dyes = Array.from(document.querySelectorAll<HTMLButtonElement>('#palettes button'))
const goal = new T.Vector4(1, 0, 0, 0)
const audio = new Coast()
const help = $<HTMLDialogElement>('dialog')

export class Play {
  spirit: Spirit
  wax: Wax
  yaw = 0
  pitch = -0.076
  dy = 0
  flight = false
  jumpTimes: number[] = []
  stick = new T.Vector2()
  renderScale = 1
  speed = 0
  lift = 0
  looking = false
  private taps = new Set<string>()
  get active() {
    return this.speed > 0.1 || this.looking || Math.abs(this.dy) > 0.35 || !!this.wax.manual
  }
  constructor(
    scene: T.Scene,
    readonly camera: T.PerspectiveCamera,
    readonly canvas: HTMLCanvasElement,
  ) {
    this.spirit = new Spirit(scene)
    this.wax = new Wax(scene, () => audio.play())
    this.reset()
    this.bindKeys()
    this.bindPointer()
    this.bindHud()
  }
  private reset() {
    this.spirit.root.position.set(0, ground(0, 0), 0)
    this.wax.last = undefined
    this.dy = this.yaw = 0
    this.pitch = -0.076
    this.jumpTimes = []
    this.setFlight(false)
    this.update(0)
  }
  private setFlight(fly: boolean) {
    this.flight = fly
    this.dy = fly ? 12.8 : 0
    $('#fly').textContent = fly ? 'Land' : 'Fly'
    $('#hints').classList.toggle('flying', fly)
    $('#hints span:nth-child(3)').innerHTML = fly
      ? '<kbd>Space</kbd><kbd>Shift</kbd> Rise / fall'
      : '<kbd>Space</kbd> Jump'
    $('#hints span:nth-child(4)').innerHTML = '<kbd>Space ×3</kbd> ' + (fly ? 'Land' : 'Fly')
    audio.play()
  }
  private jump() {
    const t = performance.now()
    this.jumpTimes = this.jumpTimes.filter((n) => t - n < 950)
    this.jumpTimes.push(t)
    const p = this.spirit.root.position
    if (this.jumpTimes.length === 3) {
      this.jumpTimes = []
      this.setFlight(!this.flight)
    } else if (!this.flight && p.y - ground(p.x, p.z) < 0.065) {
      this.dy = 7.4
    }
  }
  private palette(i: number) {
    dyes.forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)))
    goal.set(0, 0, 0, 0).setComponent(i, 1)
    audio.play()
  }
  private hide() {
    help.close()
    const hud = $('#hud')
    hud.inert = hud.classList.toggle('hidden')
  }
  private bindHud() {
    dyes.forEach((btn, i) => (btn.onclick = () => this.palette(i)))
    $('#sound').onclick = () => {
      audio.toggle()
      mode($('#sound'), audio.enabled, audio.enabled ? 'Turn sound off' : 'Turn sound on')
    }
    $('#full').onclick = async () => {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }
    if (!document.fullscreenEnabled) $('#full').style.display = 'none'
    document.addEventListener('fullscreenchange', () =>
      mode(
        $('#full'),
        !!document.fullscreenElement,
        document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen',
      ),
    )
    $('#help').onclick = () => {
      keys.clear()
      help.showModal()
    }
    $('#close').onclick = () => help.close()
    help.onclick = (e) => {
      if (e.target === help) help.close()
    }
    $('#pure').onclick = $('#hide').onclick = () => this.hide()
  }
  private bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (help.open) return
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (e.code === 'Space') e.preventDefault()
      if (e.repeat) return
      keys.add(e.code)
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) this.taps.add(e.code)
      switch (e.code) {
        case 'Space':
          this.jump()
          break
        case 'KeyH':
          this.hide()
          break
        case 'KeyR':
          this.reset()
          break
        case 'Digit1':
        case 'Digit2':
        case 'Digit3':
        case 'Digit4':
          this.palette(Number(e.code.at(-1)) - 1)
          break
      }
    })
    window.addEventListener('keyup', (e) => keys.delete(e.code))
    window.addEventListener('blur', () => {
      keys.clear()
      this.taps.clear()
      this.stick.set(0, 0)
      this.jumpTimes = []
    })
  }
  private bindPointer() {
    const canvas = this.canvas
    const pointers = new Map<number, T.Vector2>()
    let tap = -1000
    const look = (dx: number, dy: number) => {
      this.yaw -= dx * 0.005
      this.pitch = clamp(this.pitch - dy * 0.004, -1.01, 0.36)
    }
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onpointerdown = (e) => {
      if ($('#hud').inert && performance.now() - tap < 300) {
        this.hide()
        tap = -1000
        return
      }
      tap = performance.now()
      canvas.setPointerCapture(e.pointerId)
      this.looking = e.button === 2
      pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
      if (e.button === 0 && e.pointerType === 'mouse') this.wax.stroke(e.clientX, e.clientY, this.camera)
    }
    canvas.onpointermove = (e) => {
      const last = pointers.get(e.pointerId)
      if (last) {
        if (e.buttons === 2 || pointers.size > 1) look(e.clientX - last.x, e.clientY - last.y)
        else this.wax.stroke(e.clientX, e.clientY, this.camera)
        last.set(e.clientX, e.clientY)
      } else if (e.pointerType === 'mouse' && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((k) => keys.has(k))) {
        look(e.movementX, e.movementY)
      }
    }
    canvas.onpointercancel = canvas.onpointerup = (e) => {
      pointers.delete(e.pointerId)
      this.looking = false
      this.wax.manual = undefined
    }
    const pad = $('#stick')
    function center() {
      const rect = pad.getBoundingClientRect()
      return new T.Vector2(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5)
    }
    const slide = (e: PointerEvent) => {
      if (!pad.hasPointerCapture(e.pointerId)) return
      this.stick.set(e.clientX, e.clientY).sub(center()).divideScalar(30).clampLength(0, 1)
      $('#stick b').style.transform = 'translate(' + this.stick.x * 25 + 'px,' + this.stick.y * 25 + 'px)'
    }
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId)
      slide(e)
    }
    pad.onpointermove = slide
    pad.onlostpointercapture = () => {
      this.stick.set(0, 0)
      $('#stick b').style.transform = ''
    }
    $('#jump').onpointerdown = (e) => {
      $('#jump').setPointerCapture(e.pointerId)
      keys.add('Space')
      this.jump()
    }
    $('#jump').onlostpointercapture = () => keys.delete('Space')
    $('#fly').onclick = () => this.setFlight(!this.flight)
  }

  update(dt: number) {
    const { camera, spirit, canvas, yaw, pitch } = this
    const p = spirit.root.position
    const key = (name: string) => Number(keys.has(name) || this.taps.has(name))
    const side = key('KeyD') - key('KeyA') + this.stick.x
    const forward = key('KeyW') - key('KeyS') - this.stick.y
    this.taps.clear()

    const moving = side !== 0 || forward !== 0
    const axis = V(0, 1, 0)
    const delta = V(side, 0, -forward).clampLength(0, 1).applyAxisAngle(axis, yaw)
    const height = ground(p.x, p.z)
    const flying = this.flight
    const jumped = p.y > height + 0.09 || this.dy > 0
    const pace = flying ? 10.8 : jumped ? 6.2 : 4.8
    p.addScaledVector(delta, dt * pace)
    const radius = Math.hypot(p.x, p.z)
    if (radius > 46) {
      p.x *= 46 / radius
      p.z *= 46 / radius
    }
    const floor = ground(p.x, p.z)
    if (flying) {
      const rise = key('Space') - key('ShiftLeft') - key('ShiftRight')
      this.dy = lerp(this.dy, rise * 6.8 + forward * 8.6 * sin(pitch + 0.076), 1 - Math.exp(-dt * 4))
    } else {
      if (!jumped && !this.dy) p.y = floor
      const glide = key('Space') && this.dy <= 0
      this.dy = max(this.dy - 18.1 * dt, glide ? -1.27 : -13)
    }
    p.y = clamp(p.y + this.dy * dt, floor, 36)
    if (p.y <= floor && !flying) this.dy = 0
    this.speed = lerp(this.speed, delta.length(), 1 - Math.exp(-dt * 8))
    this.lift = lerp(this.lift, Number(flying || jumped), 1 - Math.exp(-dt * 5))
    spirit.root.rotation.y = yaw - clamp(side, -1, 1) * 0.29
    spirit.animate(state.time.value, dt, this.speed, this.lift)
    state.hero.value.copy(p)
    // Orbit around a point near the shoulders so the horizon stays free.
    const arm = 8.25 * (1 + clamp(0.87 - camera.aspect, 0, 0.5) * 0.39)
    const elev = 0.334 - (pitch + 0.076)
    camera.position
      .copy(p)
      .add(V(arm * sin(yaw) * cos(elev), arm * sin(elev) + 0.153, arm * cos(yaw) * cos(elev)))
    const y = camera.position.y
    camera.position.y = max(camera.position.y, ground(camera.position.x, camera.position.z) + 1.52)
    camera.rotation.set(pitch - Math.atan((camera.position.y - y) / arm), yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
    this.wax.update(
      spirit.tip.getWorldPosition(V()),
      yaw,
      moving || Math.abs(this.dy) > 0.08,
      flying || jumped,
      canvas.height * this.renderScale,
    )
    state.weights.value.lerp(goal, 1 - Math.exp(-dt * 6.4))
  }
}
