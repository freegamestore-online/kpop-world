// The survival show's practice rooms: what goes on in them, and the tips you can give there.
import { clamp, type Group, type Idol, type Scene, type State, type Team } from "./core.ts";
import { MOVES } from "../art/steps.ts";
import { GENRES } from "./data.ts";
import { crew } from "./people.ts";
import { benched, firstFaults, present } from "./practice.ts";
import { chem, cover } from "./score.ts";

const TINTS = [["#f07aa8", "#ffc3da"], ["#6f9be8", "#bfdcff"], ["#e8b04a", "#ffe9ae"], ["#6cc3a0", "#c4f0dd"], ["#a98be8", "#dccffa"], ["#f0906c", "#ffd3c2"], ["#5fb8cf", "#bfeaf5"], ["#c58ad0", "#f2d0f5"]] as const;
/** The colours and the letter of a team. */
export const tint = (k: number) => TINTS[k % TINTS.length]!;
export const abc = (k: number) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[k % 26]!;

/** What two people can be up to: how the coach puts it, what you see in the room, and what you can say to them. */
export const SCENES: { log: (a: string, b: string) => string; see: (a: string, b: string) => string; tip: string; then: string }[] = [
  { log: (a, b) => `${a} helped ${b} with the hard part.`, see: (a, b) => `${a} shows ${b} the hard part`, tip: "Great teamwork, you two!", then: "They try it together now" },
  { log: (a, b) => `${a} and ${b} stayed late to practise together.`, see: (a, b) => `${a} and ${b} go over it together`, tip: "That looks good. Once more!", then: "They go again, and it's even better" },
  { log: (a, b) => `${b} made ${a} laugh at the right moment.`, see: (a, b) => `${b} does a silly dance, and ${a} can't stop laughing`, tip: "Ha! Now the real steps", then: "Still smiling, they do the real steps" },
  { log: (a, b) => `${a} and ${b} argued about the count.`, see: (a, b) => `${a} and ${b} can't agree on the count`, tip: "Count it out loud together", then: "They count it together now" },
  { log: (a, b) => `${b} felt ignored by ${a}.`, see: (a, b) => `${b} practises alone, away from ${a}`, tip: "Try it side by side", then: "They dance it side by side now" },
  { log: (a) => `${a} asked the coach for one more run.`, see: (a, b) => `${a} wants one more run, and ${b} claps the beat`, tip: "Go on, show me!", then: "They both go for one more run" },
  { log: (_, b) => `${b} wrote notes on both hands.`, see: (_, b) => `${b} reads the steps from notes on both hands`, tip: "You know it. Try without notes", then: "No notes, and it works" },
  { log: (a) => `${a} slept through three alarms. Everyone feels better.`, see: (a) => `${a} has dozed off on the bench`, tip: "Let them rest a little", then: "A quiet break did them good" },
  { log: (a, b) => `${a} and ${b} talked it all through.`, see: () => "They sit in a circle and talk about the song", tip: "I like how you listen to each other", then: "They talk on, all smiles" },
];

/** What happens in a team's room this month: the one the coach tells you about, and one more between two others. */
export function happen(s: State, t: Team, first: Scene) {
  const names = Object.fromEntries(crew(s, t.ids).map((i) => [i.id, i.n]));
  t.log = SCENES[first.k]!.log(names[first.a] ?? "", names[first.b] ?? "");
  const rest = crew(s, t.ids).filter((i) => i.id !== first.a && i.id !== first.b);
  const [a, b] = rest.length > 1 ? rest : [rest[0] ?? crew(s, [first.b])[0], crew(s, [first.a])[0]];
  const turn = (s.week + first.a + first.k) % 3;
  t.now = a && b ? [first, { k: chem(s, a, b) >= 50 ? [0, 2, 1][turn]! : [6, 5, 3][turn]!, a: a.id, b: b.id }] : [first];
  // What you told them stays learned, and the coach catches one thing. The next part of the song brings something new
  const kept = t.prac?.faults ?? [];
  const open = kept.filter((f) => !f.fixed).slice(1);
  const g = roomFor(s, t, s.show?.teams.indexOf(t) ?? 0);
  const fresh = firstFaults(s, g).filter((f) => !kept.some((q) => q.id === f.id && q.kind === f.kind));
  const dance = [...open.filter((f) => f.kind < 5), ...fresh.filter((f) => f.kind < 5 && !open.some((q) => q.id === f.id && q.kind < 5))].slice(0, 3);
  const sing = [...open.filter((f) => f.kind > 4), ...fresh.filter((f) => f.kind > 4 && !open.some((q) => q.id === f.id && q.kind > 4))].slice(0, 2);
  t.prac = { faults: [...kept.filter((f) => f.fixed), ...dance, ...sing], runs: 0, week: s.week, heard: 0 };
}
/** The first look into the rooms, before any coach has been. */
export function openRooms(s: State) {
  for (const t of s.show!.teams) {
    const [a, b = a] = crew(s, t.ids);
    if (a && b) happen(s, t, { k: chem(s, a, b) >= 50 ? (a.id + b.id) % 3 : 5, a: a.id, b: b.id });
  }
}
/** What is going on in a room: a show team's month, or two little things among the members of a group. */
export function goings(s: State, g: Group): Scene[] {
  if (g.team !== undefined) return s.show?.teams[g.team]?.now ?? [];
  const up = present(s, g).filter((i) => !benched(g, i)).map((i) => i.id);
  const pair = (n: number, k: number): Scene[] => (up[n * 2 + 1] === undefined ? [] : [{ k, a: up[n * 2]!, b: up[n * 2 + 1]! }]);
  const n = s.week + g.id;
  return [...pair(0, [0, 2, 1, 5][n % 4]!), ...pair(1, [1, 6, 3, 0][n % 4]!)];
}
/** Say something about what two people are doing. It always goes down well, once. */
export function remark(s: State, team: number, n: number): string {
  const t = s.show?.teams[team];
  const v = t?.now?.[n];
  if (!t || !v || v.said) return "";
  v.said = true;
  t.mood = clamp(t.mood + 5);
  if (v.k === 7) for (const i of crew(s, [v.a])) i.en = clamp(i.en + 8);
  return SCENES[v.k]!.then;
}
/** How sure someone is on stage: how well they dance, and a little more for every tip they took. */
export const nerve = (t: Team, i: Idol) => i.s[1] / 100 + (t.prac?.faults.filter((f) => f.fixed && f.id === i.id && f.kind < 5).length ?? 0) * 0.12;

/** Rooms of show teams have numbers below zero. */
export const roomNo = (team: number) => -1 - team;
/** Everyone sings something in every part. */
const third = (m: Idol[], k: number) => { const ids = [...m].sort((a, b) => b.s[k === 2 ? 2 : 0] - a.s[k === 2 ? 2 : 0]).map((i) => i.id); return ids.filter((_, n) => ids.length < 3 || n % 3 === k); };
/** A team, seen as a group with a song to practise. What changes in its practice is written into the team. */
function roomFor(s: State, t: Team, k: number): Group {
  const m = crew(s, t.ids);
  const song = cover(t.song);
  const era = {
    song: { ...song, parts: [third(m, 0), third(m, 1), third(m, 2)] }, moves: MOVES.flatMap((v, i) => (v.feel === GENRES[song.genre]!.feel ? [i] : [])), form: m.length < 4 ? 1 : 0, fits: {},
    get prac() { return t.prac; },
    set prac(p) { t.prac = p; },
  };
  return { id: 300 + s.show!.round * 20 + k, team: k, name: `Team ${abc(k)}`, c1: tint(k)[0], c2: tint(k)[1], members: t.ids, leader: t.ids[0]!, past: [], plan: 0, born: s.week, era } as unknown as Group;
}
/** The group behind a practice room, or the show team when the number is below zero. */
export function roomOf(s: State, id: number): Group | undefined {
  if (id >= 0) return s.groups.find((g) => g.id === id);
  const t = s.show?.phase === "practice" ? s.show.teams[-1 - id] : undefined;
  return t && roomFor(s, t, -1 - id);
}
