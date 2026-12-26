import { TRACKS } from "../game/tracks.ts";
import { GENRES } from "../game/data.ts";

/** Loads the sung voices of the producers' songs. scripts/voices.py made them when the game was built. */
export const VOICES = 3;
const PAD = 0.5;
const TAIL = 0.7;
/** Each voice of a track, and how far its sound is shifted by this device's decoder. */
type Tape = { voices: AudioBuffer[]; off: number[]; slot: number };
const tapes = new Map<string, Promise<Tape | undefined>>();
const ready = new Map<string, Tape>();
type Index = Record<string, [string, number]>;
let list: Promise<Index> | undefined;
const root = `${import.meta.env?.BASE_URL ?? "/"}voice/`;
const index = () => (list ??= fetch(`${root}index.json`).then((r): Promise<Index> | Index => (r.ok ? r.json() : {})).catch((): Index => { list = undefined; return {}; }));

const name = (track: number, boys: boolean) => `${track}${boys ? "b" : "g"}`;
export const slotOf = (track: number) => (8 * 60) / GENRES[TRACKS[track]!.g]!.bpm + PAD + TAIL;
export function tape(c: AudioContext, track: number, boys: boolean): Promise<Tape | undefined> {
  const key = name(track, boys);
  const had = tapes.get(key);
  if (had) return had;
  const load = (async () => {
    const at = await index();
    const files = Array.from({ length: VOICES }, (_, v) => at[`${track}-${v + (boys ? 3 : 0)}`]);
    const got = await Promise.all(files.map(async (f) => {
      if (!f) return;
      const r = await fetch(root + f[0]);
      if (!r.ok) return;
      const b = await c.decodeAudioData(await r.arrayBuffer());
      const d = b.getChannelData(0);
      let i = 0;
      while (i < d.length && Math.abs(d[i]!) <= 0.05) i++;
      return { b, off: i / b.sampleRate - f[1] };
    }));
    const good = got.filter((x) => !!x);
    if (!good.length) return;
    const t: Tape = { voices: good.map((x) => x.b), off: good.map((x) => (Math.abs(x.off) < 0.2 ? x.off : 0)), slot: slotOf(track) };
    // A few songs at a time, so a phone does not run out of memory
    if (ready.size > 3) for (const k of [...ready.keys()].slice(0, ready.size - 3)) { ready.delete(k); tapes.delete(k); }
    ready.set(key, t);
    return t;
  })().catch(() => undefined);
  tapes.set(key, load);
  void load.then((t) => { if (!t) tapes.delete(key); });
  return load;
}
export const taped = (track: number, boys: boolean) => ready.get(name(track, boys));

/** Sing one line. `t` is the moment its first beat falls, `late` how much of it has already gone by. */
export function singLine(c: AudioContext, tape: Tape, line: number, voice: number, t: number, peak: number, pan: number, out: AudioNode, late = 0): AudioBufferSourceNode {
  const v = voice % tape.voices.length;
  const from = line * tape.slot + Math.max(0, tape.off[v]!);
  const n = c.createBufferSource();
  n.buffer = tape.voices[v]!;
  const g = c.createGain();
  g.gain.value = peak;
  if (c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    n.connect(g).connect(p).connect(out);
  } else n.connect(g).connect(out);
  // The sounds before the first vowel come a little early
  const lead = 0.22;
  n.start(Math.max(c.currentTime, t - lead + late), from + PAD - lead + late, Math.max(0.05, tape.slot - PAD + lead - late));
  return n;
}
