import type { BatikMoodId } from './studio'

// Procedural Terengganu & Kelantan Coastal Web Audio Studio Stack.
// Master Bus: Sources -> Warm EQ -> DynamicsCompressorNode -> Master Gain -> Destination
// Aux Send:   Dual stereo cross-fed coastal bay echo + layered surf, palm breeze & monsoon rain.
const PALETTE_SCALES = [
  [0, 7, 12, 4, 9, 14, 7, 16, 12, 9, 4, 2], // Senja Terengganu (warm pentatonic major)
  [0, 4, 7, 11, 14, 16, 12, 9, 7, 4, 2, 0], // Bunga Raya (radiant hibiscus shimmer)
  [0, 2, 5, 7, 10, 12, 14, 17, 12, 10, 7, 5], // Nyonya Peranakan (slendro jade)
  [0, 3, 7, 10, 12, 15, 19, 15, 12, 10, 7, 3], // Malam Kelantan (nocturnal pelog moon)
]

export class Coast {
  private ctx?: AudioContext
  private bus?: GainNode
  private master?: GainNode
  private echo?: DelayNode
  private rainGain?: GainNode
  private breezeGain?: GainNode
  private surfPan?: StereoPannerNode
  private surfBed?: GainNode
  private last = -1
  private lastSizzle = -1
  private index = 0
  private volume = 0.78
  private mood: BatikMoodId = 'senja'
  private paletteIdx = 0
  enabled = false

  private setup() {
    const ctx = (this.ctx = new AudioContext())

    const lowShelf = ctx.createBiquadFilter()
    lowShelf.type = 'lowshelf'
    lowShelf.frequency.value = 165
    lowShelf.gain.value = 3.0

    const highShelf = ctx.createBiquadFilter()
    highShelf.type = 'highshelf'
    highShelf.frequency.value = 6800
    highShelf.gain.value = -2.2

    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 20
    comp.ratio.value = 4
    comp.attack.value = 0.005
    comp.release.value = 0.16

    const bus = (this.bus = ctx.createGain())
    bus.gain.value = 1

    const master = (this.master = ctx.createGain())
    master.gain.value = 0

    bus.connect(lowShelf).connect(highShelf).connect(comp).connect(master).connect(ctx.destination)

    // Stereo noise buffer for South China Sea surf, palm breeze & monsoon rain
    const noise = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = noise.getChannelData(ch)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }

    // 1. Terengganu coastal surf
    const surf = ctx.createBufferSource()
    surf.buffer = noise
    surf.loop = true
    const surfFilter = ctx.createBiquadFilter()
    surfFilter.type = 'bandpass'
    surfFilter.Q.value = 0.59
    surfFilter.frequency.value = 415
    const waves = ctx.createOscillator()
    waves.frequency.value = 0.084
    const depth = ctx.createGain()
    depth.gain.value = 215
    waves.connect(depth).connect(surfFilter.frequency)
    const bed = (this.surfBed = ctx.createGain())
    bed.gain.value = 0.155
    const surfPan = (this.surfPan = ctx.createStereoPanner())
    surfPan.pan.value = 0.35
    surf.connect(surfFilter).connect(bed).connect(surfPan).connect(bus)
    waves.start()
    surf.start()

    // 2. Palm canopy sea breeze shimmer
    const breezeSrc = ctx.createBufferSource()
    breezeSrc.buffer = noise
    breezeSrc.loop = true
    const breezeFilter = ctx.createBiquadFilter()
    breezeFilter.type = 'bandpass'
    breezeFilter.frequency.value = 1650
    breezeFilter.Q.value = 0.9
    const breezeLfo = ctx.createOscillator()
    breezeLfo.frequency.value = 0.14
    const breezeDepth = ctx.createGain()
    breezeDepth.gain.value = 420
    breezeLfo.connect(breezeDepth).connect(breezeFilter.frequency)
    const breezeGain = (this.breezeGain = ctx.createGain())
    breezeGain.gain.value = 0.024
    breezeSrc.connect(breezeFilter).connect(breezeGain).connect(bus)
    breezeLfo.start()
    breezeSrc.start(0, 1.3)

    // 3. Dynamic East Coast Monsoon rain bed (crossfaded in Monsoon Indigo mood)
    const rainSrc = ctx.createBufferSource()
    rainSrc.buffer = noise
    rainSrc.loop = true
    const rainFilter = ctx.createBiquadFilter()
    rainFilter.type = 'bandpass'
    rainFilter.frequency.value = 2650
    rainFilter.Q.value = 0.42
    const rainGain = (this.rainGain = ctx.createGain())
    rainGain.gain.value = this.mood === 'monsoon' ? 0.075 : 0
    rainSrc.connect(rainFilter).connect(rainGain).connect(bus)
    rainSrc.start(0, 2.7)

    // Stereo coastal bay echo send (dual cross-panning damped delays)
    const delayL = (this.echo = ctx.createDelay(1.0))
    delayL.delayTime.value = 0.31
    const delayR = ctx.createDelay(1.0)
    delayR.delayTime.value = 0.43
    const damp = ctx.createBiquadFilter()
    damp.type = 'lowpass'
    damp.frequency.value = 2400
    const wetL = ctx.createGain()
    wetL.gain.value = 0.24
    const wetR = ctx.createGain()
    wetR.gain.value = 0.2
    const panL = ctx.createStereoPanner()
    panL.pan.value = -0.38
    const panR = ctx.createStereoPanner()
    panR.pan.value = 0.42

    delayL.connect(damp)
    damp.connect(wetL).connect(panL).connect(bus)
    damp.connect(delayR).connect(wetR).connect(panR).connect(bus)
    wetR.connect(delayL)
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    this.focus(!document.hidden)
  }

  setMood(mood: BatikMoodId) {
    this.mood = mood
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.rainGain?.gain.setTargetAtTime(mood === 'monsoon' ? 0.078 : 0, now, 0.35)
    this.breezeGain?.gain.setTargetAtTime(mood === 'purnama' ? 0.036 : 0.024, now, 0.3)
  }

  setPalette(idx: number) {
    this.paletteIdx = Math.max(0, Math.min(PALETTE_SCALES.length - 1, idx))
  }

  // Real 3D camera/position-coupled coastal spatial panning (South China Sea lies east at +X)
  updateSpatial(x: number, y: number, yaw: number) {
    if (!this.ctx || !this.enabled || document.hidden) return
    const now = this.ctx.currentTime
    // Sea direction vector in world XZ is (+1, -0.35); project onto camera's right vector (cos(yaw), -sin(yaw))
    const rightX = Math.cos(yaw)
    const rightZ = -Math.sin(yaw)
    const seaPan = Math.max(-0.85, Math.min(0.85, rightX * 0.94 - rightZ * 0.34))
    const shoreProx = Math.max(0.45, Math.min(1.45, 0.85 + x * 0.03 - y * 0.02))
    this.surfPan?.pan.setTargetAtTime(seaPan, now, 0.08)
    this.surfBed?.gain.setTargetAtTime(0.155 * shoreProx, now, 0.12)
    const windBoost = 1 + Math.min(1.4, Math.max(0, (y - 3) * 0.09))
    this.breezeGain?.gain.setTargetAtTime((this.mood === 'purnama' ? 0.036 : 0.024) * windBoost, now, 0.12)
  }

  focus(active: boolean) {
    if (!this.ctx || !this.master) return
    const target = active && this.enabled ? this.volume * 0.72 : 0
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05)
  }

  toggle() {
    if (!this.ctx) this.setup()
    const ctx = this.ctx!
    this.enabled = !this.enabled
    if (this.enabled) void ctx.resume()
    this.focus(!document.hidden)
    if (this.enabled) this.play()
  }

  play(altitude = 0) {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || !this.echo || ctx.currentTime - this.last < 0.14) return
    const now = (this.last = ctx.currentTime)
    const notes = PALETTE_SCALES[this.paletteIdx]
    const octaveBoost = altitude > 8 ? 1.5 : 1
    const f = 164.81 * octaveBoost * 2 ** (notes[this.index++ % notes.length] / 12)
    const partials: [number, number, number][] = [
      [1, 0.135, 1.95],
      [2.002, 0.052, 1.12],
      [3.005, 0.024, 0.68],
      [5.01, 0.009, 0.31],
    ]
    for (let i = 0; i < partials.length; i++) {
      const [multiple, vol, duration] = partials[i]
      const tone = ctx.createOscillator()
      const shape = ctx.createGain()
      tone.frequency.setValueAtTime(f * multiple * 1.008, now)
      tone.frequency.exponentialRampToValueAtTime(f * multiple, now + 0.045)
      shape.gain.setValueAtTime(0.0001, now)
      shape.gain.exponentialRampToValueAtTime(vol, now + 0.011)
      shape.gain.exponentialRampToValueAtTime(0.0001, now + duration)
      tone.connect(shape)
      shape.connect(this.bus)
      shape.connect(this.echo)
      tone.start(now)
      tone.stop(now + duration + 0.02)
    }
  }

  waxSizzle() {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || ctx.currentTime - this.lastSizzle < 0.11) return
    const now = (this.lastSizzle = ctx.currentTime)
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(2200 + Math.random() * 900, now)
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.07)
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(0.018, now + 0.01)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
    osc.connect(env).connect(this.bus)
    osc.start(now)
    osc.stop(now + 0.085)
  }

  flightCue(flying: boolean) {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || !this.echo) return
    const now = ctx.currentTime
    const notes = flying ? [329.63, 440, 587.33, 659.25] : [440, 329.63, 246.94]
    for (let i = 0; i < notes.length; i++) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(notes[i], now + i * 0.055)
      env.gain.setValueAtTime(0.0001, now + i * 0.055)
      env.gain.exponentialRampToValueAtTime(0.068, now + i * 0.055 + 0.015)
      env.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.42)
      osc.connect(env).connect(this.bus)
      env.connect(this.echo)
      osc.start(now + i * 0.055)
      osc.stop(now + i * 0.055 + 0.45)
    }
  }

  mandalaGong() {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || !this.echo) return
    const now = ctx.currentTime
    // Warm Nusantara bronze gong + shimmer chord
    const tones: [number, number, number][] = [
      [110, 0.14, 2.2],
      [220.4, 0.085, 1.8],
      [329.63, 0.065, 1.4],
      [493.88, 0.045, 1.2],
      [659.25, 0.035, 0.95],
    ]
    for (const [freq, amp, dur] of tones) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = freq < 150 ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(freq, now)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + dur)
      env.gain.setValueAtTime(0.0001, now)
      env.gain.exponentialRampToValueAtTime(amp, now + 0.025)
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      osc.connect(env).connect(this.bus)
      env.connect(this.echo)
      osc.start(now)
      osc.stop(now + dur + 0.03)
    }
  }

  meow() {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || !this.echo) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const env = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(510, now)
    osc.frequency.exponentialRampToValueAtTime(830, now + 0.14)
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.42)
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1350, now)
    filter.frequency.exponentialRampToValueAtTime(2050, now + 0.16)
    filter.Q.value = 3.0
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(0.085, now + 0.045)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.45)
    osc.connect(filter).connect(env).connect(this.bus)
    env.connect(this.echo)
    osc.start(now)
    osc.stop(now + 0.48)
  }

  eggChime() {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || !this.echo) return
    const now = ctx.currentTime
    const arp = [392, 493.88, 587.33, 783.99, 987.77]
    for (let i = 0; i < arp.length; i++) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(arp[i], now + i * 0.082)
      env.gain.setValueAtTime(0.0001, now + i * 0.082)
      env.gain.exponentialRampToValueAtTime(0.075, now + i * 0.082 + 0.015)
      env.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.082 + 0.72)
      osc.connect(env).connect(this.bus)
      env.connect(this.echo)
      osc.start(now + i * 0.082)
      osc.stop(now + i * 0.082 + 0.75)
    }
  }
}
