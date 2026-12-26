// The producers: they bring songs, you listen, and you choose what a group releases.
import { clamp, type Era, type Group, type Idol, int, type Song, type State } from "./core.ts";
import { CONCEPTS, GENRES } from "./data.ts";
import { TRACKS } from "./tracks.ts";

export type Producer = { n: string; g: number[]; d: string; hi: string[] };
export const PRODUCERS: Producer[] = [
  { n: "Dami", g: [0, 5], d: "bright pop and ballads", hi: ["I wrote this one on the bus this morning.", "I hummed this all week, so I had to write it down.", "Close your eyes for this one."] },
  { n: "Taeho", g: [1, 4], d: "trap and hip hop", hi: ["Turn it up. This one needs to be loud.", "I built this around one drum sound.", "Picture the whole crowd jumping."] },
  { n: "Miru", g: [2, 3], d: "retro synths and house", hi: ["I found an old keyboard and could not stop playing.", "This one is for dancing, nothing else.", "Imagine city lights through a car window."] },
];
export const producerOf = (genre: number) => PRODUCERS.find((p) => p.g.includes(genre))!;

/** The same words always give the same number from 0 to 1. */
const mix = (t: string) => {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
};
/** How strong a song is, 25 to 98. Different in every company, so the best songs have to be found by listening and asking. */
export const worth = (s: State, k: number) => Math.round(25 + 73 * mix(`${s.company}/${s.salt ?? 0}/${k}`) ** 0.85);
/** What the producer says about it. Honest, but not always exactly right. */
export function hunch(s: State, k: number): string {
  const v = worth(s, k) + (mix(`${s.company}?${k}`) - 0.5) * 16;
  return v >= 78 ? "Everyone in the building is singing it already. This could be big." : v >= 62 ? "I think people will like it. With the right group it could go far." : v >= 45 ? "It is a solid song. It needs a strong stage to stand out." : "It is a quiet one. Fine for an album, I would not lead with it.";
}

export const songOf = (k: number, m: Idol[] = [], v?: number): Song => {
  const t = TRACKS[k]!;
  return { title: t.t, genre: t.g, verse: [], chorus: [], beat: [], words: [t.l[0]![0], t.l[6]![0], t.l[10]![0]], parts: share(m), track: k, v, low: m.filter((i) => i.man).length * 2 > m.length };
};
const share = (m: Idol[]): Song["parts"] => {
  const by = (k: 0 | 2) => [...m].sort((a, b) => b.s[k] - a.s[k]).map((i) => i.id);
  return [by(0).slice(0, Math.max(1, Math.round(m.length / 2))), m.map((i) => i.id), by(2).slice(0, Math.max(1, Math.round(m.length / 4)))];
};
export const eraSongs = (e: Era): Song[] => [e.song, ...(e.more ?? [])];
export const albumName = (e: Era) => e.name || e.song.title;

/** The songs the producers have this week: one in every style, so they never sound alike. */
export function offer(s: State, g: Group): number[] {
  const own = new Set([g.era, ...g.past].flatMap(eraSongs).map((x) => x.track));
  const all = new Set(s.groups.flatMap((x) => [x.era, ...x.past].flatMap(eraSongs)).map((x) => x.track));
  const round = g.era.result ? g.past.length + 1 : g.past.length;
  const like = CONCEPTS[g.era.concept]!.genres;
  const start = Math.floor(mix(`${s.company}:${g.id}:${round}`) * 6);
  const order = GENRES.map((_, i) => (i + start) % GENRES.length).sort((a, b) => Number(like.includes(b)) - Number(like.includes(a)));
  return order.map((genre) => {
    const kinds = TRACKS.flatMap((t, k) => (t.g === genre ? [k] : []));
    const free = [kinds.filter((k) => !all.has(k)), kinds.filter((k) => !own.has(k)), kinds].find((l) => l.length)!;
    return free[Math.floor(mix(`${g.id}/${genre}/${s.company}`) * 97 + round + Math.floor(s.week / 2)) % free.length]!;
  });
}
/** Talk to the producers about one song, or about an album with four. What they play stays the same until you have chosen. */
export function meet(s: State, g: Group, size: 1 | 4) {
  if (!g.desk || (!g.desk.took.length && s.week - g.desk.week > 1)) g.desk = { list: offer(s, g), size, took: [], week: s.week };
  g.desk.size = size;
  g.desk.took = g.desk.took.slice(0, size);
  return g.desk;
}
/** Take a song, or put it back. The first one is the song they release with. */
export function take(g: Group, k: number) {
  const d = g.desk!;
  if (d.took.includes(k)) d.took = d.took.filter((x) => x !== k);
  else if (d.size === 1) d.took = [k];
  else if (d.took.length < d.size) d.took.push(k);
}
export const chosen = (g: Group) => !!g.desk && g.desk.took.length === g.desk.size;
/** The songs become the group's next release. */
export function settle(s: State, g: Group, m: Idol[]) {
  if (!chosen(g)) return;
  const [first, ...rest] = g.desk!.took;
  const e = g.era;
  e.song = songOf(first!, m, worth(s, first!));
  e.more = rest.length ? rest.map((k) => songOf(k, m, worth(s, k))) : undefined;
  e.name = undefined;
  e.ask = undefined;
  g.desk = undefined;
}

export const HIT = 72;
export const SMASH = 86;
export const hitName = (x: { hit?: number }) => (x.hit === 2 ? "Big hit" : x.hit ? "Hit" : "");
/** How popular the songs of a release become, 0 to 100, and which of them are hits. */
export function air(s: State, g: Group, total: number, old: (x: Song) => number) {
  const e = g.era;
  eraSongs(e).forEach((x, i) => {
    const v = x.v ?? old(x);
    const suits = CONCEPTS[e.concept]!.genres.includes(x.genre) ? 4 : 0;
    const p = v * 0.55 + total * (i ? 0.26 : 0.36) + suits + (x.genre === s.trend ? 5 : 0) + Math.min(6, g.fans / 20000) + (i ? 0 : (e.buzz ?? 0) * 0.6) + int(s, -5, 5);
    x.pop = Math.round(clamp(total < 30 ? Math.min(p, 40) : p));
    x.hit = x.pop >= SMASH ? 2 : x.pop >= HIT ? 1 : undefined;
    x.week = s.week;
    x.plays = Math.round(x.pop ** 2 * 45 * (1 + Math.sqrt(g.fans) / 80));
    x.heat = i ? x.pop * 0.62 + (x.hit ?? 0) * 14 : undefined;
  });
}
/** A video that takes off can still turn a song into a hit. */
export function push(x: Song, by: number): boolean {
  if (x.pop === undefined) return false;
  const was = x.hit ?? 0;
  x.pop = Math.round(clamp(x.pop + by));
  x.hit = x.pop >= SMASH ? 2 : x.pop >= HIT ? 1 : undefined;
  return (x.hit ?? 0) > was;
}
/** Another week on the air. */
export function spin(e: Era, fans: number) {
  for (const x of eraSongs(e)) {
    if (x.pop === undefined) continue;
    const warm = x === e.song ? e.heat : (x.heat ?? 0);
    x.plays = Math.round((x.plays ?? 0) + warm ** 2 * 14 * (1 + Math.sqrt(fans) / 80));
    if (x.heat) x.heat *= x.hit ? 0.88 : 0.78;
  }
}
/** Every song the company has out, most popular first. */
export const catalogue = (s: State) => s.groups.flatMap((g) => [g.era, ...g.past].filter((e) => e.result).flatMap((e) => eraSongs(e).map((x) => ({ g, e, x })))).sort((a, b) => (b.x.pop ?? b.e.result!.total * 0.7) - (a.x.pop ?? a.e.result!.total * 0.7));
