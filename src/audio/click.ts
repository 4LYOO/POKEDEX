/**
 * « Clic » de Ball synthétisé (aucun fichier, aucun appel réseau).
 * Sur iPhone, la session audio « ambient » respecte le mode silencieux.
 */
let ctx: AudioContext | null = null

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } }

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  if (!ctx) {
    const nav = navigator as AudioSessionNavigator
    if (nav.audioSession) {
      try {
        nav.audioSession.type = 'ambient'
      } catch {
        /* non pris en charge */
      }
    }
    ctx = new AudioContext()
  }
  return ctx
}

/** Débloque l'audio au premier geste de l'utilisateur (règle des navigateurs). */
export function unlockAudio() {
  const c = getContext()
  if (c && c.state === 'suspended') void c.resume()
}

export function playClick() {
  const c = getContext()
  if (!c || c.state !== 'running') return
  const t = c.currentTime

  // Transitoire mécanique : bruit filtré très court
  const len = Math.floor(c.sampleRate * 0.03)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4)
  const noise = c.createBufferSource()
  noise.buffer = buf
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 3200
  band.Q.value = 1.2
  const ng = c.createGain()
  ng.gain.value = 0.35
  noise.connect(band).connect(ng).connect(c.destination)
  noise.start(t)

  // Petit « tic » tonal
  const osc = c.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(1800, t)
  osc.frequency.exponentialRampToValueAtTime(900, t + 0.04)
  const og = c.createGain()
  og.gain.setValueAtTime(0.12, t)
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
  osc.connect(og).connect(c.destination)
  osc.start(t)
  osc.stop(t + 0.07)
}

/** Petit bip électronique (voyants du Pokédex). */
export function playBeep(freq = 1200) {
  const c = getContext()
  if (!c || c.state !== 'running') return
  const t = c.currentTime
  const osc = c.createOscillator()
  osc.type = 'square'
  osc.frequency.setValueAtTime(freq, t)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 3500
  osc.connect(lp).connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + 0.08)
}

/** Montée de tension à l'allumage de l'écran (balayage de fréquence doux). */
export function playPowerOn() {
  const c = getContext()
  if (!c || c.state !== 'running') return
  const t = c.currentTime
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(120, t)
  osc.frequency.exponentialRampToValueAtTime(1400, t + 0.45)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.12)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
  osc.connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + 0.52)
}

/** Souffle du capot qui pivote (bruit filtré qui monte puis retombe). */
export function playWhoosh() {
  const c = getContext()
  if (!c || c.state !== 'running') return
  const t = c.currentTime
  const len = Math.floor(c.sampleRate * 0.5)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const noise = c.createBufferSource()
  noise.buffer = buf
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.9
  band.frequency.setValueAtTime(400, t)
  band.frequency.exponentialRampToValueAtTime(2200, t + 0.25)
  band.frequency.exponentialRampToValueAtTime(600, t + 0.5)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.18)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
  noise.connect(band).connect(g).connect(c.destination)
  noise.start(t)
}

/** Carillon de démarrage : trois notes montantes (do, mi, sol), comme un système qui s'allume. */
export function playChime() {
  const c = getContext()
  if (!c || c.state !== 'running') return
  const t = c.currentTime
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const at = t + i * 0.09
    const osc = c.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(f, at)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(0.07, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + (i === 3 ? 0.6 : 0.25))
    osc.connect(g).connect(c.destination)
    osc.start(at)
    osc.stop(at + 0.65)
  })
}
