// Songs the teams sing in the survival show: everyone takes a line in turn, and all of them come in together at the end.
import { COVER_SONGS, GENRES } from "../game/data.ts";
import type { Line } from "../art/troupe.ts";
import { line, load, type Singer, type Sings } from "./sing.ts";
import { sections, type Sung as Track } from "./synth.ts";
import { perform, RATE } from "./voice.ts";

/**
 * One song for each hit in COVER_SONGS, in the same order and over the chords of its style. Two lines of verse, two of chorus.
 * The words are the ones the singers recorded, put together in new ways.
 */
export const SHOWS: Sings[][] = [
  [
    line("Row your boat, row your dream,", "0:1 2:1 4:2 7:1 5:1 2:2", "2-4 2-3 26"),
    line("Down the stream, the stream, the stream,", "4:.5 5:.5 9:3 9:.5 7:1.5 5:.5 4:1.5", "7-9 8-9 8-9"),
    line("Mer- ri- ly, mer- ri- ly, life is a dream,", "7:1 7:.5 4:.5 7:1 7:.5 9:.5 7:1 5:.5 2:.5 2:2", "10-12 10-12 22-23 25-26"),
    line("Life is a dream, row your dream", "9:1 9:.5 7:.5 4:2 5:1 4:1 0:2", "22-23 25-26 2-3 26"),
  ],
  [
    line("Down, down, down the stream,", "4:2 4:2 4:1 2:1 0:2", "7 7 7-9"),
    line("Row, row, row your boat,", "5:2 5:2 7:1 5:1 2:2", "0-4"),
    line("Is your life a dream, a dream, a dream,", "4:.5 4:.5 7:1.5 4:.5 9:1 7:.5 9:1.5 7:.5 4:1.5", "23 3 22 25-26 25-26 25-26"),
    line("Mer- ri- ly, mer- ri- ly, down the stream", "9:1 9:.5 7:.5 5:1 5:.5 7:.5 7:.5 5:.5 2:3", "13-15 16-18 7-9"),
  ],
  [
    line("Gent- ly, gent- ly, gent- ly row,", "4:1 4:1 7:1 4:1 5:1 4:1 0:2", "5-6 5-6 5-6 0"),
    line("Down the stream, your dream, your dream,", "4:.5 5:.5 7:3 7:.5 5:1.5 4:.5 2:1.5", "7-9 3 26 3 26"),
    line("Life is a dream, is a dream, a dream,", "9:1 7:.5 5:.5 4:2 5:.5 5:.5 9:1 7:.5 5:1.5", "22-23 25-26 23 25-26 25-26"),
    line("Mer- ri- ly, mer- ri- ly, row your boat", "7:1 7:.5 4:.5 7:1 7:.5 4:.5 5:1 4:1 2:2", "10-12 10-12 2-4"),
  ],
  [
    line("Row, row, row, row, down the stream,", "5:1 5:1 4:1 5:1 7:.5 5:.5 2:3", "0-2 1 7-9"),
    line("Row, row, row, row, life is a dream,", "4:1 4:1 2:1 4:1 7:1 4:.5 2:.5 0:2", "0-2 1 22-23 25-26"),
    line("Mer- ri- ly, mer- ri- ly, down, down, down,", "9:1 9:.5 9:.5 9:1 7:.5 5:.5 7:1 7:1 2:2", "13-15 13-15 7 7 7"),
    line("Mer- ri- ly, mer- ri- ly, your dream, your dream", "7:1 7:.5 7:.5 7:1 4:.5 2:.5 4:.5 4:1.5 2:.5 0:1.5", "13-15 13-15 3 26 3 26"),
  ],
  [
    line("Is life a dream? Is life a dream?", "4:.5 4:1 2:.5 0:2 5:.5 5:1 4:.5 0:2", "23 22 25-26 23 22 25-26"),
    line("Row, row, row your boat, down the stream,", "4:1 4:1 2:.5 2:.5 0:1 2:.5 4:.5 2:3", "0-4 7-9"),
    line("But a dream, but a dream, but a dream, a dream,", "4:.5 5:.5 7:1 4:.5 5:.5 7:1 9:.5 7:.5 5:1 4:.5 5:1.5", "24-26 24-26 24-26 25-26"),
    line("Mer- ri- ly, gent- ly, down the stream", "7:1 7:.5 4:.5 4:1 2:1 2:.5 4:.5 2:3", "10-12 5-6 7-9"),
  ],
  [
    line("Life is but a dream, is but a dream,", "7:1 5:.5 4:.5 2:.5 4:1.5 4:.5 4:.5 2:.5 0:2.5", "22-26 23-26"),
    line("Gent- ly, gent- ly, down the stream,", "5:1 4:1 5:1 9:1 7:.5 5:.5 2:3", "5-6 5-6 7-9"),
    line("Life is a dream, life is a dream,", "7:1 7:.5 9:.5 12:2 9:1 7:.5 5:.5 4:2", "22-23 25-26 22-23 25-26"),
    line("Mer- ri- ly, mer- ri- ly, down the stream", "9:1 9:.5 7:.5 5:1 5:.5 4:.5 2:.5 4:.5 2:3", "13-15 16-18 7-9"),
  ],
  [
    line("Mer- ri- ly, mer- ri- ly, row, row, row,", "4:.5 4:.5 4:1 7:.5 7:.5 4:1 2:1 2:1 2:2", "16-18 16-18 0-2"),
    line("Mer- ri- ly, mer- ri- ly, your boat, your boat,", "4:.5 4:.5 4:1 0:.5 0:.5 4:1 5:.5 5:1.5 4:.5 0:1.5", "16-18 16-18 3-4 3-4"),
    line("Life, life, life is a dream,", "7:2 4:2 7:1 5:.5 4:.5 2:2", "22 22 22-23 25-26"),
    line("Down, down, down the stream", "9:2 7:2 5:1 4:1 0:2", "7 7 7-9"),
  ],
  [
    line("Row your boat, row your boat,", "4:1 4:1 0:2 4:1 5:1 4:2", "2-4 2-4"),
    line("Down the stream, down the stream,", "5:.5 5:.5 5:3 7:.5 7:.5 2:3", "7-9 7-9"),
    line("Your dream is life, your life is a dream,", "9:.5 9:1 7:.5 4:2 7:.5 7:1 5:.5 4:.5 4:1.5", "3 26 23 22 3 22-23 25-26"),
    line("Gent- ly, gent- ly, mer- ri- ly, row", "9:1 9:1 5:1 5:1 7:1 7:.5 4:.5 2:2", "5-6 5-6 13-15 0"),
  ],
];
/** The chorus comes twice. */
export const ORDER = [0, 1, 2, 3, 2, 3];
/** The singing starts after eight counts of music. */
export const INTRO = 8;
export const words = (song: number, k: number) => SHOWS[song]![ORDER[k]!]!;
/** True when every word has a note and a recorded syllable, and every line lasts eight counts. */
export const showsOk = () => SHOWS.length === COVER_SONGS.length && SHOWS.every((s) => s.length === 4 && s.every((l) => l.w.length === l.n.length && l.n.length === l.from.length && l.from.every((f) => f >= 0 && f < 27) && Math.abs(l.n.reduce((a, [, b]) => a + b, 0) - 8) < 0.001));

/** Who sings which line. Everyone gets one, the last goes to them all, and the best voice comes back when a line is left over. */
export function shares(m: { id: number; s: number[] }[]): number[][] {
  const best = [...m].sort((a, b) => b.s[0]! - a.s[0]!).map((i) => i.id);
  // The best voice opens the chorus, the second best opens the song
  const order = [best[1], best[2], best[0], best[3], best[4]].filter((i) => i !== undefined);
  while (order.length < 5) order.push(best[(order.length - m.length) % m.length]!);
  return [...order.slice(0, 5).map((i) => [i]), m.map((i) => i.id)];
}
/** The same for the dance: the singer steps to the front. When all sing, the best voice leads. */
export function stageLines(who: number[][]): Line[] {
  const way = (k: number) => (["song", "face", "own"] as const)[k % 3]!;
  const all = who.length - 1;
  return [
    { from: 0, to: INTRO, ids: [], way: "song" },
    ...who.map((ids, k): Line => ({ from: INTRO + k * 8, to: INTRO + k * 8 + 8, ids: k === all ? who[2]!.slice(0, 1) : ids, way: way(k + 1) })),
    { from: INTRO + who.length * 8, to: INTRO + who.length * 8 + 4, ids: [], way: "own" },
  ];
}
/** Which line and word is being sung, or nothing. */
export function spot(song: number, beat: number): { k: number; at: number } | undefined {
  const b = beat + 0.1 - INTRO;
  const k = Math.floor(b / 8);
  if (b < 0 || k >= ORDER.length) return;
  let due = k * 8;
  let at = -1;
  for (const [, len] of words(song, k).n) { if (due > b) break; at++; due += len; }
  return { k, at };
}
/** One key for the whole team: about the middle of what they all sing comfortably. */
const keyOf = (boy: boolean) => (boy ? 51 : 61);
const notes = (song: number, k: number) => {
  let at = INTRO + k * 8;
  return words(song, k).n.map(([note, len], j) => ({ from: words(song, k).from[j]!, at: (at += len) - len, len, note }));
};
/** The song without voices: the tune on an instrument. */
export const tune = (song: number, boy: boolean): Track => ({
  key: boy ? 63 : 61,
  notes: ORDER.flatMap((_, k) => notes(song, k).map(({ at, len, note }): [number, number, number] => [at, len, keyOf(boy) + note + (boy ? 12 : 0)])),
});
/** The whole team's singing as one sound, made a voice at a time so the screen keeps moving. */
export async function sing(song: number, who: number[][], cast: [number, Singer][], gone: () => boolean): Promise<Track> {
  const boy = !!cast[0]?.[1].boy;
  const spb = 60 / GENRES[COVER_SONGS[song]!.g]!.bpm;
  const last = sections("team").at(-1)!;
  const seconds = (last.from + last.bars * 4) * spb;
  const mix = new Float32Array(Math.ceil(seconds * RATE));
  // Together they are fuller, not many times louder
  const both = (INTRO + (who.length - 1) * 8 - 0.3) * spb * RATE;
  const soft = 1.15 / Math.sqrt(cast.length);
  for (const [id, o] of cast) {
    const mine = who.flatMap((ids, k) => (ids.includes(id) ? notes(song, k).map((n) => ({ ...n, at: n.at * spb, len: n.len * spb })) : []));
    const take = await load(o.take);
    await new Promise((ok) => setTimeout(ok, 20));
    if (gone()) break;
    const x = perform(take, mine, seconds, { ...o, key: keyOf(boy), tight: true });
    for (let i = 0; i < mix.length; i++) mix[i]! += (x[i] ?? 0) * (i < both ? 1 : soft);
  }
  return { ...tune(song, boy), voice: mix };
}
