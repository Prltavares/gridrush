import { Flag, Trophy, RotateCcw, CornerUpLeft } from 'lucide-react'
import { DRIVERS, formatTime } from '@/data/game'
import type { CharacterId, RaceResult } from '@/types/game'

export default function PodiumModal({results,player,onRestart,onGarage}:{results:RaceResult[],player:CharacterId,onRestart:()=>void,onGarage:()=>void}) {
  return <div className="finish-screen"><section className="podium" aria-label="Resultados da corrida">
    <div className="eyebrow"><Flag size={14}/> BANDEIRADA FINAL</div><h1>Resultados</h1>
    <div className="podium-steps">{[1,0,2].map(i=>{const r=results[i];return r && <div className={'podium-step step-'+i} key={r.id}><Trophy size={i===0?28:18}/><strong>{DRIVERS[r.id].short}</strong><b>{r.position}º</b></div>})}</div>
    <table><thead><tr><th>Pos.</th><th>Piloto</th><th>Melhor volta</th><th>Tempo total</th></tr></thead><tbody>{results.map(r=><tr key={r.id} className={r.id===player?'mine':''}><td>{r.position}º</td><td>{DRIVERS[r.id].short}{r.id===player?' · Você':''}</td><td>{r.bestLap>0?formatTime(r.bestLap):'—'}</td><td>{r.finished?formatTime(r.time):'Em pista'}</td></tr>)}</tbody></table>
    <div className="podium-actions"><button className="secondary" onClick={onGarage}><CornerUpLeft size={16}/> Garagem</button><button className="launch" onClick={onRestart}><RotateCcw size={16}/> Correr de novo</button></div>
  </section></div>
}
