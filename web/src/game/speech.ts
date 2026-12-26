// Which voice each person speaks with, and everything they can say, so the build can record it.
import { TUNES } from "../audio/sing.ts";
import { QUESTIONS } from "./ask.ts";
import { aside, QUESTIONS as CHAT } from "./chat.ts";
import type { Idol } from "./core.ts";
import { HELLO, NAMES } from "./data.ts";
import { intro } from "./past.ts";
import { CLOSE, mine, OPEN, PRESS, SHY } from "./press.ts";
import { PUZZLED, THANKS } from "./practice.ts";

const num = (t: string) => { let h = 2166136261; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619) >>> 0; return h; };
/** A short name for a line, the same in the build and in the game. */
export const tag = (t: string) => num(t).toString(36);
type Who = Pick<Idol, "n" | "real" | "man" | "from"> & { /** A reporter, by number. */ v?: number };
/** Seven girls' voices, then seven boys' voices: two for Korea, then Japan, China, Thailand, raised in America and raised in Australia. */
export const voiceOf = (i: Who) => i.v ?? (i.man ? 7 : 0) + (i.from === "Japan" ? 2 : i.from === "China" ? 3 : i.from === "Thailand" ? 4 : /Sydney|Melbourne/.test(i.from) ? 6 : /America|Los Angeles|New York/.test(i.from) ? 5 : num(i.real ?? i.n) % 2);
/** A little higher or lower than the others with the same voice, and younger people a little higher. */
export const pitchOf = (i: Who & { age: number }) => i.v ? 1 : 1 + ((num(`${i.real ?? i.n}.`) % 9) - 4) * 0.011 + (i.age < 15 ? 0.03 : i.age > 16 ? -0.03 : 0);
/** Who they are, in two sentences. */
export const hello = (i: Who & { age: number }) => {
  const [a, b] = HELLO[num(i.real ?? i.n) % HELLO.length]!;
  return [a.replace("{n}", i.n), b.replace("{a}", String(i.age))];
};
export const YES = "Yes! I made it up at home.";
export const THIS = (song: string) => `Yes! This is ${song}.`;

/** Which reporter asks a question: one hosts the interviews, two more come when there is a new song. */
export const asks = (q: number) => (PRESS[q]!.song ? 1 + (q % 2) : 0);
export const reporter = (k: number) => ({ n: "", from: "", man: false, age: 16, v: 14 + k });

/** Everything that one voice can say, by what it is about. */
function book(v: number) {
  const books: Record<string, Set<string>> = {};
  const add = (k: string, t: string) => { if (t) (books[k] ??= new Set()).add(t); };
  if (v > 13) {
    PRESS.forEach((p, q) => { if (asks(q) === v - 14) add("press", p.q); });
    return Object.fromEntries(Object.entries(books).map(([k, l]) => [k, [...l]]));
  }
  for (const p of PRESS) for (const t of mine(p.a, v)) add("press", t);
  for (const t of [...mine(SHY, v), ...OPEN, ...CLOSE]) add("press", t);
  const man = v > 6;
  const homes = [...new Set(NAMES.filter((p) => !!p.man === man && (voiceOf({ n: p.n, man, from: p.from }) === v || (v % 7 < 2 && p.from === "Korea"))).map((p) => p.from))];
  let r = 1;
  const roll = () => (r = (r * 48271) % 2147483647) / 2147483647;
  for (let id = 1; id <= 4800; id++) {
    const i = { id: (id % 1200) + 1, n: "X", man, age: 13 + Math.floor(roll() * 6), from: homes[Math.floor(roll() * homes.length)]!, trait: Math.floor(roll() * 8), en: [10, 40, 90][id % 3]!, s: [0, 1, 2, 3].map(() => 8 + Math.floor(roll() * 76)) } as unknown as Idol;
    add("intro", intro(i));
    QUESTIONS.forEach((q, n) => add(`q${n}`, q.a(i)));
    if (id < 600) CHAT.forEach((q, n) => { for (let f = 0; f < 7; f++) add("room", q.a(i, f, n)); });
    add("room", aside(i, id % 2 > 0));
  }
  for (const [, b] of HELLO) for (let a = 13; a < 20; a++) add("age", b.replace("{a}", String(a)));
  for (const t of [YES, ...TUNES.map((q) => THIS(q.t))]) add("age", t);
  for (const t of [...PUZZLED, ...Object.values(THANKS), "Thank you! Something still felt off to me, though. Did you see it too?", "Thank you! That was the first time it felt easy.", "Yes! I think I've got it now.", "That means a lot. Let's do it like that on stage.", "I'd like to sit out the rest of today, if that's okay.", "I'm ready. Let's go!"]) add("room", t);
  return Object.fromEntries(Object.entries(books).map(([k, l]) => [k, [...l]]));
}
/** All of that for every voice, and the sentence each name is said in. */
export function spoken() {
  const names = NAMES.map((p) => { const w = { n: p.n, man: !!p.man, from: p.from }; return { v: voiceOf(w), t: hello({ ...w, age: 13 })[0]!, n: p.n, h: p.h, from: p.from }; });
  return { books: Array.from({ length: 17 }, (_, v) => book(v)), names };
}
