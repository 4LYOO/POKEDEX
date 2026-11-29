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
