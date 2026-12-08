import * as THREE from 'three';
import type { TrackId } from '../types/game';
import { getTexture, seededRandom, type TextureName } from './ProceduralTextures';
import type { Course } from './trackData';

type Quality = 'low' | 'medium' | 'high';
type Frame = ReturnType<Course['frame']>;
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function onRoad(f: Frame, lane: number, rise = 0) { return f.point.clone().addScaledVector(f.right, lane).addScaledVector(UP, rise); }
function yaw(f: Frame) { return Math.atan2(f.forward.x, f.forward.z); }

/** The sky uses direction in world space, so the sun stays fixed as the camera follows a racer. */
function sky(id: TrackId) {
  const colors = id === 'valley' ? ['#bdeacf', '#64c8ea', '#529ed7', '#fff4b4']
    : id === 'metro' ? ['#68396d', '#241340', '#09091d', '#ffae78'] : ['#e47643', '#873b39', '#350f25', '#ffda88'];
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { horizon: { value: new THREE.Color(colors[0]) }, mid: { value: new THREE.Color(colors[1]) }, zenith: { value: new THREE.Color(colors[2]) }, sunlight: { value: new THREE.Color(colors[3]) }, night: { value: id === 'metro' ? 1 : 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }',
    fragmentShader: `uniform vec3 horizon,mid,zenith,sunlight; uniform float night; varying vec3 vDir;
      float hash(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec3 d=normalize(vDir); float y=max(0.,d.y); vec3 c=mix(horizon,mid,smoothstep(0.,.27,y)); c=mix(c,zenith,smoothstep(.14,.86,y));
        vec3 sd=normalize(vec3(.32,night>.5?.255:.38,1.)); float s=length(d-sd); float r=night>.5?.151:.059;
        c+=sunlight*.19*exp(-6.*s); float disc=1.-smoothstep(r-.002,r+.002,s);
        if(night>.5){float line=fract((d.y-sd.y+r)*55.); float stripes=smoothstep(.13,.23,line); disc*=mix(stripes,1.,smoothstep(sd.y-.055,sd.y+.06,d.y));
          vec2 uv=vec2(atan(d.z,d.x),asin(d.y))*125.; float a=hash(floor(uv)); float star=(1.-smoothstep(.02,.13,length(fract(uv)-.5)))*step(.969,a)*smoothstep(.03,.23,y); c+=vec3(star*.75); }
        c=mix(c,mix(sunlight,vec3(1.,.12,.36),night*clamp((sd.y-d.y+r)/(2.*r),0.,1.)),disc); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

class Ribbon {
  private positions: number[] = [];
  private coords: number[] = [];
  private indices: number[] = [];
  add(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, across: number, v0: number, v1: number) {
    const i = this.positions.length / 3;
    for (const v of [a, b, c, d]) this.positions.push(v.x, v.y, v.z);
    this.coords.push(0, v0, 0, v1, across, v1, across, v0);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.coords, 2));
    g.setIndex(this.indices); g.computeVertexNormals(); return g;
  }
}

export function buildTrack(scene: THREE.Scene, id: TrackId, course: Course, quality: Quality) {
  const day = id === 'valley', city = id === 'metro', fire = id === 'caldera';
  const rng = seededRandom(day ? 7331 : city ? 9157 : 5166);
  const root = new THREE.Group(); root.name = `Circuito ${id}`; scene.add(root);
  const oldFog = scene.fog, oldBackground = scene.background;
  const skyColor = day ? '#a9dbcc' : city ? '#211235' : '#854534';
  scene.fog = new THREE.FogExp2(skyColor, day ? 0.00245 : city ? 0.0035 : 0.0041);
  scene.background = new THREE.Color(skyColor);
  const geo = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), ownedMaps = new Set<THREE.Texture>();
  function holdG<T extends THREE.BufferGeometry>(g: T) { geo.add(g); return g; }
  function holdM<T extends THREE.Material>(m: T) { mats.add(m); return m; }
  const matte = (c: THREE.ColorRepresentation, props: THREE.MeshStandardMaterialParameters = {}) => holdM(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...props }));
  const light = (c: THREE.ColorRepresentation, props: THREE.MeshBasicMaterialParameters = {}) => holdM(new THREE.MeshBasicMaterial({ color: c, ...props }));
  function map(name: TextureName, x = 1, y = 1) {
    const tx = getTexture(name).clone(); tx.repeat.set(x, y); tx.needsUpdate = true; ownedMaps.add(tx); return tx;
  }
  const cube = holdG(new THREE.BoxGeometry(1, 1, 1));
  const cylinder = holdG(new THREE.CylinderGeometry(1, 1, 1, 9));
  const plane = holdG(new THREE.PlaneGeometry(1, 1));
  const rock = holdG(new THREE.IcosahedronGeometry(1, 0));
  const blob = holdG(new THREE.IcosahedronGeometry(1, 1));
  const cone = holdG(new THREE.ConeGeometry(1, 1, 9));
  const skyDome = new THREE.Mesh(holdG(new THREE.SphereGeometry(100, 36, 20)), holdM(sky(id)));
  skyDome.frustumCulled = false; skyDome.renderOrder = -100; root.add(skyDome);
  const batches = new Map<string, { g: THREE.BufferGeometry; m: THREE.Material; shadow: boolean; matrices: THREE.Matrix4[]; colors: THREE.Color[] }>();
  const transform = new THREE.Object3D();
  function batch(g: THREE.BufferGeometry, m: THREE.Material, pos: THREE.Vector3, size: THREE.Vector3, rotation: number | THREE.Quaternion = 0, tint = '#ffffff', shadow = true) {
    const key = `${g.uuid}/${m.uuid}/${shadow}`;
    let b = batches.get(key);
    if (!b) { b = { g, m, shadow, matrices: [], colors: [] }; batches.set(key, b); }
    transform.position.copy(pos); transform.scale.copy(size);
    if (typeof rotation === 'number') transform.rotation.set(0, rotation, 0); else transform.quaternion.copy(rotation);
    transform.updateMatrix(); b.matrices.push(transform.matrix.clone()); b.colors.push(new THREE.Color(tint));
  }
  function post(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material, polygon = cylinder) {
    const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    batch(polygon, material, a.clone().lerp(b, 0.5), vec(radius, d.length(), radius), q);
  }
  const ribbonMap = new Map<THREE.Material, Ribbon>();
  function strip(m: THREE.Material, a: Frame, b: Frame, l0: number, l1: number, r0: number, r1: number, y0: number, y1: number, across: number, v0: number, v1: number) {
    let rb = ribbonMap.get(m); if (!rb) { rb = new Ribbon(); ribbonMap.set(m, rb); }
    rb.add(onRoad(a, l0, y0), onRoad(b, l1, y1), onRoad(b, r1, y1), onRoad(a, r0, y0), across, v0, v1);
  }
  const road = matte(day ? '#b0b6b5' : city ? '#4a4857' : '#60545b', { map: getTexture('asphalt'), roughnessMap: getTexture('roughness'), roughness: city ? 0.39 : 0.88, metalness: city ? 0.24 : 0, ...(fire ? { emissiveMap: getTexture('fissures'), emissive: '#f28952', emissiveIntensity: 0.95 } : {}) });
  const turf = matte(day ? '#d6e6a2' : city ? '#273040' : '#65504c', day ? { map: getTexture('grass') } : { map: getTexture('asphalt') });
  const wall = matte(day ? '#f4e1b1' : city ? '#46536b' : '#774d48', { map: day ? getTexture('dirt') : getTexture('asphalt'), side: THREE.DoubleSide });
  const curbA = city ? light('#45faff') : matte(day ? '#c94c39' : '#edac40');
  const curbB = city ? light('#fb4bbb') : matte(day ? '#fff1cf' : '#3a3540');
  const laneMark = city ? light('#8fcad4') : matte(day ? '#f1efe0' : '#d6b38e');
  const steel = matte(city ? '#41496b' : '#59615f', { metalness: 0.38, roughness: 0.59 });
  const rail = city ? light('#8b5ff7', { transparent: true, opacity: 0.38, depthWrite: false }) : matte(fire ? '#84694d' : '#cfdfd0');
  const wood = matte('#fff1c9', { map: getTexture('timber') });
  const finishTx = map('finish', 3.5, 0.35);
  const finish = matte('#fff6db', { map: finishTx });
  const trim = light(day ? '#d9ef69' : city ? '#67f5fc' : '#ffc85e');
  const railOpen = (t: number) => fire && (course.gaps.some(g => t > g.start - 8 / course.length && t < g.end + 11 / course.length) || (t > 0.32 && t < 0.355) || (t > 0.6 && t < 0.635));
  const bridge = (t: number) => day && t >= 0.351 && t <= 0.393;
  const segments = Math.ceil(course.length / 1.55);
  const boundaries = new Set(Array.from({ length: segments + 1 }, (_, i) => i / segments));
  for (const gap of course.gaps) { boundaries.add(gap.start); boundaries.add(gap.end); }
  boundaries.add(0.351); boundaries.add(0.393); boundaries.add(2.1 / course.length);
  const stations = Array.from(boundaries).sort((a, b) => a - b);
  for (let i = 0; i < stations.length - 1; i++) {
    const u = stations[i], v = stations[i + 1], t = (u + v) / 2;
    if (course.gaps.some(g => t > g.start && t < g.end)) continue;
    const a = course.frame(u), b = course.frame(v), d0 = u * course.length, d1 = v * course.length;
    const span0 = a.width, span1 = b.width;
    const timber = bridge(t);
    strip(timber ? wood : road, a, b, -span0, -span1, span0, span1, 0, 0, timber ? 1 : 3.3, d0 / 4.8, d1 / 4.8);
    if (t * course.length <= 2.1) strip(finish, a, b, -span0, -span1, span0, span1, 0.026, 0.026, 1, d0 / 2.1, d1 / 2.1);
    else if (Math.floor(t * course.length / 3.7) % 2 === 0 && !timber) strip(laneMark, a, b, -0.095, -0.095, 0.095, 0.095, 0.028, 0.028, 1, 0, 1);
    for (const s of [-1, 1]) {
      const stripes = city ? (s < 0 ? curbA : curbB) : Math.floor(t * course.length / 2.65) % 2 ? curbB : curbA;
      let l = Math.min(s, 0) * 0.64, r = Math.max(s, 0) * 0.64;
      strip(stripes, a, b, s * span0 + l, s * span1 + l, s * span0 + r, s * span1 + r, 0.035, 0.035, 1, 0, 1);
      l = s < 0 ? -3.72 : 0.64; r = s < 0 ? -0.64 : 3.72;
      strip(timber ? wood : turf, a, b, s * span0 + l, s * span1 + l, s * span0 + r, s * span1 + r, -0.025, -0.025, 1, d0 / 4, d1 / 4);
      let rb = ribbonMap.get(wall); if (!rb) { rb = new Ribbon(); ribbonMap.set(wall, rb); }
      const edge0 = onRoad(a, s * (span0 + 3.72), -0.05), edge1 = onRoad(b, s * (span1 + 3.72), -0.05);
      const foot0 = edge0.clone().addScaledVector(a.right, timber ? 0 : s * (day ? 3.4 : 0.85));
      const foot1 = edge1.clone().addScaledVector(b.right, timber ? 0 : s * (day ? 3.4 : 0.85));
      foot0.y = timber ? edge0.y - 0.5 : -3.8; foot1.y = timber ? edge1.y - 0.5 : -3.8;
      rb.add(edge0, edge1, foot1, foot0, timber ? 0.12 : 1, d0 / 8, d1 / 8);
    }
  }
  for (let d = 0; d < course.length; d += 5.6) {
    const u = d / course.length, v = (d + 5.55) / course.length;
    if (railOpen(u) || railOpen(v)) continue;
    const f = course.frame(u), n = course.frame(v);
    for (const s of [-1, 1]) {
      const a = onRoad(f, s * (f.width + 3.35)), b = onRoad(n, s * (n.width + 3.35));
      batch(cube, steel, a.clone().addScaledVector(UP, 0.47), vec(0.19, 1.12, 0.27), yaw(f));
      const p = a.clone().lerp(b, 0.5).addScaledVector(UP, 0.75), q = new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), b.clone().sub(a).normalize());
      batch(cube, rail, p, vec(0.15, city ? 0.72 : 0.26, a.distanceTo(b) + 0.04), q, '#ffffff', false);
      if (city) batch(cube, s < 0 ? curbA : curbB, p.clone().addScaledVector(UP, 0.36), vec(0.12, 0.064, a.distanceTo(b)), q, '#ffffff', false);
      else if (d % 22.4 < 5.7) batch(cube, trim, a.clone().addScaledVector(UP, 1.04), vec(0.32, 0.13, 0.33), yaw(f));
    }
  }
  const boost = light(city ? '#218eab' : '#087f97'), arrow = light('#8dffff');
  const rampBody = matte(fire ? '#876553' : '#536578', { side: THREE.DoubleSide });
  for (const r of course.ramps) {
    const a = course.frame(r.t - 7 / course.length), b = course.frame(r.t), half = fire ? Math.min(a.width, b.width) : 2.4, height = fire ? 1.6 : 1.2;
    strip(rampBody, a, b, r.lane - half, r.lane - half, r.lane + half, r.lane + half, 0.036, height, 1, 0, 1);
    const sides = ribbonMap.get(rampBody)!;
    for (const s of [-1, 1]) {
      sides.add(onRoad(a, r.lane + half * s), onRoad(b, r.lane + half * s, height), onRoad(b, r.lane + half * s), onRoad(a, r.lane + half * s, -0.04), 1, 0, 1);
      strip(trim, a, b, r.lane + half * s - 0.085, r.lane + half * s - 0.085, r.lane + half * s + 0.085, r.lane + half * s + 0.085, 0.058, height + 0.016, 1, 0, 1);
    }
  }
  const rampHeight = (t: number, lane: number) => {
    const ramp = course.ramps.find(r => (r.t - t) * course.length >= -0.02 && (r.t - t) * course.length <= 7 && Math.abs(r.lane - lane) <= (fire ? 7.5 : 2.4));
    return ramp ? (1 - Math.max(0, (ramp.t - t) * course.length) / 7) * (fire ? 1.6 : 1.2) + 0.06 : 0.05;
  };
  for (const p of course.pads) {
    const ramp = course.ramps.find(r => Math.abs(p.t - r.t) * course.length < 7);
    const frontT = ramp ? Math.min(ramp.t, p.t + 2.2 / course.length) : p.t + 2.6 / course.length;
    const backT = p.t - (ramp ? 1.65 : 2.6) / course.length;
    const a = course.frame(backT), b = course.frame(frontT), half = 2.16;
    strip(boost, a, b, p.lane - half, p.lane - half, p.lane + half, p.lane + half, rampHeight(backT, p.lane), rampHeight(frontT, p.lane), 1, 0, 1);
    const r = ribbonMap.get(arrow) ?? new Ribbon(); ribbonMap.set(arrow, r);
    for (let n = 0; n < 3; n++) {
      const base = backT + (frontT - backT) * (0.04 + 0.28 * n);
      for (const s of [-1, 1]) {
        const tip = base + 0.69 / course.length, end = base + 0.29 / course.length, cap = tip + 0.29 / course.length;
        const vtx = (t: number, lane: number) => onRoad(course.frame(t), p.lane + lane, rampHeight(t, p.lane) + 0.033);
        const pts = [vtx(base, 1.68 * s), vtx(end, 1.68 * s), vtx(cap, 0), vtx(tip, 0)];
        if (s > 0) pts.reverse(); r.add(pts[0], pts[1], pts[2], pts[3], 1, 0, 1);
      }
    }
  }
  for (const [m, r] of ribbonMap) { const mesh = new THREE.Mesh(holdG(r.geometry()), m); mesh.receiveShadow = true; root.add(mesh); }
  const start = course.frame(0), lamps: THREE.MeshBasicMaterial[] = [];
  const frameMetal = matte('#3b494b', { metalness: 0.48 });
  for (const s of [-1, 1]) {
    const p = onRoad(start, s * (start.width + 1));
    batch(cube, frameMetal, p.clone().addScaledVector(UP, 3.6), vec(0.58, 7.2, 0.7), yaw(start));
    batch(cube, trim, p.clone().addScaledVector(UP, 4.7), vec(0.62, 1.4, 0.74), yaw(start));
  }
  batch(cube, frameMetal, onRoad(start, 0, 7.2), vec(start.width * 2 + 2.5, 1.5, 0.77), yaw(start));
  const branding = light('#ffffff', { map: getTexture('banner'), side: THREE.DoubleSide });
  batch(plane, branding, onRoad(start, 0, 7.22).addScaledVector(start.forward, -0.4), vec(start.width * 2 + 1.8, 1.31, 1), yaw(start) + Math.PI);
  batch(plane, branding, onRoad(start, 0, 7.22).addScaledVector(start.forward, 0.4), vec(start.width * 2 + 1.8, 1.31, 1), yaw(start));
  batch(cube, frameMetal, onRoad(start, 0, 5.9), vec(3.2, 1.04, 0.63), yaw(start));
  for (let i = 0; i < 3; i++) {
    const lamp = light('#402528'); lamps.push(lamp);
    const bulb = new THREE.Mesh(blob, lamp); bulb.position.copy(onRoad(start, (i - 1) * 0.9, 5.92).addScaledVector(start.forward, -0.33)); bulb.scale.setScalar(0.345); root.add(bulb);
  }
  const marker = light('#ffffff', { map: getTexture('chevron'), side: THREE.DoubleSide });
  const signs = day ? [0.135, 0.249, 0.505, 0.72] : city ? [0.145, 0.281, 0.385, 0.581, 0.735, 0.85] : [0.095, 0.236, 0.41, 0.55, 0.677, 0.855];
  for (const t of signs) {
    const f = course.frame(t), curvature = course.frame(t + 0.023).forward.dot(f.right), side = curvature > 0 ? -1 : 1;
    const p = onRoad(f, side * (f.width + 4.8));
    batch(cube, steel, p.clone().addScaledVector(UP, 1.25), vec(0.24, 2.5, 0.26));
    const orientation = new THREE.Quaternion().setFromAxisAngle(UP, yaw(f) + Math.PI);
    if (curvature < 0) orientation.multiply(new THREE.Quaternion().setFromAxisAngle(vec(0, 0, 1), Math.PI));
    batch(plane, marker, p.clone().addScaledVector(UP, 2.35), vec(3.25, 0.92, 1), orientation, '#ffffff', false);
  }
