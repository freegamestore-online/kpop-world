import type { Idol } from "../game/core.ts";
import { pitchOf, tag, voiceOf } from "../game/speech.ts";

/** Trainees speaking. scripts/speech.py recorded every line when the game was built; a line without a recording stays silent. */
type Clip = { b: AudioBuffer; off: number; at: Record<string, [number, number]> };
type Book = Record<string, [number, Record<string, [number, number]>]>;
type Who = Pick<Idol, "n" | "real" | "man" | "from" | "age"> & { v?: number };
const root = `${import.meta.env?.BASE_URL ?? "/"}voice/`;
const books = new Map<number, Promise<Book>>();
const clips = new Map<string, Promise<Clip | undefined>>();
const book = (v: number) => {
  let b = books.get(v);
  if (!b) {
    b = fetch(`${root}speech-${v}.json`, { cache: "no-cache" }).then((r): Promise<Book> | Book => (r.ok ? r.json() : {})).catch((): Book => { books.delete(v); return {}; });
    books.set(v, b);
  }
  return b;
};
async function clip(c: BaseAudioContext, v: number, line: string): Promise<Clip | undefined> {
  const t = tag(line);
  const hit = Object.entries(await book(v)).find(([, [, at]]) => at[t]);
  if (!hit) return;
  const [name, [first, at]] = hit;
  let got = clips.get(name);
  if (!got) {
    got = (async () => {
      const r = await fetch(root + name);
      if (!r.ok) return;
      const b = await c.decodeAudioData(await r.arrayBuffer());
      const d = b.getChannelData(0);
      let k = 0;
      while (k < d.length && Math.abs(d[k]!) <= 0.05) k++;
      const off = k / b.sampleRate - first;
      return { b, at, off: Math.abs(off) < 0.2 ? off : 0 };
    })().catch(() => undefined);
    clips.set(name, got);
    void got.then((x) => { if (!x) clips.delete(name); });
    // A few files at a time, so a phone does not run out of memory
    if (clips.size > 12) clips.delete([...clips.keys()][0]!);
  }
  return got;
}
let turn = 0;
let now: AudioBufferSourceNode[] = [];
let until = 0;
/** Whether someone is speaking at this moment. */
export const speaking = () => performance.now() < until;
/** Stop whoever is speaking. */
export function hush() {
  turn++;
  until = 0;
  for (const n of now) try { n.stop(); } catch { /* It had already ended. */ }
  now = [];
}
/** Get lines ready, so an answer comes at once. */
export function prepare(c: BaseAudioContext | undefined, i: Who, lines: string[]) {
  if (c) for (const l of lines) void clip(c, voiceOf(i), l);
}
/** Say lines one after another in this person's own voice. Someone who was still speaking stops. Answers how many milliseconds it takes, 0 without a recording. */
export async function speak(c: AudioContext | undefined, i: Who, lines: string[], wait = 0): Promise<number> {
  hush();
  if (!c) return 0;
  const mine = turn;
  const from = c.currentTime + wait / 1000;
  const got = await Promise.all(lines.map((l) => clip(c, voiceOf(i), l)));
  if (mine !== turn || c.state === "closed") return 0;
  const rate = pitchOf(i);
  let t = Math.max(from, c.currentTime + 0.03);
  const start = t;
  got.forEach((k, n) => {
    const at = k?.at[tag(lines[n]!)];
    if (!k || !at) return;
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = k.b;
    s.playbackRate.value = rate;
    g.gain.value = 1.5;
    s.connect(g).connect(c.destination);
    s.start(t, Math.max(0, at[0] + k.off), at[1]);
    now.push(s);
    t += at[1] / rate + 0.16;
  });
  if (t > start) window.setTimeout(() => { if (mine === turn) until = performance.now() + (t - start - 0.16) * 1000; }, Math.max(0, (start - c.currentTime) * 1000));
  return t > start ? (t - c.currentTime) * 1000 : 0;
}
