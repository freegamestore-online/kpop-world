// Songs the teams sing in the survival show: everyone takes a line in turn, and all of them come in together at the end.
import { COVER_SONGS, GENRES } from "../game/data.ts";
import { STAGES } from "../game/stages.ts";
import type { Line as Part } from "../art/troupe.ts";
import { sections, type Sung as Track, wake } from "./synth.ts";
import { type Line, line, RATE, render, type Singer, tape, whole, wordAt } from "./tape.ts";

/** One song for each hit in COVER_SONGS, in the same order: two lines of verse, then the chorus twice. */
const SHOWS = STAGES.map((s) => s.l.map(line));
/** Lines in a song. */
export const LINES = 6;
/** The singing starts after eight counts of music. */
export const INTRO = 8;
export const words = (song: number, k: number): Line => SHOWS[song]![k]!;
/** True when every hit has its song, and every line is whole. */
export const showsOk = () => STAGES.length === COVER_SONGS.length && STAGES.every((s, k) => s.t === COVER_SONGS[k]!.t && s.g === COVER_SONGS[k]!.g && s.l.length === LINES && s.l.every(whole));

/** Who sings which line. Everyone gets one, the last goes to them all, and the best voice comes back when a line is left over. */
export function shares(m: { id: number; s: number[] }[]): number[][] {
  const best = [...m].sort((a, b) => b.s[0]! - a.s[0]!).map((i) => i.id);
  // The best voice opens the chorus, the second best opens the song
  const order = [best[1], best[2], best[0], best[3], best[4]].filter((i) => i !== undefined);
  while (order.length < 5) order.push(best[(order.length - m.length) % m.length]!);
  return [...order.slice(0, 5).map((i) => [i]), m.map((i) => i.id)];
}
/** The same for the dance: the singer steps to the front. When all sing, the best voice leads. */
export function stageLines(who: number[][]): Part[] {
  const way = (k: number) => (["song", "face", "own"] as const)[k % 3]!;
  const all = who.length - 1;
  return [
    { from: 0, to: INTRO, ids: [], way: "song" },
    ...who.map((ids, k): Part => ({ from: INTRO + k * 8, to: INTRO + k * 8 + 8, ids: k === all ? who[2]!.slice(0, 1) : ids, way: way(k + 1) })),
    { from: INTRO + who.length * 8, to: INTRO + who.length * 8 + 4, ids: [], way: "own" },
  ];
}
/** Which line and word is being sung, or nothing. */
export function spot(song: number, beat: number): { k: number; at: number } | undefined {
  const b = beat + 0.1 - INTRO;
  const k = Math.floor(b / 8);
  return b < 0 || k >= LINES ? undefined : { k, at: wordAt(words(song, k), b - k * 8) };
}
/** Boys sing five notes lower. The music stays high enough to hear, so theirs is written an octave up. */
const keyOf = (song: number, boy: boolean) => STAGES[song]!.k + (boy ? 7 : 0);
/** The song without voices: the tune on an instrument. */
export const tune = (song: number, boy: boolean): Track => ({
  key: keyOf(song, boy),
  notes: SHOWS[song]!.flatMap((l, k) => l.n.map(([, at, len, note]): [number, number, number] => [INTRO + k * 8 + at, len, keyOf(song, boy) + note])),
});
/** The whole team's singing as one sound, made a voice at a time so the screen keeps moving. */
export async function sing(song: number, who: number[][], cast: [number, Singer][], gone: () => boolean): Promise<Track> {
  const c = wake();
  const plain = tune(song, !!cast[0]?.[1].boy);
  if (!c) return plain;
  const spb = 60 / GENRES[COVER_SONGS[song]!.g]!.bpm;
  const last = sections("team").at(-1)!;
  const seconds = (last.from + last.bars * 4) * spb;
  const mix = new Float32Array(Math.ceil(seconds * RATE));
  // Together they are fuller, not many times louder
  const soft = 1.15 / Math.sqrt(cast.length);
  const tapes = await Promise.all(cast.map(([, o]) => tape(c, `t${song}-${o.voice}`)));
  if (!tapes.some((t) => t)) return plain;
  for (const [n, [id, o]] of cast.entries()) {
    const t = tapes[n] ?? tapes.find((v) => v);
    if (!t) continue;
    await new Promise((ok) => setTimeout(ok, 20));
    if (gone()) break;
    const x = render(t, o, song, SHOWS[song]!, spb, who.map((ids, k) => (ids.includes(id) ? (INTRO + k * 8) * spb : undefined)), seconds, (k) => (k === who.length - 1 ? soft : 1));
    for (let i = 0; i < mix.length; i++) mix[i]! += x[i]!;
  }
  return { ...plain, voice: mix };
}
