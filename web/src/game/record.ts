import { clamp, type Group, type Idol, mean, pick, rnd, type Song, type State } from "./core.ts";
import { present } from "./practice.ts";

/** The three things that are recorded, in the order of `song.parts`. */
export const PARTS = ["Verse", "Chorus", "Rap"] as const;
export type Take = { part: number; got: number; says: string; /** Who the note is for. */ for: number };
/** Who stands at the microphones for a part. */
export function booked(s: State, g: Group, song: Song, part: number): Idol[] {
  const m = present(s, g);
  const mine = m.filter((i) => song.parts[part as 0].includes(i.id));
  return mine.length ? mine : m;
}
export const isRecorded = (x: Song) => !!x.rec && x.rec.every(Boolean);
const GREAT = ["That is the one, {n}. Keep it!", "Goosebumps. {n}, do not change a thing.", "I can hear you smiling, {n}. Lovely take."];
const FINE = ["Good one. {n}, a little closer to the microphone next time.", "Nearly there. {n}, let the last word ring out.", "That works. {n}, try it a bit softer at the start."];
const WEAK = ["Let's go again. {n}, listen to the tune in your headphones first.", "Nice energy, but {n} slid off the high note. Once more?", "{n}, take a big breath before the line, then we try again."];
/** One go at a part. The better they sing and the more they have warmed up, the better it gets. */
export function record(s: State, g: Group, song: Song, part: number, tries: number): Take {
  const m = booked(s, g, song, part);
  const k = part === 2 ? 2 : 0;
  const got = Math.round(clamp(mean(m.map((i) => i.s[k])) * 0.72 + 20 + Math.min(4, tries) * 2.5 + rnd(s) * 18 - 9, 10, 99));
  const by = [...m].sort((a, b) => a.s[k] - b.s[k]);
  const who = got >= 75 ? by.at(-1)! : by[0]!;
  return { part, got, for: who.id, says: pick(s, got >= 75 ? GREAT : got >= 55 ? FINE : WEAK).replace("{n}", who.n) };
}
/** Someone else sings a part now, so it has to be recorded again. */
export function recast(x: Song, part: number, ids: number[]) {
  const p = part as 0;
  if ([...ids].sort().join() !== [...x.parts[p]].sort().join() && x.rec) x.rec[p] = 0;
  x.parts[p] = ids;
}
export function keep(x: Song, t: Take) {
  x.rec ??= [0, 0, 0];
  x.rec[t.part as 0] = Math.max(1, t.got);
}
/** What a finished recording adds when the song comes out. It never costs you anything. */
export function polish(songs: Song[]): { got: number; why: string } {
  const done = songs.filter(isRecorded);
  if (!done.length) return { got: 0, why: "" };
  const v = mean(done.map((x) => mean(x.rec!)));
  const got = Math.max(1, Math.min(5, Math.round((v - 40) / 9)));
  return { got, why: done.length > 1 ? `You recorded ${done.length} of the songs in the studio.` : got > 3 ? "The recording sounds wonderful." : "You recorded it in the studio with everyone." };
}
