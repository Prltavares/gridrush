import * as THREE from "three";
import type { CharacterId, RaceDifficulty } from "../types/game";
import { baseTopSpeed, type DriveInput, type PhysicsEngine, type RacerData } from "./PhysicsEngine";

const styles: Record<CharacterId, { pace: number; line: number; caution: number }> = {
  sonic: { pace: 0.94, line: -0.55, caution: 0.91 },
  knuckles: { pace: 0.93, line: 0.65, caution: 1.03 },
  steve: { pace: 0.92, line: -0.25, caution: 0.98 },
  kick: { pace: 0.95, line: 0.3, caution: 0.86 },
  luma: { pace: 0.94, line: -0.38, caution: 0.92 },
  brasa: { pace: 0.92, line: 0.55, caution: 1.04 },
  pixel: { pace: 0.93, line: -0.12, caution: 0.97 },
  volt: { pace: 0.95, line: 0.34, caution: 0.89 },
};

export class AIBotController {
  private chosenLane = 0;
  private nextDecision = 0;
  private nextItem = 0;
  private preparingDrift = false;
  private nitroRun = 0;
  private desiredSpeed = 33;
  private feedForward = 0;
  private crossingJump = false;

  constructor(private readonly id: CharacterId, private readonly difficulty: RaceDifficulty = 'normal') {}

  update(r: RacerData, world: PhysicsEngine, player: RacerData, dt: number, time: number, rubberBand: boolean): DriveInput {
    const style = styles[this.id];
    this.nextDecision -= dt;
    this.nitroRun = Math.max(0, this.nitroRun - dt);
    if (this.nextDecision <= 0) {
      const reactionScale = this.difficulty === 'hard' ? 0.72 : this.difficulty === 'easy' ? 1.3 : 1;
      this.nextDecision = (0.09 + r.gridSlot * 0.009) * reactionScale;
      const { course } = world;
      const look = 7 + Math.max(0, r.speed) * 0.48;
      const middle = THREE.MathUtils.euclideanModulo(r.t + look / course.length, 1);
      const far = THREE.MathUtils.euclideanModulo(r.t + (look + 12) / course.length, 1);
      const currentTurn = world.curvature(r.t);
      const turn = world.curvature(middle);
      const farTurn = world.curvature(far);
      const corner = Math.max(Math.abs(turn), Math.abs(farTurn) * 0.8, Math.abs(currentTurn) * 0.78);
      const width = course.frame(middle).width;
      const apex = Math.tanh(turn * 49) * width * 0.38;
      this.chosenLane = apex + style.line + Math.sin(time * 0.48 + r.gridSlot * 1.6) * 0.22;
      const distanceAhead = (t: number) => THREE.MathUtils.euclideanModulo(t - r.t, 1) * course.length;
      const ramp = course.ramps.find(p => distanceAhead(p.t) < look + 5);
      this.crossingJump = Boolean(ramp) && world.track === "caldera";
      if (this.crossingJump) this.chosenLane *= 0.18;
      else if (ramp && Math.abs(ramp.lane - r.lane) < 3.3) this.chosenLane = ramp.lane;
      else {
        const pickups = !r.item && r.roulette === 0 ? course.boxes : course.pads;
        let closest = look + 2;
        let laneDelta = Infinity;
        for (const pickup of pickups) {
          const ahead = distanceAhead(pickup.t);
          const delta = Math.abs(pickup.lane - r.lane);
          if (ahead < 2 || ahead > closest || delta > 4.2) continue;
          if (Math.abs(ahead - closest) < 0.1 && delta >= laneDelta) continue;
          this.chosenLane = THREE.MathUtils.lerp(this.chosenLane, pickup.lane, 0.91);
          closest = ahead;
          laneDelta = delta;
        }
      }
      let nearbyRival = false;
      for (const other of world.racers) {
        if (other === r || other.rescue > 0 || other.finishTime !== null) continue;
        const gap = distanceAhead(other.t);
        if (gap < 12 && Math.abs(other.lane - r.lane) < 3.1) {
          nearbyRival = true;
          if (gap > 0.6 && !this.crossingJump && r.speed >= other.speed - 3) {
            const side = other.lane > 1 ? -1 : other.lane < -1 ? 1 : r.gridSlot % 2 === 0 ? -1 : 1;
            this.chosenLane = other.lane + side * 2.85;
          }
        }
      }
      this.chosenLane = THREE.MathUtils.clamp(this.chosenLane, -width + 1, width - 1);
      this.feedForward = currentTurn * r.speed * r.speed * (this.preparingDrift ? 0.20 : 0.115);
      const cornerSpeed = Math.sqrt(23 / Math.max(0.004, corner * style.caution));
      this.desiredSpeed = THREE.MathUtils.clamp(cornerSpeed, this.crossingJump ? 18 : 15, baseTopSpeed(r.id, world.engineClass) * 1.28);
      this.preparingDrift = !this.crossingJump && r.speed > 15 && corner > (this.preparingDrift ? 0.010 : 0.017);
      if (!this.preparingDrift && r.nitro > (nearbyRival ? 0.42 : 0.68) &&
        corner < 0.012 && r.speed > 19 && this.nitroRun === 0) this.nitroRun = 1.05 + style.pace * 0.35;
    }

    const laneError = this.chosenLane - r.lane;
    const desiredLateral = laneError * 1.85 + this.feedForward - r.sideways * 0.35;
    const angle = this.preparingDrift ? (this.id === "kick" ? 0.87 : 0.67) : 0.48;
    const analog = THREE.MathUtils.clamp(desiredLateral / (Math.max(8, r.speed) * Math.sin(angle)), -1, 1);
    let item = false;
    if (r.item && time > this.nextItem) {
      const rank = world.standings.indexOf(r);
      const rivalNearby = world.racers.some(o => o !== r && Math.abs(o.distance - r.distance) < 16);
      item = (r.item === "emp" && rank > 0) || (r.item === "shield" && (rivalNearby || rank === 0)) ||
        (r.item === "turbo" && !this.preparingDrift && r.speed > 13);
      if (item) this.nextItem = time + 0.95;
    }
    const paceBonus = this.difficulty === 'hard' ? 0.12 : this.difficulty === 'easy' ? -0.12 : 0;
    const rubberBandStrength = this.difficulty === 'hard' ? 0.14 : this.difficulty === 'easy' ? 0.04 : 0.075;
    const gapAdjustment = rubberBand ? rubberBandStrength * Math.tanh((player.distance - r.distance) / 43) : 0;
    return {
      analog, accelerate: r.speed < this.desiredSpeed + 1.5,
      brake: r.speed > this.desiredSpeed + 3.6, left: analog < 0, right: analog > 0,
      drift: this.preparingDrift && Math.abs(analog) > 0.14,
      nitro: this.nitroRun > 0 && !this.preparingDrift && r.nitro > 0.06,
      item, pace: style.pace + paceBonus + gapAdjustment,
    };
  }
}
