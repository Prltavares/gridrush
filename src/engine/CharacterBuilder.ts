import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterId } from '../types/game';
import { getTexture } from './ProceduralTextures';

type Point = [number, number, number];
type Section = [number, number, number, number, number?];
type Paint = THREE.MeshStandardMaterial;
const v = (p: Point) => new THREE.Vector3(...p);
const black = '#131925', rubber = '#181b22', silver = '#adc1cd', ivory = '#fffaf0';
const blue = '#1247ee', red = '#d91e2a', gold = '#ecb333';

class Model {
  readonly root = new THREE.Group();
  private readonly paints = new Map<string, Paint>();

  paint(color: string, metal = 0.05, roughness = 0.43, glow = 0) {
    const key = [color, metal, roughness, glow].join('/');
    let paint = this.paints.get(key);
    if (!paint) {
      paint = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness,
        emissive: glow ? color : '#000000', emissiveIntensity: glow });
      this.paints.set(key, paint);
    }
    return paint;
  }

  put(parent: THREE.Group, geometry: THREE.BufferGeometry, paint: Paint | string, pos: Point) {
    const mesh = new THREE.Mesh(geometry, typeof paint === 'string' ? this.paint(paint) : paint);
    mesh.position.set(...pos);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  group(parent: THREE.Group, pos: Point) {
    const group = new THREE.Group();
    group.position.set(...pos);
    parent.add(group);
    return group;
  }

  box(parent: THREE.Group, pos: Point, size: Point, paint: Paint | string) {
    return this.put(parent, new THREE.BoxGeometry(...size), paint, pos);
  }

  oval(parent: THREE.Group, pos: Point, radius: Point, paint: Paint | string) {
    const mesh = this.put(parent, new THREE.SphereGeometry(1, 24, 15), paint, pos);
    mesh.scale.set(...radius);
    return mesh;
  }

  cylinder(parent: THREE.Group, a: Point, b: Point, r1: number, r2: number, paint: Paint | string, n = 16) {
    const axis = v(b).sub(v(a));
    const mesh = this.put(parent, new THREE.CylinderGeometry(r2, r1, axis.length(), n), paint, [0, 0, 0]);
    mesh.position.copy(v(a).lerp(v(b), 0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    return mesh;
  }

  tube(parent: THREE.Group, pts: Point[], radius: number, paint: Paint | string, divisions = 12) {
    const curve = new THREE.CatmullRomCurve3(pts.map(v));
    return this.put(parent, new THREE.TubeGeometry(curve, divisions, radius, 8, false), paint, [0, 0, 0]);
  }

  plume(parent: THREE.Group, pts: Point[], radius: number, color: string) {
    const path = new THREE.CatmullRomCurve3(pts.map(v));
    const count = 12, sides = 16;
    const { normals, binormals } = path.computeFrenetFrames(count, false);
    const pos: number[] = [], uv: number[] = [], ix: number[] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count, base = path.getPointAt(t);
      const width = radius * Math.pow(1 - t, 0.68) * (1 + 0.3 * Math.sin(t * Math.PI));
      for (let j = 0; j <= sides; j++) {
        const angle = j / sides * Math.PI * 2;
        const p = base.clone().addScaledVector(normals[i], width * Math.cos(angle)).addScaledVector(binormals[i], width * Math.sin(angle));
        pos.push(p.x, p.y, p.z);
        uv.push(t, j / sides);
        if (i < count && j < sides) {
          const a = i * (sides + 1) + j, b = a + sides + 1;
          ix.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.put(parent, g, color, [0, 0, 0]);
  }

  // Each station specifies Z, half-width, floor, roof and the lateral centerline.
  panel(parent: THREE.Group, sections: Section[], paint: Paint | string) {
    const vertices: number[] = [], uv: number[] = [];
    const rings = sections.map(([z, w, bottom, top, x = 0]) => [
      [x - w * 0.72, top, z], [x + w * 0.72, top, z], [x + w, top - (top - bottom) * 0.32, z],
      [x + w * 0.91, bottom, z], [x - w * 0.91, bottom, z], [x - w, top - (top - bottom) * 0.32, z]
    ].map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      for (const p of [a,b,c]) { vertices.push(p.x,p.y,p.z); uv.push(p.x,p.z); }
    };
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < 6; i++) {
        const a = rings[j][i], b = rings[j][(i+1)%6], c = rings[j+1][i], d = rings[j+1][(i+1)%6];
        tri(a,c,b); tri(b,c,d);
      }
    }
    const last = rings[rings.length-1];
    for (let i=1; i<5; i++) { tri(rings[0][0],rings[0][i],rings[0][i+1]); tri(last[0],last[i+1],last[i]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return this.put(parent,g,paint,[0,0,0]);
  }

  // Collapse static meshes by material inside each articulated joint.
  batch(group: THREE.Group) {
    group.children.filter((node): node is THREE.Group => node instanceof THREE.Group).forEach(g => this.batch(g));
    const sets = new Map<Paint, THREE.Mesh<THREE.BufferGeometry, Paint>[]>();
    group.children.forEach(node => {
      if (node instanceof THREE.Mesh && !Array.isArray(node.material)) {
        const batch = sets.get(node.material) || [];
        batch.push(node);
        sets.set(node.material,batch);
      }
    });
    for (const [paint, meshes] of sets) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map(mesh => {
        mesh.updateMatrix();
        const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        return geo.applyMatrix4(mesh.matrix);
      });
      const merged = mergeGeometries(geometries);
      geometries.forEach(g => g.dispose());
      if (!merged) continue;
      meshes.forEach(mesh => { group.remove(mesh); mesh.geometry.dispose(); });
      this.put(group, merged, paint, [0,0,0]);
    }
  }
}

function wheel(rig: Model, id: CharacterId, x: number, z: number, radius: number, width: number) {
  const pivot = rig.group(rig.root, [x, radius, z]);
  const spin = rig.group(pivot, [0, 0, 0]);
  const side = Math.sign(x), voxel = id === 'steve', offroad = id === 'knuckles';
  const segments = voxel ? 8 : 32;
  const metal = rig.paint(silver, 0.67, 0.25), graphite = rig.paint('#323b47', 0.57, 0.3);
  const profile = [[0.48,-0.45],[0.68,-0.52],[0.91,-0.47],[0.99,-0.31],[1,0.28],[0.93,0.46],[0.68,0.52],[0.48,0.45],[0.48,-0.45]];
  const tire = new THREE.LatheGeometry(profile.map(([r, w]) => new THREE.Vector2(r*radius,w*width)),segments);
  tire.rotateZ(-Math.PI/2);
  rig.put(spin,tire,rig.paint(rubber,0.03,0.9),[0,0,0]);
  const axle = (face: number, wd: number, r: number, paint: Paint | string) =>
    rig.cylinder(spin,[side*(face-wd/2),0,0],[side*(face+wd/2),0,0],r,r,paint,segments);
  const face = width * 0.5;
  axle(face-0.018,0.06,radius*0.63,graphite);
  const torus = rig.put(spin, new THREE.TorusGeometry(radius*0.58,radius*0.045,7,segments), metal,[side*face,0,0]);
  torus.rotation.y = Math.PI/2;
  if (!voxel) {
    const tireMark = rig.paint(offroad ? '#a79a71' : '#9eabaf');
    for (let a=0; a<2; a++) {
      const arc = rig.put(spin, new THREE.TorusGeometry(radius*0.83,0.008,5,12,0.65),tireMark,[side*(face-0.005),0,0]);
      arc.rotation.set(0,Math.PI/2,a*Math.PI+0.4,'YXZ');
    }
  }
  const spokes = voxel ? 4 : offroad ? 6 : 5;
  for (let i=0; i<spokes; i++) {
    const a=i*Math.PI*2/spokes;
    const bar=rig.box(spin,[side*(face+0.006),Math.cos(a)*radius*0.33,Math.sin(a)*radius*0.33],
      [0.045,radius*0.48,radius*0.13],metal);
    bar.rotation.x = a + (voxel ? 0 : 0.17);
  }
  axle(face+0.032,0.048,radius*0.185,rig.paint(id==='sonic' ? gold : id==='kick' ? '#e32934' : '#969da5',0.5));
  if (offroad) for (let i=0;i<14;i++) {
    const a = i*2*Math.PI/14;
    const tread = rig.box(spin,[0,Math.cos(a)*radius,Math.sin(a)*radius],[width*0.97,0.055,0.095],rubber);
    tread.rotation.set(a,0.23*(i%2?1:-1),0,'XYZ');
  }
  return {pivot, spin};
}

function cockpit(rig: Model, car: THREE.Group, kind: CharacterId) {
  rig.box(car,[0,0.42,-0.21],[0.71,0.16,0.75],black);
  const seat=rig.box(car,[0,0.74,-0.53],[0.68,0.68,0.16],rig.paint('#202632',0.03,0.78));
  seat.rotation.x=-0.12;
  for (const s of [-1,1]) rig.tube(car,[[s*0.34,0.57,0.08],[s*0.38,0.68,-0.25],[s*0.33,0.95,-0.5]],0.047,'#394053');
  rig.cylinder(car,[0,0.56,0.58],[0,0.87,0.36],0.064,0.058,black);
  const wheel = rig.group(car,[0,0.89,0.35]);
  wheel.rotation.x = -0.57;
  if (kind==='steve') {
    for(const s of [-1,1]) {
      rig.box(wheel,[s*0.19,0,0],[0.047,0.31,0.05],black);
      rig.box(wheel,[0,s*0.16,0],[0.41,0.043,0.05],black);
    }
  } else rig.put(wheel,new THREE.TorusGeometry(0.21,0.035,8,24),rig.paint('#171e25'),[0,0,0]);
  rig.box(wheel,[0,-0.015,0],[0.34,0.043,0.04],silver);
  rig.oval(wheel,[0,0,0.028],[0.07,0.064,0.03],black);
}

function originalKart(rig: Model, car: THREE.Group, id: 'luma'|'brasa'|'pixel'|'volt') {
  const palettes = {
    luma: { body:'#23aeb5', trim:'#d9fff4', dark:'#173b4c', accent:'#ffe47c' },
    brasa: { body:'#e45b36', trim:'#ffb34e', dark:'#332c32', accent:'#ffe1a0' },
    pixel: { body:'#78b94b', trim:'#d8eb84', dark:'#343f3b', accent:'#7ed4dc' },
    volt: { body:'#a85ad1', trim:'#e8bdff', dark:'#26253b', accent:'#62f1ec' },
  }[id];
  const body = rig.paint(palettes.body,0.3,0.28), trim = rig.paint(palettes.trim,0.24,0.3);
  rig.panel(car,[[-1.18,0.56,0.25,0.43],[-0.58,0.68,0.23,0.57],[0.5,0.62,0.22,0.47],[1.22,0.52,0.2,0.35]],palettes.dark);
  rig.panel(car,[[-1.08,0.54,0.35,0.62],[-0.52,0.65,0.3,0.74],[0.43,0.58,0.27,0.65],[1.12,0.48,0.24,0.44]],body);
  for(const side of [-1,1]) {
    rig.panel(car,[[-0.98,0.17,0.32,0.54,side*0.57],[-0.44,0.2,0.3,0.66,side*0.61],[0.48,0.15,0.26,0.53,side*0.59],[1.04,0.13,0.22,0.39,side*0.55]],trim);
    rig.cylinder(car,[side*0.43,0.46,-0.87],[side*0.43,0.48,-1.21],0.105,0.12,rig.paint(palettes.accent,0.38,0.23,0.45));
    rig.box(car,[side*0.55,0.51,0.78],[0.16,0.13,0.44],palettes.dark);
  }
  if(id==='luma') {
    rig.put(car,new THREE.TorusGeometry(0.39,0.055,8,28),rig.paint(palettes.accent,0.38,0.22,0.4),[0,0.72,-1.02]);
    rig.box(car,[0,0.48,1.14],[0.1,0.08,0.32],trim);
  } else if(id==='brasa') {
    for(let i=-1;i<=1;i++) rig.put(car,new THREE.ConeGeometry(0.16,0.48,7),palettes.accent,[i*0.2,0.92,-1.05]);
  } else if(id==='pixel') {
    for(let i=-1;i<=1;i++) rig.box(car,[i*0.21,0.72,-1.08],[0.14,0.14,0.18],palettes.accent);
  } else {
    for(const side of [-1,1]) rig.tube(car,[[side*0.24,0.82,-0.78],[side*0.42,1.02,-0.98],[side*0.58,0.82,-1.12]],0.035,palettes.accent);
  }
}

function originalDriver(rig: Model, driver: THREE.Group, id: 'luma'|'brasa'|'pixel'|'volt') {
  const colors = {
    luma: { suit:'#28b7b7', head:'#f0c58f', trim:'#e6fff6', face:'#24435a' },
    brasa: { suit:'#d54d34', head:'#ed9a65', trim:'#ffbd58', face:'#332c32' },
    pixel: { suit:'#6fae48', head:'#d9a77a', trim:'#d8eb84', face:'#354c4d' },
    volt: { suit:'#994ac0', head:'#e8bc9c', trim:'#66eee7', face:'#282c4a' },
  }[id];
  rig.box(driver,[0,0.14,0],[0.48,0.57,0.34],colors.suit);
  const head=rig.group(driver,[0,0.77,0]);
  if(id==='pixel') rig.box(head,[0,0,0],[0.62,0.62,0.56],colors.head);
  else rig.oval(head,[0,0,0],[0.39,0.42,0.35],colors.head);
  if(id==='luma') {
    rig.put(head,new THREE.TorusGeometry(0.4,0.065,8,28),colors.trim,[0,0.02,-0.04]);
    rig.oval(head,[0,-0.01,0.303],[0.27,0.18,0.1],colors.face);
    rig.cylinder(head,[0,0.38,-0.05],[0,0.59,-0.05],0.025,0.012,colors.trim);
    rig.oval(head,[0,0.62,-0.05],[0.07,0.07,0.07],colors.trim);
  } else if(id==='brasa') {
    for(let i=-1;i<=1;i++) rig.put(head,new THREE.ConeGeometry(0.13,0.36,7),colors.trim,[i*0.19,0.36,-0.04]);
    rig.oval(head,[0,-0.06,0.3],[0.23,0.14,0.1],colors.face);
  } else if(id==='pixel') {
    rig.box(head,[0,0.23,-0.03],[0.64,0.14,0.58],colors.face);
    rig.box(head,[0,-0.02,0.294],[0.42,0.19,0.035],colors.trim);
    for(const side of [-1,1]) rig.box(head,[side*0.13,0.02,0.32],[0.055,0.09,0.026],colors.face);
  } else {
    rig.oval(head,[0,0.04,0.02],[0.42,0.44,0.37],colors.trim);
    rig.oval(head,[0,-0.04,0.32],[0.28,0.16,0.1],colors.face);
    rig.tube(head,[[-0.3,0.26,0.06],[0,0.38,-0.02],[0.3,0.26,0.06]],0.045,colors.suit);
  }
  for(const side of [-1,1]) {
    rig.cylinder(driver,[side*0.25,0.26,0.02],[side*0.31,0.08,0.34],0.075,0.07,colors.suit);
    rig.oval(driver,[side*0.31,0.07,0.37],[0.11,0.1,0.1],colors.trim);
    rig.box(driver,[side*0.15,-0.23,0.08],[0.15,0.2,0.28],colors.face);
  }
  return head;
}

function speedStar(r: Model, car: THREE.Group) {
  const lacquer = r.paint('#1642e7',0.43,0.22), lightBlue = r.paint('#275cfa',0.34,0.24);
  const carbon = r.paint('#202833',0.46,0.4), edge = r.paint('#e9f4fd',0.17,0.24);
  r.panel(car,[[-1.37,0.69,0.21,0.37],[-0.80,0.80,0.18,0.49],[0.65,0.72,0.16,0.34],[1.5,0.63,0.17,0.27]],carbon);
  r.panel(car,[[-1.26,0.64,0.34,0.69],[-0.68,0.76,0.32,0.87],[-0.45,0.53,0.32,0.59]],lacquer);
  r.panel(car,[[0.32,0.53,0.29,0.76],[0.63,0.55,0.27,0.79],[1.1,0.55,0.23,0.54],[1.50,0.43,0.26,0.37]],lacquer);
  for(const s of [-1,1]) {
    r.panel(car,[[-1.24,0.20,0.29,0.55,s*0.64],[-0.8,0.24,0.33,0.8,s*0.61],[-0.55,0.23,0.3,0.77,s*0.66],[0.36,0.17,0.26,0.56,s*0.62],[0.68,0.13,0.25,0.47,s*0.64]],lightBlue);
    r.panel(car,[[0.23,0.10,0.28,0.45,s*0.67],[0.76,0.19,0.31,0.63,s*0.67],[1.21,0.21,0.26,0.56,s*0.66],[1.48,0.125,0.24,0.36,s*0.66]],lightBlue);
    r.panel(car,[[0.635,0.055,0.784,0.80,s*0.15],[1.10,0.052,0.538,0.55,s*0.14],[1.499,0.04,0.367,0.38,s*0.12]],edge);
    const light = r.tube(car,[[s*0.53,0.40,1.463],[s*0.65,0.423,1.396],[s*0.78,0.458,1.30]],0.024,r.paint('#8dfeff',0.2,0.17,2.5));
    light.castShadow = false;
    r.tube(car,[[s*0.70,0.31,0.42],[s*0.81,0.32,-0.24],[s*0.86,0.41,-0.55]],0.022,edge);
    for(let j=0;j<4;j++) {
      const slit=r.box(car,[s*(0.83-j*0.009),0.47,-0.49+j*0.105],[0.031,0.16,0.063],carbon);
      slit.rotation.z=s*0.3; slit.rotation.x=-0.43;
    }
    r.cylinder(car,[s*0.40,0.50,-0.94],[s*0.43,0.53,-1.36],0.12,0.155,r.paint(silver,0.72,0.23));
    r.cylinder(car,[s*0.43,0.53,-1.36],[s*0.43,0.53,-1.38],0.11,0.104,'#253953');
    r.cylinder(car,[s*0.52,0.62,-1.05],[s*0.62,0.97,-1.22],0.035,0.04,carbon);
    const endplate=r.box(car,[s*0.92,0.98,-1.22],[0.06,0.22,0.39],lacquer);
    endplate.rotation.x=0.14;
  }
  for(const y of [0.86,1.02]) {
    const wing=r.box(car,[0,y,-1.24],[1.84,0.057,0.32],carbon);
    wing.rotation.x=0.11;
  }
  r.box(car,[0,1.02,-1.39],[1.8,0.038,0.056],edge);
  r.tube(car,[[-0.77,0.23,1.43],[0,0.215,1.55],[0.77,0.23,1.43]],0.037,carbon);
  r.panel(car,[[0.355,0.29,0.75,0.81],[0.43,0.32,0.75,0.84],[0.53,0.29,0.77,0.805]],r.paint('#234657',0.6,0.18));
}

function buggy(r: Model, car: THREE.Group) {
  const steel=r.paint('#68717a',0.63,0.33), enamel=r.paint('#ca2637',0.3,0.31);
  r.panel(car,[[-1.16,0.66,0.40,0.79],[-0.66,0.75,0.34,0.76],[0.30,0.62,0.34,0.55],[1.11,0.66,0.43,0.65]],black);
  r.panel(car,[[0.32,0.61,0.50,0.84],[0.71,0.69,0.46,0.83],[1.18,0.61,0.49,0.73]],enamel);
  r.panel(car,[[-1.17,0.65,0.54,0.84],[-0.73,0.71,0.50,0.85],[-0.4,0.58,0.48,0.65]],enamel);
  r.box(car,[0,0.67,1.18],[0.78,0.12,0.067],black);
  for(let i=-3;i<=3;i++)r.box(car,[i*0.107,0.67,1.218],[0.036,0.115,0.025],steel);
  for(const s of [-1,1]) {
    r.tube(car,[[s*0.69,0.46,0.46],[s*0.71,0.72,-0.51],[s*0.61,1.47,-0.69],[s*0.53,1.56,-0.58]],0.046,steel);
    r.tube(car,[[s*0.76,0.46,-1.04],[s*0.61,1.47,-0.69],[s*0.69,0.7,0.18]],0.043,black);
    r.box(car,[s*0.64,0.64,-0.02],[0.125,0.29,0.81],enamel);
    r.cylinder(car,[s*0.62,0.59,-0.90],[s*0.64,1.12,-0.99],0.082,0.086,steel);
    r.cylinder(car,[s*0.64,1.12,-0.99],[s*0.642,1.131,-0.992],0.062,0.065,black);
    r.cylinder(car,[s*0.49,0.67,1.09],[s*0.49,0.67,1.20],0.105,0.105,r.paint('#ffdb8a',0.12,0.23,0.7));
    for(const z of [-0.84,0.82]) {
      const pts:Point[]=[];
      for(let i=0;i<=45;i++) {
        const t=i/45,a=t*Math.PI*10;
        pts.push([s*(0.65+t*0.16)+Math.cos(a)*0.052,0.72-t*0.31,z+Math.sin(a)*0.052]);
      }
      r.tube(car,pts,0.014,'#ffd947',46);
    }
  }
  r.cylinder(car,[-0.54,1.56,-0.58],[0.54,1.56,-0.58],0.052,0.052,steel);
  r.tube(car,[[-0.77,0.52,1.12],[-0.65,0.50,1.32],[0,0.49,1.37],[0.65,0.50,1.32],[0.77,0.52,1.12]],0.075,steel);
}

function minecart(r: Model, car: THREE.Group) {
  const steel = r.paint('#596470',0.59,0.49), lip=r.paint('#8d97a0',0.51,0.43);
  r.box(car,[0,0.31,0],[1.34,0.23,2.18],black);
  for(const s of [-1,1]) {
    const wall=r.box(car,[s*0.64,0.67,0],[0.115,0.59,2.0],steel);
    wall.rotation.z=-s*0.17;
    r.box(car,[s*0.69,0.98,0],[0.16,0.115,2.23],lip);
    const end=r.box(car,[0,0.67,s*1.00],[1.33,0.59,0.11],steel);
    end.rotation.x=s*0.18;
    r.box(car,[0,0.98,s*1.075],[1.5,0.115,0.145],lip);
    for(const z of [-0.82,-0.49,0,0.48,0.82])r.box(car,[s*0.72,0.80,z],[0.049,0.067,0.067],lip);
    r.box(car,[s*0.61,1.12,0.82],[0.079,0.30,0.081],'#745135');
    r.box(car,[s*0.61,1.29,0.82],[0.126,0.119,0.122],r.paint('#ff382a',0.12,0.3,2));
  }
  r.box(car,[-0.755,0.70,-0.12],[0.27,0.35,0.69],'#ac6a30');
  r.box(car,[-0.759,0.74,-0.12],[0.276,0.035,0.70],'#4a311f');
  r.box(car,[-0.904,0.735,-0.12],[0.045,0.086,0.076],gold);
  r.box(car,[0,0.94,-0.83],[0.62,0.62,0.62],'#da3827');
  const band=r.paint('#fbdfbd',0.01,0.85);
  const tnt=r.group(car,[0,0.94,-0.83]);
  r.box(tnt,[0,0,0],[0.627,0.21,0.627],band);
  for(const s of [-1,1]) for(let i=0;i<3;i++) {
    const x=i*0.14-0.14;
    r.box(tnt,[x,0,s*0.316],[0.03,0.12,0.008],black);
    r.box(tnt,[x,0.045,s*0.316],[0.091,0.025,0.008],black);
  }
  for(const x of [-0.21,0,0.21])for(const z of [-0.21,0,0.21]) r.box(car,[x,1.257,z-0.83],[0.11,0.022,0.11],'#6b3529');
  return tnt;
}

function stuntCar(r: Model,car: THREE.Group) {
  const chrome=r.paint('#bac6cd',0.72,0.23), white=r.paint(ivory,0.32,0.21);
  r.panel(car,[[-1.22,0.58,0.23,0.42],[-0.47,0.73,0.22,0.53],[0.54,0.68,0.20,0.38],[1.34,0.53,0.20,0.34]],'#1f3457');
  r.panel(car,[[0.29,0.52,0.28,0.75],[0.64,0.61,0.28,0.70],[1.33,0.52,0.24,0.40]],white);
  for(const s of [-1,1]) {
    r.panel(car,[[-1.10,0.18,0.33,0.56,s*0.58],[-0.64,0.21,0.29,0.71,s*0.59],[0.58,0.14,0.28,0.49,s*0.62]],white);
    r.panel(car,[[0.50,0.005,0.72,0.731,s*0.32],[0.88,0.070,0.595,0.608,s*0.17],[1.13,0.065,0.48,0.50,s*0.23],[1.322,0.11,0.40,0.415,s*0.25]],'#f22927');
    r.panel(car,[[0.83,0.005,0.629,0.637,s*0.28],[1.10,0.041,0.50,0.524,s*0.26],[1.32,0.053,0.41,0.424,s*0.27]],'#ffb72d');
    for(let i=0;i<4;i++) {
      const z=-0.75-i*0.103;
      r.cylinder(car,[s*0.18,0.64,z],[s*0.39,0.84,z],0.066,0.081,chrome);
    }
    r.tube(car,[[s*0.39,0.74,-0.98],[s*0.51,0.72,-1.09],[s*0.55,0.94,-1.09],[s*0.55,1.01,-1.09]],0.066,chrome);
    r.cylinder(car,[s*0.55,1.01,-1.09],[s*0.55,1.02,-1.09],0.048,0.048,black);
    r.tube(car,[[s*0.46,0.41,-0.98],[s*0.36,0.24,-1.37],[s*0.20,0.21,-1.49]],0.033,chrome);
  }
  r.cylinder(car,[-0.23,0.21,-1.49],[0.23,0.21,-1.49],0.095,0.095,black);
  r.box(car,[0,0.68,-0.9],[0.54,0.35,0.58],chrome);
  r.cylinder(car,[0,0.84,-0.89],[0,0.99,-0.89],0.21,0.21,chrome);
  for(let i=0;i<4;i++) r.box(car,[0,0.67+i*0.063,-1.2],[0.52,0.024,0.04],black);
}

function ear(r: Model,head: THREE.Group,s: number) {
  const e = r.group(head,[s*0.28,0.32,0.055]); e.rotation.z=-s*0.23;
  const shape=new THREE.Shape();
  shape.moveTo(-0.175,-0.1); shape.lineTo(-0.026,0.279); shape.quadraticCurveTo(0.005,0.324,0.027,0.281); shape.lineTo(0.17,-0.1); shape.closePath();
  r.put(e,new THREE.ExtrudeGeometry(shape,{depth:0.13,bevelEnabled:true,bevelSize:0.028,bevelThickness:0.031,bevelSegments:2}),blue,[0,0,-0.09]);
  const face = r.put(e,new THREE.ShapeGeometry(shape),'#f9bd8b',[0,0.01,0.076]);
  face.scale.set(0.66,0.68,1);
}

function animal(r: Model,driver: THREE.Group,id: 'sonic'|'knuckles') {
  const sonic = id==='sonic', color = sonic ? blue : red, skin='#fac194';
  r.oval(driver,[0,0.16,0],[0.279,0.37,0.24],color);
  r.oval(driver,[0,0.15,0.173],[0.19,0.265,0.085],sonic ? skin : red);
  if (!sonic) r.tube(driver,[[-0.20,0.29,0.145],[-0.12,0.23,0.225],[0,0.19,0.242],[0.12,0.23,0.225],[0.20,0.29,0.145]],0.034,ivory);
  const head = r.group(driver,[0,0.77,-0.015]);
  r.oval(head,[0,0,0],[0.478,0.442,0.413],color);
  for(const s of [-1,1]) {
    if(sonic) {
      ear(r,head,s);
      r.plume(head,[[s*0.16,0.20,-0.18],[s*0.21,0.16,-0.43],[s*0.26,-0.005,-0.75]],0.207,color);
      r.plume(head,[[s*0.31,0.09,-0.10],[s*0.47,-0.03,-0.32],[s*0.57,-0.19,-0.55]],0.172,color);
      r.plume(head,[[s*0.23,-0.12,-0.17],[s*0.33,-0.24,-0.35],[s*0.37,-0.36,-0.55]],0.157,color);
    } else {
      for(let i=0;i<3;i++) r.plume(head,[[s*(0.33-i*0.06),0.11,-0.02-i*0.13],[s*(0.47-i*0.055),-0.14,-0.067-i*0.16],[s*(0.49-i*0.045),-0.45-i*0.025,-0.01-i*0.19]],0.15,color);
    }
    const eyeGroup=r.group(head,[s*0.17,0.059,0.318]);
    eyeGroup.rotation.y=s*0.30; eyeGroup.rotation.z=-s*(sonic?0.24:0.38);
    r.oval(eyeGroup,[0,0,0],[0.167,0.233,0.089],ivory);
    const iris=r.oval(eyeGroup,[-s*0.036,-0.033,0.074],[0.060,0.129,0.027],sonic ? '#129650' : '#763ba7');
    iris.rotation.z=s*0.12;
    r.oval(eyeGroup,[-s*0.038,-0.039,0.095],[0.029,0.085,0.014],'#132326');
    r.oval(eyeGroup,[-s*0.044,0.008,0.109],[0.014,0.022,0.007],ivory);
    r.tube(head,[[s*0.055,0.137,0.399],[s*0.16,0.242,0.36],[s*0.28,0.257,0.29]],0.044,color);
    r.oval(head,[s*0.155,-0.153,0.329],[0.192,0.134,0.097],skin);
    r.cylinder(driver,[s*0.18,-0.01,0.04],[s*0.20,-0.055,0.39],0.091,0.086,color);
    r.oval(driver,[s*0.19,-0.075,0.42],[0.135,0.126,0.22],'#e32c37');
    r.box(driver,[s*0.19,0.016,0.455],[0.227,0.041,0.072],sonic ? ivory : silver);
    r.box(driver,[s*0.298,-0.016,0.438],[0.04,0.079,0.073],gold);
    r.tube(driver,[[s*0.226,0.30,-0.01],[s*0.341,0.12,0.11],[s*0.25,0.22,0.39]],0.067,sonic ? skin : color);
    r.cylinder(driver,[s*0.285,0.183,0.30],[s*0.259,0.211,0.365],0.092,0.103,ivory);
    r.oval(driver,[s*0.237,0.22,0.406],sonic?[0.121,0.115,0.129]:[0.144,0.142,0.148],ivory);
    if(!sonic)for(const k of [-1,1])r.cylinder(driver,[s*0.258+k*0.047,0.244,0.50],[s*0.259+k*0.048,0.271,0.62],0.036,0.002,ivory);
  }
  r.oval(head,[0,-0.089,0.4],[0.11,0.094,0.081],skin);
  r.oval(head,[0,-0.062,0.478],[0.10,0.072,0.087],'#10131b');
  r.tube(head,[[0.097,-0.203,0.42],[0.154,-0.214,0.426],[0.225,-0.185,0.420],[0.25,-0.152,0.409]],0.009,'#6d4435');
  return head;
}

function steve(r: Model, driver: THREE.Group) {
  const skin='#b88464', shirt='#00a3ad';
  r.box(driver,[0,0.16,0],[0.59,0.62,0.37],shirt);
  r.box(driver,[0.13,-0.15,0.05],[0.22,0.10,0.28],shirt);
  const head=r.group(driver,[0,0.80,0]);
  r.box(head,[0,0,0],[0.65,0.65,0.65],skin);
  r.box(head,[0,0.28,0],[0.655,0.10,0.655],'#4a2e1b');
  r.box(head,[0,0.101,-0.31],[0.652,0.33,0.046],'#4a2e1b');
  const face=new THREE.MeshStandardMaterial({map:getTexture('steve'),roughness:0.94});
  r.put(head,new THREE.PlaneGeometry(0.651,0.651),face,[0,0,0.328]);
  for(const s of [-1,1]) {
    r.box(head,[s*0.326,0.14,-0.12],[0.015,0.23,0.36],'#4a2e1b');
    r.box(driver,[s*0.20,-0.11,0.14],[0.24,0.21,0.58],'#3c44aa');
    r.box(driver,[s*0.20,-0.12,0.43],[0.25,0.19,0.15],'#343740');
    r.box(driver,[s*0.345,0.195,0],[0.20,0.23,0.26],shirt);
    r.box(driver,[s*0.345,0.09,0.075],[0.195,0.255,0.22],skin);
    r.box(driver,[s*0.298,0.105,0.28],[0.214,0.189,0.39],skin);
  }
  return head;
}

function daredevil(r: Model,driver: THREE.Group) {
  const gloves='#ffd426', flame='#e42237';
  r.oval(driver,[0,0.13,0],[0.285,0.34,0.22],ivory);
  r.box(driver,[0,0.14,0.207],[0.07,0.47,0.031],flame);
  const head=r.group(driver,[0,0.74,0]);
  const shell=r.paint('#fffaf1',0.09,0.22);
  const helmet = new THREE.MeshStandardMaterial({map:getTexture('helmet'),roughness:0.23,metalness:0.1});
  const cap = r.oval(head,[0,0,0],[0.461,0.441,0.415],helmet);
  cap.rotation.y=-Math.PI/2;
  const stripePoints:Point[]=[];
  for(let i=0;i<=20;i++) {
    const t=-0.8+i/20*3.48;
    stripePoints.push([0,Math.sin(t)*0.441,Math.cos(t)*0.414]);
  }
  r.tube(head,stripePoints,0.052,flame,25);
  r.oval(head,[0,-0.039,0.260],[0.405,0.26,0.183],shell);
  const visor=r.paint('#192939',0.45,0.14);
  visor.transparent=true; visor.opacity=0.92;
  r.oval(head,[0,0.016,0.306],[0.388,0.195,0.155],visor);
  r.tube(head,[[-0.30,0.108,0.378],[-0.17,0.132,0.426],[0.03,0.124,0.44]],0.011,'#8fa7b4');
  r.oval(head,[0,-0.185,0.288],[0.252,0.101,0.145],shell);
  for(const s of [-1,1]) {
    r.oval(head,[s*0.42,-0.03,0.034],[0.05,0.14,0.15],shell);
    r.cylinder(head,[s*0.445,-0.009,0.093],[s*0.47,-0.009,0.093],0.05,0.05,flame);
    r.tube(driver,[[s*0.224,0.24,0],[s*0.34,0.09,0.12],[s*0.26,0.20,0.37]],0.087,ivory);
    r.tube(driver,[[s*0.275,0.26,0.02],[s*0.39,0.095,0.122],[s*0.285,0.21,0.35]],0.022,flame);
    r.oval(driver,[s*0.24,0.21,0.405],[0.12,0.125,0.14],gloves);
    r.cylinder(driver,[s*0.182,-0.024,0],[s*0.18,-0.047,0.318],0.105,0.096,ivory);
    r.box(driver,[s*0.184,0.044,0.183],[0.045,0.051,0.28],flame);
    r.oval(driver,[s*0.18,-0.065,0.392],[0.124,0.13,0.20],gloves);
  }
  return head;
}

export function buildCharacter(id: CharacterId) {
  const rig = new Model(), car = rig.group(rig.root,[0,0,0]);
  let tnt: THREE.Group | undefined;
  if(id==='sonic') speedStar(rig,car);
  else if(id==='knuckles') buggy(rig,car);
  else if(id==='steve') tnt=minecart(rig,car);
  else if(id==='luma'||id==='brasa'||id==='pixel'||id==='volt') originalKart(rig,car,id);
  else stuntCar(rig,car);
  cockpit(rig,car,id);
  const height = id==='knuckles' ? 0.79 : id==='steve' ? 0.80 : 0.69;
  const driver = rig.group(car,[0,height,-0.095]);
  const head = id==='steve' ? steve(rig,driver) : id==='kick' ? daredevil(rig,driver) : id==='luma'||id==='brasa'||id==='pixel'||id==='volt' ? originalDriver(rig,driver,id) : animal(rig,driver,id);
  const radius = id==='knuckles' ? 0.425 : id==='steve' ? 0.29 : 0.335;
  const wheels = [-1,1].flatMap(side => [-1,1].map(end => {
    const rear = end < 0, front = !rear;
    const size = rear ? radius * 1.06 : radius;
    const x = side*(id==='knuckles'?0.876: id==='steve'?0.69:0.835), z=end*(id==='steve'?0.79:0.86);
    const parts = wheel(rig,id,x,z,size,(id==='knuckles'?0.355:0.272)*(rear?1.15:1));
    return { ...parts, front, radius:size };
  }));
  const flames = rig.group(car,[0,0,0]);
  const color = id==='sonic'?'#59dfff':id==='steve'?'#ff792e':id==='luma'?'#69e6e2':id==='brasa'?'#ff7548':id==='pixel'?'#9bda63':id==='volt'?'#d88cff':'#ffae3d';
  for(const s of [-1,1]) {
    if(id==='kick') rig.cylinder(flames,[s*0.55,1.02,-1.09],[s*0.55,1.40,-1.09],0.052,0,rig.paint(color,0,0.3,2.5));
    else if(id==='knuckles') rig.cylinder(flames,[s*0.64,1.13,-0.99],[s*0.66,1.47,-1.05],0.068,0,rig.paint(color,0,0.3,2.5));
    else rig.cylinder(flames,[s*0.43,0.53,-1.32],[s*0.43,0.53,-1.88],0.102,0,rig.paint(color,0,0.3,2.5));
  }
  flames.visible = false;
  rig.batch(rig.root);
  let animation = 0;
  return { root:rig.root, update(dt:number,speed:number,steer:number,drift:number,boost:boolean) {
    animation += dt;
    const ease = 1-Math.exp(-12*dt);
    for(const wheel of wheels) {
      wheel.spin.rotation.x += speed*dt/wheel.radius;
      if(wheel.front) wheel.pivot.rotation.y = THREE.MathUtils.lerp(wheel.pivot.rotation.y,steer*0.48,ease);
    }
    head.rotation.y = THREE.MathUtils.lerp(head.rotation.y,steer*0.34,ease);
    driver.rotation.z = THREE.MathUtils.lerp(driver.rotation.z,steer*Math.min(1,Math.abs(speed)/12)*(drift?0.18:0.10),ease);
    car.position.y = Math.min(1,Math.abs(speed)/10)*Math.sin(animation*21)*0.009;
    flames.visible=boost;
    if(boost) flames.scale.setScalar(0.99+Math.sin(animation*53)*0.022);
    if(tnt) tnt.scale.setScalar(boost ? 1.02+0.033*Math.sin(animation*22) : 1);
  }};
}

export function disposeModel(group: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  group.traverse(node => {
    if(node instanceof THREE.Mesh || node instanceof THREE.Line || node instanceof THREE.Points) {
      geos.add(node.geometry);
      const list: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material];
      list.forEach(m=>materials.add(m));
    }
  });
  geos.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose());
}
