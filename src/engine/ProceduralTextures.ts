import * as THREE from 'three';

export type TextureName = 'asphalt' | 'roughness' | 'dirt' | 'grass' | 'grid' | 'windows' | 'lava' | 'fissures' | 'steve' | 'helmet' | 'mystery' | 'finish' | 'waterfall' | 'timber' | 'banner' | 'chevron';
const atlas = new Map<TextureName, THREE.CanvasTexture>();

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** All maps are generated on first use, then shared across WebGL scenes. */
export function getTexture(name: TextureName): THREE.CanvasTexture {
  const cached = atlas.get(name);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  const size = name === 'steve' ? 16 : name === 'banner' ? 1024 : 512;
  canvas.width = size;
  canvas.height = name === 'banner' ? 128 : size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível para a pintura procedural.');
  const w = canvas.width, h = canvas.height;
  const rng = seededRandom(Array.from(name).reduce((s, c) => Math.imul(s, 31) + c.charCodeAt(0), 916));
  const paint = (color: string) => { ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); };
  const rect = (x: number, y: number, a: number, b: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(x, y, a, b); };
  const weave = (base: number, amplitude: number, tint: number[]) => {
    const image = ctx.createImageData(w, h);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = base + (rng() - 0.5) * amplitude + (rng() > 0.992 ? 35 : 0);
      image.data[i] = v * tint[0]; image.data[i + 1] = v * tint[1]; image.data[i + 2] = v * tint[2]; image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  };
  switch (name) {
    case 'asphalt':
      weave(129, 42, [0.96, 0.99, 1.05]);
      for (let i = 0; i < 1000; i++) rect(rng() * w, rng() * h, rng() * 3 + 1, 1, 'rgba(40,44,51,.21)');
      break;
    case 'roughness': weave(185, 95, [1, 1, 1]); break;
    case 'dirt':
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const side = w / 8;
        rect(x * side, y * side, side, side, (x + y) % 2 ? '#ae5b37' : '#d38c4d');
        rect(x * side + 3, y * side + 3, side - 7, 3, 'rgba(255,222,147,.13)');
        rect(x * side, (y + 1) * side - 4, side, 4, 'rgba(90,43,23,.13)');
      }
      for (let i = 0; i < 3500; i++) rect(rng() * w, rng() * h, 1 + rng() * 5, 2, 'rgba(98,53,31,.15)');
      break;
    case 'grass':
      paint('#89b94a');
      for (let i = 0; i < 10000; i++) {
        const c = rng() > 0.45 ? 'rgba(244,229,102,.19)' : 'rgba(26,92,57,.23)';
        rect(rng() * w, rng() * h, 1 + rng() * 3, 2 + rng() * 6, c);
      }
      break;
    case 'grid':
      paint('#090c22');
      for (let i = 0; i <= 8; i++) {
        rect(i * w / 8, 0, i % 4 ? 1.5 : 3, h, i % 4 ? '#202f5e' : '#395389');
        rect(0, i * h / 8, w, i % 4 ? 1.5 : 3, i % 4 ? '#27345e' : '#3c5485');
      }
      break;
    case 'windows':
      paint('#162239');
      for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
        const lit = rng();
        const color = lit < 0.42 ? '#1a2a40' : lit < 0.58 ? '#5178a4' : lit < 0.89 ? '#72dffa' : lit < 0.95 ? '#f6a5bf' : '#f4c37e';
        rect(x * 32 + 5, y * 16 + 3, 21, 6 + rng() * 3, color);
      }
      for (let i = 0; i < 5; i++) rect(i * w / 4, 0, 3, h, '#0d1831');
      break;
    case 'lava': {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const xx = x * Math.PI * 2 / w, yy = y * Math.PI * 2 / h;
        const phase = Math.sin(xx * 3 + 2 * Math.cos(yy)) + Math.cos(yy * 2 - Math.sin(xx * 2)) + 0.32 * Math.sin(yy * 5 + xx * 4);
        const edge = Math.exp(-4.6 * Math.abs(phase));
        const heat = (Math.sin(phase * 5) + 1) * 0.5;
        const k = (y * w + x) * 4;
        img.data[k] = 119 + heat * 72 + edge * 100; img.data[k + 1] = 23 + heat * 30 + edge * 178;
        img.data[k + 2] = 17 + edge * 57; img.data[k + 3] = 255;
      }
      ctx.putImageData(img, 0, 0); break;
    }
    case 'fissures':
      paint('#020102');
      for (let i = 0; i < 14; i++) {
        let x = rng() * w, y = rng() * h;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let s = 0; s < 8; s++) { x += rng() * 37 - 14; y += rng() * 19 - 3; ctx.lineTo(x, y); }
        ctx.strokeStyle = '#a13b27'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#efaf5b'; ctx.lineWidth = 1; ctx.stroke();
      }
      break;
    case 'steve':
      paint('#b88464');
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) rect(x, y, 2, 2, ['#bc8b70', '#b78160', '#b78668', '#bd8b69'][Math.floor(rng() * 4)]);
      rect(0, 0, 16, 4, '#4a2e1b'); rect(0, 4, 2, 3, '#50301f'); rect(14, 4, 2, 3, '#50301f');
      rect(2, 7, 4, 2, '#f3ede7'); rect(10, 7, 4, 2, '#f3ede7'); rect(4, 7, 2, 2, '#493b9e'); rect(10, 7, 2, 2, '#493b9e');
      rect(6, 9, 4, 2, '#9f664f'); rect(4, 12, 8, 3, '#644230'); rect(6, 12, 4, 1, '#a46758'); break;
    case 'helmet':
      paint('#ffffff'); rect(w * 0.475, 0, w * 0.05, h, '#e60012'); rect(w * 0.968, 0, w * 0.032, h, '#e60012'); rect(0, 0, w * 0.032, h, '#e60012'); break;
    case 'mystery': {
      const grad = ctx.createLinearGradient(0, 0, w, h); grad.addColorStop(0, '#98faff'); grad.addColorStop(0.48, '#4f6bff'); grad.addColorStop(1, '#f08aff');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c4fcff'; ctx.lineWidth = 21; ctx.strokeRect(19, 19, w - 38, h - 38);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = '1000 406px sans-serif'; ctx.fillText('?', w / 2, h * 0.79); break;
    }
    case 'finish':
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) rect(x * w / 8, y * h / 8, w / 8, h / 8, (x + y) % 2 ? '#1a222a' : '#faf5df');
      break;
    case 'waterfall':
      paint('#66dce1');
      for (let i = 0; i < 600; i++) rect(rng() * w, rng() * h, 1 + rng() * 6, 4 + rng() * 74, rng() > 0.5 ? 'rgba(237,255,245,.52)' : 'rgba(49,168,196,.36)');
      break;
    case 'timber':
      paint('#b98448');
      for (let i = 0; i < 550; i++) rect(rng() * w, rng() * h, 3 + rng() * 88, 1 + rng() * 3, 'rgba(95,58,38,.21)');
      for (let i = 0; i < 8; i++) { rect(0, i * h / 8, w, 4, '#5d483a'); rect(0, i * h / 8 + 4, w, 3, '#dab576'); }
      break;
    case 'banner':
      paint('#17272d');
      for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) if ((x + y) % 2 === 0) {
        rect(x * 32, y * 32, 32, 32, '#e3f39a'); rect(w - (x + 1) * 32, y * 32, 32, 32, '#e3f39a');
      }
      ctx.fillStyle = '#f8ffd7'; ctx.textAlign = 'center'; ctx.font = 'italic 900 82px sans-serif'; ctx.fillText('ASTRA  GP', w / 2, 92); break;
    case 'chevron':
      paint('#1b272c');
      for (let i = -1; i < 3; i++) {
        const a = i * w / 2;
        ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(a + w * 0.2, 0); ctx.lineTo(a + w * 0.48, h / 2);
        ctx.lineTo(a + w * 0.2, h); ctx.lineTo(a, h); ctx.lineTo(a + w * 0.27, h / 2); ctx.fillStyle = '#dff47b'; ctx.fill();
      }
      break;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = name === 'roughness' ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (name === 'steve') { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; }
  tex.anisotropy = 4;
  atlas.set(name, tex);
  return tex;
}
