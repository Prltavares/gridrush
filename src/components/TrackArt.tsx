import { useId } from 'react'
import type { TrackId } from '@/types/game'

function Palm({x, y, scale = 1}: { x: number, y: number, scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-3 2 -1 -13 7 -35 12 -48 14 -47 10 -31 6 -11 5 2Z" fill="#6a4829"/>
    <path d="M13 -47Q-7 -64 -27 -45L-14 -49 -17 -44 -5 -47 -8 -42 5 -46 13 -44Q-12 -47 -17 -26L-9 -35 -9 -31 -2 -37 -2 -33 10 -43Q4 -30 6 -21L12 -34 15 -43Q29 -39 35 -28L33 -37 40 -32Q34 -45 18 -47Q38 -50 48 -42L42 -48 48 -47Q36 -56 17 -50Q29 -65 38 -64Q27 -72 12 -51Q4 -68 -7 -69Q3 -61 8 -51Z" fill="#1d693b"/>
    <path d="M12 -47Q22 -61 34 -63Q24 -65 13 -52Q5 -63 -6 -66Q4 -60 12 -47M14 -47Q33 -53 45 -44Q35 -54 16 -50M8 -48Q-6 -57 -23 -46Q-7 -52 8 -46" fill="#7dbd57"/>
  </g>
}
export function TrackArt({ id }: { id: TrackId }) {
  const uid = useId().replace(/:/g, '')
  const url = (n:string) => 'url(#' + uid + n + ')'
  return <svg viewBox="0 0 420 128" preserveAspectRatio="xMidYMid slice" className="track-art" aria-hidden="true">
    <defs>
      <linearGradient id={uid+'sky'} x2="0.2" y2="1">
        {(id === 'valley' ? ['#438eb3','#9ed8d3','#efdf9d'] : id === 'metro' ? ['#231540','#694085','#ef7495'] : ['#562a37','#b35745','#f5a65d']).map((c,i)=><stop key={c} offset={i/2} stopColor={c}/>)}
      </linearGradient>
      <pattern id={uid+'earth'} width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#a56b38"/><path d="M0 0h7v7H0zM7 7h7v7H7z" fill="#885631"/></pattern>
      <pattern id={uid+'light'} width="7" height="8" patternUnits="userSpaceOnUse"><path d="M1 2h3" stroke="#b386d6" strokeWidth="1.4"/><path d="M1 6h2" stroke="#4aa6b2"/></pattern>
      <linearGradient id={uid+'lava'} x2="1" y2=".9"><stop stopColor="#ffdd83"/><stop offset=".44" stopColor="#ff922c"/><stop offset="1" stopColor="#f35327"/></linearGradient>
    </defs>
    <rect width="420" height="128" fill={url('sky')}/>
    {id === 'valley' && <>
      <g fill="#eef4de" opacity=".82"><path d="M106 33h27l8 -4h18l-7 -5h-11l-6 -4h-9l-6 6h-9zM294 22h45l-8 -4h-7l-7 -6h-9l-7 5zM363 40h38l-8 -5h-9l-4 -3h-9z"/></g>
      <path d="M0 79 44 53 78 65 110 39 143 61 163 44 185 56 217 31 243 47 266 31 289 58 317 47 344 63 384 42 420 50V117H0Z" fill="#67a99a"/>
      <path d="m207 68 26 -22 13 3 20 -18 23 27 15 4 -9 16zM78 72l32 -33 33 22 -15 -3 -11 -9 -19 27z" fill="#508e7f"/>
      <path d="M0 84Q64 42 120 68T217 71Q267 50 323 77T420 62V128H0" fill="#699b51"/>
      <path d="M0 95 48 78 81 80 108 69 143 71 165 81 208 80 232 67 258 66 285 75 319 74 345 67 376 72 420 58V128H0" fill="#3b9852"/>
      <path d="M0 95 103 92 148 87 205 92 236 89 265 95 313 94 350 81 380 79 420 67V128H0" fill="#68c3c1"/>
      <path d="m223 99 56 -1 -31 3 -37 1zm83 -6 33 -1 -16 3h-21z" fill="#b6e2d3"/>
      <path d="M0 80 53 71 93 72 120 69 150 74 175 73 175 84 141 87 116 88 76 100 0 112zM299 90l23 -9h36l25 -9 37 -4v60H282z" fill={url('earth')}/>
      <path d="M0 78 52 68 93 69 120 66 150 71 176 69v7l-26 2 -30 -5 -27 4 -40 -1 -53 13zM297 91l25 -13 36 -1 26 -9 36 -4v8l-35 4 -25 9 -36 0 -27 12z" fill="#93c955"/>
      <path d="M0 119Q73 98 135 100T214 107Q252 106 273 91Q265 109 237 119L198 128H0Z" fill="#66993f"/>
      <path d="M0 128h188q57 -19 77 -37 -31 18 -81 21T81 109z" fill="#747f66"/><path d="M79 128q27 -10 68 -11m30 -1 28 -4m16 -3 17 -5" fill="none" stroke="#d9d2a3" strokeWidth="1.5"/>
      <Palm x={358} y={82} scale={1.18}/><Palm x={328} y={88} scale={.67}/><Palm x={136} y={70} scale={.55}/>
      <path d="M326 128q28 -32 62 -30l32 -26v56Z" fill="#437e3d"/><path d="m357 128 9 -17 1 9 11 -19 -3 18 11 -7 -8 17" fill="#7cac4a"/>
    </>}
    {id === 'metro' && <>
      {Array.from({length:32},(_,i)=><circle key={i} cx={(i*53+19)%420} cy={(i*31)%62} r={i%4===0?1:.55} fill="#ebd8ff"/>)}
      <circle cx="307" cy="58" r="31" fill="#ffb28b"/><path d="M275 59h64m-63 5h64m-62 5h60m-59 5h58m-55 5h50" stroke="#a45585" strokeWidth="2.5"/>
      <path d="m155 91 40 -23 24 12 39 -20 32 20 26 -12 54 18 50 -22v45H155z" fill="#78538e"/>
      {Array.from({length:33},(_,i)=>{const x=i*14-9;const h=13+((i*37)%45);return <g key={x}><path d={`M${x} 103v-${h}l5 -4 8 2v${h+2}z`} fill="#45345e"/><rect x={x+2} y={105-h} width="8" height={h-5} fill={url('light')}/></g>})}
      {[[162,44,22],[193,57,23],[226,28,17],[268,61,24],[330,38,26],[368,23,22],[406,48,20]].map(([x,y,w],i)=><g key={x}><path d={`M${x} 104V${y}l${w/2} -5 ${w/2} 5v${104-y}z`} fill="#292441"/><path d={`M${x+2} ${y+4}v${95-y}M${x+3} ${y}l${w/2-2} -1`} fill="none" stroke={i%2?'#db6daf':'#72b9da'}/><rect x={x+6} y={y+4} width={w-8} height={99-y} fill={url('light')}/><path d={`M${x+w/2} ${y-4}v-9`} stroke="#27253e"/></g>)}
      <path d="M0 95q101 -12 198 1t222 -6v38H0" fill="#252039"/><path d="M0 120q134 -28 211 -19 77 4 125 -10 -24 14 -106 19l-65 18H0z" fill="#493757"/>
      <g fill="none"><path d="M0 120q134 -28 211 -19 77 4 125 -10" stroke="#ff70c5" strokeWidth="2"/><path d="m165 128 65 -18q82 -5 106 -19" stroke="#58d2de" strokeWidth="2"/><path d="M255 128h165m-142 -11h142m-91 -10h91m-53 -7h53m-87 28 28 -30m26 30 -10 -31m31 31 -19 -31" stroke="#96519e" opacity=".6"/></g>
    </>}
    {id === 'caldera' && <>
      <circle cx="334" cy="38" r="20" fill="#ffb474" opacity=".8"/>
      <path d="M0 84 47 59 69 68 103 34 115 36 144 62 169 57 202 72 224 58 243 64 263 37 280 47 312 71 335 61 367 76 408 57 420 65V128H0" fill="#a56052"/>
      <path d="M138 92 208 64 235 37 256 20 278 20 301 48 327 70 347 78 369 94z" fill="#674044"/>
      <path d="m256 20 10 1 9 -1 26 28 27 23 -19 -10 -22 -9 -14 -17 -10 -3 -20 10 -28 26 -27 10z" fill="#945548"/>
      <path d="m257 21 15 1 8 14 -3 -2 8 15 -15 -15 -4 -8 -9 5 -14 16 6 -13 -12 8z" fill="#ff9951"/>
      <path d="M264 17q-12 -4 -4 -9 -5 -6 3 -8h45q3 7 -16 7 -3 4 -18 4l-6 6z" fill="#685053" opacity=".72"/>
      <path d="M0 91 36 72 72 76 112 56 127 62 138 83 174 76 210 85 257 70 281 78 301 73 335 86 366 68 388 72 420 57v71H0" fill="#694343"/>
      <path d="m0 110 71 -23 36 6 41 -10 43 9 48 -8 33 7 36 -3 41 6 32 -13 39 1v46H0" fill="#47343b"/>
      <path d="M106 128q56 -13 135 -24t36 -20q40 7 10 15l-38 10q-9 5 12 6l48 3 51 10h-61l-40 -5 -44 -2 -26 7z" fill={url('lava')}/>
      <path d="m323 128 -66 -9 -29 -2 10 -5 37 -9 -27 10 -4 3 16 2z" fill="#ffe09b"/>
      <path d="m355 128 13 -17 11 -1 2 -27 9 -6 15 2 4 24 11 -6v31zM168 97l5 -23 10 -3 9 5 4 17z" fill="#392e37"/>
      <path d="m381 84 9 -7 15 2 -10 6zM173 74l10 -3 9 5 -10 1z" fill="#95604a"/>
      {Array.from({length:15},(_,i)=><path key={i} d={`m${(i*43+79)%420} ${(i*29+7)%112} 1.5 -2.5`} stroke="#ffa567" opacity=".8"/>)}
    </>}
  </svg>
}
