import * as THREE from "three";
import { DRIVERS } from "../data/game";
import type { CharacterId, EngineClass, InputState, ItemType, LapCount, TrackId } from "../types/game";
import type { Course } from "./trackData";

export interface VehiclePhysicsState {
  distance: number;
  t: number;
  lane: number;
  speed: number;
  sideways: number;
  heading: number;
  steer: number;
  height: number;
  verticalSpeed: number;
  airborne: boolean;
  airborneTime: number;
  surface: "asphalt" | "offroad" | "boost" | "lava";
  velocity: THREE.Vector3;
  nitro: number;
  boosting: boolean;
  turboTime: number;
  peelOutTime: number;
  charge: number;
  drifting: boolean;
  shield: number;
  spin: number;
  rescue: number;
  rings: number;
}

export interface RacerData extends VehiclePhysicsState {
  id: CharacterId;
  gridSlot: number;
  lap: number;
  laps: number[];
  lapStart: number;
  finishTime: number | null;
  checkpoint: number;
  recoveryDistance: number;
  item: ItemType | null;
  roulette: number;
  previousItemButton: boolean;
  wallCooldown: number;
  padCooldown: number;
  rampCooldown: number;
}

export interface DriveInput extends InputState {
  analog?: number;
  throttle?: number;
  brakePressure?: number;
  pace?: number;
}

export const neutralInput = (): DriveInput => ({
  accelerate: false, brake: false, left: false, right: false,
  drift: false, nitro: false, item: false,
});

export type RaceEvent =
  | { type: "ring" | "item" | "turbo" | "shield" | "jump" | "land" | "rescue" | "finish" | "lap" | "impact" | "noTarget"; id: CharacterId }
  | { type: "emp"; id: CharacterId; target: CharacterId; blocked: boolean }
  | { type: "pickup"; kind: "rings" | "boxes"; index: number; visible: boolean };

const clamp = THREE.MathUtils.clamp;
const mod = THREE.MathUtils.euclideanModulo;
const samples = 960;
const gravity = 20;
const checkpointCount = 16;
const itemPool: ItemType[] = ["turbo", "shield", "emp"];

export function engineMultiplier(engineClass: EngineClass) {
  return engineClass === 50 ? 0.78 : engineClass === 150 ? 1.22 : 1;
}

export function baseTopSpeed(id: CharacterId, engineClass: EngineClass = 100) {
  return (32 + DRIVERS[id].stats[0] * 1.65) * engineMultiplier(engineClass);
}

export class PhysicsEngine {
  readonly racers: RacerData[];
  readonly events: RaceEvent[] = [];
  private readonly frames: ReturnType<Course["frame"]>[];
  private readonly turns: number[];
  private readonly ringTimers: number[];
  private readonly boxTimers: number[];
  private readonly lastContact = new Map<number, number>();

  constructor(readonly course: Course, readonly track: TrackId, ids: CharacterId[], readonly engineClass: EngineClass = 100, readonly totalLaps: LapCount = 3) {
    this.frames = Array.from({ length: samples }, (_, i) => course.frame(i / samples));
    this.turns = this.frames.map((f, i) => {
      const ahead = this.frames[(i + 2) % samples].forward;
      const before = this.frames[mod(i - 2, samples)].forward;
      return f.right.dot(ahead.clone().sub(before)) / (4 * course.length / samples);
    });
    this.ringTimers = course.rings.map(() => 0);
    this.boxTimers = course.boxes.map(() => 0);
    this.racers = ids.map((id, slot) => {
      const distance = -3 - Math.floor(slot / 2) * 4.4;
      return {
        id, gridSlot: slot, distance, t: mod(distance / course.length, 1),
        lane: slot % 2 === 0 ? -1.65 : 1.65, speed: 0, sideways: 0, heading: 0,
        steer: 0, height: 0, verticalSpeed: 0, airborne: false, airborneTime: 0,
        surface: "asphalt", velocity: new THREE.Vector3(), nitro: 0.58,
        boosting: false, turboTime: 0, peelOutTime: 0, charge: 0, drifting: false, shield: 0,
        spin: 0, rescue: 0, rings: 0, lap: 1, laps: [], lapStart: 0,
        finishTime: null, checkpoint: 0, recoveryDistance: distance,
        item: null, roulette: 0, previousItemButton: false, wallCooldown: 0,
        padCooldown: 0, rampCooldown: 0,
      };
    });
  }

  curvature(t: number) {
    const scaled = mod(t, 1) * samples;
    const i = Math.floor(scaled) % samples;
    return THREE.MathUtils.lerp(this.turns[i], this.turns[(i + 1) % samples], scaled % 1);
  }

  get standings() {
    return this.racers.slice().sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.distance - a.distance || a.gridSlot - b.gridSlot;
    });
  }

  private frameAt(t: number) {
    return this.frames[Math.round(mod(t, 1) * samples) % samples];
  }

  private distanceSince(t: number, marker: number) {
    return (mod(t - marker + 0.5, 1) - 0.5) * this.course.length;
  }

  private openEdge(t: number) {
    return this.track === "caldera" && (
      (t >= 0.32 && t <= 0.355) || (t >= 0.60 && t <= 0.635) ||
      this.course.gaps.some(g => this.distanceSince(t, g.start) >= -8 && this.distanceSince(t, g.end) <= 11)
    );
  }

  private floorMissing(t: number, lane: number, width: number) {
    if (this.track !== "caldera") return false;
    return this.course.gaps.some(g => t >= g.start && t <= g.end) ||
      (Math.abs(lane) > width + 0.65 && this.openEdge(t));
  }

  step(dt: number, inputs: ReadonlyMap<CharacterId, DriveInput>, elapsed: number) {
    const h = clamp(dt, 0, 0.05);
    if (h === 0) return;
    this.events.length = 0;
    this.tickPickups("rings", this.ringTimers, h);
    this.tickPickups("boxes", this.boxTimers, h);
    for (const r of this.racers) {
      if (r.finishTime !== null) continue;
      const input = inputs.get(r.id);
      if (input) this.drive(r, input, h, elapsed);
    }
    this.resolveContacts(elapsed);
  }

  private tickPickups(kind: "rings" | "boxes", timers: number[], dt: number) {
    for (let i = 0; i < timers.length; i += 1) {
      if (timers[i] <= 0) continue;
      timers[i] = Math.max(0, timers[i] - dt);
      if (timers[i] === 0) this.events.push({ type: "pickup", kind, index: i, visible: true });
    }
  }

  private drive(r: RacerData, input: DriveInput, dt: number, elapsed: number) {
    if (r.rescue > 0) {
      r.rescue = Math.max(0, r.rescue - dt);
      if (r.rescue === 0) {
        r.distance = r.recoveryDistance;
        r.t = mod(r.distance / this.course.length, 1);
        r.lane = 0; r.speed = 9; r.heading = 0; r.sideways = 0;
        r.height = 0; r.airborne = false; r.verticalSpeed = 0; r.airborneTime = 0;
        r.surface = "asphalt"; r.velocity.set(0, 0, 0);
      }
      return;
    }
    r.shield = Math.max(0, r.shield - dt);
    r.spin = Math.max(0, r.spin - dt);
    r.turboTime = Math.max(0, r.turboTime - dt);
    r.peelOutTime = Math.max(0, r.peelOutTime - dt);
    r.padCooldown = Math.max(0, r.padCooldown - dt);
    r.wallCooldown = Math.max(0, r.wallCooldown - dt);
    r.rampCooldown = Math.max(0, r.rampCooldown - dt);
    if (r.roulette > 0) {
      r.roulette = Math.max(0, r.roulette - dt);
      if (r.roulette === 0) r.item = itemPool[Math.floor(Math.random() * itemPool.length)];
    }
    if (input.item && !r.previousItemButton && r.item !== null && r.spin === 0) this.useItem(r);
    r.previousItemButton = input.item;

    const stats = DRIVERS[r.id].stats;
    const frame = this.frameAt(r.t);
    const turn = this.curvature(r.t);
    const spinning = r.spin > 0;
    // A +Z-facing kart sees the positive track cross-section on its left.
    const steer = spinning ? 0 : input.analog ?? Number(input.left) - Number(input.right);
    r.steer = THREE.MathUtils.damp(r.steer, steer, input.drift ? 12 : 9, dt);
    const driftNow = input.drift && Math.abs(r.steer) > 0.13 && r.speed > 10 && !r.airborne && !spinning;
    const chargeRate = r.id === "steve" ? 1.25 : 1;
    if (driftNow) {
      r.charge = Math.min(3, r.charge + dt * chargeRate * (0.9 + 0.24 * Math.abs(r.steer)));
    } else if (r.drifting) {
      const stage = Math.floor(r.charge);
      if (stage > 0 && !spinning) {
        r.turboTime = Math.max(r.turboTime, 0.35 + stage * 0.43);
        if (stage === 3 && r.id === "sonic") r.peelOutTime = r.turboTime;
        this.events.push({ type: "turbo", id: r.id });
      }
      r.charge = 0;
    }
    r.drifting = driftNow;
    const manualNitro = input.nitro && r.nitro > 0 && !spinning && r.speed >= 4;
    r.boosting = (manualNitro || r.turboTime > 0) && !spinning;
    if (manualNitro) r.nitro = Math.max(0, r.nitro - dt * 0.24);
    else if (!input.nitro || driftNow) {
      r.nitro = Math.min(1, r.nitro + dt * (driftNow ? 0.115 * chargeRate : 0.014));
    }

    const offroad = Math.abs(r.lane) > frame.width + 0.12 && !r.airborne;
    r.surface = offroad ? "offroad" : "asphalt";
    const terrainFactor = offroad && r.id !== "knuckles" ? 0.48 + stats[4] * 0.038 : 1;
    const peelOut = r.id === "sonic" && (manualNitro || r.peelOutTime > 0);
    const nitroFactor = r.boosting ? 1.23 * (peelOut ? 1.12 : 1) : 1;
    const gripFactor = driftNow && r.id !== "kick" ? 0.94 : 1;
    const limit = baseTopSpeed(r.id) * (1 + r.rings * 0.005) *
      nitroFactor * terrainFactor * gripFactor * (input.pace ?? 1);
    const acceleration = (9 + stats[1] * 1.1) * engineMultiplier(this.engineClass) * (1 - 0.55 * Math.max(0, r.speed) / limit);
    const throttle = r.boosting ? 1 : input.throttle ?? Number(input.accelerate);
    const brakePressure = input.brakePressure ?? Number(input.brake);
    if (!spinning) r.speed += Math.max(0, acceleration) * throttle * dt;
    if (r.boosting) r.speed += 17 * dt;
    if (!spinning) r.speed -= (r.speed > 1 ? 31 : 8) * brakePressure * dt;
    if (throttle === 0 && brakePressure === 0) {
      r.speed = THREE.MathUtils.damp(r.speed, 0, 0.19, dt);
    }
    if (spinning) r.speed = THREE.MathUtils.damp(r.speed, 5, 1.2, dt);
    if (r.speed > limit) r.speed = THREE.MathUtils.damp(r.speed, limit, offroad ? 2.6 : 1.7, dt);
    r.speed = clamp(r.speed, -8, Math.max(limit, r.speed - dt * 1.8));

    const steeringAngle = driftNow ? (r.id === "kick" ? 0.87 : 0.67) : 0.38 + stats[2] * 0.012;
    const targetAngle = r.steer * steeringAngle;
    r.heading = THREE.MathUtils.damp(r.heading, targetAngle, r.airborne ? 1.1 : driftNow ? 3.7 : 6.4, dt);
    const lateralGrip = r.airborne ? 0.5 : (driftNow ? 3.1 : 6.2) * (0.8 + stats[2] * 0.035);
    r.sideways = THREE.MathUtils.damp(r.sideways, r.speed * Math.sin(r.heading), lateralGrip, dt);
    r.sideways -= turn * r.speed * r.speed * (r.airborne ? 0.56 : 0.72) * dt;
    const previous = r.distance;
    r.distance += r.speed * Math.max(0.75, Math.cos(r.heading * 0.8)) * dt;
    r.t = mod(r.distance / this.course.length, 1);
    r.lane += r.sideways * dt;
    const next = this.frameAt(r.t);
    const wall = next.width + 3.3 - 0.85;
    if (Math.abs(r.lane) > wall && !this.openEdge(r.t)) {
      const sign = Math.sign(r.lane);
      r.lane = sign * wall;
      if (r.sideways * sign > 0.7) {
        if (r.wallCooldown === 0 && Math.abs(r.sideways) > 2.4) {
          r.speed *= 0.83;
          r.wallCooldown = 0.6;
          this.events.push({ type: "impact", id: r.id });
        }
        r.sideways *= -0.42;
        r.heading *= 0.5;
      }
    }
    this.vertical(r, previous, next.width, dt);
    if (r.rescue > 0) return;
    r.velocity.copy(next.forward).multiplyScalar(r.speed).addScaledVector(next.right, r.sideways);
    r.velocity.y += r.verticalSpeed;
    this.collect(r);
    this.checkProgress(r, previous, elapsed, dt);
  }

  private vertical(r: RacerData, prev: number, width: number, dt: number) {
    const priorT = mod(prev / this.course.length, 1);
    const volcanic = this.track === "caldera";
    let floor = 0;
    for (const ramp of this.course.ramps) {
      if (!volcanic && Math.abs(r.lane - ramp.lane) > 2.4) continue;
      const remaining = -this.distanceSince(r.t, ramp.t);
      const rise = volcanic ? 1.6 : 1.2;
      if (remaining >= 0 && remaining <= 7) floor = Math.max(floor, rise * (1 - remaining / 7));
      const crossed = remaining <= 0 && this.distanceSince(priorT, ramp.t) < 0 && remaining > -3;
      if (crossed && r.rampCooldown === 0 && !r.airborne && r.speed > 4) {
        r.height = rise;
        r.verticalSpeed = 2.1 + r.speed * rise / 7;
        r.airborne = true; r.rampCooldown = 0.9; r.airborneTime = 0;
        this.events.push({ type: "jump", id: r.id });
      }
    }
    const missing = this.floorMissing(r.t, r.lane, width);
    if (missing) {
      r.surface = "lava";
      r.airborne = true;
    }
    if (r.airborne) {
      r.airborneTime += dt;
      r.verticalSpeed -= gravity * dt;
      r.height += r.verticalSpeed * dt;
      if (r.height < -2.7 || (!missing && r.height < -0.8)) {
        r.rescue = 1.2; r.boosting = false; r.drifting = false; r.speed = 0;
        r.charge = 0; r.turboTime = 0; r.peelOutTime = 0; r.spin = 0;
        this.events.push({ type: "rescue", id: r.id });
      } else if (!missing && r.height <= floor && r.verticalSpeed <= 0) {
        if (r.airborneTime > 0.22) {
          this.events.push({ type: "land", id: r.id });
          if (r.id === "kick") {
            r.turboTime = Math.max(1.2, r.turboTime);
            this.events.push({ type: "turbo", id: r.id });
          }
        }
        r.height = floor; r.verticalSpeed = 0; r.airborne = false; r.airborneTime = 0;
      }
    } else {
      r.height = floor;
    }
  }

  private collect(r: RacerData) {
    if (r.height < -0.2 || r.height > 3.7) return;
    const onPad = this.course.pads.some(p =>
      Math.abs(this.distanceSince(r.t, p.t)) < 2.4 && Math.abs(r.lane - p.lane) < 2.2);
    if (onPad) r.surface = "boost";
    if (onPad && r.padCooldown === 0) {
      r.turboTime = Math.max(1, r.turboTime);
      r.nitro = Math.min(1, r.nitro + 0.08);
      r.padCooldown = 0.6;
      this.events.push({ type: "turbo", id: r.id });
    }
    this.pick(r, "rings", this.ringTimers);
    if (!r.item && r.roulette === 0) this.pick(r, "boxes", this.boxTimers);
  }

  private pick(r: RacerData, kind: "rings" | "boxes", timers: number[]) {
    const entries = this.course[kind];
    for (let i = 0; i < entries.length; i += 1) {
      const p = entries[i];
      if (timers[i] > 0 || Math.abs(this.distanceSince(r.t, p.t)) > 1.55 || Math.abs(r.lane - p.lane) > 1.55) continue;
      timers[i] = kind === "rings" ? 7 : 3.5;
      this.events.push({ type: "pickup", kind, index: i, visible: false });
      if (kind === "rings") {
        r.rings = Math.min(10, r.rings + 1);
        this.events.push({ type: "ring", id: r.id });
      } else {
        r.roulette = 0.76;
        this.events.push({ type: "item", id: r.id });
        break;
      }
    }
  }

  private useItem(r: RacerData) {
    const item = r.item;
    if (item === "turbo") {
      r.turboTime = 3; r.nitro = 1;
      if (r.id === "sonic") r.peelOutTime = r.turboTime;
      r.speed = Math.max(r.speed, baseTopSpeed(r.id) * 1.22 * (r.id === "sonic" ? 1.12 : 1));
      this.events.push({ type: "turbo", id: r.id });
    } else if (item === "shield") {
      r.shield = 6;
      this.events.push({ type: "shield", id: r.id });
    } else if (item === "emp") {
      const order = this.standings;
      const rank = order.indexOf(r);
      const target = order.slice(0, rank).reverse().find(v => v.finishTime === null && v.rescue === 0);
      if (!target) {
        this.events.push({ type: "noTarget", id: r.id });
        return;
      }
      if (target.shield === 0) {
        target.spin = 1.5; target.speed *= 0.6; target.charge = 0;
        target.turboTime = 0; target.boosting = false;
      }
      this.events.push({ type: "emp", id: r.id, target: target.id, blocked: target.shield > 0 });
    }
    r.item = null;
  }

  private checkProgress(r: RacerData, previous: number, elapsed: number, dt: number) {
    if (r.height < -0.1 || r.distance <= previous) return;
    while (r.checkpoint < this.totalLaps * checkpointCount) {
      const marker = (r.checkpoint + 1) * this.course.length / checkpointCount;
      if (r.distance < marker) break;
      r.checkpoint += 1;
      if (!this.floorMissing(r.t, 0, this.frameAt(r.t).width)) r.recoveryDistance = marker;
      if (r.checkpoint % checkpointCount !== 0) continue;
      const crossedAt = elapsed - dt + dt * clamp((marker - previous) / (r.distance - previous), 0, 1);
      r.laps.push(crossedAt - r.lapStart);
      r.lapStart = crossedAt;
      if (r.checkpoint >= this.totalLaps * checkpointCount) {
        r.finishTime = crossedAt; r.boosting = false;
        this.events.push({ type: "finish", id: r.id });
      } else {
        r.lap = Math.floor(r.checkpoint / checkpointCount) + 1;
        this.events.push({ type: "lap", id: r.id });
      }
    }
  }

  private resolveContacts(time: number) {
    for (let i = 0; i < this.racers.length; i += 1) {
      const a = this.racers[i];
      if (a.rescue > 0 || a.finishTime !== null) continue;
      for (let j = i + 1; j < this.racers.length; j += 1) {
        const b = this.racers[j];
        if (b.rescue > 0 || b.finishTime !== null || Math.abs(a.height - b.height) > 1.55) continue;
        const dz = this.distanceSince(b.t, a.t);
        const dx = b.lane - a.lane;
        if (Math.abs(dz) >= 3.2 || Math.abs(dx) >= 2.13) continue;
        const radius = Math.hypot(dx / 2.13, dz / 3.2);
        if (radius >= 1) continue;
        const length = Math.hypot(dx / (2.13 * 2.13), dz / (3.2 * 3.2));
        const nx = length < 0.0001 ? (a.gridSlot < b.gridSlot ? 1 : -1) : dx / (2.13 * 2.13 * length);
        const nz = length < 0.0001 ? 0 : dz / (3.2 * 3.2 * length);
        const ma = 45 + DRIVERS[a.id].stats[3] * 11;
        const mb = 45 + DRIVERS[b.id].stats[3] * 11;
        // Separate on the shoulder axis so a collision cannot advance a checkpoint.
        const correction = (1 - radius) * 2.13;
        a.lane -= nx * correction * mb / (ma + mb);
        b.lane += nx * correction * ma / (ma + mb);
        const key = i * this.racers.length + j;
        if (time - (this.lastContact.get(key) ?? -2) < 0.3) continue;
        const closing = (a.sideways - b.sideways) * nx + (a.speed - b.speed) * nz;
        const shield = a.shield > 0 || b.shield > 0;
        if (closing <= 0.5 && !shield) continue;
        const brute = Math.abs(nx) > 0.55 && (a.id === "knuckles" || b.id === "knuckles") ? 2 : 1;
        const impulse = 1.65 * Math.max(0, closing) * brute / (1 / ma + 1 / mb);
        a.sideways -= nx * impulse / ma; b.sideways += nx * impulse / mb;
        a.speed -= nz * impulse / ma; b.speed += nz * impulse / mb;
        if (a.shield > 0 && b.shield === 0) { b.sideways += nx * 13; b.speed += nz * 13; }
        if (b.shield > 0 && a.shield === 0) { a.sideways -= nx * 13; a.speed -= nz * 13; }
        this.lastContact.set(key, time);
        this.events.push({ type: "impact", id: a.id }, { type: "impact", id: b.id });
      }
    }
  }
}
