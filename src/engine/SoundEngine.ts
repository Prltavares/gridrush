import { DEFAULT_SETTINGS } from '@/data/game'
import type { Settings } from '@/types/game'

type Effect = 'ring' | 'item' | 'impact' | 'count' | 'go' | 'rescue' | 'emp' | 'jump' | 'land' | 'finish' | 'turbo' | 'shield'

export class SoundEngine {
  private context?: AudioContext
  private master?: GainNode
  private motor?: GainNode
  private motorVoices: OscillatorNode[] = []
  private skid?: GainNode
  private exhaust?: GainNode
  private sweep?: BiquadFilterNode
  private noise?: AudioBuffer
  private settings = DEFAULT_SETTINGS
  private paused = false
  private beat = 0
  private nextBeat = 0
  private static primed?: AudioContext

  static prime() {
    if (typeof AudioContext === 'undefined') return
    if (!this.primed || this.primed.state === 'closed') this.primed = new AudioContext()
    void this.primed.resume().catch(() => {})
  }

  start() {
    if (this.context || typeof AudioContext === 'undefined') return
    const ctx = SoundEngine.primed ?? new AudioContext()
    SoundEngine.primed = undefined
    this.context = ctx
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.ratio.value = 5
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(compressor).connect(ctx.destination)
    const lowpass = ctx.createBiquadFilter()
    lowpass.type = 'lowpass'
    lowpass.frequency.value = 730
    this.motor = ctx.createGain()
    this.motor.gain.value = 0.025
    this.motor.connect(lowpass).connect(this.master)
    for (const type of ['sawtooth', 'triangle'] as const) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = type === 'triangle' ? 64 : 32
      osc.connect(this.motor)
      osc.start()
      this.motorVoices.push(osc)
    }
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const pcm = this.noise.getChannelData(0)
    for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = this.noise
    source.loop = true
    const tyre = ctx.createBiquadFilter()
    tyre.type = 'bandpass'
    tyre.frequency.value = 1800
    tyre.Q.value = 1.15
    this.skid = ctx.createGain()
    this.skid.gain.value = 0
    source.connect(tyre).connect(this.skid).connect(this.master)
    this.sweep = ctx.createBiquadFilter()
    this.sweep.type = 'bandpass'
    this.sweep.Q.value = 2.5
    this.exhaust = ctx.createGain()
    this.exhaust.gain.value = 0
    source.connect(this.sweep).connect(this.exhaust).connect(this.master)
    source.start()
    this.setSettings(this.settings)
    void ctx.resume().catch(() => {})
  }

  setSettings(settings: Settings) {
    this.settings = settings
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.paused || settings.muted ? 0 : settings.volume * 0.78, this.context.currentTime, 0.025)
    }
  }

  setPaused(value: boolean) {
    this.paused = value
    this.setSettings(this.settings)
    if (!value && this.context?.state === 'suspended') void this.context.resume().catch(() => {})
  }

  private tone(start: number, end: number, duration: number, type: OscillatorType, level: number, delay = 0) {
    const ctx = this.context
    if (!ctx || !this.master) return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(start, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(level, t + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(env).connect(this.master)
    osc.start(t)
    osc.stop(t + duration + 0.01)
    osc.onended = () => { osc.disconnect(); env.disconnect() }
  }

  play(effect: Effect) {
    if (this.settings.muted || this.paused) return
    switch (effect) {
      case 'ring':
        this.tone(1320, 1320, .12, 'sine', .22)
        this.tone(1976, 1976, .36, 'sine', .18, .065)
        break
      case 'item': case 'finish': {
        const notes = effect === 'item' ? [523, 659, 784] : [523, 659, 784, 1046, 1318]
        notes.forEach((f, i) => this.tone(f, f * 1.005, .23, 'triangle', .24, i * .08))
        break
      }
      case 'count': this.tone(460, 460, .16, 'square', .095); break
      case 'go': this.tone(920, 920, .48, 'square', .11); break
      case 'impact': case 'land': this.tone(effect === 'land' ? 104 : 155, 32, .24, 'sawtooth', .29); break
      case 'emp': this.tone(1800, 80, .42, 'sawtooth', .18); break
      case 'rescue': this.tone(180, 950, .66, 'sine', .26); break
      case 'shield': this.tone(290, 1400, .34, 'triangle', .22); break
      case 'jump': this.tone(140, 400, .2, 'sine', .15); break
      case 'turbo': this.tone(95, 680, .45, 'triangle', .25); break
    }
  }

  update(speedNormalized: number, drift: boolean, boost: boolean, dt: number) {
    const ctx = this.context
    if (!ctx || this.paused) return
    const s = Math.max(0, Math.min(1.25, speedNormalized))
    const gear = Math.min(5, Math.floor(s * 5.2))
    const rpm = 33 + s * 34 + (s * 5.2 - gear) * 22 + (boost ? 12 : 0)
    this.motorVoices.forEach((voice, i) => voice.frequency.setTargetAtTime(rpm * (i === 1 ? 2.01 : 1), ctx.currentTime, .065))
    this.motor?.gain.setTargetAtTime(.025 + s * .065, ctx.currentTime, .08)
    this.skid?.gain.setTargetAtTime(drift ? .18 * Math.min(1, s + .3) : 0, ctx.currentTime, .055)
    this.exhaust?.gain.setTargetAtTime(boost ? .26 : 0, ctx.currentTime, .08)
    this.sweep?.frequency.setTargetAtTime(boost ? 2300 : 250, ctx.currentTime, boost ? .45 : .12)
    if (!this.settings.music || this.settings.muted) return
    this.nextBeat -= dt
    if (this.nextBeat > 0) return
    this.nextBeat = 60 / 126 / 2 + Math.max(-.08, this.nextBeat)
    const chord = [0, 0, -5, -2][Math.floor(this.beat / 8) % 4]
    const semitone = [0, 7, 12, 3, 7, 15, 10, 7][this.beat % 8]
    const base = 110 * 2 ** (chord / 12)
    this.tone(base * 2 ** (semitone / 12) * 2, base * 2 ** (semitone / 12) * 2, .16, 'triangle', .075)
    if (this.beat % 2 === 0) this.tone(base / 2, base / 2, .23, 'triangle', .18)
    if (this.beat % 4 === 0) this.tone(130, 38, .16, 'sine', .34)
    this.beat++
  }

  dispose() {
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {})
    this.context = undefined
    this.motorVoices = []
  }
}
