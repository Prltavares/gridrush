export type CharacterId = 'sonic' | 'knuckles' | 'steve' | 'kick'
export type TrackId = 'valley' | 'metro' | 'caldera'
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
  lap: number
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
