// What people do in a practice room between two runs: helping each other, laughing, arguing about the count, dozing on the bench.
import type { Scene } from "../game/core.ts";
import type { Mood, Pose } from "./look.ts";
import { seat } from "./practice.ts";
import { blend, count, idle, MOVES, steps } from "./pose.ts";

/** Where someone goes, which way they look (0 is towards the mirrors) and what they do there. */
export type Doing = { x: number; z: number; face: number; pose: Pose; mood: Mood; low?: boolean };
/** Counts in a second, a calm speed for practising. */
const PACE = 1.75;
/** Two corners of the room where something can go on, with the middle in front of you first. */
const SPOTS = [{ x: 0.35, z: 3.9 }, { x: -2.15, z: 5.0 }];
/** Where the others practise by themselves, out of the way of both. */
export const LOOSE = [{ x: 2.35, z: 5.3 }, { x: -2.6, z: 2.9 }, { x: 2.3, z: 3.1 }, { x: 0.3, z: 6.1 }, { x: -3.3, z: 6.2 }, { x: -1.0, z: 6.6 }, { x: 1.4, z: 6.7 }, { x: -3.5, z: 3.9 }];
/** Half turned to each other and half to you. */
const OPEN = Math.PI * 0.74;
const mod = (a: number, b: number) => ((a % b) + b) % b;
const step = (move: number, b: number, flip = false): Pose => steps((i) => count(MOVES[move]!, mod(i, 8), flip), Math.max(0, b));
const arms = (p: Pose, l: [number, number, number, number], r: [number, number, number, number], more: Partial<Pose> = {}): Pose => ({ ...p, arms: 1, lo: l[0], lu: l[1], lt: l[2], le: l[3], ro: r[0], ru: r[1], rt: r[2], re: r[3], ...more });
/** In and out of something over about half a second, so nobody jumps from one pose to the next. */
const window8 = (c: number, from: number, to: number) => { const e = (v: number) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); }; return e((c - from) / 0.9) * (1 - e((c - to + 0.9) / 0.9)); };

const laugh = (t: number, i: number): Pose => {
  const s = Math.sin(t * 9 + i);
  const sway = Math.sin(t * 1.1 + i * 2);
  return arms(idle(t, i), [0.05, -0.5, 0.3, 0.55], [0.1, -0.42, 0.32, 0.5], { bow: 13 + sway * 6 + s * 1.6, nod: 6 + s * 2.5 + sway * 4, lean: sway * 4, y: 5 + s * 2 });
};
/** Big wobbly arms and knees, made up on the spot to make a friend laugh. */
const silly = (t: number, i: number): Pose => {
  const b = t * 5.2 + i;
  const [s, c] = [Math.sin(b), Math.cos(b)];
  return arms(idle(t, i), [0.62, -0.05 + s * 0.3, 0.3, 0.7], [0.62, -0.05 - s * 0.3, 0.3, 0.7], { x: s * 16, y: 12 + Math.abs(c) * 12, lean: s * 9, hip: -s * 9, nod: c * 6, look: s * 16 });
};
const clap = (t: number, i: number): Pose => {
  const k = Math.abs(Math.sin(t * PACE * Math.PI)) ** 0.7;
  return arms(idle(t, i), [0.03 + k * 0.2, -0.16, 0.52, 0.5], [0.03 + k * 0.2, -0.16, 0.52, 0.5], { nod: 3 + (1 - k) * 4, y: (1 - k) * 5 });
};
/** Beating the count with one hand while explaining it. */
const counts = (t: number, i: number): Pose => {
  const k = Math.abs(Math.sin(t * PACE * Math.PI));
  return arms(idle(t, i), [0.2, -0.85, 0.12, 0.25], [0.3, -0.28 + k * 0.26, 0.5, 0.45], { nod: k * 5, lean: -2 });
};
const no = (t: number, i: number): Pose => ({ ...idle(t, i), look: Math.sin(t * 5) * 15 * window8(mod(t, 4), 0.4, 2.6), tip: 4 });
const reads = (t: number, i: number): Pose => arms(idle(t, i), [0.12, -0.3, 0.5, 0.45], [0.12, -0.3, 0.5, 0.45], { nod: 24 + Math.sin(t * 1.7) * 3, look: Math.sin(t * 0.8) * 14 });
const yes = (t: number, i: number): Pose => arms(idle(t, i), [0.36, 0.12, 0.34, 0.62], [0.36, 0.12, 0.34, 0.62], { y: -Math.abs(Math.sin(t * 5)) * 5 });
const stretch = (t: number, i: number): Pose => {
  const s = Math.sin(t * 0.8 + i);
  const up = 0.5 + s * 0.5;
  const at = (k: number): [number, number, number, number] => [0.2 + k * 0.05, -0.85 + k * 1.75, 0.14, 0.3];
  return arms(idle(t, i), at(up), at(1 - up), { lean: s * 11, hip: s * 5 });
};

/** Someone with nobody to talk to works on the dance alone, stretches, and looks how the others do. */
export function alone(id: number, t: number, moves: number[]): { pose: Pose; mood: Mood } {
  const c = mod(t * PACE + id * 5.3, 32);
  const m = moves[id % Math.max(1, moves.length)] ?? 0;
  const base = idle(t, id);
  const p = blend(blend(base, step(m, c, id % 2 > 0), 0.9 * Math.max(window8(c, 0, 9), window8(c, 17, 26))), stretch(t, id), window8(c, 9.5, 16.5));
  return { pose: p, mood: c > 26 ? "smile" : "calm" };
}

/** What `id` does in scene `v`, the `n`th going on. Nothing when they have no part in it. */
export function acts(v: Scene, n: number, id: number, t: number, moves: number[], all: number[], sit: (t: number, i: number) => Pose): Doing | undefined {
  const at = SPOTS[n % SPOTS.length]!;
  const c = mod(t * PACE, 32);
  const m = moves[(v.a + n) % Math.max(1, moves.length)] ?? 0;
  if (v.k === 8) {
    const k = all.indexOf(id);
    // Open on your side, so nobody has their back to you
    const a = ((k + 0.5) / all.length - 0.5) * Math.PI * 1.55;
    const r = 0.62 + all.length * 0.09;
    const [x, z] = [at.x + Math.sin(a) * r * 1.25, at.z + 0.4 + Math.cos(a) * r];
    const talks = Math.floor(t / 3.2) % all.length === k;
    return { x, z, face: Math.atan2(at.x - x, at.z + 0.4 - z), pose: talks ? counts(t * 0.6, k) : v.said ? blend(idle(t, k), laugh(t, k), 0.5) : { ...idle(t, k), nod: 3 + Math.sin(t * 2 + k) * 4 }, mood: talks ? "talk" : "smile" };
  }
  const first = id === v.a;
  if (!first && id !== v.b) return undefined;
  const side = first ? -1 : 1;
  const talks = v.k === 2 || v.k === 3;
  const here = { x: at.x + side * 0.6, z: at.z, face: side * -(talks ? 0.6 * Math.PI : OPEN) };
  const front = { ...here, face: Math.PI };
  if (v.k === 7) return first ? { ...seat(4), face: -Math.PI / 2, low: true, pose: { ...sit(t * 0.5, id), nod: 22 + Math.sin(t * 0.9) * 4, look: 6, tip: 8 }, mood: "calm" } : undefined;
  const both = blend(idle(t, id), step(m, c), 1 - window8(c, 27, 32));
  if (v.said) return { ...front, pose: both, mood: "smile" };
  switch (v.k) {
    // One shows it, the other tries, then both together, and a little cheer
    case 0: {
      const on = first ? Math.max(window8(c, 0, 9), window8(c, 17, 26)) : window8(c, 8, 26);
      const p = blend(blend(idle(t, id), step(m, c), on), yes(t, id), window8(c, 27, 31.5));
      return { ...(on > 0.5 ? front : here), pose: p, mood: c > 26 ? "smile" : first && c > 9 && c < 17 ? "talk" : "calm" };
    }
    case 1: return { ...front, pose: both, mood: "calm" };
    case 2: return { ...here, pose: first ? blend(idle(t, id), laugh(t, id), window8(c, 3, 31)) : blend(blend(idle(t, id), silly(t, id), window8(c, 0, 18)), laugh(t, id), window8(c, 19, 31)), mood: "smile" };
    case 3: { const turn = first === c < 16; return { ...here, pose: turn ? counts(t, id) : no(t, id), mood: turn ? "talk" : "calm" }; }
    case 4: return first ? { ...here, pose: idle(t, id), mood: "calm" } : { x: n ? -3.2 : 1.05, z: n ? 6.3 : 6.1, face: 0, pose: step(m, c), mood: "calm" };
    case 5: return first ? { ...front, pose: both, mood: "smile" } : { ...here, pose: clap(t, id), mood: "smile" };
    default: return first ? { ...here, pose: idle(t, id), mood: "smile" } : { ...front, pose: blend(reads(t, id), step(m, c), window8(c, 14, 25)), mood: "calm" };
  }
}
