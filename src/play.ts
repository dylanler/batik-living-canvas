import * as T from 'three'
import { V, state, clamp, max, lerp, sin, cos } from './silk'
import { land } from './land'
import { Spirit } from './spirit'
import { Coast } from './sound'
import { Wax } from './wax'
import { BatikWorldFX } from './world_fx'
import { BATIK_MOODS, BatikStudio, type BatikStudioSettings } from './studio'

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

// Module-scope zero-GC scratch vectors
const _axis = V(0, 1, 0)
const _delta = V()
const _camOff = V()
const _tipPos = V()
const _camTarget = V()

export class Play {
  spirit: Spirit
  wax: Wax
  worldFx: BatikWorldFX
  studio: BatikStudio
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
  feel = 1.0
  photoMode = false

  // Tactile feel: velocity momentum, coyote time, jump input buffer & camera spring
  private velX = 0
  private velZ = 0
  private coyoteTimer = 0
  private jumpBuffer = 0
  private wasGrounded = true
  private landBounce = 0
  private camPos = V()
  private camInit = false
  private currentFov = 58
  private taps = new Set<string>()

  // Easter egg progression trackers
  private visitedPalettes = new Set<number>([0])
  private mandalaCount = 0
  private typedCode = ''
  private logoClicks = 0
  private logoTimer = 0

  private onStudioSettings?: (s: BatikStudioSettings) => void

  get active() {
    return this.speed > 0.1 || this.looking || Math.abs(this.dy) > 0.35 || this.wax.manual
  }

  constructor(
    scene: T.Scene,
    readonly camera: T.PerspectiveCamera,
    readonly canvas: HTMLCanvasElement,
    onStudioSettings?: (s: BatikStudioSettings) => void,
  ) {
    this.onStudioSettings = onStudioSettings
    this.spirit = new Spirit(scene)
    this.worldFx = new BatikWorldFX(scene)
    this.wax = new Wax(
      scene,
      () => audio.play(this.spirit.root.position.y),
      () => audio.waxSizzle(),
    )
    this.studio = new BatikStudio({
      onChange: (s) => this.applyStudioSettings(s),
      onEggDiscovery: (_id, isNew) => {
        state.uMoonPulse.value = 1.0
        if (isNew) audio.eggChime()
      },
      onCastMandala: () => this.castMandala(),
      onResetPath: () => this.reset(),
    })

    this.applyStudioSettings(this.studio.settings)
    this.reset()
    this.bindKeys()
    this.bindPointer()
    this.bindHud()
    document.addEventListener('visibilitychange', () => audio.focus(!document.hidden))
  }

  private applyStudioSettings(s: BatikStudioSettings) {
    const m = BATIK_MOODS[s.mood]
    this.feel = s.feel
    this.photoMode = s.photoMode
    state.uAtmo.value = s.atmosphere
    state.uRimBoost.value = m.rimBoost
    state.uMoodTint.value.set(m.moodTint[0], m.moodTint[1], m.moodTint[2])
    this.worldFx.applyMood(s.mood, s.atmosphere)
    audio.setVolume(s.volume)
    audio.setMood(s.mood)
    this.onStudioSettings?.(s)
  }

  castMandala() {
    const p = this.spirit.root.position
    this.worldFx.castMandala(p)
    this.wax.castFloralRing(p)
    state.uMoonPulse.value = 1.0
    this.landBounce = 0.25
    audio.mandalaGong()
    this.mandalaCount++
    if (this.mandalaCount >= 3 && !this.studio.foundEggs.has('canting')) {
      this.studio.discoverEgg('canting')
    }
  }

  private reset() {
    this.spirit.root.position.set(0, ground(0, 0), 0)
    this.wax.resetTrail()
    this.velX = this.velZ = 0
    this.dy = this.yaw = 0
    this.pitch = -0.076
    this.jumpTimes = []
    this.coyoteTimer = 0.12
    this.jumpBuffer = 0
    this.camInit = false
    this.setFlight(false, true)
    this.update(0)
  }

  private setFlight(fly: boolean, silent = false) {
    const changed = this.flight !== fly
    this.flight = fly
    this.dy = fly ? 12.2 : 0
    $('#fly').textContent = fly ? 'Land' : 'Fly'
    $('#hints').classList.toggle('flying', fly)
    $('#hints span:nth-child(3)').innerHTML = fly
      ? '<kbd>Space</kbd><kbd>Shift</kbd> Rise / fall'
      : '<kbd>Space</kbd> Jump'
    $('#hints span:nth-child(4)').innerHTML = '<kbd>Space ×3</kbd> ' + (fly ? 'Land' : 'Fly')
    if (!silent && changed) {
      audio.flightCue(fly)
      if (fly) {
        this.worldFx.castMandala(this.spirit.root.position)
        state.uMoonPulse.value = Math.max(state.uMoonPulse.value, 0.55)
      }
    }
  }

  private jump() {
    const t = performance.now()
    this.jumpTimes = this.jumpTimes.filter((n) => t - n < 950)
    this.jumpTimes.push(t)
    if (this.jumpTimes.length === 3) {
      this.jumpTimes = []
      this.jumpBuffer = 0
      this.setFlight(!this.flight)
    } else if (!this.flight) {
      // Buffer jump input for 130ms for crisp landings
      this.jumpBuffer = 0.13
    }
  }

  private palette(i: number) {
    dyes.forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)))
    goal.set(0, 0, 0, 0).setComponent(i, 1)
    audio.setPalette(i)
    audio.play(this.spirit.root.position.y)
    state.uMoonPulse.value = Math.max(state.uMoonPulse.value, 0.35)
    this.visitedPalettes.add(i)
    if (this.visitedPalettes.size >= 4 && !this.studio.foundEggs.has('pewarna')) {
      this.studio.discoverEgg('pewarna')
    }
  }

  private hide() {
    help.close()
    if (this.studio.settings.photoMode) {
      this.studio.togglePhotoMode(false)
      return
    }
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

    const studioBtn = document.getElementById('studio-toggle')
    if (studioBtn) {
      studioBtn.onclick = () => this.studio.toggleDrawer()
    }

    // Secret 3x click on the CANTING heritage emblem triggers Royal Wax Mandala Easter Egg
    const identity = document.querySelector<HTMLElement>('.identity')
    if (identity) {
      identity.style.pointerEvents = 'auto'
      identity.style.cursor = 'pointer'
      identity.addEventListener('click', () => {
        this.logoClicks++
        window.clearTimeout(this.logoTimer)
        this.logoTimer = window.setTimeout(() => {
          this.logoClicks = 0
        }, 900)
        if (this.logoClicks >= 3) {
          this.logoClicks = 0
          this.castMandala()
          this.studio.discoverEgg('canting')
        }
      })
    }
  }

  private bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        if (e.code === 'F2') {
          e.preventDefault()
          this.studio.toggleDrawer()
        }
        return
      }
      if (e.code === 'F2') {
        e.preventDefault()
        if (!help.open) this.studio.toggleDrawer()
        return
      }
      if (help.open) return
      if (e.code === 'Escape') {
        if (this.studio.settings.photoMode) {
          this.studio.togglePhotoMode(false)
          return
        }
        if (this.studio.open) {
          this.studio.toggleDrawer(false)
          return
        }
      }
      if (e.code === 'Space') e.preventDefault()
      if (e.repeat) return
      keys.add(e.code)
      if (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD') {
        this.taps.add(e.code)
      }

      // Secret Malaysian batik code ("batik" or "canting")
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        this.typedCode = (this.typedCode + e.key.toLowerCase()).slice(-9)
        if (this.typedCode.endsWith('batik') || this.typedCode.endsWith('canting')) {
          this.typedCode = ''
          this.castMandala()
          this.studio.discoverEgg('canting')
        }
      }

      switch (e.code) {
        case 'Space':
          this.jump()
          break
        case 'KeyE':
          this.castMandala()
          break
        case 'KeyP':
          this.studio.togglePhotoMode()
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
      if ($('#hud').inert && !this.photoMode && performance.now() - tap < 300) {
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
      } else if (
        e.pointerType === 'mouse' &&
        (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD'))
      ) {
        look(e.movementX, e.movementY)
      }
    }
    canvas.onpointercancel = canvas.onpointerup = (e) => {
      pointers.delete(e.pointerId)
      this.looking = false
      this.wax.clearManual()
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

  private checkEasterEggs(p: T.Vector3) {
    // 1. Wau Bulan di Angkasa (soar near the Kelantan kite)
    if (!this.studio.foundEggs.has('wau') && p.distanceTo(this.worldFx.wauPos) < 12.0) {
      this.worldFx.castMandala(this.worldFx.wauPos)
      this.studio.discoverEgg('wau')
    }
    // 2. Perahu Nelayan Terengganu (visit jetty or coastal sailboats)
    if (!this.studio.foundEggs.has('perahu')) {
      const nearJetty = p.z < -14.5 && p.z > -20.5 && p.x > -7 && p.x < 5.5
      const nearBoat1 = Math.hypot(p.x - 10.3, p.z + 25) < 9.5
      const nearBoat2 = Math.hypot(p.x - 15, p.z - 6) < 9.5
      if (nearJetty || nearBoat1 || nearBoat2) {
        this.worldFx.castMandala(p)
        this.studio.discoverEgg('perahu')
      }
    }
    // 3. Kucing Kampung Beranda (visit the stilted Terengganu house verandah)
    if (!this.studio.foundEggs.has('kucing') && p.distanceTo(this.worldFx.catPos) < 6.8) {
      this.worldFx.catHappy = 1.0
      audio.meow()
      this.studio.discoverEgg('kucing')
    }
    // 5. Royal Wax Tapestry distance milestone
    if (!this.studio.foundEggs.has('canting') && this.wax.travel > 28) {
      this.worldFx.castMandala(p)
      this.studio.discoverEgg('canting')
    }
  }

  update(dt: number) {
    const { camera, spirit, canvas, yaw, pitch } = this
    const p = spirit.root.position
    const key = (name: string) => Number(keys.has(name) || this.taps.has(name))
    const side = key('KeyD') - key('KeyA') + this.stick.x
    const forward = key('KeyW') - key('KeyS') - this.stick.y
    this.taps.clear()

    _delta.set(side, 0, -forward).clampLength(0, 1).applyAxisAngle(_axis, yaw)
    const height = ground(p.x, p.z)
    const flying = this.flight
    const onGround = !flying && p.y - height < 0.08 && this.dy <= 0.1

    // Coyote time (115ms) & Jump input buffer (130ms)
    if (onGround) this.coyoteTimer = 0.115
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt)

    if (this.jumpBuffer > 0) {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt)
      if (!flying && this.coyoteTimer > 0) {
        this.dy = 7.6 * Math.sqrt(this.feel)
        this.coyoteTimer = 0
        this.jumpBuffer = 0
        audio.play(p.y + 3)
      }
    }

    const jumped = p.y > height + 0.09 || this.dy > 0
    const pace = (flying ? 11.2 : jumped ? 6.4 : 5.0) * this.feel

    // Smooth responsive acceleration / deceleration curves
    const accelRate = flying ? 6.5 : 13.5
    const blend = dt > 0 ? 1 - Math.exp(-dt * accelRate) : 1
    this.velX = lerp(this.velX, _delta.x * pace, blend)
    this.velZ = lerp(this.velZ, _delta.z * pace, blend)
    p.x += this.velX * dt
    p.z += this.velZ * dt

    const radius = Math.hypot(p.x, p.z)
    if (radius > 46) {
      p.x *= 46 / radius
      p.z *= 46 / radius
    }
    const floor = ground(p.x, p.z)
    if (flying) {
      const rise = key('Space') - key('ShiftLeft') - key('ShiftRight')
      this.dy = lerp(
        this.dy,
        (rise * 7.0 + forward * 8.8 * sin(pitch + 0.076)) * this.feel,
        1 - Math.exp(-dt * 4.5),
      )
    } else {
      if (!jumped && !this.dy) p.y = floor
      const glide = key('Space') && this.dy <= 0
      this.dy = max(this.dy - 18.1 * dt, glide ? -1.24 : -13)
    }
    p.y = clamp(p.y + this.dy * dt, floor, 36)
    const landedNow = p.y <= floor + 0.005 && !flying
    if (landedNow) {
      if (!this.wasGrounded && this.dy < -3.5) {
        this.landBounce = Math.min(0.28, -this.dy * 0.022)
      }
      this.dy = 0
    }
    this.wasGrounded = landedNow
    this.landBounce = Math.max(0, this.landBounce - dt * 1.6)

    const horizSpeed = Math.hypot(this.velX, this.velZ) / Math.max(1, pace)
    this.speed = lerp(this.speed, clamp(horizSpeed, 0, 1.2), 1 - Math.exp(-dt * 8))
    this.lift = lerp(this.lift, Number(flying || jumped), 1 - Math.exp(-dt * 5))
    spirit.root.rotation.y = yaw - clamp(side, -1, 1) * 0.29
    spirit.animate(state.time.value, dt, this.speed, this.lift, clamp(side, -1, 1))
    state.hero.value.copy(p)

    // Smooth celestial pulse decay & World FX update
    if (state.uMoonPulse.value > 0) {
      state.uMoonPulse.value = Math.max(0, state.uMoonPulse.value - dt * 0.45)
    }
    this.worldFx.update(dt, state.time.value, p)
    this.checkEasterEggs(p)
    audio.updateSpatial(p.x, p.y, yaw)

    // Dynamic FOV swell during flight for exhilarating sense of wind & scale
    const targetFov = flying ? 60 + clamp(this.speed * 5.2, 0, 6) : 58
    const nextFov = lerp(this.currentFov, targetFov, 1 - Math.exp(-dt * 4.5))
    if (Math.abs(nextFov - this.currentFov) > 0.03) {
      this.currentFov = nextFov
      camera.fov = nextFov
      camera.updateProjectionMatrix()
    }

    // Orbit around a point near the shoulders with gentle spring damping & Photo Mode breeze
    const photoYaw = this.photoMode ? sin(state.time.value * 0.22) * 0.14 : 0
    const effYaw = yaw + photoYaw
    const arm = 8.25 * (1 + clamp(0.87 - camera.aspect, 0, 0.5) * 0.39)
    const elev = 0.334 - (pitch + 0.076)
    _camOff.set(arm * sin(effYaw) * cos(elev), arm * sin(elev) + 0.153 - this.landBounce * 0.35, arm * cos(effYaw) * cos(elev))
    _camTarget.copy(p).add(_camOff)
    if (!this.camInit || dt === 0) {
      this.camPos.copy(_camTarget)
      this.camInit = true
    } else {
      this.camPos.lerp(_camTarget, 1 - Math.exp(-dt * 14))
    }
    camera.position.copy(this.camPos)
    const y = camera.position.y
    camera.position.y = max(camera.position.y, ground(camera.position.x, camera.position.z) + 1.52)
    camera.rotation.set(pitch - Math.atan((camera.position.y - y) / arm), effYaw, 0, 'YXZ')
    camera.updateMatrixWorld()

    spirit.tip.getWorldPosition(_tipPos)
    this.wax.update(
      _tipPos,
      yaw,
      horizSpeed > 0.04 || Math.abs(this.dy) > 0.08,
      flying || jumped,
      canvas.height * this.renderScale,
    )
    state.weights.value.lerp(goal, 1 - Math.exp(-dt * 6.4))
  }

  dispose() {
    this.worldFx.dispose()
  }
}
