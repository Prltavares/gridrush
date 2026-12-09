import * as THREE from "three";
import { DRIVER_IDS } from "../data/game";
import type { CameraMode, CharacterId, HUDState, InputState, RaceOptions, RaceResult, Settings, TrackId } from "../types/game";
import { AIBotController } from "./AIBotController";
import { buildCharacter, disposeModel } from "./CharacterBuilder";
import { ParticleSystem } from "./ParticleSystem";
import { PhysicsEngine, baseTopSpeed, neutralInput, type DriveInput, type RacerData } from "./PhysicsEngine";
import { SoundEngine } from "./SoundEngine";
import { GamepadInput } from "./GamepadInput";
import { buildTrack } from "./TrackBuilder";
import { createCourse, type Course } from "./trackData";

const keys: Record<string, keyof InputState> = {
  KeyW: "accelerate", ArrowUp: "accelerate", KeyS: "brake", ArrowDown: "brake",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "drift", ShiftLeft: "nitro", ShiftRight: "nitro", KeyF: "item", Enter: "item",
};
const views: CameraMode[] = ["chase", "hood", "wide"];
const step = 1 / 60;
const lightPalette = {
  valley: { sky: 0xe6f6ff, ground: 0x9aa567, sun: 0xffe3b6, intensity: 2.35 },
  metro: { sky: 0xc6cbfb, ground: 0x794290, sun: 0xffabd6, intensity: 1.75 },
  caldera: { sky: 0xf5c3ae, ground: 0xb74d2c, sun: 0xffa46c, intensity: 2.25 },
};

function shieldField() {
  return new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 n; varying vec3 eye; varying vec2 st;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        n = normalize(normalMatrix * normal); eye = -view.xyz; st = uv;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float clock; varying vec3 n; varying vec3 eye; varying vec2 st;
      void main() {
        float rim = pow(1. - max(dot(normalize(n), normalize(eye)), 0.), 2.2);
        float scan = pow(.5 + .5 * sin(80. * st.y - clock * 9.), 16.);
        gl_FragColor = vec4(mix(vec3(.01,.38,.88), vec3(.38,1.,1.), rim), .035 + rim * .78 + scan * .15);
      }`,
  }));
}

function rescueBeam() {
  return new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.1, 11, 22, 1, true), new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float clock; varying vec2 st;
      void main(){float line=pow(.5+.5*cos((st.y-clock*.8)*65.),12.);
      gl_FragColor=vec4(.1,.9,1.,(.12+line*.38)*(1.-smoothstep(.25,1.,st.y)));}`,
  }));
}

interface DriverVisual {
  car: ReturnType<typeof buildCharacter>;
  shield: ReturnType<typeof shieldField>;
  beam: ReturnType<typeof rescueBeam>;
}

interface Lightning {
  line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  from: CharacterId;
  to: CharacterId;
  life: number;
}

export class GameEngine {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(61, 1, 0.12, 1600);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sun: THREE.DirectionalLight;
  private readonly course: Course;
  private readonly trackScene: ReturnType<typeof buildTrack>;
  private readonly physics: PhysicsEngine;
  private readonly player: RacerData;
  private readonly visuals = new Map<CharacterId, DriverVisual>();
  private readonly bots = new Map<CharacterId, AIBotController>();
  private readonly particles: ParticleSystem;
  private readonly sound = new SoundEngine();
  private readonly resizeObserver: ResizeObserver;
  private readonly held = new Set<string>();
  private readonly gamepad = new GamepadInput();
  private touch: DriveInput = neutralInput();
  private itemTap = false;
  private readonly bolts: Lightning[] = [];
  private readonly cameraVelocity = new THREE.Vector3();
  private readonly lastAnchor = new THREE.Vector3();
  private readonly anchorMotion = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly goal = new THREE.Vector3();
  private readonly goalAim = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private startedCamera = false;
  private animation = 0;
  private lastFrame = 0;
  private elapsed = 0;
  private sceneTime = 0;
  private accumulator = 0;
  private remainingCountdown = 3.15;
  private lastCount = 4;
  private hudAge = 1;
  private shake = 0;
  private alertUntil = 0;
  private alertText = "";
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private complete = false;
  private view: CameraMode = "chase";
  private postFinishClock = 0;

  constructor(
    private readonly host: HTMLElement, character: CharacterId, track: TrackId, private settings: Settings,
    private readonly onHUD: (hud: HUDState) => void, private readonly onFinish: (result: RaceResult[]) => void,
    private readonly onPauseToggle?: () => void, private readonly raceOptions: RaceOptions = { engineClass: 100, botCount: 3, trackScale: 100, laps: 3, difficulty: 'normal' },
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: settings.quality !== "low", powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = track === "valley" ? 1.03 : 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none";
    canvas.setAttribute("aria-label", "Circuito de corrida 3D");
    this.host.appendChild(canvas);

    this.course = createCourse(track, raceOptions.trackScale / 100);
    const ids = DRIVER_IDS.filter(id => id !== character).slice(0, raceOptions.botCount).concat(character);
    this.physics = new PhysicsEngine(this.course, track, ids, raceOptions.engineClass, raceOptions.laps);
    this.player = this.physics.racers[ids.indexOf(character)];
    const palette = lightPalette[track];
    this.scene.add(new THREE.HemisphereLight(palette.sky, palette.ground, track === "metro" ? 1.72 : 1.6));
    this.sun = new THREE.DirectionalLight(palette.sun, palette.intensity);
    Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -25, near: 1, far: 160 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.00045;
    this.sun.shadow.normalBias = 0.032;
    this.scene.add(this.sun, this.sun.target);
    this.trackScene = buildTrack(this.scene, track, this.course, settings.quality);
    this.particles = new ParticleSystem(this.scene, settings.quality);
    for (const id of ids) {
      const car = buildCharacter(id);
      const shield = shieldField(), beam = rescueBeam();
      shield.visible = false; beam.visible = false;
      shield.scale.set(1.92, 1.65, 2.22);
      this.scene.add(car.root, shield, beam);
      this.visuals.set(id, { car, shield, beam });
      if (id !== character) this.bots.set(id, new AIBotController(id, raceOptions.difficulty));
    }
    this.sound.setSettings(settings);
    this.sound.start();
    this.setSettings(settings);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(this.host);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.clearInput);
    document.addEventListener("visibilitychange", this.visibility);
    canvas.addEventListener("webglcontextlost", this.lostContext);
    canvas.addEventListener("webglcontextrestored", this.restoredContext);
    this.updateVisuals(0);
    this.updateCamera(0);
    this.trackScene.update(0, 0);
    this.sendHUD();
    this.renderer.render(this.scene, this.camera);
    this.animation = requestAnimationFrame(this.frame);
  }

  private resize = () => {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  setSettings(settings: Settings) {
    this.settings = settings;
    this.sound.setSettings(settings);
    const quality = settings.quality;
    const dpr = quality === "low" ? 1 : quality === "medium" ? 1.35 : 1.85;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr));
    this.renderer.shadowMap.enabled = quality !== "low";
    this.sun.castShadow = quality !== "low";
    const size = quality === "high" ? 2048 : 1024;
    if (size !== this.sun.shadow.mapSize.x) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.resize();
  }

  private clearInput = () => {
    this.held.clear();
    this.touch = neutralInput();
    this.itemTap = false;
  };

  private visibility = () => {
    this.lastFrame = 0;
    this.clearInput();
    this.sound.setPaused(this.paused || document.hidden || this.contextLost);
  };

  private lostContext = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.visibility();
  };

  private restoredContext = () => {
    this.contextLost = false;
    this.visibility();
  };

  setPaused(paused: boolean) {
    this.paused = paused;
    this.visibility();
  }

  setAction(action: keyof InputState, active: boolean) {
    if (this.paused || this.complete) return;
    if (active && action === "item" && !this.touch.item) this.itemTap = true;
    this.touch[action] = active;
    if (active) this.sound.setPaused(false);
  }

  cycleCamera() {
    this.view = views[(views.indexOf(this.view) + 1) % views.length];
    this.startedCamera = false;
    const labels: Record<CameraMode, string> = { chase: "Câmera de perseguição", hood: "Câmera do capô", wide: "Câmera panorâmica" };
    this.notify(labels[this.view], 1.35);
  }

  private keyDown = (event: KeyboardEvent) => {
    if (this.paused || this.complete || event.ctrlKey || event.metaKey || event.altKey ||
      (event.target instanceof HTMLElement && event.target.matches("input, select, textarea, [contenteditable=true]"))) return;
    if (event.code === "KeyC") {
      if (!event.repeat) this.cycleCamera();
    } else if (keys[event.code]) {
      event.preventDefault();
      if (!event.repeat && keys[event.code] === "item") this.itemTap = true;
      this.held.add(event.code);
      if (!event.repeat) this.sound.setPaused(false);
    }
  };

  private keyUp = (event: KeyboardEvent) => { this.held.delete(event.code); };

  private controls(): DriveInput {
    const input = { ...this.touch };
    for (const key of this.held) input[keys[key]] = true;
    const pad = this.gamepad.state;
    if (pad) {
      if (!input.left && !input.right) input.analog = -pad.steer;
      input.throttle = input.accelerate ? 1 : pad.throttle;
      input.brakePressure = input.brake ? 1 : pad.brake;
      input.drift ||= pad.drift;
      input.nitro ||= pad.nitro;
      input.item ||= pad.item;
    }
    if (this.itemTap) { input.item = true; this.itemTap = false; }
    return input;
  }

  private notify(message: string, duration = 1.7) {
    this.alertText = message;
    this.alertUntil = this.sceneTime + duration;
  }

  private fixedStep(dt: number, replay = false) {
    this.elapsed += dt;
    const inputs = new Map<CharacterId, DriveInput>();
    inputs.set(this.player.id, this.controls());
    for (const [id, ai] of this.bots) {
      const r = this.physics.racers.find(v => v.id === id)!;
      if (r.finishTime === null) inputs.set(id, ai.update(r, this.physics, this.player, dt, this.elapsed, this.settings.rubberBand));
    }
    this.physics.step(dt, inputs, this.elapsed);
    for (const event of this.physics.events) {
      if (event.type === "pickup") {
        if (!replay) this.trackScene.setPickupVisible(event.kind, event.index, event.visible);
        continue;
      }
      if (replay) continue;
      const own = event.id === this.player.id;
      if (event.type === "emp") {
        this.lightning(event.id, event.target);
        if (own || event.target === this.player.id) {
          this.sound.play("emp");
          this.notify(event.blocked ? "O escudo bloqueou o pulso" : own ? "Pulso eletromagnético disparado" : "Atingido por pulso eletromagnético");
          if (!event.blocked && !own) this.shake = 0.37;
        }
      } else {
        if (event.type === "impact" || event.type === "rescue") {
          const p = this.visuals.get(event.id)!.car.root.position;
          this.particles.burst(p, event.type === "impact" ? 0xffbb55 : 0x30dfff);
        }
        if (!own) continue;
        if (event.type === "lap") {
          this.notify(this.player.lap === 3 ? "Volta final" : "Segunda volta");
          this.sound.play("go");
        } else if (event.type === "noTarget") this.notify("EMP • Aguardando um rival à frente");
        else {
          this.sound.play(event.type);
          if (event.type === "impact") this.shake = Math.max(this.shake, 0.25);
          if (event.type === "land") this.shake = Math.max(this.shake, 0.16);
          if (event.type === "rescue") this.notify("Feixe de resgate ativado");
          if (event.type === "shield") this.notify("Escudo de plasma ativado");
          if (event.type === "finish") this.notify("Bandeirada final!", 4);
        }
      }
    }
  }

  private lightning(from: CharacterId, to: CharacterId) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(21 * 3), 3));
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x97faff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    line.frustumCulled = false;
    this.scene.add(line);
    this.bolts.push({ line, from, to, life: 0.4 });
  }

  private updateLightning(dt: number) {
    for (let i = this.bolts.length - 1; i >= 0; i -= 1) {
      const bolt = this.bolts[i];
      bolt.life -= dt;
      if (bolt.life <= 0) {
        this.scene.remove(bolt.line);
        bolt.line.geometry.dispose(); bolt.line.material.dispose();
        this.bolts.splice(i, 1);
        continue;
      }
      const start = this.visuals.get(bolt.from)!.car.root.position;
      const end = this.visuals.get(bolt.to)!.car.root.position;
      const a = bolt.line.geometry.getAttribute("position");
      const phase = Math.floor(this.sceneTime * 38);
      for (let n = 0; n < a.count; n += 1) {
        const u = n / (a.count - 1), arc = Math.sin(u * Math.PI);
        a.setXYZ(n,
          THREE.MathUtils.lerp(start.x, end.x, u) + arc * Math.sin(n * 4.3 + phase) * 0.52,
          THREE.MathUtils.lerp(start.y, end.y, u) + 1 + arc * (2.4 + 0.63 * Math.sin(n * 8.2 + phase * 5)),
          THREE.MathUtils.lerp(start.z, end.z, u) + arc * Math.sin(n * 6.6 - phase) * 0.45);
      }
      a.needsUpdate = true;
      bolt.line.material.opacity = Math.min(1, 5 * bolt.life);
    }
  }

  private updateVisuals(dt: number) {
    for (const r of this.physics.racers) {
      const v = this.visuals.get(r.id)!;
      const f = this.course.frame(r.t);
      const object = v.car.root;
      object.position.copy(f.point).addScaledVector(f.right, r.lane);
      object.position.y += r.height + 0.065;
      const pitch = -Math.asin(THREE.MathUtils.clamp(f.forward.y, -1, 1));
      const spinAngle = r.spin > 0 ? (1 - r.spin / 1.5) * Math.PI * 4 : 0;
      object.rotation.order = "YXZ";
      object.rotation.set(pitch - (r.airborne ? THREE.MathUtils.clamp(r.verticalSpeed * 0.018, -0.22, 0.17) : 0),
        Math.atan2(f.forward.x, f.forward.z) + r.heading + spinAngle, r.drifting ? -r.steer * 0.07 : 0);
      if (r.rescue > 0) {
        const phase = 1 - r.rescue / 1.2;
        const target = this.course.frame(r.recoveryDistance / this.course.length).point;
        object.position.lerp(target, THREE.MathUtils.smoothstep(phase, 0.12, 0.93));
        object.position.y += 0.15 + Math.sin(phase * Math.PI) * 5.2;
      }
      v.car.update(dt, r.finishTime === null ? r.speed : 0, r.steer, r.drifting ? r.charge : 0, r.boosting);
      v.shield.visible = r.shield > 0;
      if (v.shield.visible) {
        v.shield.position.copy(object.position); v.shield.position.y += 0.83;
        v.shield.rotation.y = object.rotation.y;
        v.shield.material.uniforms.clock.value = this.sceneTime;
      }
      v.beam.visible = r.rescue > 0;
      if (v.beam.visible) {
        v.beam.position.copy(object.position); v.beam.position.y += 3.6;
        v.beam.material.uniforms.clock.value = this.sceneTime;
      }
      if (r.rescue === 0 && r.finishTime === null) {
        this.direction.set(Math.sin(object.rotation.y), 0, Math.cos(object.rotation.y));
        this.particles.trail(r.id, object.position, this.direction, r.speed, r.drifting ? Math.max(0.01, r.charge) : 0, r.boosting, dt);
      }
    }
    this.updateLightning(dt);
    this.particles.update(dt);
  }

  private updateCamera(dt: number) {
    const r = this.player, model = this.visuals.get(r.id)!.car.root;
    const f = this.course.frame(r.t);
    const speed = Math.min(1.35, Math.abs(r.speed) / baseTopSpeed(r.id));
    const ahead = this.course.frame(r.t + (5 + 5 * speed) / this.course.length);
    const hood = this.view === "hood", wide = this.view === "wide";
    model.visible = !hood;
    this.direction.copy(f.forward).addScaledVector(f.right, r.heading * (hood ? 0.72 : 0.26)).normalize();
    this.goal.copy(model.position).addScaledVector(this.direction, hood ? 0.9 : wide ? -10.4 - speed * 1.8 : -6.7 - speed * 1.5);
    this.goal.y += hood ? 1.78 : wide ? 5.8 : 3.45;
    this.goalAim.copy(ahead.point).addScaledVector(ahead.right, r.lane * (hood ? 1 : 0.8));
    this.goalAim.y += (hood ? 1.31 : 0.9) + Math.max(0, r.height) * 0.58;
    if (!this.startedCamera) {
      this.camera.position.copy(this.goal); this.aim.copy(this.goalAim); this.cameraVelocity.set(0, 0, 0);
      this.startedCamera = true;
    } else {
      this.anchorMotion.subVectors(model.position, this.lastAnchor).multiplyScalar(hood ? 0.99 : 0.9);
      this.camera.position.add(this.anchorMotion);
      this.aim.add(this.anchorMotion);
      // Integrate a critically damped spring through the visual frame in small time slices.
      const slices = Math.max(1, Math.ceil(dt / step)), h = dt / slices;
      const k = hood ? 34 : 18;
      for (let i = 0; i < slices; i += 1) {
        this.cameraVelocity.addScaledVector(this.direction.subVectors(this.goal, this.camera.position), k * k * h);
        this.cameraVelocity.multiplyScalar(Math.exp(-2 * k * h));
        this.camera.position.addScaledVector(this.cameraVelocity, h);
      }
      this.aim.lerp(this.goalAim, 1 - Math.exp(-dt * (hood ? 22 : 12)));
    }
    this.lastAnchor.copy(model.position);
    if (this.shake > 0.005) {
      this.goalAim.copy(this.aim);
      this.goalAim.x += Math.sin(this.sceneTime * 63) * this.shake;
      this.goalAim.y += Math.cos(this.sceneTime * 71) * this.shake * 0.7;
      this.camera.lookAt(this.goalAim);
      this.shake *= Math.exp(-dt * 7);
    } else this.camera.lookAt(this.aim);
    const targetFOV = (hood ? 72 : wide ? 58 : 60) + speed * 4 + (r.boosting ? 9 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFOV, 5, dt);
    this.camera.updateProjectionMatrix();
    this.sun.target.position.copy(model.position).addScaledVector(f.forward, 6);
    this.sun.position.copy(this.sun.target.position).add(this.direction.set(-28, 50, 20));
  }

  private countdown() {
    return this.remainingCountdown > 0 ? Math.min(3, Math.ceil(this.remainingCountdown)) : this.elapsed < 0.8 ? 0 : -1;
  }

  private sendHUD() {
    const r = this.player;
    this.onHUD({
      position: this.physics.standings.indexOf(r) + 1, racerCount: this.physics.racers.length, lap: r.lap, totalLaps: this.physics.totalLaps, time: r.finishTime ?? this.elapsed,
      speed: Math.round(Math.abs(r.speed) * 3.6), nitro: r.nitro, drift: r.charge,
      item: r.roulette > 0 ? "roulette" : r.item, countdown: this.countdown(),
      dots: this.physics.racers.map(v => ({ id: v.id, t: v.t, lane: v.lane })),
      nearby: this.physics.racers.some(v => v !== r && r.distance > v.distance && r.distance - v.distance < 10),
      alert: this.alertUntil > this.sceneTime ? this.alertText : "",
    });
  }

  private finalize() {
    this.complete = true;
    const results = this.physics.standings.map((r, index) => ({
      id: r.id, time: r.finishTime ?? this.elapsed, bestLap: r.laps.length ? Math.min(...r.laps) : 0,
      position: index + 1, finished: r.finishTime !== null,
    }));
    this.onFinish(results);
  }

  private frame = (stamp: number) => {
    if (this.disposed || this.complete) return;
    this.animation = requestAnimationFrame(this.frame);
    const dt = Math.min(0.16, Math.max(0, this.lastFrame ? (stamp - this.lastFrame) / 1000 : 0));
    this.lastFrame = stamp;
    const pad = this.gamepad.poll();
    if (document.hidden || this.contextLost) return;
    if (pad?.pressed.has("pause") && this.player.finishTime === null) {
      this.onPauseToggle?.();
      return;
    }
    if (this.paused) return;
    if (pad?.pressed.has("camera")) this.cycleCamera();
    if (pad?.pressed.has("item")) this.itemTap = true;
    this.sceneTime += dt;
    if (this.player.finishTime !== null) {
      // Settle the remaining racers with the same fixed-step simulation and real lap clock.
      this.postFinishClock += dt;
      const budgetEnd = performance.now() + 4;
      do {
        if (this.physics.racers.every(r => r.finishTime !== null)) break;
        this.fixedStep(step, true);
      } while (performance.now() < budgetEnd && this.elapsed - this.player.finishTime < 100);
      if (this.postFinishClock > 0.62 &&
        (this.physics.racers.every(r => r.finishTime !== null) || this.elapsed - this.player.finishTime >= 100)) {
        this.finalize(); return;
      }
    } else if (this.remainingCountdown > 0) {
      this.remainingCountdown = Math.max(0, this.remainingCountdown - dt);
      const count = this.countdown();
      if (count !== this.lastCount) {
        this.sound.play(count === 0 ? "go" : "count");
        this.lastCount = count;
        this.hudAge = 1;
      }
    } else {
      this.accumulator += dt;
      while (this.accumulator >= step && this.player.finishTime === null) {
        this.fixedStep(step);
        this.accumulator -= step;
      }
    }
    const count = this.countdown();
    this.trackScene.update(this.sceneTime, count <= 0 ? 4 : 4 - count);
    if (this.postFinishClock === 0) this.updateVisuals(Math.min(dt, 0.05));
    this.updateCamera(Math.min(dt, 0.05));
    this.sound.update(Math.min(1.3, Math.abs(this.player.speed) / baseTopSpeed(this.player.id, this.physics.engineClass)), this.player.drifting, this.player.boosting, dt);
    this.hudAge += dt;
    if (this.hudAge >= 1 / 14) { this.sendHUD(); this.hudAge = 0; }
    this.renderer.render(this.scene, this.camera);
  };

  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.animation);
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.clearInput);
    document.removeEventListener("visibilitychange", this.visibility);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.lostContext);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.restoredContext);
    this.sound.dispose(); this.particles.dispose(); this.trackScene.dispose();
    for (const v of this.visuals.values()) {
      disposeModel(v.car.root); disposeModel(v.shield); disposeModel(v.beam);
    }
    for (const bolt of this.bolts) { bolt.line.geometry.dispose(); bolt.line.material.dispose(); }
    this.visuals.clear(); this.bots.clear(); this.bolts.length = 0;
    this.sun.shadow.dispose(); this.scene.clear(); this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
