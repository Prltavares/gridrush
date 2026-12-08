'use client'
import { useEffect, useId, useRef } from 'react'
import { Flag, Gamepad2, Gauge, Pause, SlidersHorizontal, X } from 'lucide-react'
import type { Settings } from '@/types/game'

export type DialogType = 'controls' | 'settings' | 'pause' | 'garageError'
export const controls = [
  ['W / ↑', 'Acelerar'], ['S / ↓', 'Frear'], ['A D / ← →', 'Virar'],
  ['Espaço', 'Drift'], ['Shift', 'Nitro'], ['F / Enter', 'Usar item'],
  ['C', 'Trocar câmera'], ['Esc', 'Pausar']
]
interface Props {
  type: DialogType; settings: Settings; error: string
  onClose: () => void; onSetting: (s: Settings) => void; onGarage: () => void; onRestart: () => void
}
export default function GameDialog({type,settings,error,onClose,onSetting,onGarage,onRestart}:Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => { node?.close() }
  }, [])
  const title = { controls: 'Controles', settings: 'Configurações', pause: 'Corrida pausada', garageError: 'Acesso à pista' }[type]
  const Icon = { controls: Gamepad2, settings: SlidersHorizontal, pause: Pause, garageError: Flag }[type]
  const toggles = [{ key: 'music', label: 'Música arcade' }, { key: 'rubberBand', label: 'Rivais adaptativos' }, { key: 'muted', label: 'Silenciar áudio' }] as const
  return <dialog ref={dialog} className="modal" aria-labelledby={label} onCancel={e => {e.preventDefault(); onClose()}} onClick={e=>{if(e.target===dialog.current){const b=dialog.current.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)onClose()}}}>
    <div className="modal-heading"><div><Icon size={20}/><h2 id={label}>{title}</h2></div><button className="icon-button" aria-label="Fechar" onClick={onClose}><X size={18}/></button></div>
    {type==='controls' && <><div className="control-grid">{controls.map(([key,text])=><div key={text}><span>{text}</span><kbd>{key}</kbd></div>)}</div><p className="modal-note">Segure o drift durante a curva e solte para ativar o mini-turbo. No celular, use os controles na tela.</p></>}
    {type==='settings' && <div className="settings-body"><fieldset><legend>Qualidade gráfica</legend><div className="segments">{(['low','medium','high'] as const).map((value,i)=><button key={value} aria-pressed={value===settings.quality} onClick={()=>onSetting({...settings,quality:value})}>{['Baixa','Média','Alta'][i]}</button>)}</div></fieldset><label className="volume-label">Volume <span>{Math.round(settings.volume*100)}%</span><input type="range" min="0" max="100" value={Math.round(settings.volume*100)} onChange={e=>onSetting({...settings,volume:Number(e.target.value)/100})}/></label>
      {toggles.map(({key,label})=><button key={key} className="switch-row" onClick={()=>onSetting({...settings,[key]:!settings[key]})} role="switch" aria-checked={settings[key]}><span>{label}</span><i className={settings[key]?'on':''}/></button>)}</div>}
    {type==='pause' && <div className="pause-actions"><button className="launch" onClick={onClose}><Flag/>Continuar corrida</button><button className="secondary" onClick={onRestart}><Gauge size={16}/> Reiniciar corrida</button><button className="secondary" onClick={onGarage}>Voltar à garagem</button></div>}
    {type==='garageError' && <p className="modal-note">{error}</p>}
  </dialog>
}
