// The producers' songs, sung by the group itself: every member keeps their own voice.
import { lines as deal } from "../art/troupe.ts";
import { GENRES } from "../game/data.ts";
import type { Idol, Song } from "../game/core.ts";
import { TRACKS } from "../game/tracks.ts";
import { exist, index, line, RATE, render, type Singer, singer, tape } from "./tape.ts";

/** The voices of a group. `clean` is how the finished recording sounds, otherwise you hear them as they are. */
export type Cast = [id: number, o: Singer][];
/** In the studio the best take goes on the record, so only a little of what goes wrong is left. */
export const castOf = (m: Idol[], clean = true): Cast => m.map((i): [number, Singer] => { const o = singer(i); return [i.id, clean ? { ...o, rough: o.rough * 0.25 } : o]; });
/** Sound starts this long before the beat, for the sounds before the first vowel. */
export const HEAD = 0.25;
type Section = { kind: string; from: number; bars: number; src: number };
/** Who sings on this beat: the one in front first, then whoever joins in softly. */
export type Turn = { beat: number; line: number; ids: number[] };
export function turns(song: Song, list: Section[], cast: Cast): Turn[] {
  const all = cast.map(([id]) => id);
  const parts = song.parts.map((p) => { const here = p.filter((i) => all.includes(i)); return here.length ? here : all; });
  const out: Turn[] = [];
  for (const l of deal(parts, list, all.length)) {
    const s = list.filter((x) => l.from >= x.from).at(-1)!;
    if (s.src < 0) continue;
    const lead = l.ids[0]!;
    // The chorus gets two softer voices beside the first
    const others = [...l.ids.slice(1), ...all.slice(all.indexOf(lead) + 1), ...all].filter((i, k, a) => i !== lead && a.indexOf(i) === k);
    out.push({ beat: l.from, line: s.src / 2 + Math.floor((l.from - s.from) / 8), ids: [lead, ...(s.kind === "chorus" ? others.slice(0, 2) : [])] });
  }
  return out;
}
/** Whether everyone in this cast has recorded this song. */
export const recorded = (track: number, cast: Cast) => { void index(); return exist(cast.map(([, o]) => `p${track}-${o.voice}`)); };
/** Every line that is needed, by line and singer, once they are ready. */
export type Band = Map<string, AudioBuffer>;
export const mark = (line: number, id: number) => `${line} ${id}`;
/** Loads one singer after another and keeps only the lines they sing. Gives nothing when somebody's voice is missing. */
export async function gather(c: BaseAudioContext, song: Song, list: Turn[], cast: Cast, gone: () => boolean, got: Band = new Map()): Promise<Band | undefined> {
  const t = song.track === undefined ? undefined : TRACKS[song.track];
  if (!t) return;
  const words = t.l.map(line);
  const spb = 60 / GENRES[song.genre]!.bpm;
  const seconds = HEAD + 8 * spb + 0.6;
  for (const [id, o] of cast) {
    const mine = [...new Set(list.filter((x) => x.ids.includes(id)).map((x) => x.line))].filter((k) => !got.has(mark(k, id)));
    if (!mine.length) continue;
    const own = await tape(c, `p${song.track}-${o.voice}`);
    if (!own) return;
    for (const k of mine) {
      // A breath between two lines, so the picture keeps moving
      await new Promise((ok) => setTimeout(ok, 5));
      if (gone()) return;
      const x = render(own, o, song.track!, words, spb, words.map((_, i) => (i === k ? HEAD : undefined)), seconds);
      const b = c.createBuffer(1, x.length, RATE);
      b.copyToChannel(x, 0);
      got.set(mark(k, id), b);
    }
  }
  return got;
}
/** Three trainees from another company sing a song for you before your group has it. Never the same three for every song. */
const DEMO = { girls: [[0, 5, 17], [6, 1, 2], [4, 21, 0], [17, 6, 3]], boys: [[7, 12, 19], [13, 8, 9], [22, 12, 8], [11, 19, 13]] };
export const demoCast = (track: number, boys: boolean): Cast => DEMO[boys ? "boys" : "girls"][(track * 3 + (track >> 2)) % 4]!.map((voice, k) => [-1 - k, { boy: boys, voice, skill: 80, rough: 0, seed: track + k, rate: 1, at: 1000, mid: 0, high: 0 }]);
