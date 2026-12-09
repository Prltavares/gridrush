'use client'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import dynamic from 'next/dynamic'
import { ArrowRight, ArrowUpRight, Box, Check, Download, ChevronLeft, ChevronRight, Flag, Gamepad2, Gauge, Keyboard, Layers3, LoaderCircle, Route, Settings2, UsersRound, Volume2, VolumeX, Zap } from 'lucide-react'
import type { BotCount, CharacterId, EngineClass, GameState, HUDState, LapCount, RaceDifficulty, RaceOptions, RaceResult, Settings, TrackId, TrackScale } from '@/types/game'
import { DEFAULT_RACE_OPTIONS, DEFAULT_SETTINGS, DRIVERS, DRIVER_IDS, TRACKS, TRACK_IDS } from '@/data/game'
import { DriverPortrait } from '@/components/CharacterSelect3D'
import { TrackArt } from '@/components/TrackArt'
import GameDialog, { type DialogType } from '@/components/GameDialog'
import PodiumModal from '@/components/PodiumModal'
import RaceHUD from '@/components/RaceHUD'
import type { GameEngine } from '@/engine/GameEngine'
import { SoundEngine } from '@/engine/SoundEngine'
import { GamepadInput } from '@/engine/GamepadInput'

const CharacterSelect3D = dynamic(()=>import('@/components/CharacterSelect3D'), {ssr:false})
const initialHUD: HUDState = {position:4,racerCount:4,lap:1,totalLaps:3,time:0,speed:0,nitro:1,drift:0,item:null,countdown:3,dots:[],nearby:false,alert:''}
const statNames = ['Velocidade','Aceleração','Drift','Peso','Off-road']
const storageKey = 'gridrush.garage.v1'
function mergeStored(data: Partial<Settings>): Settings {
  return {
    quality: data.quality && ['low','medium','high'].includes(data.quality)?data.quality:'medium',
    volume: typeof data.volume==='number' && Number.isFinite(data.volume)?Math.max(0,Math.min(1,data.volume)):DEFAULT_SETTINGS.volume,
    muted: typeof data.muted==='boolean'?data.muted:DEFAULT_SETTINGS.muted,
    music: typeof data.music==='boolean'?data.music:DEFAULT_SETTINGS.music,
    rubberBand: typeof data.rubberBand==='boolean'?data.rubberBand:DEFAULT_SETTINGS.rubberBand
  }
}
function mergeRaceOptions(data: Partial<RaceOptions>): RaceOptions {
  return {
    engineClass: [50,100,150].includes(data.engineClass as number) ? data.engineClass as EngineClass : DEFAULT_RACE_OPTIONS.engineClass,
    botCount: [3,5,7].includes(data.botCount as number) ? data.botCount as BotCount : DEFAULT_RACE_OPTIONS.botCount,
    trackScale: [100,150,200].includes(data.trackScale as number) ? data.trackScale as TrackScale : DEFAULT_RACE_OPTIONS.trackScale,
    laps: [3,5,7].includes(data.laps as number) ? data.laps as LapCount : DEFAULT_RACE_OPTIONS.laps,
    difficulty: ['easy','normal','hard'].includes(data.difficulty as string) ? data.difficulty as RaceDifficulty : DEFAULT_RACE_OPTIONS.difficulty,
  }
}
function Brand() {
  return <span className="brand"><svg viewBox="0 0 53 37" aria-hidden="true"><path d="M16 3h11L12 33H1zm16 0h20l-4 8H32l-7 14h9l3-6h-8l4-7h18L40 33H12.5z" fill="currentColor"/></svg><b>GRID<span>RUSH</span></b></span>
}
export default function Home() {
  const [character,setCharacter]=useState<CharacterId>('sonic')
  const [track,setTrack]=useState<TrackId>('valley')
  const [settings,setSettings]=useState(DEFAULT_SETTINGS)
  const [raceOptions,setRaceOptions]=useState(DEFAULT_RACE_OPTIONS)
  const [ready,setReady]=useState(false)
  const [desktop,setDesktop]=useState(false)
  const [game,setGame]=useState<GameState>('garage')
  const [dialog,setDialog]=useState<DialogType|null>(null)
  const [results,setResults]=useState<RaceResult[]>([])
  const [hud,setHUD]=useState<HUDState>(initialHUD)
  const [error,setError]=useState('')
  const [run,setRun]=useState(0)
  const [loading,setLoading]=useState(false)
  const host=useRef<HTMLDivElement>(null)
  const engine=useRef<GameEngine|null>(null)
  const latestSettings=useRef(settings)
  const driver=DRIVERS[character], idx=DRIVER_IDS.indexOf(character)
  useEffect(()=>{
    const restore=requestAnimationFrame(()=>{
    try {
      const raw=localStorage.getItem(storageKey)
      if(raw){const s=JSON.parse(raw); if(DRIVER_IDS.includes(s.character))setCharacter(s.character);if(TRACK_IDS.includes(s.track))setTrack(s.track);if(s.settings)setSettings(mergeStored(s.settings));if(s.raceOptions)setRaceOptions(mergeRaceOptions(s.raceOptions))}
    } catch {}
    setDesktop(window.location.protocol === 'gridrush:')
    setReady(true)
    })
    return ()=>cancelAnimationFrame(restore)
  },[])
  useEffect(()=>{
    latestSettings.current=settings
    engine.current?.setSettings(settings)
    if(ready)try{localStorage.setItem(storageKey,JSON.stringify({settings,character,track,raceOptions}))}catch{}
  },[settings,character,track,raceOptions,ready])
  useEffect(()=>{
    if(game!=='racing')return
    let active=true
    let instance:GameEngine|null=null
    import('@/engine/GameEngine').then(({GameEngine})=>{
      if(!active||!host.current)return
      instance=new GameEngine(host.current,character,track,latestSettings.current,setHUD,rows=>{if(active){setResults(rows);setDialog(null);setGame('results')}},()=>setDialog(d=>d==='pause'?null:'pause'),raceOptions)
      engine.current=instance
      setLoading(false)
    }).catch(reason=>{
      if(active){console.error(reason);setError('O navegador não conseguiu abrir a cena 3D. Verifique se a aceleração gráfica está ativa e tente novamente.');setGame('garage');setDialog('garageError');setLoading(false)}
    })
    return ()=>{active=false;instance?.destroy();engine.current=null}
  },[game,character,track,run,raceOptions])
  useEffect(()=>{
    engine.current?.setPaused(dialog==='pause')
    if(game!=='racing')return
    const pause=(event:KeyboardEvent)=>{if(event.code==='Escape'&&!event.repeat&&!dialog){event.preventDefault();setDialog('pause')}}
    const hidden=()=>{if(document.hidden)setDialog('pause')}
    window.addEventListener('keydown',pause);document.addEventListener('visibilitychange',hidden)
    return ()=>{window.removeEventListener('keydown',pause);document.removeEventListener('visibilitychange',hidden)}
  },[game,dialog])
  const choose=(delta:number)=>setCharacter(DRIVER_IDS[(idx+DRIVER_IDS.length+delta)%DRIVER_IDS.length])
  const start=useCallback(()=>{
    SoundEngine.prime();setLoading(true);setDialog(null);setHUD(initialHUD);setRun(n=>n+1);setGame('racing')
  },[])
  useEffect(()=>{
    if(game==='racing'||dialog)return
    const reader=new GamepadInput()
    let frame=0
    const poll=()=>{
      frame=requestAnimationFrame(poll)
      const pressed=reader.poll()?.pressed
      if(document.hidden||!pressed?.size)return
      if(pressed.has('confirm')||pressed.has('pause')){start();return}
      if(game==='results'){if(pressed.has('back'))setGame('garage');return}
      const dx=Number(pressed.has('right'))-Number(pressed.has('left'))
      const dy=Number(pressed.has('down'))-Number(pressed.has('up'))
      if(dx)setCharacter(id=>DRIVER_IDS[(DRIVER_IDS.indexOf(id)+dx+DRIVER_IDS.length)%DRIVER_IDS.length])
      if(dy)setTrack(id=>TRACK_IDS[(TRACK_IDS.indexOf(id)+dy+TRACK_IDS.length)%TRACK_IDS.length])
      if(pressed.has('camera'))setDialog('controls')
    }
    frame=requestAnimationFrame(poll)
    return ()=>cancelAnimationFrame(frame)
  },[game,dialog,start])
  const garage=()=>{setDialog(null);setGame('garage')}
  const mute=()=>setSettings(s=>({...s,muted:!s.muted}))
  return <>
    {game==='garage'?<div className="garage-app">
      <header className="site-header"><div className="header-inner"><a href="#garagem" aria-label="Gridrush, garagem"><Brand/></a>
        <nav aria-label="Menu principal"><button className="nav-current" onClick={()=>document.getElementById('garagem')?.scrollIntoView({behavior:'smooth'})}><Layers3/>Garagem</button><button onClick={()=>setDialog('controls')}><Gamepad2/>Controles</button></nav>
        <div className="header-actions"><button onClick={mute} className="icon-button audio-button" aria-label={settings.muted?'Ativar áudio':'Silenciar áudio'} title={settings.muted?'Ativar áudio':'Silenciar áudio'}>{settings.muted?<VolumeX/>:<Volume2/>}</button><i/><button className="settings-button" aria-label="Configurações" onClick={()=>setDialog('settings')}><Settings2/><span>Ajustes</span></button></div>
      </div></header>
      <main id="garagem" className="garage-main">
        <div className="intro"><div><div className="eyebrow"><i/> MODO ARCADE</div><h1>Grid de largada<span>.</span></h1></div><div className="race-meta"><span><UsersRound size={15}/> {raceOptions.botCount+1} pilotos</span><i/><span><Flag size={15}/> {raceOptions.laps} voltas</span></div></div>
        <div className="garage-layout"><div className="driver-column">
          <section className="hero-panel" aria-label={'Visualização 3D de '+driver.name} style={{'--driver':driver.color} as CSSProperties}>
            <div className="stage-grid"/><div className="hero-hatch"/><div className="hero-stage"><CharacterSelect3D character={character}/></div>
            <div className="hero-caption"><div className="hero-code"><span/> PILOTO {String(idx+1).padStart(2,'0')} <i>/</i> {String(DRIVER_IDS.length).padStart(2,'0')}</div><h2 className={driver.name.length>10?'long-name':''}>{driver.name}</h2><div className="vehicle"><span/>{driver.car}</div></div>
            <div className="live-label"><Box size={12}/> SHOWROOM 3D</div>
            <div className="hero-base"><div className="hero-class"><Gauge size={13}/>{driver.role}</div><div className="hero-nav"><button aria-label="Piloto anterior" onClick={()=>choose(-1)}><ChevronLeft/></button><button aria-label="Próximo piloto" onClick={()=>choose(1)}><ChevronRight/></button></div></div>
          </section>
          <section className="driver-select" aria-label="Seleção de piloto"><div className="section-heading"><div><UsersRound/><h2>Selecione o piloto</h2></div><span className="section-rule"/></div>
            <div className="driver-grid">{DRIVER_IDS.map((id,i)=><button key={id} onClick={()=>setCharacter(id)} className={'driver-card '+(id===character?'selected':'')} aria-pressed={id===character} style={{'--driver':DRIVERS[id].color} as CSSProperties}><div className="portrait"><DriverPortrait character={id}/></div><span className="driver-index">0{i+1}</span><span className="driver-name">{DRIVERS[id].name}</span>{id===character&&<i className="selection-tick"><Check size={11} strokeWidth={3}/></i>}</button>)}</div>
          </section>
        </div>
        <aside className="circuit-panel"><div className="section-heading"><div><Route/><h2>Selecione o circuito</h2></div></div>
          <div className="track-list">{TRACK_IDS.map((id,i)=><button className={'track-card '+(track===id?'selected':'')} onClick={()=>setTrack(id)} key={id} aria-pressed={track===id} aria-label={TRACKS[id].full+', '+TRACKS[id].difficulty}>
            <TrackArt id={id}/><span className="track-shade"/><span className="track-content"><span className="track-number">CIRCUITO 0{i+1}</span><strong>{TRACKS[id].name}</strong><span className={'difficulty difficulty-'+id}><i/><i/><i/>{TRACKS[id].difficulty}</span></span>
            <i className="track-check">{track===id&&<Check size={12} strokeWidth={3.5}/>}</i>
          </button>)}</div>
          <div className="race-options" style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:10,margin:'18px 0'}}>
            <label style={{display:'grid',gap:5,fontSize:12,color:'#bdc1c8'}}>Cilindrada<select aria-label="Cilindrada" value={raceOptions.engineClass} onChange={e=>setRaceOptions(o=>({...o,engineClass:Number(e.target.value) as EngineClass}))}><option value={50}>50 cc</option><option value={100}>100 cc</option><option value={150}>150 cc</option></select></label>
            <label style={{display:'grid',gap:5,fontSize:12,color:'#bdc1c8'}}>Bots<select aria-label="Quantidade de bots" value={raceOptions.botCount} onChange={e=>setRaceOptions(o=>({...o,botCount:Number(e.target.value) as BotCount}))}><option value={3}>3 bots</option><option value={5}>5 bots</option><option value={7}>7 bots</option></select></label>
            <label style={{display:'grid',gap:5,fontSize:12,color:'#bdc1c8'}}>Tamanho do mapa<select aria-label="Tamanho do mapa" value={raceOptions.trackScale} onChange={e=>setRaceOptions(o=>({...o,trackScale:Number(e.target.value) as TrackScale}))}><option value={100}>Normal</option><option value={150}>Grande · 150%</option><option value={200}>Enorme · 200%</option></select></label>
            <label style={{display:'grid',gap:5,fontSize:12,color:'#bdc1c8'}}>Voltas<select aria-label="Quantidade de voltas" value={raceOptions.laps} onChange={e=>setRaceOptions(o=>({...o,laps:Number(e.target.value) as LapCount}))}><option value={3}>3 voltas</option><option value={5}>5 voltas</option><option value={7}>7 voltas</option></select></label>
            <label style={{display:'grid',gridColumn:'1 / -1',gap:5,fontSize:12,color:'#bdc1c8'}}>Dificuldade dos rivais<select aria-label="Dificuldade dos rivais" value={raceOptions.difficulty} onChange={e=>setRaceOptions(o=>({...o,difficulty:e.target.value as RaceDifficulty}))}><option value="easy">Fácil</option><option value="normal">Normal</option><option value="hard">Difícil</option></select></label>
          </div>
          <button className="launch" onClick={start}><Flag size={19} fill="currentColor"/><span>Iniciar corrida</span><ArrowRight size={22}/></button>
        </aside></div>
        <section className="telemetry"><div className="performance"><div className="section-heading"><div><Gauge/><h2>Desempenho</h2></div></div>
          <div className="stats">{driver.stats.map((v,i)=><div className="stat" key={i}><div><span>{statNames[i]}</span><b>{v}<small>/10</small></b></div><div className="stat-bar">{Array.from({length:10},(_,j)=><i key={j} className={j<v?'filled':''}/>)}</div></div>)}</div>
        </div><div className="passive"><div className="passive-icon"><Zap size={19}/></div><div><small>HABILIDADE PASSIVA</small><h3>{driver.passive}</h3><p>{driver.description}</p></div></div></section>
        <footer className="garage-footer"><span><Keyboard size={15}/> <kbd>W A S D</kbd> Direção <i/> <kbd>Shift</kbd> Nitro <i/> <kbd>Espaço</kbd> Drift</span><div className="footer-links">{!desktop && <a href="https://github.com/Prltavares/gridrush/releases/latest/download/Gridrush-Setup-x64.exe"><Download size={14}/> Baixar para Windows</a>}<button onClick={()=>setDialog('controls')}>Ver controles <ArrowUpRight size={13}/></button></div></footer>
      </main></div>:game==='racing'?<main className="race-screen"><div ref={host} className="race-canvas"/>
        <RaceHUD hud={hud} track={track} trackScale={raceOptions.trackScale} player={character} onPause={()=>setDialog('pause')} onCamera={()=>engine.current?.cycleCamera()} onAction={(k,v)=>engine.current?.setAction(k,v)}/>
        {loading&&<div className="loading-screen"><LoaderCircle className="spin"/> Preparando circuito…</div>}
      </main>:<PodiumModal results={results} player={character} onRestart={start} onGarage={garage}/>}
    {dialog&&<GameDialog type={dialog} settings={settings} error={error} onClose={()=>setDialog(null)} onSetting={setSettings} onGarage={garage} onRestart={start}/>}
  </>
}
