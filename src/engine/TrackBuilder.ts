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
  function post(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material, polygon: THREE.BufferGeometry = cylinder) {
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
    if (curvature > 0) orientation.multiply(new THREE.Quaternion().setFromAxisAngle(vec(0, 0, 1), Math.PI));
    batch(plane, marker, p.clone().addScaledVector(UP, 2.35), vec(3.25, 0.92, 1), orientation, '#ffffff', false);
  }
  const animatedMaps: { texture: THREE.Texture; x: number; y: number }[] = [];
  const glowArches: THREE.MeshBasicMaterial[] = [];
  let lavaPoint: THREE.PointLight | undefined;
  const ash: { material: THREE.ShaderMaterial }[] = [];
  const motionClouds: { mesh: THREE.Mesh; base: THREE.Vector3; phase: number }[] = [];
  const roadSamples = Array.from({ length: 180 }, (_, i) => course.curve.getPointAt(i / 180));
  const clearOfRoad = (p: THREE.Vector3, distance: number) => roadSamples.every(sample => (p.x - sample.x) ** 2 + (p.z - sample.z) ** 2 > distance ** 2);
  const origin = vec(67, 0, 22);
  function ground(material: THREE.Material, y: number) {
    const mesh = new THREE.Mesh(holdG(new THREE.PlaneGeometry(1500, 1500)), material);
    mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = true; root.add(mesh);
  }
  if (day) {
    ground(matte('#cbdb9e', { map: map('grass', 135, 135) }), -2.75);
    const pale = matte('#fff7e2', { flatShading: true }), foliage = matte('#ffffff', { flatShading: true, side: THREE.DoubleSide });
    const bark = matte('#a16c43'), barkRing = matte('#c6a369'), coconuts = matte('#93783c');
    const cliff = matte('#ffe3b9', { map: getTexture('dirt') });
    const plantLeaf = holdG(new THREE.BufferGeometry());
    const leafPoints: number[] = [], leafIndices: number[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, half = Math.sin(t * Math.PI) ** 0.8 * 0.72;
      const y = Math.sin(t * Math.PI) * 1.05 - 1.65 * t * t;
      leafPoints.push(-half, y - half * 0.32, t * 4.9, 0, y + 0.14, t * 4.9, half, y - half * 0.32, t * 4.9);
      if (i < 6) { const k = i * 3; leafIndices.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
    }
    plantLeaf.setAttribute('position', new THREE.Float32BufferAttribute(leafPoints, 3)); plantLeaf.setIndex(leafIndices); plantLeaf.computeVertexNormals();
    function palm(p: THREE.Vector3, h: number) {
      const lean = vec(rng() * 1.2 - 0.6, 0, rng() * 1.2 - 0.6), top = p.clone().add(lean).addScaledVector(UP, h);
      post(p, top, 0.32 + h * 0.016, bark);
      for (let i = 1; i < 7; i++) {
        const loc = p.clone().lerp(top, i / 7); batch(cylinder, barkRing, loc, vec(0.39 + h * 0.013, 0.11, 0.39 + h * 0.013));
      }
      const a = rng() * TAU;
      for (let i = 0; i < 8; i++) {
        const r = a + i / 8 * TAU, size = h / 8 * (0.77 + 0.38 * rng());
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2 + rng() * 0.5, r, 0, 'YXZ'));
        batch(plantLeaf, foliage, top, vec(size, size, size), q, ['#367f50', '#5d9e45', '#86be54', '#3e9360'][i % 4]);
      }
      for (let j = 0; j < 3; j++) batch(rock, coconuts, top.clone().add(vec(Math.cos(a + j * 2) * 0.39, -0.3, Math.sin(a + j * 2) * 0.39)), vec(0.35, 0.45, 0.36));
    }
    const palmCount = quality === 'low' ? 28 : 48;
    for (let i = 0; i < palmCount; i++) {
      const f = course.frame((i + rng() * 0.5) / palmCount);
      const p = onRoad(f, (i % 2 ? -1 : 1) * (f.width + 15 + rng() * 18)); p.y = -2.76;
      if (clearOfRoad(p, f.width + 12)) palm(p, 8.8 + rng() * 5.2);
    }
    for (let i = 0; i < 45; i++) {
      const f = course.frame((i + 0.1) / 45), s = i % 2 ? -1 : 1;
      const p = onRoad(f, s * (25 + rng() * 35)), w = 4 + rng() * 8, d = 4 + rng() * 6, h = 3.5 + rng() * 8;
      if (!clearOfRoad(p, Math.max(w, d) + 12)) continue;
      p.y = -2.75 + h / 2; const angle = Math.round(rng() * 4) * Math.PI / 8;
      batch(cube, cliff, p, vec(w, h, d), angle);
      batch(cube, foliage, p.clone().addScaledVector(UP, h / 2), vec(w + 0.4, 0.72, d + 0.4), angle, '#8dc959');
      if (i % 3 === 0) palm(p.clone().addScaledVector(UP, h / 2), 6.2 + rng() * 2);
    }
    const hills = ['#69a995', '#82bb80', '#5aa89c', '#93bf80'];
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * TAU, r = 202 + rng() * 100, h = 16 + rng() * 43, w = 17 + rng() * 36;
      const p = origin.clone().add(vec(Math.sin(a) * r, -3.2, Math.cos(a) * r));
      batch(blob, foliage, p, vec(w, h, w * (0.6 + rng() * 0.6)), a, hills[i % 4], false);
    }
    const floatingClouds = quality === 'low' ? 16 : 27;
    for (let i = 0; i < floatingClouds; i++) {
      const a = i / floatingClouds * TAU, r = 125 + rng() * 148;
      const p = origin.clone().add(vec(Math.sin(a) * r, 36 + rng() * 52, Math.cos(a) * r));
      for (let j = -1; j <= 1; j++) batch(blob, pale, p.clone().add(vec(j * 8, j === 0 ? 3 : 0, rng() * 4)), vec(11 + rng() * 6, 3.5 + rng() * 3.6, 6.2 + rng() * 4), 0, '#ffffff', false);
    }
    const loop = holdG(new THREE.TorusGeometry(9.8, 1.65, 8, 72));
    const loopMaterial = matte('#ffe9c7', { map: map('dirt', 6, 1) });
    const loopStripe = holdG(new THREE.TorusGeometry(9.8, 0.3, 5, 72));
    for (const [t, s] of [[0.105, -1], [0.76, 1]]) {
      const f = course.frame(t), p = onRoad(f, s * (f.width + 30)); p.y = 7.8;
      batch(loop, loopMaterial, p, vec(1, 1, 1), yaw(f) + s * 0.34);
      batch(loopStripe, foliage, p.clone().addScaledVector(f.forward, -1.38), vec(1.07, 1.07, 1), yaw(f) + s * 0.34, '#6dac54');
    }
    const lakeFrame = course.frame(0.371), lake = onRoad(lakeFrame, 4.7); lake.y = -2.52;
    const water = matte('#49c6da', { roughness: 0.35, metalness: 0.15, emissive: '#12616d', emissiveIntensity: 0.24 });
    batch(cylinder, water, lake, vec(28, 0.25, 18), yaw(lakeFrame), '#ffffff', false);
    const falls = map('waterfall', 1, 1.5); animatedMaps.push({ texture: falls, x: 0, y: 0.53 });
    const torrent = light('#c4f9f1', { map: falls, side: THREE.DoubleSide });
    const drops = onRoad(lakeFrame, -23); drops.y = 3.1;
    batch(cube, cliff, drops, vec(10, 11.7, 10), yaw(lakeFrame));
    batch(cube, foliage, drops.clone().addScaledVector(UP, 5.92), vec(10.4, 0.65, 10.5), yaw(lakeFrame), '#8dc959');
    batch(cube, torrent, drops.clone().addScaledVector(lakeFrame.right, 5.1), vec(0.3, 11.6, 5.5), yaw(lakeFrame), '#ffffff', false);
    for (let i = 0; i < 10; i++) {
      const foam = drops.clone().addScaledVector(lakeFrame.right, 5.6 + rng()).addScaledVector(lakeFrame.forward, (rng() - 0.5) * 6.9); foam.y = -2;
      batch(blob, pale, foam, vec(1.1, 0.4, 1.3), rng() * TAU, '#c8f4e4', false);
    }
    for (let t = 0.353; t < 0.394; t += 0.01) {
      const f = course.frame(t);
      for (const s of [-1, 1]) { const p = onRoad(f, s * (f.width + 1.3)); post(vec(p.x, -3.2, p.z), p, 0.53, wood); }
    }
    const petals = light('#fff1ab'), pollen = light('#f8af44');
    for (let i = 0; i < (quality === 'low' ? 35 : 90); i++) {
      const t = rng(), f = course.frame(t), p = onRoad(f, (rng() > 0.5 ? 1 : -1) * (f.width + 1.05 + rng() * 1.8));
      if (bridge(t)) continue;
      for (let j = 0; j < 3; j++) {
        const a = rng() * TAU, center = p.clone().add(vec(Math.cos(a) * j * 0.24, 0.35, Math.sin(a) * j * 0.24));
        batch(cone, foliage, center.clone().addScaledVector(UP, -0.16), vec(0.06, 0.33, 0.06), 0, '#428944', false);
        batch(rock, petals, center, vec(0.155, 0.066, 0.155), a, '#ffffff', false);
        batch(rock, pollen, center.clone().addScaledVector(UP, 0.049), vec(0.07, 0.045, 0.07), a, '#ffffff', false);
      }
    }
  } else if (city) {
    const grid = map('grid', 42, 42);
    ground(matte('#ffffff', { map: grid, emissive: '#8a89cd', emissiveMap: grid, emissiveIntensity: 0.62 }), -2.76);
    const windows = getTexture('windows');
    const tower = matte('#c0c9ea', { map: windows, emissive: '#c3c8ff', emissiveMap: windows, emissiveIntensity: 0.71, metalness: 0.23 });
    const dark = matte('#26253c', { metalness: 0.31 }), pink = light('#ff56b5'), cyan = light('#4cdce4'), gold = light('#ffc981');
    const towerCount = quality === 'low' ? 91 : 170;
    for (let i = 0; i < towerCount; i++) {
      const f = course.frame(rng()), side = i % 2 === 0 ? -1 : 1, p = onRoad(f, side * (22 + rng() ** 1.3 * 155));
      const w = 4 + rng() * 12, d = 5 + rng() * 12, h = 9 + rng() ** 1.4 * 64;
      if (!clearOfRoad(p, Math.hypot(w, d) * 0.5 + 12)) continue;
      p.y = -2.75 + h / 2;
      batch(cube, tower, p, vec(w, h, d), 0, ['#b9dce7', '#e5b0e4', '#c1c7f5'][i % 3]);
      const roof = p.clone().addScaledVector(UP, h / 2), neon = [pink, cyan, gold][i % 3];
      batch(cube, dark, roof, vec(w + 0.25, 0.75, d + 0.25));
      batch(cube, neon, roof.clone().addScaledVector(UP, 0.44), vec(w + 0.18, 0.15, d + 0.18), 0, '#ffffff', false);
      if (i % 3 === 0) {
        const top = roof.clone().addScaledVector(UP, 2.7);
        batch(cube, tower, top, vec(w * 0.66, 5.4, d * 0.7)); batch(cylinder, neon, top.clone().addScaledVector(UP, 5.5), vec(0.085, 6.4, 0.085));
      }
      if (i % 4 === 0) batch(cube, neon, p.clone().add(vec(w * 0.5, 0, d * 0.5)), vec(0.16, h, 0.16));
    }
    for (let k = 0; k < 10; k++) {
      const t = 0.045 + k * 0.094, f = course.frame(t), archMat = light(k % 2 ? '#ea50bb' : '#59c9ea'); glowArches.push(archMat);
      const path = [-1, 1].map(s => [onRoad(f, s * (f.width + 2.4), 0.1), onRoad(f, s * (f.width + 2.4), 5.15), onRoad(f, s * (f.width + 0.35), 7.0)]);
      const line = [...path[0], ...path[1].reverse()];
      for (let j = 0; j < line.length - 1; j++) {
        post(line[j], line[j + 1], 0.24, dark, cube);
        post(line[j].clone().addScaledVector(f.forward, -0.18), line[j + 1].clone().addScaledVector(f.forward, -0.18), 0.125, archMat, cube);
      }
    }
  } else {
    const magma = map('lava', 103, 103);
    animatedMaps.push({ texture: magma, x: 0.013, y: 0.009 });
    const liquid = matte('#e59a7e', { map: magma, emissive: '#ffb16d', emissiveMap: magma, emissiveIntensity: 1.38, roughness: 0.42, metalness: 0.11 });
    ground(liquid, -3.0);
    lavaPoint = new THREE.PointLight('#ff702d', 55, 34, 1.7); lavaPoint.position.copy(onRoad(course.frame(0.17), 11, -3)); root.add(lavaPoint);
    const basalt = matte('#ffffff', { flatShading: true }), amber = light('#ffbc60'), yellow = light('#fff3ad');
    const volcano = holdG(new THREE.CylinderGeometry(0.2, 1, 1, 13, 1));
    const smokeMat = matte('#70545b', { flatShading: true });
    for (let i = 0; i < 15; i++) {
      const angle = i / 15 * TAU + 0.09, radius = 167 + rng() * 85, height = 24 + rng() * 61, width = 19 + rng() * 28;
      const p = origin.clone().add(vec(Math.sin(angle) * radius, height / 2 - 3, Math.cos(angle) * radius));
      batch(volcano, basalt, p, vec(width, height, width * 0.95), angle, ['#684c56', '#765458', '#594656'][i % 3], false);
      const top = p.clone().addScaledVector(UP, height / 2 + 0.09);
      batch(cylinder, amber, top, vec(width * 0.198, 0.35, width * 0.195), 0, '#ffd2af', false);
      if (i % 2 === 0) for (let j = 0; j < 4; j++) {
        const cloud = new THREE.Mesh(blob, smokeMat); const v = top.clone().add(vec(j * 2.9, 3.5 + j * 5.9, j * 0.7));
        const scale = 2.3 + j * 1.8; cloud.position.copy(v); cloud.scale.set(scale * 1.24, scale, scale); root.add(cloud);
        motionClouds.push({ mesh: cloud, base: v, phase: rng() * TAU });
      }
    }
    const plinth = matte('#735954'), basaltTint = ['#56464c', '#6b5054', '#70514d', '#57474d'];
    const needle = holdG(new THREE.CylinderGeometry(0.62, 1.0, 1, 5));
    for (let i = 0; i < (quality === 'low' ? 92 : 173); i++) {
      const f = course.frame(rng()), p = onRoad(f, (rng() > 0.5 ? -1 : 1) * (17 + rng() * 88));
      const w = 1.3 + rng() * 4.7, h = 3 + rng() * 16;
      if (!clearOfRoad(p, 12 + w)) continue;
      p.y = h / 2 - 3;
      batch(needle, basalt, p, vec(w, h, w * 0.76), rng() * TAU, basaltTint[i % 4]);
      if (i % 3 === 0) batch(rock, basalt, p.clone().add(vec(w * 0.7, -h * 0.32, w * 0.4)), vec(w * 1.5, h * 0.39, w), rng() * TAU, basaltTint[(i + 1) % 4]);
    }
    for (let i = 0; i < 39; i++) {
      const t = i / 39;
      if (railOpen(t)) continue;
      const f = course.frame(t), p = onRoad(f, (i % 2 ? 1 : -1) * (f.width + 2.55));
      batch(cube, plinth, p.clone().addScaledVector(UP, 0.84), vec(0.63, 1.7, 0.63), yaw(f));
      batch(cube, steel, p.clone().addScaledVector(UP, 1.72), vec(0.93, 0.21, 0.93), yaw(f));
      batch(cone, amber, p.clone().addScaledVector(UP, 2.28), vec(0.43, 1.18, 0.43));
      batch(cone, yellow, p.clone().addScaledVector(UP, 2.18), vec(0.32, 0.84, 0.32));
    }
    const n = quality === 'low' ? 180 : 420, p = new Float32Array(n * 3), offsets = new Float32Array(n);
    for (let i = 0; i < n; i++) { const f = course.frame(rng()), at = onRoad(f, (rng() - 0.5) * 50); p.set([at.x, at.y + rng() * 16, at.z], i * 3); offsets[i] = rng(); }
    const g = holdG(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(offsets, 1));
    const mat = holdM(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float seed;uniform float uTime;varying float vA;void main(){float a=fract(uTime*(.03+.04*seed)+seed);vec3 p=position;p.y+=a*8.;p.x+=sin(a*5.+seed*26.)*.7;vA=sin(a*3.14159);vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp((85.+seed*52.)/max(1.,-mv.z),1.,5.);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.46,.12,vA*(1.-smoothstep(.15,.5,d)));}',
    }));
    ash.push({ material: mat }); const embers = new THREE.Points(g, mat); embers.frustumCulled = false; root.add(embers);
  }
  for (const b of batches.values()) {
    const mesh = new THREE.InstancedMesh(b.g, b.m, b.matrices.length);
    b.matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, b.colors[i]); });
    mesh.castShadow = b.shadow && quality !== 'low'; mesh.receiveShadow = b.shadow; mesh.computeBoundingSphere(); root.add(mesh);
  }
  const ringGeo = holdG(new THREE.TorusGeometry(0.7, 0.155, 7, 26)), ringMat = matte('#ffdc42', { metalness: 0.6, roughness: 0.3, emissive: '#b46b0b', emissiveIntensity: 0.65 });
  const boxMat = light('#ffffff', { map: getTexture('mystery'), transparent: true, opacity: 0.87 });
  const pickupPools = (['rings', 'boxes'] as const).map(kind => {
    const mesh = new THREE.InstancedMesh(kind === 'rings' ? ringGeo : cube, kind === 'rings' ? ringMat : boxMat, course[kind].length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; root.add(mesh);
    const items = course[kind].map(p => { const f = course.frame(p.t); return { pos: onRoad(f, p.lane, 1.26 + rampHeight(p.t, p.lane)), heading: yaw(f), visible: true }; });
    return { kind, mesh, items };
  });
  function update(time: number, startLights: number) {
    lamps.forEach((m, i) => m.color.set(startLights >= 4 ? '#60ff77' : startLights > i ? '#ff353c' : '#412c2d'));
    for (const a of animatedMaps) a.texture.offset.set((time * a.x) % 1, (time * a.y) % 1);
    glowArches.forEach((m, i) => { m.color.set(i % 2 ? '#ec49bf' : '#53cee7').multiplyScalar(0.86 + 0.24 * Math.cos(time * Math.PI * 3.65 - i * 0.7)); });
    for (const a of ash) a.material.uniforms.uTime.value = time;
    for (const c of motionClouds) { c.mesh.position.copy(c.base); c.mesh.position.y += Math.sin(time * 0.31 + c.phase) * 1.3; c.mesh.position.x += Math.sin(time * 0.19 + c.phase); }
    if (lavaPoint) lavaPoint.intensity = 54 + 7 * Math.sin(time * 2.3);
    for (const pool of pickupPools) {
      const isRing = pool.kind === 'rings';
      pool.items.forEach((p, i) => {
        transform.position.copy(p.pos); transform.position.y += Math.sin(time * 2.7 + i * 0.58) * 0.16;
        transform.rotation.set(isRing ? 0 : 0.23, p.heading + time * (isRing ? 2.7 : 1.8) + i * 0.29, isRing ? 0 : 0.22);
        transform.scale.setScalar(p.visible ? (isRing ? 1 : 1.42) : 0); transform.updateMatrix(); pool.mesh.setMatrixAt(i, transform.matrix);
      });
      pool.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(0, 0);
  return {
    update,
    setPickupVisible(kind: 'rings' | 'boxes', index: number, visible: boolean) {
      const pool = pickupPools[kind === 'rings' ? 0 : 1]; if (pool.items[index]) pool.items[index].visible = visible;
    },
    dispose() {
      scene.remove(root); scene.fog = oldFog; scene.background = oldBackground;
      root.traverse(node => { if (node instanceof THREE.InstancedMesh) node.dispose(); });
      for (const g of geo) g.dispose(); for (const m of mats) m.dispose(); for (const tx of ownedMaps) tx.dispose();
      root.clear();
    },
  };
}
