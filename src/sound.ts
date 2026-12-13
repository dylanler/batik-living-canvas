// A quiet filtered surf bed and pentatonic plucks with a short stereo echo.
// The audio graph is created only after an explicit gesture on the sound button.
export class Coast {
  private ctx?: AudioContext
  private master?: GainNode
  private echo?: DelayNode
  private last = -1
  private index = 0
  enabled = false

  private setup() {
    const ctx = (this.ctx = new AudioContext())
    const master = (this.master = ctx.createGain())
    master.gain.value = 0
    master.connect(ctx.destination)
    const noise = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = noise.getChannelData(ch)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const surf = ctx.createBufferSource()
    surf.buffer = noise
    surf.loop = true
    const breeze = ctx.createBiquadFilter()
    breeze.type = 'bandpass'
    breeze.Q.value = 0.59
    breeze.frequency.value = 415
    const waves = ctx.createOscillator()
    waves.frequency.value = 0.084
    const depth = ctx.createGain()
    depth.gain.value = 215
    waves.connect(depth).connect(breeze.frequency)
    const bed = ctx.createGain()
    bed.gain.value = 0.155
    surf.connect(breeze).connect(bed).connect(master)
    waves.start()
    surf.start()
    const delay = (this.echo = ctx.createDelay())
    delay.delayTime.value = 0.346
    const wet = ctx.createGain()
    wet.gain.value = 0.24
    const pan = ctx.createStereoPanner()
    pan.pan.value = 0.29
    delay.connect(wet).connect(pan).connect(master)
    wet.connect(delay)
  }

  toggle() {
    if (!this.ctx) this.setup()
    const ctx = this.ctx!
    this.enabled = !this.enabled
    if (this.enabled) void ctx.resume()
    this.master!.gain.setTargetAtTime(this.enabled ? 0.64 : 0, ctx.currentTime, 0.064)
    this.play()
  }

  play() {
    const ctx = this.ctx
    if (!ctx || !this.enabled || ctx.currentTime - this.last < 0.155) return
    const now = (this.last = ctx.currentTime)
    const notes = [0, 7, 12, 4, 9, 14, 7, 16, 12, 9, 4, 2]
    const f = 164.81 * 2 ** (notes[this.index++ % notes.length] / 12)
    for (const [multiple, vol, duration] of [
      [1, 0.139, 1.97],
      [2.002, 0.052, 1.14],
      [3.005, 0.024, 0.69],
      [5.01, 0.009, 0.31],
    ]) {
      const tone = ctx.createOscillator(),
        shape = ctx.createGain()
      tone.frequency.setValueAtTime(f * multiple * 1.009, now)
      tone.frequency.exponentialRampToValueAtTime(f * multiple, now + 0.046)
      shape.gain.setValueAtTime(0.0001, now)
      shape.gain.exponentialRampToValueAtTime(vol, now + 0.012)
      shape.gain.exponentialRampToValueAtTime(0.0001, now + duration)
      tone.connect(shape)
      shape.connect(this.master!)
      shape.connect(this.echo!)
      tone.start()
      tone.stop(now + duration + 0.01)
    }
  }
}
