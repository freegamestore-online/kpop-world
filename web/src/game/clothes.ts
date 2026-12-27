// What people wear to an audition: some come in colours that go together, some in colours that clash.
// It is only ever about the clothes. Everything here is ordinary and modest, as everywhere in the game.
import type { Fit } from "../art/look.ts";
import { type Idol, pick, rnd, shuffle } from "./core.ts";
import { CONCEPTS } from "./data.ts";

type Cols = [top: string, accent: string, below: string];
/** Chosen to go together: one colour with white, two shades of the same one, or a colour with navy, grey or cream. */
const MATCH: Record<"girl" | "boy", Cols[]> = {
  girl: [["#ffffff", "#ffb3d1", "#ffb6d2"], ["#ffcfe0", "#ffffff", "#f8f1f4"], ["#ffffff", "#2f4a86", "#33497c"], ["#dcebfb", "#ffffff", "#5b79b4"], ["#e7dcfa", "#ffffff", "#8d7cc0"], ["#f6f0e4", "#6b4f45", "#b8977c"], ["#f4f0e6", "#3f6b57", "#456b59"], ["#d8efe3", "#ffffff", "#5f927e"], ["#fff3cf", "#ffffff", "#53679f"], ["#3a3d50", "#f1eef4", "#9a9dad"], ["#fbe3d6", "#ffffff", "#a86b5c"], ["#ffffff", "#c9565f", "#8d3a44"]],
  boy: [["#ffffff", "#2f4a86", "#2e4066"], ["#e9e4d8", "#4a4236", "#8b7a5c"], ["#c9dcf1", "#ffffff", "#46608f"], ["#3b3f4e", "#d9dbe2", "#8d919d"], ["#2f436e", "#ffffff", "#c9b795"], ["#cfdccb", "#ffffff", "#55705f"], ["#f4f1ea", "#23252e", "#2f313b"], ["#7a2f3c", "#f1ece4", "#55585f"], ["#d9e6e6", "#ffffff", "#3f6f73"], ["#f0d9b8", "#ffffff", "#7a5a44"]],
};
/** Quiet clothes that neither shine nor clash: a soft colour with something plain. */
const PLAIN: Record<"girl" | "boy", Cols[]> = {
  girl: [["#f3e3ea", "#ffffff", "#8b91a3"], ["#e4ebf2", "#ffffff", "#8b91a3"], ["#eee9dd", "#ffffff", "#7b8194"], ["#e6e0ee", "#ffffff", "#6f7487"], ["#e2ece2", "#ffffff", "#7d8290"]],
  boy: [["#dfe4ea", "#ffffff", "#6b7180"], ["#e6e2d8", "#ffffff", "#5d6373"], ["#d3dbd6", "#ffffff", "#747a86"], ["#c3cad6", "#ffffff", "#565c6b"], ["#dcd6cf", "#ffffff", "#6b6660"]],
};
/** Loud colours that fight each other. */
const CLASH: Record<"girl" | "boy", Cols[]> = {
  girl: [["#ff9cc6", "#ffffff", "#7a3cb4"], ["#b5dd3c", "#ff7fb4", "#e8792c"], ["#ff7a45", "#5fd0c8", "#5f3bb0"], ["#46b9a6", "#f2d23c", "#c2422f"], ["#e2b32a", "#5a3fb0", "#c23a8c"], ["#ff6fa6", "#3f7fd8", "#2f9f48"], ["#8f5bd0", "#f0d040", "#d9782c"]],
  boy: [["#ff8a3c", "#3fae6a", "#5a3fb0"], ["#a9d23a", "#c23a5a", "#a8462c"], ["#d9443f", "#f0c93c", "#2f9f50"], ["#e0ae2a", "#4a5fd0", "#2f9a96"], ["#37a99c", "#e86a9a", "#b8562a"], ["#7f55cc", "#f0d040", "#c9702a"]],
};
/** A top and what goes with it. Clashing ones leave out jeans, since blue denim goes with everything. */
export const GIRL_FITS: [number, number][] = [[1, 2], [1, 2], [5, 2], [0, 2], [3, 2], [1, 3], [5, 3], [0, 6], [3, 6], [7, 6], [0, 1], [2, 1], [3, 5], [7, 5], [5, 0], [1, 0], [0, 4]];
export const BOY_FITS: [number, number][] = [[0, 6], [3, 6], [7, 6], [1, 6], [0, 1], [2, 1], [3, 5], [7, 5], [5, 0], [1, 0], [1, 1], [0, 4], [3, 4], [2, 0]];
const GIRL_ODD: [number, number][] = [[1, 2], [1, 2], [7, 2], [3, 3], [5, 6], [0, 4], [9, 2], [7, 3]];
const BOY_ODD: [number, number][] = [[1, 5], [7, 0], [3, 6], [5, 5], [0, 4], [9, 6]];
/** 2 goes together, 1 plain, 0 clashes. */
export type Sense = 0 | 1 | 2;
/**
 * Someone's own clothes. People in one audition get turns that follow each other, so that few of them share their colours.
 * Glasses only ever come with some of the clashing outfits.
 */
export function ownClothes(s: { r: number }, man: boolean, sense: Sense, turn = Math.floor(rnd(s) * 60)): Pick<Fit, "top" | "bottom" | "shoes" | "coat" | "acc" | "pat" | "c1" | "c2" | "c3"> {
  const k = man ? "boy" : "girl";
  const [top, bottom] = pick(s, sense ? (man ? BOY_FITS : GIRL_FITS) : man ? BOY_ODD : GIRL_ODD);
  const all = [CLASH, PLAIN, MATCH][sense]![k];
  const [c1, c2, c3] = all[turn % all.length]!;
  const skirt = bottom === 2 || bottom === 3;
  return {
    top, bottom, c1, c2, c3, coat: 0,
    shoes: sense ? (skirt && rnd(s) < 0.5 ? 2 : 0) : pick(s, [1, 0, 1]),
    acc: sense ? 0 : rnd(s) < 0.55 ? 4 : pick(s, [0, 8, 2]),
    pat: sense ? 0 : pick(s, [2, 2, 1, 3]),
  };
}
/** Who comes in how. Clothes say nothing about talent, so they are dealt out on their own. */
export const senses = (s: { r: number }, n: number): Sense[] => shuffle(s, Array.from({ length: n }, (_, i): Sense => (i < n * 0.36 ? 0 : i < n * 0.6 ? 1 : 2)));
/** How many before this one dress the same way, so that each gets the next colours. */
export const nth = (l: Sense[], i: number) => l.slice(0, i).filter((v) => v === l[i]).length;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
/** How strong a colour is, and where it sits on the colour wheel. */
function tint(h: string): [strong: number, hue: number] {
  const [r, g, b] = rgb(h);
  const top = Math.max(r, g, b);
  const d = top - Math.min(r, g, b);
  if (!d) return [0, 0];
  return [d, 60 * (top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4)];
}
/** Two strong colours that sit neither close together nor quiet beside each other. */
function fight(a: string, b: string) {
  const [x, p] = tint(a);
  const [y, q] = tint(b);
  const gap = Math.abs(((p - q + 540) % 360) - 180);
  return Math.min(x, y) > 0.34 && x + y > 0.8 && gap > 38;
}
/** Colours a stylist put together for a concept always count as going together. */
const SETS = CONCEPTS.flatMap((c) => c.cols);
type Worn = Pick<Fit, "top" | "bottom" | "coat" | "c1" | "c2" | "c3">;
/** 2 when the colours of an outfit go together, 1 when they are only plain, 0 when they clash. */
export function sense(f: Worn): Sense {
  const denim = f.bottom === 1 || f.bottom === 8;
  const seen = [f.c1, ...(f.coat ? [f.c2] : []), ...(denim ? [] : [f.c3])];
  if (SETS.some((c) => seen.every((v) => c.includes(v)))) return 2;
  if (seen.some((a, i) => seen.some((b, j) => j > i && fight(a, b)))) return 0;
  const k = [...PLAIN.girl, ...PLAIN.boy].some((c) => c[0] === f.c1 && c[2] === f.c3);
  return k ? 1 : 2;
}
/** How the members look when they are off the stage, from 0 to 1. Fans see that too. */
export const everyday = (m: Idol[]) => (m.length ? m.reduce((n, i) => n + sense(i.fit), 0) / m.length / 2 : 1);
export const SENSE = ["Colours clash", "Plain", "Goes together"] as const;
export const REDRESS = 1;
/** Your stylist takes someone shopping: new everyday clothes that go together. */
export function redress(s: { r: number; cash: number }, i: Idol) {
  s.cash -= REDRESS;
  Object.assign(i.fit, ownClothes(s, i.man, 2));
}
