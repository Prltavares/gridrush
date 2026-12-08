import * as THREE from 'three';
import type { TrackId } from '../types/game';

type Knot = [x: number, elevation: number, z: number];
const knots: Record<TrackId, Knot[]> = {
  valley: [
    [0, 1, 0], [0, 1.4, 47], [7, 2.4, 88], [33, 4, 117], [78, 5, 119],
    [109, 2.7, 95], [118, 1, 50], [140, 1.2, 24], [167, 3, 12], [175, 5, -18],
    [150, 6.5, -39], [121, 5.4, -35], [94, 3.8, -51], [96, 2, -86],
    [73, 2, -109], [30, 3.5, -110], [-1, 4, -92], [-14, 2.6, -63], [-3, 1.1, -33],
  ],
  metro: [
    [0, 2.5, 0], [0, 2.5, 55], [0, 2.5, 105], [6, 2.6, 139], [30, 3, 152],
    [54, 3.4, 135], [57, 4.5, 97], [76, 6, 80], [103, 6, 90], [129, 5.8, 81],
    [137, 4, 55], [120, 2.6, 35], [89, 2.2, 36], [71, 2.2, 18], [84, 2.7, -5],
    [141, 4, -22], [162, 4, -41], [152, 3.7, -62], [128, 3.4, -68], [96, 3, -50],
    [70, 2.5, -50], [52, 2.5, -78], [21, 2.5, -85], [1, 2.5, -58], [0, 2.5, -28],
  ],
  caldera: [
    [0, 7, 0], [0, 7, 39], [-13, 8, 68], [-6, 10.2, 99], [23, 11.5, 110],
    [55, 10, 96], [67, 8, 69], [88, 7, 65], [116, 8.8, 82], [145, 10, 66],
    [145, 9, 32], [123, 7.6, 11], [126, 6.7, -17], [151, 9, -39], [145, 10, -67],
    [112, 8, -84], [80, 5.7, -70], [68, 6, -41], [43, 6.6, -34], [30, 8, -55],
    [7, 9, -67], [-13, 8.7, -49], [-6, 7.6, -22],
  ],
};

export const wrapProgress = (t: number) => t - Math.floor(t);

export function createCourse(id: TrackId) {
  const curve = new THREE.CatmullRomCurve3(knots[id].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal');
  curve.arcLengthDivisions = 1800;
  const length = curve.getLength();
  function frame(t: number) {
    const u = wrapProgress(t);
    const point = curve.getPointAt(u);
    const forward = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3(forward.z, 0, -forward.x).normalize();
    const width = (id === 'valley' ? 7.35 : id === 'metro' ? 7.1 : 6.8) + Math.sin(u * Math.PI * 6 + 1.2) * 0.52 + Math.cos(u * Math.PI * 10) * 0.22;
    return { point, forward, right, width };
  }
  const ramps = id === 'valley' ? [{ t: 0.167, lane: -2.8 }, { t: 0.687, lane: 2.8 }]
    : id === 'caldera' ? [{ t: 0.172, lane: 0 }, { t: 0.458, lane: 0 }, { t: 0.779, lane: 0 }] : [];
  const pads = id === 'valley' ? ramps.map(({ t, lane }) => ({ t: t - 1.5 / length, lane }))
    : id === 'metro' ? [{ t: 0.021, lane: 0 }, { t: 0.061, lane: 0 }, { t: 0.104, lane: 0 }, { t: 0.63, lane: -2.5 }]
    : ramps.map(({ t }) => ({ t: t - 5 / length, lane: 0 }));
  const gaps = id === 'caldera' ? ramps.map(({ t }) => ({ start: t + 0.15 / length, end: t + 7.4 / length })) : [];
  const rings: { t: number; lane: number }[] = [];
  if (id === 'valley') {
    for (const [base, lane] of [[0.052, -2], [0.15, -2.8], [0.332, 2.4], [0.48, -3.1], [0.67, 2.8], [0.805, 0], [0.897, -1.8], [0.949, 2.3]]) {
      for (let i = 0; i < 5; i++) rings.push({ t: base + i * 3.5 / length, lane: lane + Math.sin(i * Math.PI / 4) * 0.35 });
    }
  }
  const boxes = [0.088, 0.29, 0.554, 0.871].flatMap(t => [-3.9, 0, 3.9].map(lane => ({ t, lane })));
  return { curve, length, frame, ramps, pads, gaps, rings, boxes };
}

export type Course = ReturnType<typeof createCourse>;
