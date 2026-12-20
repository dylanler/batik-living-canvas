export type BatikMoodId = 'senja' | 'purnama' | 'monsoon' | 'subuh'

export interface BatikMoodPreset {
  id: BatikMoodId
  label: string
  tagline: string
  exposure: number
  bloomStrength: number
  bloomRadius: number
  bloomThreshold: number
  atmosphere: number
  rimBoost: number
  moodTint: [number, number, number]
  rainAmount: number
  beamAlpha: number
}

export const BATIK_MOODS: Record<BatikMoodId, BatikMoodPreset> = {
  senja: {
    id: 'senja',
    label: 'Senja Emas',
    tagline: 'Terengganu twilight gold & deep indigo wax resist',
    exposure: 0.84,
    bloomStrength: 0.2,
    bloomRadius: 0.16,
    bloomThreshold: 0.94,
    atmosphere: 1.0,
    rimBoost: 1.15,
    moodTint: [1.0, 1.0, 1.0],
    rainAmount: 0,
    beamAlpha: 0.11,
  },
  purnama: {
    id: 'purnama',
    label: 'Purnama Mist',
    tagline: 'Luminous full moonbeams, silver haze & glowing fireflies',
    exposure: 0.9,
    bloomStrength: 0.28,
    bloomRadius: 0.24,
    bloomThreshold: 0.88,
    atmosphere: 1.35,
    rimBoost: 1.45,
    moodTint: [0.94, 1.02, 1.14],
    rainAmount: 0,
    beamAlpha: 0.18,
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon Indigo',
    tagline: 'East Coast squall glints & molten gold contrast',
    exposure: 0.78,
    bloomStrength: 0.3,
    bloomRadius: 0.22,
    bloomThreshold: 0.86,
    atmosphere: 1.25,
    rimBoost: 1.55,
    moodTint: [0.84, 0.95, 1.18],
    rainAmount: 1,
    beamAlpha: 0.13,
  },
  subuh: {
    id: 'subuh',
    label: 'Fajar Subuh',
    tagline: 'Rose-saffron dawn warmth over Kelantan hills',
    exposure: 0.94,
    bloomStrength: 0.23,
    bloomRadius: 0.2,
    bloomThreshold: 0.92,
    atmosphere: 0.95,
    rimBoost: 1.3,
    moodTint: [1.14, 1.02, 0.92],
    rainAmount: 0,
    beamAlpha: 0.16,
  },
}

export const BATIK_MOOD_ORDER: BatikMoodId[] = ['senja', 'purnama', 'monsoon', 'subuh']

export type BatikEggId = 'wau' | 'perahu' | 'kucing' | 'pewarna' | 'canting'

export interface BatikEggDef {
  id: BatikEggId
  title: string
  toast: string
  clue: string
}

export const BATIK_EGGS: BatikEggDef[] = [
  {
    id: 'wau',
    title: 'Wau Bulan di Angkasa',
    toast: 'Soared beside the Kelantan Crescent Moon Kite!',
    clue: 'Fly (Space ×3) up toward the batik Wau Bulan soaring over the bay',
  },
  {
    id: 'perahu',
    title: 'Perahu Nelayan Terengganu',
    toast: 'East Coast fishing boat lanterns awaken on the golden tide',
    clue: 'Explore down to the wooden jetty or glide out to the painted sailboat',
  },
  {
    id: 'kucing',
    title: 'Kucing Kampung Beranda',
    toast: 'Purr! Found the orange batik cat watching from the stilted house',
    clue: 'Visit the glowing Terengganu stilted house verandah on the left',
  },
  {
    id: 'pewarna',
    title: 'Empat Pewarna Nusantara',
    toast: 'Mastered all 4 Malaysian heritage batik dye baths!',
    clue: 'Experience all four dye palettes (keys 1, 2, 3, and 4)',
  },
  {
    id: 'canting',
    title: 'Seni Canting Diraja',
    toast: 'Royal Wax Mandala resonance illuminates the celestial batik moon!',
    clue: 'Cast 3 Wax Mandalas (E), paint 28m of molten wax, or type "batik"',
  },
]

export interface BatikStudioSettings {
  mood: BatikMoodId
  exposure: number
  bloom: number
  atmosphere: number
  feel: number
  volume: number
  photoMode: boolean
}

export interface StudioPerf {
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  dpr: number
  qualityTier: 'ULTRA' | 'HIGH' | 'MEDIUM'
  easterEggsFound: number
  mood: BatikMoodId
}

const EGG_KEY = 'canting.eggs.v1'

export class BatikStudio {
  settings: BatikStudioSettings = {
    mood: 'senja',
    exposure: BATIK_MOODS.senja.exposure,
    bloom: BATIK_MOODS.senja.bloomStrength,
    atmosphere: BATIK_MOODS.senja.atmosphere,
    feel: 1.0,
    volume: 0.78,
    photoMode: false,
  }
  foundEggs = new Set<BatikEggId>()
  open = false

  private drawer!: HTMLElement
  private photoPill!: HTMLElement
  private toastEl!: HTMLElement
  private toastTitle!: HTMLElement
  private toastBody!: HTMLElement
  private toastTimer = 0
  private eggListEl!: HTMLElement
  private eggCountEl!: HTMLElement
  private perfEl!: HTMLElement
  private moodBtns = new Map<BatikMoodId, HTMLButtonElement>()
  private sliders: Record<string, HTMLInputElement> = {}
  private labels: Record<string, HTMLElement> = {}

  private onChange: (s: BatikStudioSettings) => void
  private onEggDiscovery?: (id: BatikEggId, isNew: boolean) => void
  private onCastMandala?: () => void
  private onResetPath?: () => void

  constructor(opts: {
    onChange: (s: BatikStudioSettings) => void
    onEggDiscovery?: (id: BatikEggId, isNew: boolean) => void
    onCastMandala?: () => void
    onResetPath?: () => void
  }) {
    this.onChange = opts.onChange
    this.onEggDiscovery = opts.onEggDiscovery
    this.onCastMandala = opts.onCastMandala
    this.onResetPath = opts.onResetPath
    this.loadEggs()
    this.buildDom()
    this.syncUi()
  }

  private loadEggs() {
    try {
      const raw = localStorage.getItem(EGG_KEY)
      if (!raw) return
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (BATIK_EGGS.some((e) => e.id === item)) this.foundEggs.add(item as BatikEggId)
        }
      }
    } catch {
      /* Ignore restricted storage */
    }
  }

  private saveEggs() {
    try {
      localStorage.setItem(EGG_KEY, JSON.stringify([...this.foundEggs]))
    } catch {
      /* Ignore restricted storage */
    }
  }

  discoverEgg(id: BatikEggId): boolean {
    const def = BATIK_EGGS.find((e) => e.id === id)
    if (!def) return false
    const isNew = !this.foundEggs.has(id)
    if (isNew) {
      this.foundEggs.add(id)
      this.saveEggs()
      this.renderEggs()
    }
    this.showToast(
      isNew ? `✦ ${def.title}` : def.title,
      `${def.toast} (${this.foundEggs.size}/${BATIK_EGGS.length})`,
    )
    this.onEggDiscovery?.(id, isNew)
    return isNew
  }

  showToast(title: string, body: string) {
    this.toastTitle.textContent = title
    this.toastBody.textContent = body
    this.toastEl.classList.remove('show')
    void this.toastEl.offsetWidth
    this.toastEl.classList.add('show')
    window.clearTimeout(this.toastTimer)
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show')
    }, 3900)
  }

  toggleDrawer(force?: boolean) {
    this.open = force ?? !this.open
    this.drawer.hidden = !this.open
    const btn = document.getElementById('studio-toggle')
    if (btn) btn.setAttribute('aria-pressed', String(this.open))
  }

  togglePhotoMode(force?: boolean) {
    this.settings.photoMode = force ?? !this.settings.photoMode
    const hud = document.getElementById('hud')
    if (hud) {
      hud.classList.toggle('hidden', this.settings.photoMode)
      hud.inert = this.settings.photoMode
    }
    this.photoPill.hidden = !this.settings.photoMode
    if (this.settings.photoMode) this.toggleDrawer(false)
    this.onChange(this.settings)
  }

  setMood(id: BatikMoodId) {
    const m = BATIK_MOODS[id]
    this.settings.mood = id
    this.settings.exposure = m.exposure
    this.settings.bloom = m.bloomStrength
    this.settings.atmosphere = m.atmosphere
    this.syncUi()
    this.onChange(this.settings)
  }

  updatePerf(p: StudioPerf) {
    if (!this.open) return
    this.perfEl.textContent = `${p.fps} FPS • ${p.frameMs.toFixed(1)}ms • ${p.drawCalls} draws • ${(p.triangles / 1000).toFixed(1)}k tris • DPR ${p.dpr.toFixed(2)} (${p.qualityTier})`
  }

  private buildDom() {
    // Non-intrusive Cinzel/Gold heritage discovery toast
    this.toastEl = document.createElement('div')
    this.toastEl.id = 'batik-toast'
    this.toastEl.setAttribute('role', 'status')
    this.toastEl.setAttribute('aria-live', 'polite')
    this.toastTitle = document.createElement('strong')
    this.toastBody = document.createElement('span')
    this.toastEl.append(this.toastTitle, this.toastBody)
    document.body.append(this.toastEl)

    // Photo mode exit pill (outside #hud so it remains clickable when #hud is inert)
    this.photoPill = document.createElement('button')
    this.photoPill.id = 'photo-exit'
    this.photoPill.hidden = true
    this.photoPill.textContent = 'Exit Photo Mode (P)'
    this.photoPill.onclick = () => this.togglePhotoMode(false)
    document.body.append(this.photoPill)

    // Hidden-by-default Studio Director drawer (outside #hud so F2 always works)
    this.drawer = document.createElement('aside')
    this.drawer.id = 'studio-hud'
    this.drawer.hidden = true
    this.drawer.setAttribute('aria-label', 'Studio Director Controls')

    const head = document.createElement('div')
    head.className = 'studio-head'
    head.innerHTML = `<div><small>STUDIO DIRECTOR • F2</small><h3>Canting Atelier</h3></div>`
    const closeBtn = document.createElement('button')
    closeBtn.className = 'studio-close'
    closeBtn.setAttribute('aria-label', 'Close Studio Director')
    closeBtn.textContent = '×'
    closeBtn.onclick = () => this.toggleDrawer(false)
    head.append(closeBtn)

    // Mood Presets
    const moodSec = document.createElement('div')
    moodSec.className = 'studio-sec'
    moodSec.innerHTML = `<div class="studio-lbl">Atmospheric Mood</div>`
    const moodGrid = document.createElement('div')
    moodGrid.className = 'studio-moods'
    for (const id of BATIK_MOOD_ORDER) {
      const m = BATIK_MOODS[id]
      const b = document.createElement('button')
      b.className = 'studio-mood'
      b.textContent = m.label
      b.title = m.tagline
      b.onclick = () => this.setMood(id)
      this.moodBtns.set(id, b)
      moodGrid.append(b)
    }
    moodSec.append(moodGrid)

    // Sliders
    const sliderSec = document.createElement('div')
    sliderSec.className = 'studio-sec'
    sliderSec.innerHTML = `<div class="studio-lbl">Optics, Wax & Feel</div>`

    const addSlider = (
      key: 'exposure' | 'bloom' | 'atmosphere' | 'feel' | 'volume',
      label: string,
      min: number,
      max: number,
      step: number,
      fmt: (v: number) => string,
    ) => {
      const row = document.createElement('label')
      row.className = 'studio-slider'
      const top = document.createElement('div')
      const span = document.createElement('span')
      span.textContent = label
      const out = document.createElement('output')
      top.append(span, out)
      const inp = document.createElement('input')
      inp.type = 'range'
      inp.min = String(min)
      inp.max = String(max)
      inp.step = String(step)
      inp.oninput = () => {
        const val = Number(inp.value)
        this.settings[key] = val
        out.textContent = fmt(val)
        this.onChange(this.settings)
      }
      this.sliders[key] = inp
      this.labels[key] = out
      row.append(top, inp)
      sliderSec.append(row)
    }

    addSlider('exposure', 'Exposure', 0.55, 1.25, 0.02, (v) => v.toFixed(2))
    addSlider('bloom', 'Molten Wax Bloom', 0.04, 0.52, 0.01, (v) => v.toFixed(2))
    addSlider('atmosphere', 'Mist & Moonbeams', 0.15, 1.8, 0.05, (v) => Math.round(v * 100) + '%')
    addSlider('feel', 'Spirit Glide Feel', 0.7, 1.4, 0.05, (v) => v.toFixed(2) + '×')
    addSlider('volume', 'Coast Audio Volume', 0.0, 1.0, 0.02, (v) => Math.round(v * 100) + '%')

    // Quick Actions
    const actions = document.createElement('div')
    actions.className = 'studio-actions'
    const mandalaBtn = document.createElement('button')
    mandalaBtn.textContent = 'Mandala (E)'
    mandalaBtn.onclick = () => this.onCastMandala?.()
    const photoBtn = document.createElement('button')
    photoBtn.textContent = 'Photo (P)'
    photoBtn.onclick = () => this.togglePhotoMode(true)
    const pathBtn = document.createElement('button')
    pathBtn.textContent = 'Path (R)'
    pathBtn.onclick = () => this.onResetPath?.()
    const resetBtn = document.createElement('button')
    resetBtn.textContent = 'Reset'
    resetBtn.onclick = () => {
      this.settings.feel = 1.0
      this.settings.volume = 0.78
      this.setMood('senja')
    }
    actions.append(mandalaBtn, photoBtn, pathBtn, resetBtn)

    // Heritage Easter Eggs
    const eggSec = document.createElement('div')
    eggSec.className = 'studio-sec'
    const eggHead = document.createElement('div')
    eggHead.className = 'studio-lbl studio-egg-head'
    eggHead.innerHTML = `<span>East Coast Heritage Secrets</span>`
    this.eggCountEl = document.createElement('b')
    eggHead.append(this.eggCountEl)
    this.eggListEl = document.createElement('ul')
    this.eggListEl.className = 'studio-eggs'
    eggSec.append(eggHead, this.eggListEl)

    // Live Perf Readout
    this.perfEl = document.createElement('div')
    this.perfEl.className = 'studio-perf'
    this.perfEl.textContent = '60 FPS • Telemetry ready'

    this.drawer.append(head, moodSec, sliderSec, actions, eggSec, this.perfEl)
    document.body.append(this.drawer)
    this.renderEggs()
  }

  private renderEggs() {
    this.eggCountEl.textContent = `${this.foundEggs.size} / ${BATIK_EGGS.length}`
    this.eggListEl.innerHTML = ''
    for (const egg of BATIK_EGGS) {
      const li = document.createElement('li')
      const done = this.foundEggs.has(egg.id)
      li.className = done ? 'found' : ''
      li.innerHTML = `<span>${done ? '✦' : '◇'}</span><div><b>${done ? egg.title : 'Unpainted Heritage Secret'}</b><small>${done ? egg.toast : egg.clue}</small></div>`
      this.eggListEl.append(li)
    }
  }

  private syncUi() {
    for (const [id, btn] of this.moodBtns) {
      btn.setAttribute('aria-pressed', String(id === this.settings.mood))
    }
    this.sliders.exposure.value = String(this.settings.exposure)
    this.labels.exposure.textContent = this.settings.exposure.toFixed(2)
    this.sliders.bloom.value = String(this.settings.bloom)
    this.labels.bloom.textContent = this.settings.bloom.toFixed(2)
    this.sliders.atmosphere.value = String(this.settings.atmosphere)
    this.labels.atmosphere.textContent = Math.round(this.settings.atmosphere * 100) + '%'
    this.sliders.feel.value = String(this.settings.feel)
    this.labels.feel.textContent = this.settings.feel.toFixed(2) + '×'
    this.sliders.volume.value = String(this.settings.volume)
    this.labels.volume.textContent = Math.round(this.settings.volume * 100) + '%'
  }
}
