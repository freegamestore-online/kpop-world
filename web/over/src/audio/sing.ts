import { SOLOS } from "../game/solos.ts";
import { air, bus, drum, stop, wake } from "./synth.ts";
import { type Line, line, RATE, render, type Singer, singer, tape, whole, wordAt } from "./tape.ts";

/** Someone sings on their own: a song from SOLOS, with a small band behind them. */
export { singer, type Singer };
export const TUNES = SOLOS.map((s) => ({ ...s, lines: s.l.map(line) }));
/** True when every line of every song lasts as long as it should and every word has its notes. */
export const voicesOk = () => SOLOS.every((s) => s.c.length === 8 && s.l.length === 4 && s.l.every(whole));
const id = (song: number, o: Singer) => `c${song}-${o.voice}`;
/** Fetch someone's song ahead of their turn, so they start without a wait. */
export const ready = (song: number, o: Singer) => { const c = wake(); if (c) void tape(c, id(song, o)); };
/** One bar to find the key. */
export const LEAD = 4;
export const beats = (song: number) => LEAD + TUNES[song]!.lines.length * 8 + 1;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const DEGREE = [0, 2, 4, 5, 7, 9, 11];
export type Solo = { beat: () => number; stop: () => void };

/** The band, a bar at a time: 0 piano, 1 dance beat, 2 guitar, 3 disco, 4 hip hop, 5 music box. */
function band(c: AudioContext, out: AudioNode, g: number, key: number, bar: number, chord: number, t: number, spb: number, made: AudioScheduledSourceNode[]) {
  const note = (m: number, at: number, len: number, peak: number, type: OscillatorType = "triangle") => {
    const e = c.createGain();
    const from = t + at * spb;
    e.gain.setValueAtTime(0.0001, from);
    e.gain.linearRampToValueAtTime(peak, from + 0.012);
    e.gain.exponentialRampToValueAtTime(0.0001, from + len * spb);
    e.connect(out);
    const n = c.createOscillator();
    n.type = type;
    n.frequency.value = hz(m);
    n.connect(e);
    n.start(from);
    n.stop(from + len * spb + 0.02);
    made.push(n);
  };
  const base = key - 12;
  const of = (d: number) => base + DEGREE[(chord + d) % 7]! + (chord + d > 6 ? 12 : 0);
  // Low chords stay under the voice
  const root = of(0) > base + 7 ? of(0) - 12 : of(0);
  const tones = [of(0), of(2), of(4)].map((m) => (m > base + 12 ? m - 12 : m)).sort((a, b) => a - b);
  const all = (at: number, len: number, peak: number, type?: OscillatorType, gap = 0) => tones.forEach((m, k) => note(m, at + k * gap, len, peak, type));
  const hits = (row: number, list: number[]) => { for (const b of list) drum(c, row, t + b * spb, g === 4 ? 4 : 0, soft); };
  const soft = c.createGain();
  soft.gain.value = 0.3;
  soft.connect(out);
  const low = root - 12;
  // The first bar only finds the key
  const lead = bar < 0;
  if (g === 0) {
    all(0, 2.2, 0.05); all(2, 2, 0.035); note(low, 0, 3.6, 0.1, "sine");
    if (!lead) note(tones[2]! + 12, 1.5, 1, 0.022);
  } else if (g === 1) {
    for (const b of [0.5, 1.5, 2.5, 3.5]) all(b, 0.45, 0.035);
    for (const b of [0, 1, 2, 3]) note(low, b, 0.8, 0.11);
    hits(0, lead ? [0, 2] : [0, 1, 2, 3]); hits(2, [0.5, 1.5, 2.5, 3.5]); if (!lead) hits(3, [1, 3]);
  } else if (g === 2) {
    for (const [b, p] of [[0, 0.05], [1, 0.03], [1.5, 0.035], [2.5, 0.04], [3, 0.03], [3.5, 0.03]]) all(b!, 0.7, p!, "triangle", 0.03);
    note(low, 0, 1.8, 0.1); note(low, 2, 1.6, 0.08);
    if (!lead) hits(2, [0, 1, 2, 3]);
  } else if (g === 3) {
    for (let k = 0; k < 8; k++) note(low + (k % 2 ? 12 : 0), k / 2, 0.42, 0.085);
    for (const b of [0.5, 1.25, 2.5, 3.25]) all(b, 0.3, 0.036, "sawtooth");
    hits(0, [0, 1, 2, 3]); hits(2, [0.5, 1.5, 2.5, 3.5]); if (!lead) hits(3, [1, 3]);
  } else if (g === 4) {
    all(0, 1.6, 0.042); all(2.5, 1.2, 0.03);
    for (const b of [0, 1.75, 2.5]) note(low, b, 1, 0.13, "sine");
    if (!lead) { hits(0, [0, 1.75, 2.5]); hits(1, [1, 3]); }
    hits(2, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
  } else {
    [0, 1, 2, 1, 2, 1, 0, 1].forEach((k, j) => note(tones[k]! + 24, j / 2, 0.9, 0.032, "sine"));
    note(root, 0, 3.6, 0.05, "sine");
  }
}

/** The clock starts with the voice, and runs with sound off too. */
export function solo(song: number, o: Singer, muted: boolean): Solo {
  stop();
  const S = TUNES[song]!;
  // Everyone sings a little faster or slower, and that much higher or lower
  const spb = 60 / S.bpm / o.rate;
  const key = S.k + (o.boy ? -5 : 0) + 12 * Math.log2(o.rate);
  const c = muted ? undefined : wake();
  const clock = () => performance.now() / 1000;
  let t0 = 0;
  let p0 = clock() + 0.15;
  let going = !c;
  let ended = false;
  const made: AudioScheduledSourceNode[] = [];
  let gain: GainNode | undefined;
  const begin = (c: AudioContext, x?: Float32Array<ArrayBuffer>) => {
    if (ended || going) return;
    going = true;
    t0 = c.currentTime + 0.1;
    p0 = clock() + 0.1;
    bus.gain.cancelScheduledValues(c.currentTime);
    bus.gain.setValueAtTime(0.55, c.currentTime);
    gain = c.createGain();
    gain.connect(bus);
    const loud = c.createGain();
    loud.gain.value = 1.9;
    loud.connect(gain);
    if (x) {
      const buf = c.createBuffer(1, x.length, RATE);
      buf.copyToChannel(x, 0);
      const v = c.createBufferSource();
      v.buffer = buf;
      v.playbackRate.value = o.rate;
      v.connect(loud);
      const wet = c.createGain();
      wet.gain.value = 0.12;
      const hall = c.createConvolver();
      hall.buffer = air(c);
      loud.connect(hall).connect(wet).connect(gain);
      v.start(t0);
      made.push(v);
    } else S.lines.forEach((l, k) => l.n.forEach(([, at, len, m]) => {
      // No voice: the tune on a soft bell
      const from = t0 + (LEAD + k * 8 + at) * spb;
      const e = c.createGain();
      e.gain.setValueAtTime(0.0001, from);
      e.gain.linearRampToValueAtTime(0.08, from + 0.01);
      e.gain.exponentialRampToValueAtTime(0.0001, from + len * spb + 0.1);
      const n = c.createOscillator();
      n.type = "triangle";
      n.frequency.value = hz(key + (o.boy ? 12 : 0) + m);
      n.connect(e).connect(loud);
      n.start(from);
      n.stop(from + len * spb + 0.15);
      made.push(n);
    }));
    // The first chord twice, so the key is clear, then one for every bar
    for (let b = -1; b < 8; b++) band(c, gain, S.g, key + (o.boy ? 12 : 0), b, S.c[Math.max(0, b)]!, t0 + (LEAD + b * 4) * spb, spb, made);
    band(c, gain, 0, key + (o.boy ? 12 : 0), -1, 0, t0 + (LEAD + 32) * spb, spb, made);
  };
  if (c) {
    // With no voice after a few seconds, the tune plays on its own rather than leaving silence
    const wait = setTimeout(() => begin(c), 6000);
    const slow = 60 / S.bpm;
    tape(c, id(song, o)).then((t) => {
      if (ended || going) return;
      begin(c, t && render(t, o, song, S.lines, slow, S.lines.map((_, k) => (LEAD + k * 8) * slow), beats(song) * slow + 1));
    }).catch(() => begin(c)).finally(() => clearTimeout(wait));
  }
  // Once sound has begun, the words wait for it when a call or another app takes it away
  let ran = false;
  return {
    beat: () => { ran ||= going && c?.state === "running"; return !going ? 0 : (c && ran ? c.currentTime - t0 : clock() - p0) / spb; },
    stop: () => {
      ended = true;
      if (gain && c) gain.gain.setTargetAtTime(0, c.currentTime, 0.03);
      for (const n of made) n.stop((c?.currentTime ?? 0) + 0.2);
    },
  };
}
/** Which line and word is being sung. */
export function place(song: number, beat: number): { line: number; at: number } {
  const b = beat + 0.1 - LEAD;
  const lines: Line[] = TUNES[song]!.lines;
  const l = Math.max(0, Math.min(lines.length - 1, Math.floor(b / 8)));
  return { line: l, at: wordAt(lines[l]!, b - l * 8) };
}
