import { useMemo } from 'react'
import { ArrowBigDown, ArrowBigLeft, ArrowBigRight, ArrowBigUp, Camera, Crosshair, Flame, Flag, Gift, Pause, Shield, Timer, Waves, Zap } from 'lucide-react'
import { DRIVERS, TRACKS, formatTime } from '@/data/game'
import { createCourse } from '@/engine/trackData'
import type { CharacterId, HUDState, InputState, TrackId, TrackScale } from '@/types/game'

function Minimap({track,dots,player,scale}:{track:TrackId,dots:HUDState['dots'],player:CharacterId,scale:TrackScale}) {
  const map = useMemo(()=>{
    const course = createCourse(track,scale/100)
    const points = course.curve.getSpacedPoints(140)
    const xx = points.map(p=>p.x), zz = points.map(p=>p.z)
    const cx=(Math.min(...xx)+Math.max(...xx))/2, cz=(Math.min(...zz)+Math.max(...zz))/2
    const mapScale=118/Math.max(Math.max(...xx)-Math.min(...xx),Math.max(...zz)-Math.min(...zz))
    const coords=(p:{x:number,z:number})=>[70+(p.x-cx)*mapScale,70-(p.z-cz)*mapScale]
    return {course,coords,path:'M'+points.map(p=>coords(p).join(',')).join('L')+'Z'}
  },[track,scale])
  return <svg className="minimap" viewBox="0 0 140 140" aria-label="Mapa do circuito e posição dos pilotos"><path d={map.path} fill="none" stroke="#10151b" strokeWidth="7"/><path d={map.path} fill="none" stroke="#85949e" strokeWidth="3"/>{dots.slice().sort((a,b)=>Number(a.id===player)-Number(b.id===player)).map(d=>{const frame=map.course.frame(d.t);const [x,y]=map.coords(frame.point.clone().addScaledVector(frame.right,d.lane));const angle=Math.atan2(frame.forward.x,frame.forward.z)*180/Math.PI;return <g key={d.id} transform={`translate(${x} ${y}) rotate(${angle})`}>{d.id===player?<path d="m0 -6 4.6 9L0 1.8l-4.6 1.2z" fill="#fff" stroke="#ff772d" strokeWidth="2"/>:<circle r="3" fill={DRIVERS[d.id].color} stroke="#17191c" strokeWidth="1.2"/>}</g>})}</svg>
}
const icons = {turbo:Flame,shield:Shield,emp:Crosshair,roulette:Gift}
const labels = {turbo:'Turbo dourado',shield:'Escudo de plasma',emp:'Pulso EMP',roulette:'Sorteando'}
interface Props {hud:HUDState;track:TrackId;trackScale:TrackScale;player:CharacterId;onPause:()=>void;onCamera:()=>void;onAction:(k:keyof InputState,v:boolean)=>void}
export default function RaceHUD({hud:h,track,trackScale,player,onPause,onCamera,onAction}:Props){
  const Icon = h.item?icons[h.item]:Gift
  const touch = (k:keyof InputState)=>({
    onPointerDown:(e:React.PointerEvent<HTMLButtonElement>)=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);onAction(k,true)},
    onPointerUp:()=>onAction(k,false), onLostPointerCapture:()=>onAction(k,false), onPointerCancel:()=>onAction(k,false)
  })
  return <div className="race-hud"><div className="race-top"><div className="race-info glass"><div className="position"><b>{h.position}º</b><span>/ {h.racerCount}</span></div><div><small><Flag size={12}/> VOLTA {h.lap}/{h.totalLaps}</small><strong>{TRACKS[track].name}</strong></div></div>
    <div className="race-top-right"><div className="clock glass"><Timer size={15}/>{formatTime(h.time)}</div><button className="hud-button" onClick={onCamera} aria-label="Trocar câmera"><Camera/></button><button className="hud-button" onClick={onPause} aria-label="Pausar corrida"><Pause/></button></div></div>
    {h.countdown>=0 && <div className="countdown" key={h.countdown}><div className="traffic">{[3,2,1].map(n=><i className={h.countdown===0?'green':h.countdown<=n?'red':''} key={n}/>)}</div><b>{h.countdown===0?'JÁ!':h.countdown}</b></div>}
    {h.alert && h.countdown<0 && <div className="race-alert">{h.alert}</div>}
    {h.nearby && <div className="rear-warning">▲ Rival na traseira</div>}
    <div className="race-bottom"><div className="map-box glass"><Minimap track={track} dots={h.dots} player={player} scale={trackScale}/></div>
    <button type="button" className={'item-slot glass '+(h.item==='roulette'?'roulette':'')} {...touch('item')} aria-label="Usar item"><Icon size={25}/><span>{h.item?labels[h.item]:'Sem item'}</span><kbd>F</kbd></button>
    <div className="speed-panel glass"><div className="speed-dial"><svg viewBox="0 0 110 74" aria-hidden="true"><path d="M9 65A47 47 0 1 1 101 65" stroke="#4b5158"/><path d="M9 65A47 47 0 1 1 101 65" pathLength="100" stroke="var(--accent)" strokeDasharray={Math.min(100,h.speed/2.5)+' 100'}/></svg><b>{Math.round(h.speed)}</b><small>KM/H</small></div><div className="nitro-label"><Zap size={11}/> Nitro</div><div className="nitro-bar"><i style={{width:Math.min(100,h.nitro*100)+'%'}}/></div><div className="drift-level"><Waves size={12}/>{[1,2,3].map(n=><i key={n} style={{background:h.drift>=n?['','#59bdff','#ff9636','#c16aff'][n]:undefined}}/>)}</div></div></div>
    <div className="touch-row"><div><button aria-label="Virar à esquerda" {...touch('left')}><ArrowBigLeft/></button><button aria-label="Virar à direita" {...touch('right')}><ArrowBigRight/></button></div><div><button aria-label="Drift" {...touch('drift')}><Waves/></button><button aria-label="Nitro" {...touch('nitro')}><Zap/></button><button aria-label="Frear" {...touch('brake')}><ArrowBigDown/></button><button aria-label="Acelerar" {...touch('accelerate')}><ArrowBigUp/></button></div></div>
  </div>
}
