'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCharacter, disposeModel } from '../engine/CharacterBuilder';
import type { CharacterId } from '../types/game';

const names: Record<CharacterId, string> = { sonic:'Sonic', knuckles:'Knuckles', steve:'Steve', kick:'Kick Buttowski', luma:'Luma', brasa:'Brasa', pixel:'Pixel', volt:'Volt' };

function AnimalPortrait({knuckles}:{knuckles:boolean}) {
  const color=knuckles ? '#df3947' : '#3076f2', shadow=knuckles ? '#891e38' : '#173b99';
  return <g strokeLinejoin="round">
    {knuckles
      ? <><path d="M36 72Q12 63 20 32Q24 6 58 4Q86 0 99 21Q104 30 99 46L89 59Q74 73 43 76Z" fill={color}/><path d="M45 17Q20 19 12 42Q9 53 4 67Q16 67 31 55Q19 70 16 83Q31 82 45 64Q41 80 43 88Q60 79 65 60Z" fill={shadow}/><path d="M54 10Q35 6 22 19Q11 32 7 55Q18 49 27 33Q17 50 14 71Q29 62 38 42Q31 62 31 79Q48 67 53 45Z" fill={color}/><path d="M29 24Q40 11 60 12" fill="none" stroke="#ff6263" strokeWidth="4"/></>
      : <><path d="M28 74Q25 70 24 60L8 65L18 47L0 51Q10 35 24 28L7 27Q18 11 45 10Q64 0 82 11L92 29L87 54L51 73L36 78L39 69Z" fill={shadow}/><path d="M8 44Q22 27 41 22L21 23Q29 11 48 7L48 0L61 7Q76 6 84 17L93 26L88 46L63 58L38 64L44 50L19 57L27 43Z" fill={color}/><path d="M45 14L46 1Q46 -2 49 0L60 10Z" fill={shadow}/><path d="M66 17L71 1Q72 -1 74 1L85 22Z" fill={color}/><path d="M72 15L74 6L80 17Z" fill="#ffcd9a"/><path d="M25 25Q35 12 54 11" fill="none" stroke="#5995ff" strokeWidth="3"/></>}
    <path d="M61 65Q51 75 49 84L25 90Q25 77 35 69Q42 63 49 62Z" fill={shadow}/>
    <path d="M62 20Q70 19 80 28Q85 23 89 27Q96 35 91 48L76 56L52 51Q51 44 55 32Z" fill="#fffbe9"/>
    <path d="M49 27Q64 13 81 30L80 34Q66 28 58 30L52 36Z" fill={color}/>
    <path d="M66 32Q71 31 74 37Q77 45 72 48Q68 50 65 43Q63 37 66 32Z" fill={knuckles?'#703a9a':'#148c62'}/><path d="M68 36Q71 34 72 40Q73 45 71 45Q68 44 68 36Z" fill="#172230"/>
    <path d="M86 32Q89 31 90 38Q91 42 87 45Q83 45 84 39Z" fill={knuckles?'#703a9a':'#148c62'}/><path d="M87 34L89 36L88 41L86 42Z" fill="#172230"/>
    <path d="M42 42Q49 35 58 42Q66 47 75 45Q83 40 94 40Q104 42 102 48Q98 59 87 65Q72 74 60 72Q47 69 43 60Q39 53 42 42Z" fill="#f3bb87"/>
    <path d="M63 62Q75 66 90 57Q81 70 69 68Z" fill="#b0704e"/>
    <path d="M66 62Q79 65 91 56Q83 64 75 65Z" fill="#fff8e0"/>
    <path d="M87 39Q89 34 100 35Q107 35 106 39Q104 46 94 48Q89 48 87 44Z" fill="#192331"/>
    <path d="M94 37L101 37" fill="none" stroke="#526273" strokeWidth="2" strokeLinecap="round"/>
    <path d="M45 63Q58 75 67 72L63 80L44 85Q46 75 45 63Z" fill={color}/>
  </g>;
}

function PortraitArt({character}:{character:CharacterId}) {
  if(character==='knuckles'||character==='sonic')return <AnimalPortrait knuckles={character==='knuckles'}/>;
  if(character==='steve')return <g strokeLinejoin="round">
    <path fill="#087a83" d="M19 88V67L53 58L91 70V88Z"/><path fill="#14c3bf" d="M39 85V68L53 62L77 70L73 89Z"/>
    <path fill="#9a634c" d="M18 22L64 10L95 22V65L56 78L18 62Z"/><path fill="#c58965" d="M43 27L95 18V65L56 78L44 71Z"/>
    <path fill="#4c302b" d="M18 20L56 6L95 18L49 33L18 27Z"/><path fill="#5d3e34" d="M18 24L50 32V52L39 48V59L29 55V47L18 43Z"/><path fill="#46302d" d="M50 32L95 18V32L86 35V28L69 33V38L56 42V48L50 47Z"/>
    <path fill="#dfaa81" d="M53 44L62 41V47L54 50Z M82 38L92 35V42L82 45Z"/>
    <path fill="#f6efdc" d="M53 51L65 47V52L53 57Z M78 44L91 40V46L78 50Z"/><path fill="#625094" d="M60 49L66 47V52L60 55Z M78 44L84 42V48L78 50Z"/>
    <path fill="#a16a52" d="M67 54L78 50V56L67 60Z"/><path fill="#694437" d="M56 62L63 59V63L82 57V53L90 50V65L56 77Z"/>
    <path fill="#a77057" d="M65 66L79 61V65L65 70Z"/><path fill="#b77b60" d="M22 46L28 48V55L22 53Z"/>
  </g>;
  if(character==='luma')return <g strokeLinejoin="round"><circle cx="55" cy="43" r="37" fill="#69e6e2"/><path d="M24 43Q28 9 57 8Q85 12 88 43L80 67H31Z" fill="#d9fff4"/><path d="M29 43Q54 31 82 43L77 57H34Z" fill="#24435a"/><circle cx="55" cy="18" r="6" fill="#ffe47c"/><path d="M25 67Q55 52 85 67L96 88H14Z" fill="#28b7b7"/></g>;
  if(character==='brasa')return <g strokeLinejoin="round"><path d="M17 49Q8 23 31 13L38 2L50 15L62 3L69 18Q96 17 96 48L85 72H27Z" fill="#e45b36"/><path d="M29 45Q55 33 82 45L76 59H35Z" fill="#332c32"/><path d="M29 64L55 52L80 64L95 88H15Z" fill="#d54d34"/><path d="M39 28L48 35L39 39ZM65 35L74 28L73 39Z" fill="#ffbd58"/></g>;
  if(character==='pixel')return <g strokeLinejoin="round"><path d="M19 18H89V69H19Z" fill="#d9a77a"/><path d="M14 12H97V30H14Z" fill="#354c4d"/><path d="M29 39H44V52H29ZM65 39H80V52H65Z" fill="#d8eb84"/><path d="M42 59H68V66H42Z" fill="#354c4d"/><path d="M24 69H86L98 89H12Z" fill="#6fae48"/></g>;
  if(character==='volt')return <g strokeLinejoin="round"><path d="M20 43Q20 9 55 6Q90 9 90 43L83 67H27Z" fill="#66eee7"/><path d="M28 34Q54 25 82 35L77 53H33Z" fill="#282c4a"/><path d="M27 67L55 57L84 67L96 89H13Z" fill="#994ac0"/><path d="M30 19L22 5L43 14ZM80 19L88 5L67 14Z" fill="#e8bc9c"/></g>;
  return <g>
    <path d="M24 88Q25 66 47 62L71 62Q89 70 92 88Z" fill="#dddcd3"/><path d="M50 68L64 68L77 89H61Z" fill="#d42738"/>
    <path d="M21 43Q20 11 48 5Q76 -1 95 20Q105 34 101 54Q98 66 87 72L61 78L37 70Q24 62 21 43Z" fill="#a6afbc"/>
    <path d="M25 41Q24 12 53 6Q78 1 94 20Q103 31 100 48L88 64L71 71L46 66Q30 61 25 41Z" fill="#f7f6ea"/>
    <path d="M40 14Q52 6 62 6Q81 15 88 31L77 38Q66 19 50 15Z" fill="#ea3548"/>
    <path d="M37 43Q43 34 55 35Q76 37 98 25Q104 34 101 45Q94 56 70 58Q53 61 45 54Z" fill="#233340"/>
    <path d="M48 43Q60 40 75 40L64 48L49 50Z" fill="#4f6470"/><path d="M73 44L96 33L91 41L78 47Z" fill="#768890"/>
    <path d="M50 64Q63 62 73 60L98 49L93 62Q87 74 70 78L48 72Z" fill="#f6f2e5"/>
    <path d="M69 68L82 64L83 74L75 77Z" fill="#e63341"/><circle cx="38" cy="47" r="8" fill="#adb3b8"/><circle cx="38" cy="47" r="4" fill="#e93844"/>
  </g>;
}

export function DriverPortrait({character}:{character:CharacterId}) {
  return <svg aria-hidden="true" viewBox="0 0 110 86" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{display:'block',overflow:'visible'}}>
    <PortraitArt character={character}/>
  </svg>;
}

function FallbackKart({character}:{character:CharacterId}) {
  const main={sonic:'#2465fb',knuckles:'#ee3b4d',steve:'#80929e',kick:'#e9edf4',luma:'#28b7b7',brasa:'#e45b36',pixel:'#78b94b',volt:'#a85ad1'}[character];
  const dark={sonic:'#12348c',knuckles:'#891e32',steve:'#444c56',kick:'#707c8c',luma:'#173b4c',brasa:'#332c32',pixel:'#343f3b',volt:'#26253b'}[character];
  return <svg aria-hidden="true" viewBox="0 0 620 350" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
    <ellipse cx="313" cy="254" rx="218" ry="46" fill="#071020" stroke="#548e99" strokeWidth="1.4"/>
    <ellipse cx="314" cy="260" rx="189" ry="34" fill="#0d1c2e" stroke="#345463" strokeDasharray="17 8"/>
    <path fill="#192131" d="M335 144L441 123L478 131L478 142L362 167Z"/><path fill={main} d="M334 142L439 120L479 128L367 155Z"/>
    <path fill="#647488" d="M380 154L390 151L386 186L375 188Z M440 143L449 142L445 172L434 173Z"/>
    <g transform="translate(373 104) scale(-1.05 1.05) translate(-9 -22)"><PortraitArt character={character}/></g>
    <path fill="#10192b" d="M145 206L211 178L281 159L327 162L362 153L427 161L459 188L448 210L231 259L159 239Z"/>
    <path fill={main} d="M145 204L218 176L276 157L301 162L317 179L346 174L365 154L431 159L452 183L424 203L236 244L158 232Z"/>
    <path fill={dark} d="M156 221L228 234L437 184L451 187L436 206L234 253L156 236Z"/>
    <path fill="#f4f3e3" d="M169 201L216 184L246 177L218 193L191 207Z M187 209L245 183L262 177L227 200L202 212Z"/>
    <path fill="#5deffa" d="M148 212L187 219L178 225L149 220Z"/><path fill="#0c1220" d="M157 233L224 246L235 255L154 241Z"/>
    {[{x:235,y:229,r:31},{x:421,y:185,r:30}].map(({x,y,r})=><g key={x} transform={`translate(${x} ${y}) rotate(10)`}>
      <ellipse cx="-5" cy="-1" rx={r*0.73} ry={r} fill="#0a101d"/><ellipse cx="1" cy="0" rx={r*0.7} ry={r} fill="#242e3e"/>
      <ellipse cx="4" cy="0" rx={r*0.46} ry={r*0.70} fill="#8094a5"/><ellipse cx="4" cy="0" rx={r*0.33} ry={r*0.52} fill="#293645"/>
      <path d="M4 -15V15M-4 -8L12 8M-4 9L12 -9" stroke="#a5b7c6" strokeWidth="3"/><ellipse cx="4" cy="0" rx="3.5" ry="5" fill="#ffc856"/>
    </g>)}
  </svg>;
}

function stage(scene:THREE.Scene) {
  const plat=new THREE.Group();
  scene.add(plat);
  const cylinder=(radius:number,height:number,y:number,color:string)=>{
    const m=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,96),new THREE.MeshStandardMaterial({color,roughness:0.63,metalness:0.3}));
    m.position.y=y; m.receiveShadow=true; plat.add(m); return m;
  };
  cylinder(2.06,0.07,-0.13,'#1c2937');
  const upper=cylinder(2.12,0.095,-0.061,'#263341');
  const c=document.createElement('canvas'); c.width=c.height=256;
  const ctx=c.getContext('2d')!;
  ctx.fillStyle='#465361'; ctx.fillRect(0,0,256,256);
  for(let j=0;j<8;j++)for(let i=0;i<8;i++)if((i+j)%2===0){ctx.fillStyle='#434f5d';ctx.fillRect(i*32,j*32,32,32);}
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
  upper.material.map=texture;
  function arc(radius:number,y:number,start:number,end:number,color:number,opacity:number) {
    const ptsCount=Math.ceil((end-start)*21);
    const data=Array.from({length:ptsCount+1},(_,i)=>{
      const a=start+(end-start)*i/ptsCount;return new THREE.Vector3(Math.sin(a)*radius,y,Math.cos(a)*radius);
    });
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(data),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
    plat.add(line);
  }
  arc(2.117,-0.039,0,Math.PI*2,0x84dcdf,0.6);
  arc(2.015,-0.011,0,Math.PI*2,0x829aa9,0.46);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    arc(2.118,-0.064,a,a+0.28,0x60eee3,0.9);
  }
  for(let i=0;i<4;i++) arc(1.83,-0.009,i*Math.PI/2+0.12,i*Math.PI/2+1.26,0xacd3d7,0.32);
  const glow=document.createElement('canvas');glow.width=glow.height=128;
  const gc=glow.getContext('2d')!,gradient=gc.createRadialGradient(64,64,9,64,64,63);
  gradient.addColorStop(0,'rgba(1,4,12,.86)');gradient.addColorStop(0.46,'rgba(0,2,8,.69)');gradient.addColorStop(1,'rgba(0,0,0,0)');
  gc.fillStyle=gradient;gc.fillRect(0,0,128,128);
  const shadowTexture=new THREE.CanvasTexture(glow);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(2.69,3.72),new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=-0.004;plat.add(contact);
  const dots=new Float32Array(42*3);
  for(let i=0;i<42;i++){
    const angle=i*2.39996,radius=2.2+0.9*(Math.sin(i*7.81)*0.5+0.5);
    dots[i*3]=Math.cos(angle)*radius;dots[i*3+1]=0.05+(Math.sin(i*3.17+1)*0.5+0.5)*2.56;dots[i*3+2]=Math.sin(angle)*radius;
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(dots,3));
  const dust=new THREE.Points(geo,new THREE.PointsMaterial({color:'#89b2cd',size:0.013,transparent:true,opacity:0.39,depthWrite:false}));
  scene.add(dust);
  return { dust,dispose:()=>{texture.dispose();shadowTexture.dispose();} };
}

export default function CharacterSelect3D({character}:{character:CharacterId}) {
  const host=useRef<HTMLDivElement>(null);
  const change=useRef<((id:CharacterId)=>void)|null>(null);
  useEffect(()=>{
    const parent=host.current;
    if(!parent)return;
    let renderer:THREE.WebGLRenderer;
    try { renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'}); }
    catch { return; }
    renderer.setClearColor(0,0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.96;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    const canvas=renderer.domElement;
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab;';
    parent.appendChild(canvas);
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(28,1,0.1,40);
    const room=new RoomEnvironment();
    const generator=new THREE.PMREMGenerator(renderer);
    const environment=generator.fromScene(room,0.035,0.1,60,{size:64});
    scene.environment=environment.texture;scene.environmentIntensity=0.62;
    room.dispose();generator.dispose();
    const hemi=new THREE.HemisphereLight('#e6f1ff','#555d78',1.22);scene.add(hemi);
    const key=new THREE.DirectionalLight('#fff3e5',2.85);key.position.set(-2.5,6,4);key.castShadow=true;
    key.shadow.mapSize.set(512,512);key.shadow.camera.left=-3;key.shadow.camera.right=3;key.shadow.camera.bottom=-3;key.shadow.camera.top=3;key.shadow.normalBias=0.024;key.shadow.bias=-0.0005;scene.add(key);
    const rim=new THREE.DirectionalLight('#4784ff',2.25);rim.position.set(-4,2,-3);scene.add(rim);
    const fill=new THREE.DirectionalLight('#c2f8ff',0.85);fill.position.set(4,3,-0.25);scene.add(fill);
    const platform=stage(scene);
    const mount=new THREE.Group();scene.add(mount);
    const fallback=parent.firstElementChild as SVGElement | null;
    let model:ReturnType<typeof buildCharacter>|undefined;
    let angle=0,targetAngle=0,hold=0,pointer:number|null=null,lastX=0;
    change.current=(id)=>{
      if(model){ mount.remove(model.root);disposeModel(model.root); }
      model=buildCharacter(id);mount.add(model.root);angle=-0.1;targetAngle=0;hold=5;
    };
    const resize=()=>{
      const w=parent.clientWidth,h=parent.clientHeight;
      if(!w||!h)return;
      const ratio=w/h;
      const dist=Math.max(3.12,4.08/ratio)/(2*Math.tan(28*Math.PI/360));
      const aim=new THREE.Vector3(0,0.86,0);
      const dir=new THREE.Vector3(0.68,0.34,0.64).normalize();
      camera.position.copy(aim).addScaledVector(dir,dist);
      camera.aspect=ratio;camera.lookAt(aim);
      camera.setViewOffset(w,h,-w*(ratio>1.6?0.07:0.035),-h*0.028,w,h);
      camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
    };
    const observer=new ResizeObserver(resize);observer.observe(parent);resize();
    const down=(event:PointerEvent)=>{if(pointer!==null||event.button!==0)return;pointer=event.pointerId;lastX=event.clientX;canvas.setPointerCapture(pointer);canvas.style.cursor='grabbing';};
    const move=(event:PointerEvent)=>{if(event.pointerId!==pointer)return;targetAngle+=(event.clientX-lastX)*0.012;lastX=event.clientX;hold=7;};
    const up=(event:PointerEvent)=>{if(event.pointerId!==pointer)return;pointer=null;canvas.style.cursor='grab';};
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
    let frame=0,last=0,active=true;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const visibility=new IntersectionObserver(entries=>{active=entries[0]?.isIntersecting??true;});visibility.observe(parent);
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw);
      if(!active||document.hidden||now-last<32)return;
      const dt=Math.min((now-last)/1000,0.05);last=now;
      hold=Math.max(0,hold-dt);
      if(pointer===null && !hold && !reduced.matches)targetAngle+=dt*0.074;
      angle+= (targetAngle-angle)*(1-Math.exp(-9*dt));mount.rotation.y=angle;
      if(!reduced.matches)platform.dust.rotation.y+=dt*0.032;
      model?.update(dt,0,0,0,false);
      renderer.render(scene,camera);
      if(model&&fallback)fallback.style.visibility='hidden';
    };
    frame=requestAnimationFrame(draw);
    return ()=>{
      change.current=null;cancelAnimationFrame(frame);observer.disconnect();visibility.disconnect();
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);
      if(fallback)fallback.style.visibility='visible';
      scene.environment=null;platform.dispose();disposeModel(scene);environment.dispose();key.shadow.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();
    };
  },[]);
  useEffect(()=>{ change.current?.(character); },[character]);
  return <div ref={host} aria-label={'Visualização 3D de '+names[character]} style={{position:'relative',width:'100%',height:'100%',isolation:'isolate'}}>
    <FallbackKart character={character}/>
  </div>;
}
