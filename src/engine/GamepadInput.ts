export type PadAction = "confirm" | "back" | "item" | "camera" | "pause" | "left" | "right" | "up" | "down";

export interface PadState {
  steer: number;
  throttle: number;
  brake: number;
  drift: boolean;
  nitro: boolean;
  item: boolean;
  pressed: ReadonlySet<PadAction>;
}

function deadZone(value: number, threshold: number) {
  const magnitude = Math.min(1, Math.abs(value));
  return magnitude <= threshold ? 0 : Math.sign(value) * (magnitude - threshold) / (1 - threshold);
}

export class GamepadInput {
  state: PadState | null = null;
  private index: number | null = null;
  private previous = new Set<PadAction>();

  poll(): PadState | null {
    let devices: (Gamepad | null)[] = [];
    try { devices = Array.from(navigator.getGamepads?.() ?? []); } catch { /* Gamepads can be disabled by the embedding browser. */ }
    const connected = devices.filter((p): p is Gamepad => Boolean(p?.connected && p.mapping === "standard"));
    const pad = connected.find(p => p.index === this.index) ?? connected[0];
    if (!pad) {
      this.state = null; this.index = null; this.previous.clear();
      return null;
    }
    const button = (i: number) => pad.buttons[i]?.pressed ?? false;
    const pressure = (i: number) => deadZone(pad.buttons[i]?.value ?? 0, 0.035);
    const x = deadZone(pad.axes[0] ?? 0, 0.14);
    const y = deadZone(pad.axes[1] ?? 0, 0.14);
    const held = new Set<PadAction>();
    const bindings = {
      confirm: button(0), back: button(1), item: button(2), camera: button(3), pause: button(9),
      left: button(14) || x < -0.55, right: button(15) || x > 0.55,
      up: button(12) || y < -0.55, down: button(13) || y > 0.55,
    };
    for (const action of Object.keys(bindings) as PadAction[]) if (bindings[action]) held.add(action);
    const pressed = new Set<PadAction>();
    if (this.index === pad.index) for (const action of held) if (!this.previous.has(action)) pressed.add(action);
    this.index = pad.index;
    this.previous = held;
    const digitalDirection = Number(button(15)) - Number(button(14));
    this.state = {
      steer: digitalDirection || x, throttle: pressure(7), brake: pressure(6), drift: button(5),
      nitro: button(0), item: button(2), pressed,
    };
    return this.state;
  }
}
