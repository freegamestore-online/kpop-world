import type { Idol } from "../game/core.ts";
import { print, voiceOf } from "../game/speech.ts";

/**
 * Singing. scripts/voices.py recorded every song in every trainee's voice when the game was built (see VOICES.md).
 * Here each line is put on its beat, given the person's own colour, and pushed off the note when they can't sing it yet.
 */
export const RATE = 24000;
/** Beats before the first word of a solo. */
const PAD = 0.5;
const TAIL = 0.7;
/** The sounds before the first vowel come a little early. */
const EARLY = 0.22;

/** One sung line: its words, and [first word it belongs to, beat in the line, length in beats, note] for everything sung. */
export type Line = { w: string[]; n: [word: number, at: number, len: number, note: number][] };
/** Words, "note/sixteenths" with r for a rest, and how many notes each word has. */
export const line = ([w, notes, syl]: readonly string[]): Line => {
  const own = [...(syl ?? "")].flatMap((d, k) => Array.from({ length: Number(d) }, () => k));
  let at = 0;
  const n: Line["n"] = [];
  for (const q of notes!.split(" ")) {
    const [m, len] = q.split("/");
    if (m !== "r") n.push([own[n.length] ?? 0, at / 4, Number(len) / 4, Number(m)]);
    at += Number(len);
  }
  return { w: w!.split(" "), n };
};
/** True when a line lasts eight beats and every note has its word. */
export const whole = (l: readonly string[]) => {
  const v = line(l);
  const long = l[1]!.split(" ").reduce((a, q) => a + Number(q.split("/")[1]), 0);
  return long === 32 && l[2]!.length === v.w.length && [...l[2]!].reduce((a, d) => a + Number(d), 0) === v.n.length;
};
/** Which word of a line is sung at this beat of it, or -1. */
export const wordAt = (l: Line, b: number) => l.n.filter((n) => n[1] <= b).at(-1)?.[0] ?? -1;

export type Singer = { boy: boolean; voice: number; /** 0 to 100 */ skill: number; /** 0 in tune, 1 far from it */ rough: number; seed: number; /** How fast and high the recording plays */ rate: number; at: number; mid: number; high: number };
export const singer = (i: Pick<Idol, "id" | "n" | "real" | "man" | "from" | "age" | "s">): Singer => {
  const skill = i.s[0]!;
  // Set against real rounds, where a handful pass 60 and about half are under 35
  return { boy: !!i.man, voice: voiceOf(i), skill, rough: Math.max(0, Math.min(1, (62 - skill) / 46)) ** 1.15, seed: i.id, ...print(i) };
};
/** Chance that always falls the same way for the same person and song. */
const dice = (seed: number) => {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export type Tape = { d: Float32Array; rate: number; /** How far this device's decoder shifts the sound */ off: number };
type Index = Record<string, [string, number]>;
const root = `${import.meta.env?.BASE_URL ?? "/"}voice/`;
let list: Promise<Index> | undefined;
let known: Index = {};
/** Whether these recordings exist, as far as the list has been read. */
export const exist = (ids: string[]) => ids.every((id) => id in known);
export const index = () => (list ??= fetch(`${root}index.json`, { cache: "no-cache" }).then((r): Promise<Index> | Index => (r.ok ? r.json() : {})).then((x) => (known = x)).catch((): Index => { list = undefined; return {}; }));
const kept = new Map<string, Promise<Tape | undefined>>();
/** One recorded song by its name: c, t or p for the kind, the song's number and the voice, as in "c3-17". */
export function tape(c: BaseAudioContext, id: string): Promise<Tape | undefined> {
  const had = kept.get(id);
  if (had) return had;
  const p = (async () => {
    const f = (await index())[id];
    const r = f && (await fetch(root + f[0]));
    if (!r || !r.ok) return;
    let on = c;
    try { on = new OfflineAudioContext(1, 1, RATE); } catch { /* Then at the speed of this device. */ }
    const b = await on.decodeAudioData(await r.arrayBuffer());
    const d = b.getChannelData(0);
    let k = 0;
    while (k < d.length && Math.abs(d[k]!) <= 0.05) k++;
    const off = k / b.sampleRate - f[1];
    return { d, rate: b.sampleRate, off: Math.abs(off) < 0.2 ? off : 0 };
  })().catch(() => undefined);
  kept.set(id, p);
  void p.then((t) => { if (!t) kept.delete(id); });
  // A few at a time, so a phone does not run out of memory
  if (kept.size > 7) kept.delete(kept.keys().next().value!);
  return p;
}

/** How a line goes wrong: for each note how far off it is in cents, and how late the line starts in seconds. */
export function faults(o: Singer, song: number, k: number, l: Line, lines: number): { off: number[]; late: number } {
  if (o.rough <= 0) return { off: l.n.map(() => 0), late: 0 };
  const roll = dice(o.seed * 31 + song * 7 + k + 1);
  const late = roll() * 0.08 * o.rough;
  const off = l.n.map(() => (roll() < 0.5 ? -1 : 1) * (22 + roll() * 86) * o.rough - 10 * o.rough);
  // The weakest miss one note completely
  const once = dice(o.seed * 17 + song);
  if (o.rough > 0.55 && Math.floor(once() * lines) === k) {
    const n = Math.floor(once() * l.n.length);
    if (l.n[n]![2] <= 1.5) off[n] = (once() < 0.6 ? -1 : 1) * 160;
  }
  return { off, late };
}
/** Two filters that make a voice somebody's own: a bump or a dip where voices differ, and more or less brightness. */
function colour(x: Float32Array, o: Singer) {
  const A = (db: number) => 10 ** (db / 40);
  const run = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number) => {
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < x.length; i++) {
      const v = x[i]!;
      const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = v; y2 = y1; y1 = y;
      x[i] = y;
    }
  };
  if (o.mid) {
    const w = (2 * Math.PI * o.at) / RATE;
    const al = Math.sin(w) / 2;
    const a = A(o.mid);
    run(1 + al * a, -2 * Math.cos(w), 1 - al * a, 1 + al / a, -2 * Math.cos(w), 1 - al / a);
  }
  if (o.high) {
    const w = (2 * Math.PI * 4200) / RATE;
    const [c, a] = [Math.cos(w), A(o.high)];
    const q = Math.sin(w) * Math.SQRT1_2 * 2 * Math.sqrt(a);
    run(a * (a + 1 + (a - 1) * c + q), -2 * a * (a - 1 + (a + 1) * c), a * (a + 1 + (a - 1) * c - q), a + 1 - (a - 1) * c + q, 2 * (a - 1 - (a + 1) * c), a + 1 - (a - 1) * c - q);
  }
}
/** Put lines of a recording on their beats. `on` says for each line of the song at which second it starts; lines left out are not sung. */
export function render(t: Tape, o: Singer, song: number, lines: Line[], spb: number, on: (number | undefined)[], seconds: number, soft = (_k: number) => 1): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(seconds * RATE));
  const slot = 8 * spb + PAD + TAIL;
  lines.forEach((l, k) => {
    const start = on[k];
    if (start === undefined) return;
    const { off, late } = faults(o, song, k, l, lines.length);
    const peak = soft(k);
    const first = Math.max(0, k * slot + PAD - EARLY + t.off) * t.rate;
    const end = Math.min(t.d.length - 1, ((k + 1) * slot + t.off) * t.rate);
    const step = t.rate / RATE;
    let from = Math.round((start + late - EARLY) * RATE);
    let pos = first;
    let ratio = 1;
    let n = 0;
    // How far reading at another speed has moved the words, so that it never adds up
    let moved = 0;
    if (from < 0) { pos -= from * step; from = 0; }
    for (let i = from; i < out.length && pos < end; i++) {
      const b = ((pos - first) / t.rate - EARLY) / spb;
      while (n + 1 < l.n.length && l.n[n + 1]![1] <= b + 0.05) n++;
      const c = off[n]!;
      const want = 2 ** ((Math.abs(moved) > 0.045 && Math.sign(c) === Math.sign(moved) && Math.abs(c) < 150 ? -c : c) / 1200);
      ratio += (want - ratio) * 0.0016;
      const j = Math.floor(pos);
      const f = pos - j;
      const fade = Math.min(1, (pos - first) / 240, (end - pos) / 960);
      out[i]! += (t.d[j]! * (1 - f) + t.d[j + 1]! * f) * peak * fade;
      pos += step * ratio;
      moved += (ratio - 1) / RATE;
    }
  });
  colour(out, o);
  return out;
}
