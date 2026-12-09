export type CharacterId = 'sonic' | 'knuckles' | 'steve' | 'kick' | 'luma' | 'brasa' | 'pixel' | 'volt'
export type TrackId = 'valley' | 'metro' | 'caldera'
export type EngineClass = 50 | 100 | 150
export type BotCount = 3 | 5 | 7
export type TrackScale = 100 | 150 | 200
export type LapCount = 3 | 5 | 7
export type RaceDifficulty = 'easy' | 'normal' | 'hard'
export interface RaceOptions {
  engineClass: EngineClass
  botCount: BotCount
  trackScale: TrackScale
  laps: LapCount
  difficulty: RaceDifficulty
}
export type Quality = 'low' | 'medium' | 'high'
export type GameState = 'garage' | 'racing' | 'results'
export type CameraMode = 'chase' | 'hood' | 'wide'
export type ItemType = 'turbo' | 'shield' | 'emp'
export interface Settings {
  quality: Quality
  volume: number
  music: boolean
  muted: boolean
  rubberBand: boolean
}
export interface InputState {
  accelerate: boolean
  brake: boolean
  left: boolean
  right: boolean
  drift: boolean
  nitro: boolean
  item: boolean
}
export interface HUDState {
  position: number
  racerCount: number
  lap: number
  totalLaps: number
  time: number
  speed: number
  nitro: number
  drift: number
  item: ItemType | 'roulette' | null
  countdown: number
  dots: { id: CharacterId, t: number, lane: number }[]
  nearby: boolean
  alert: string
}
export interface RaceResult {
  id: CharacterId
  time: number
  bestLap: number
  position: number
  finished: boolean
}
export interface ParticleConfig {
  color: number
  life: number
  size: number
}
export type { RacerData, VehiclePhysicsState } from '@/engine/PhysicsEngine'
