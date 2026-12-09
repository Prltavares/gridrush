import type { CharacterId, RaceOptions, Settings, TrackId } from '@/types/game'

export const DRIVER_IDS: CharacterId[] = ['sonic', 'knuckles', 'steve', 'kick', 'luma', 'brasa', 'pixel', 'volt']
export const TRACK_IDS: TrackId[] = ['valley', 'metro', 'caldera']
interface Driver {
  name: string
  short: string
  car: string
  role: string
  color: string
  passive: string
  description: string
  stats: [number, number, number, number, number]
}
export const DRIVERS: Record<CharacterId, Driver> = {
  sonic: { name: 'Sonic', short: 'Sonic', car: 'Speed Star X', role: 'Velocidade', color: '#4895ff', passive: 'Super Peel-Out', description: 'Com nitro ou mini-turbo máximo, Sonic supera seu limite de velocidade em 12%.', stats: [10, 8, 7, 4, 5] },
  knuckles: { name: 'Knuckles', short: 'Knuckles', car: 'Land Breaker 4×4', role: 'Força', color: '#ff4a4d', passive: 'Força bruta', description: 'Mantém a velocidade fora do asfalto e empurra rivais com o dobro da força.', stats: [8, 7, 6, 10, 10] },
  steve: { name: 'Steve', short: 'Steve', car: 'Minecart Redstone Turbo', role: 'Técnica', color: '#35d5b0', passive: 'Engenharia redstone', description: 'O drift carrega o nitro e os estágios de mini-turbo 25% mais rápido.', stats: [8, 8, 8, 8, 7] },
  kick: { name: 'Kick Buttowski', short: 'Kick', car: 'Blue Lightning Stunt Kart', role: 'Acrobacia', color: '#ffbc48', passive: 'Mestre das acrobacias', description: 'Faz curvas fechadas em drift e recebe um impulso ao aterrissar de uma rampa.', stats: [7, 10, 10, 5, 6] },
  luma: { name: 'Luma', short: 'Luma', car: 'Comet Courier', role: 'Exploração', color: '#69e6e2', passive: 'Rota orbital', description: 'Combina aceleração equilibrada com boa estabilidade nas curvas.', stats: [8, 8, 8, 6, 7] },
  brasa: { name: 'Brasa', short: 'Brasa', car: 'Cinder Sprint', role: 'Resistência', color: '#ff7548', passive: 'Calor controlado', description: 'Mantém o ritmo em curvas longas e recupera bem após impactos.', stats: [7, 8, 7, 8, 8] },
  pixel: { name: 'Pixel', short: 'Pixel', car: 'Patchwork GT', role: 'Precisão', color: '#9bda63', passive: 'Traçado limpo', description: 'Um kart leve, previsível e fácil de posicionar na pista.', stats: [7, 9, 9, 5, 8] },
  volt: { name: 'Volt', short: 'Volt', car: 'Neon Comet', role: 'Impulso', color: '#d88cff', passive: 'Carga cinética', description: 'Acelera rápido e usa o nitro com eficiência em retas curtas.', stats: [9, 9, 7, 6, 6] }
}
export const TRACKS = {
  valley: { name: 'Green Hill', full: 'Green Hill & Voxel Valley', place: 'Voxel Valley', difficulty: 'Fácil', color: '#83e093' },
  metro: { name: 'Neo Metropolis', full: 'Neo-Synthwave Metropolis', place: 'Synthwave City', difficulty: 'Médio', color: '#9fa1ff' },
  caldera: { name: 'Caldera Magma', full: 'Caldera Magma & Canyon', place: 'Magma Canyon', difficulty: 'Difícil', color: '#ff8c58' }
} as const
export const DEFAULT_SETTINGS: Settings = { quality: 'medium', volume: 0.65, music: true, muted: false, rubberBand: true }
export const DEFAULT_RACE_OPTIONS: RaceOptions = { engineClass: 100, botCount: 5, trackScale: 100, laps: 3, difficulty: 'hard' }
export function formatTime(seconds: number) {
  const ms = Math.max(0, Math.floor(seconds * 1000))
  return Math.floor(ms / 60000).toString().padStart(2, '0') + ':' + Math.floor(ms % 60000 / 1000).toString().padStart(2, '0') + '.' + (ms % 1000).toString().padStart(3, '0')
}
