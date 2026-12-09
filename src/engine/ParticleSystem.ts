import * as THREE from 'three'
import type { CharacterId, ParticleConfig, Quality } from '@/types/game'

type Shape = 'smoke' | 'spark' | 'voxel' | 'ring' | 'star' | 'skid' | 'bolt'
interface Particle extends ParticleConfig {
  remaining: number
  position: THREE.Vector3
  velocity: THREE.Vector3
  yaw: number
}
const traits: Record<CharacterId, [Shape, number]> = {
  sonic: ['ring', 0x5affff], knuckles: ['voxel', 0xc85638], steve: ['voxel', 0xffb238], kick: ['star', 0xffef8c],
  luma: ['star', 0x69e6e2], brasa: ['spark', 0xff7548], pixel: ['voxel', 0x9bda63], volt: ['bolt', 0xd88cff]
}
function profile(points: number[][]) {
  const shape = new THREE.Shape()
  points.forEach(([x, y], i) => i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y))
  shape.closePath()
  return new THREE.ShapeGeometry(shape)
}
export class ParticleSystem {
  private buckets = new Map<Shape, { mesh: THREE.InstancedMesh, slots: Particle[], cursor: number }>()
  private transform = new THREE.Object3D()
  private color = new THREE.Color()
  private elapsed: Record<CharacterId, number> = { sonic: 0, knuckles: 0, steve: 0, kick: 0, luma: 0, brasa: 0, pixel: 0, volt: 0 }
  constructor(private scene: THREE.Scene, quality: Quality) {
    const star = Array.from({ length: 10 }, (_, i) => {
      const a = i * Math.PI / 5
      const r = i % 2 ? .22 : .52
      return [r * Math.sin(a), r * Math.cos(a)]
    })
    const geometries: Record<Shape, THREE.BufferGeometry> = {
      smoke: new THREE.IcosahedronGeometry(.5, 0), spark: new THREE.OctahedronGeometry(.5),
      voxel: new THREE.BoxGeometry(.78, .78, .78), ring: new THREE.TorusGeometry(.44, .075, 4, 14),
      star: profile(star), bolt: profile([[-.1,.52],[.25,.46],[.02,.06],[.23,.06],[-.26,-.55],[-.04,-.06],[-.25,-.06]]),
      skid: new THREE.PlaneGeometry(.23, .85).rotateX(-Math.PI / 2)
    }
    for (const shape of Object.keys(geometries) as Shape[]) {
      const capacity = (shape === 'skid' ? 260 : 72) * (quality === 'low' ? 1 : quality === 'medium' ? 2 : 3)
      const mesh = new THREE.InstancedMesh(geometries[shape], new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide, transparent: shape === 'skid' || shape === 'smoke',
        opacity: shape === 'skid' ? .55 : shape === 'smoke' ? .45 : 1,
        depthWrite: shape !== 'skid' && shape !== 'smoke', polygonOffset: shape === 'skid', polygonOffsetFactor: -2
      }), capacity)
      mesh.count = 0
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      const slots = Array.from({ length: capacity }, () => ({ color: 0, life: 0, size: 0, remaining: 0, position: new THREE.Vector3(), velocity: new THREE.Vector3(), yaw: 0 }))
      this.buckets.set(shape, { mesh, slots, cursor: 0 })
      scene.add(mesh)
    }
  }

  private spawn(shape: Shape, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, yaw = 0) {
    const bucket = this.buckets.get(shape)!
    const p = bucket.slots[bucket.cursor++ % bucket.slots.length]
    p.position.set(x, y, z); p.velocity.set(vx, vy, vz)
    p.life = life; p.remaining = life; p.size = size; p.color = color; p.yaw = yaw
  }
  trail(id: CharacterId, position: THREE.Vector3, forward: THREE.Vector3, speed: number, driftLevel: number, boost: boolean, dt: number) {
    if (speed < 1 || (!boost && driftLevel <= 0)) return
    this.elapsed[id] += dt
    if (this.elapsed[id] < 1 / 32) return
    this.elapsed[id] %= 1 / 32
    const yaw = Math.atan2(forward.x, forward.z)
    for (const side of [-1, 1]) {
      const x = position.x - forward.x * 1.5 + forward.z * .79 * side
      const z = position.z - forward.z * 1.5 - forward.x * .79 * side
      const y = position.y
      if (driftLevel > 0) {
        this.spawn('skid', x, y + .035, z, 0, 0, 0, 4.8, 1, 0x121219, yaw)
        this.spawn('smoke', x, y + .18, z, side * .38, .8, -forward.z, .62, .55, 0xbec2cb)
        this.spawn('spark', x, y + .17, z, forward.z * side * 1.7, 1 + Math.random() * 2, -forward.x * side * 1.7, .33, .2, driftLevel >= 3 ? 0xbc63ff : driftLevel >= 2 ? 0xff9928 : 0x56c6ff)
      }
      if (boost) {
        this.spawn('spark', x, y + .48, z, -forward.x * 4, .38, -forward.z * 4, .22, .6, side > 0 ? 0xffb530 : 0x97edff, yaw)
        const [shape, color] = traits[id]
        this.spawn(shape, x, y + .54, z, -forward.x * 1.7, 1.3, -forward.z * 1.7, .52, id === 'sonic' ? .7 : .35, color, yaw)
        if (id === 'sonic' && side === 1) this.spawn('bolt', x, y + .48, z, 0, .7, 0, .4, .58, 0x529cff, yaw)
      }
    }
  }
  burst(position: THREE.Vector3, color: number) {
    for (let i = 0; i < 15; i++) {
      const a = i * Math.PI * 2 / 15
      this.spawn('spark', position.x, position.y + .7, position.z, Math.cos(a) * 5, Math.random() * 5, Math.sin(a) * 5, .45 + Math.random() * .25, .35, color)
    }
  }
  update(dt: number) {
    for (const [shape, { mesh, slots }] of this.buckets) {
      let count = 0
      for (const p of slots) {
        p.remaining -= dt
        if (p.remaining <= 0) continue
        p.position.addScaledVector(p.velocity, dt)
        if (shape === 'spark' || shape === 'voxel') p.velocity.y -= 5 * dt
        const fraction = p.remaining / p.life
        const scale = p.size * (shape === 'smoke' ? 1.9 - fraction : shape === 'skid' ? Math.min(1, fraction * 4) : .3 + .7 * fraction)
        this.transform.position.copy(p.position)
        this.transform.rotation.set(0, p.yaw, shape === 'star' || shape === 'voxel' ? fraction * 3 : 0)
        this.transform.scale.set(scale, scale, scale * (shape === 'spark' ? 1.8 : 1))
        this.transform.updateMatrix()
        mesh.setMatrixAt(count, this.transform.matrix)
        mesh.setColorAt(count++, this.color.setHex(p.color))
      }
      mesh.count = count
      if (count) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
  }
  dispose() {
    for (const { mesh } of this.buckets.values()) {
      this.scene.remove(mesh); mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose(); mesh.dispose()
    }
    this.buckets.clear()
  }
}
