import { BRANDS } from "./brands.ts";
import { caption, KINDS, post, posted, POSTS, songs } from "./clips.ts";
import { REDRESS, redress, sense } from "./clothes.ts";
import { big, clamp, type Era, GOODS, type Group, type Idol, int, mean, pick, rnd, type State } from "./core.ts";
import { CONCEPTS, GENRES, TASTES } from "./data.ts";
import { DEALS, isOut, signDeal, work } from "./deals.ts";
import { bestFor, eraSongs, meet, offer, producerOf, PRODUCERS, settle, take, worth } from "./desk.ts";
import { goodsCost, helpDance, launch, letter, letterText, nextEra, reconcept, say } from "./groups.ts";
import { crew } from "./people.ts";
import { present, TIRED } from "./practice.ts";
import { isRecorded, keep, record } from "./record.ts";
import { danceScore, songScore, styled, styleScore } from "./score.ts";
import { TRACKS } from "./tracks.ts";

/** What someone at the table does for you: makes the music, the clothes, the dances, or finds the fans. */
export type Job = 0 | 1 | 2 | 3;
export type Staff = { n: string; job: Job; role: string; d: string };
/** The company's own people, in the order of art/staff.ts. */
export const STAFF: Staff[] = [
  ...PRODUCERS.map((p): Staff => ({ n: p.n, job: 0, role: "Producer", d: p.d })),
  { n: "Sunhee", job: 1, role: "Stylist", d: "outfits and concepts" },
  { n: "Kitae", job: 2, role: "Choreographer", d: "dances and classes" },
  { n: "Jungah", job: 3, role: "Marketing", d: "fans, videos and brands" },
];
/** One idea at a board meeting. `k` is what it is about, `g` the group (0 for the trainees), the letters are its details, `ans` your answer and `out` what came of it. */
export type Idea = { k: number; by: number; g: number; a?: number; b?: number; c?: number; ans?: 0 | 1; out?: string };
export type Board = { week: number; ideas: Idea[]; /** What was brought up the week before. */ old?: number[] };

/** What they say as they bring an idea up, one for each kind. Each is recorded, so names and titles stand beside it. Only ever add at the end. */
export const PITCH: { job: Job; t: string }[] = [
  { job: 0, t: "I finished a new song, and I think it's the one for them." },
  { job: 0, t: "The song is ready. Let's get everyone into the recording studio." },
  { job: 0, t: "I'd like to give them singing lessons this week." },
  { job: 1, t: "I have new stage outfits in mind. Look at the screen." },
  { job: 1, t: "What if we try a different concept? I already made a picture." },
  { job: 1, t: "Some of their own clothes don't go together. Let me take them shopping." },
  { job: 2, t: "I made a new dance for their song. It fits the beat much better." },
  { job: 2, t: "I want to run an extra dance class this week." },
  { job: 3, t: "Fans are asking for something new. Let's post a video today." },
  { job: 3, t: "A brand wants to work with them, and I like the offer." },
  { job: 3, t: "Fans want something new from our shop, and I have just the thing." },
  { job: 3, t: "Let's write to the fans. They love to hear from the group." },
  { job: 3, t: "Let's put posters all over the city, so new people find them." },
  { job: 0, t: "The trainees could use a singing class. I'd love to teach it." },
  { job: 2, t: "The trainees are ready for a harder dance class." },
  { job: 1, t: "A few trainees wear colours that clash. I can help with that." },
];
export const HEY = ["Hi, boss! Come in, have a seat.", "Good to see you, boss. I was just thinking about our groups.", "Hello! You came at the right moment."];
export const SURE = ["Great, I'll start right away.", "Thank you! You won't regret it.", "Yes! I'll tell the team."];
export const FINE = ["All right, we'll leave it as it is.", "No problem. I'll think of something else.", "That's fair. Maybe another time."];
export const NONE = "I have no new idea this week. I'm still busy with the last one.";
export const SOON = "We have no group yet. Hold an audition, and I'll have plenty of ideas.";
/** How things are going, for each job: well, all right, and not so well. */
export const GOING: Record<Job, [string, string, string]> = {
  0: ["Their song is in great shape. I can't stop humming it.", "The song is good. With a bit more singing practice it could be great.", "I'm not happy with the song yet. Let's work on it together."],
  1: ["They look like one team on stage. I'm proud of it.", "The outfits are fine, but something is still missing.", "The outfits don't say the same thing yet. I'd like to change them."],
  2: ["The dance is sharp. They hit every beat.", "The dance works, but a few parts are still rough.", "The dance doesn't fit the song yet. We need more time."],
  3: ["The fans love them. My phone never stops.", "The fans are happy, and I think there could be more of them.", "It's very quiet out there. We should give the fans something new."],
};
/** Every sentence that someone of one job can say. */
export const lines = (job: Job) => [...HEY, ...PITCH.filter((p) => p.job === job).map((p) => p.t), ...SURE, ...FINE, NONE, SOON, ...GOING[job]];

const seed = (t: string) => { let h = 2166136261; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619) >>> 0; return h % 2147483647 || 1; };
const of = (s: State, i: Idea) => s.groups.find((g) => g.id === i.g);
const clash = (m: Idol[]) => m.filter((i) => !sense(i.fit)).slice(0, 5);
const LESSON = 1.5;
const CLASS = 2;
const POSTER = 3;
const pupils = (s: State) => [...s.trainees].sort((a, b) => b.en - a.en).slice(0, 12);

/** What an idea costs, and whose money it is. */
export function price(s: State, i: Idea): { v: number; from: string; ok: boolean } {
  const g = of(s, i);
  const us = i.k === 5 || i.k > 12;
  const v = i.k === 2 || i.k === 7 ? LESSON : i.k === 5 ? clash(g ? crew(s, g.members) : []).length * REDRESS : i.k === 10 ? goodsCost(i.a!) : i.k === 12 ? POSTER : i.k === 15 ? clash(s.trainees).length * REDRESS : i.k > 12 ? CLASS : 0;
  return { v, from: us ? s.company : (g?.name ?? ""), ok: v <= (us ? s.cash : (g?.purse ?? 0)) };
}
/** Whether an idea can still be done. You may have done it yourself since the meeting began. */
export function open(s: State, i: Idea): boolean {
  const g = of(s, i);
  if (i.k === 13 || i.k === 14) return s.trainees.length > 0;
  if (i.k === 15) return clash(s.trainees).length > 0;
  if (!g) return false;
  const e = g.era;
  if (i.k === 0) return !!e.result || !!e.ask || !!g.desk || e.song.track !== i.a;
  if (i.k === 1) return !e.result && !e.ask && !g.desk && e.song.track !== undefined && !isRecorded(e.song);
  if (i.k === 2 || i.k === 7) return present(s, g).length > 0;
  if (i.k === 4) return !e.result && e.concept !== i.a;
  if (i.k === 5) return clash(crew(s, g.members)).length > 0;
  if (i.k === 6) return !e.result;
  if (i.k === 8) return posted(s, g) < POSTS && present(s, g).length > 0 && !!songs(g)[0];
  if (i.k === 9) return !!g.work?.offers.some((o) => o.b === i.a) && g.work.deals.length < DEALS;
  if (i.k === 10) return !g.goods[i.a!]!.on;
  if (i.k === 11) return !g.letters.some((l) => l.week === s.week) && (!i.b || (!e.result && !g.promise));
  return true;
}
/** The outfits that the stylist has in mind, for the picture on the wall. */
export function looks(s: State, i: Idea): { concept: number; cols: number; fits: Era["fits"] } | undefined {
  const g = of(s, i);
  if (!g || (i.k !== 3 && i.k !== 4)) return;
  const concept = i.k === 4 ? i.a! : g.era.concept;
  const cols = (i.b ?? 0) % CONCEPTS[concept]!.cols.length;
  return { concept, cols, fits: styled(i.c!, crew(s, g.members), g.era.fits, { concept, taste: i.k === 4 ? 1 : i.a!, cols, dye: false }) };
}
const steps = (s: State, g: Group, r: number) => { const x = { ...g, era: { ...g.era } }; helpDance({ ...s, r }, x); return x.era; };
/** An idea in a few words: the heading, and what it means. */
export function brief(s: State, i: Idea): { t: string; d: string } {
  const g = of(s, i);
  const e = g?.era;
  const n = g?.name ?? "the trainees";
  const m = g ? crew(s, g.members) : [];
  if (i.k === 0) return { t: `New song: ${TRACKS[i.a!]!.t}`, d: `${GENRES[TRACKS[i.a!]!.g]!.n} for ${n}. ${e?.result ? "It starts their next era." : "It becomes the song they are working on."}` };
  if (i.k === 1) return { t: `Record ${e?.song.title}`, d: `${n} record verse, chorus and rap. A good recording helps on release day.` };
  if (i.k === 2) return { t: `Singing lessons for ${n}`, d: "Better singing, a little tired" };
  if (i.k === 3) return { t: `New stage outfits for ${n}`, d: `${TASTES[i.a!]!.n}, in the colours of ${CONCEPTS[e!.concept]!.n}` };
  if (i.k === 4) return { t: `${CONCEPTS[i.a!]!.n} for ${n}`, d: `Now it is ${CONCEPTS[e!.concept]!.n}. The song stays, the outfits change.` };
  if (i.k === 5) return { t: "New everyday clothes", d: `For ${clash(m).map((q) => q.n).join(", ") || n}. Fans see them off stage too.` };
  if (i.k === 6) return { t: `New dance for ${e?.song.title}`, d: `Made for the beat and for ${CONCEPTS[e!.concept]!.n}` };
  if (i.k === 7) return { t: `Dance class for ${n}`, d: "Better dancing, a little tired" };
  if (i.k === 8) return { t: `${KINDS[i.a!]!.n}`, d: KINDS[i.a!]!.solo ? `${m.find((q) => q.id === i.b)?.n ?? n} shows a part of ${g!.era.song.title}` : `${n}, for the fans on Clipini` };
  if (i.k === 9) { const o = g?.work?.offers.find((q) => q.b === i.a); return { t: `An ad for ${BRANDS[i.a!]!.n}`, d: `${BRANDS[i.a!]!.kind} for ${n}. ${o ? `₩${o.sign}M now, ₩${o.pay}M a week for ${o.weeks} weeks.` : ""}` }; }
  if (i.k === 10) return { t: `${GOODS[i.a!]} for ${n}`, d: "It earns money every week after that" };
  if (i.k === 11) return { t: i.b ? `Tell ${g!.fandom} about the new music` : `A letter to ${g!.fandom}`, d: i.b ? `It promises new music in ${i.b} weeks, so be ready by then` : "Fans feel closer to the group" };
  if (i.k === 12) return { t: `Posters of ${n}`, d: "New people hear about them" };
  if (i.k === 13 || i.k === 14) return { t: `${i.k === 13 ? "Singing" : "Dance"} class for trainees`, d: `For ${Math.min(12, s.trainees.length)} of them. They learn, and get a little tired.` };
  return { t: "New clothes for trainees", d: `For ${clash(s.trainees).map((q) => q.n).join(", ")}` };
}
const teach = (m: Idol[], k: 0 | 1, by: number) => {
  for (const i of m) { i.s[k] = clamp(i.s[k] + by, 0, 99); i.en = clamp(i.en - 7); }
};
/** Yes: they go off and do it at once. No: nothing changes. */
export function decideOn(s: State, i: Idea, yes: boolean): Idea {
  if (i.ans !== undefined) return i;
  i.ans = yes ? 1 : 0;
  if (!yes) return i;
  const g = of(s, i);
  const cost = price(s, i);
  if (!open(s, i)) i.out = "This was already done, so nothing changed.";
  else if (!cost.ok) i.out = "There was not enough money, so nothing changed.";
  else {
    if (i.k !== 5 && i.k !== 10 && i.k !== 15) { if (i.k > 12) s.cash -= cost.v; else if (g) g.purse -= cost.v; }
    i.out = act(s, i, g);
    say(s, `${STAFF[i.by]!.n}: ${i.out}`);
  }
  return i;
}
function act(s: State, i: Idea, g?: Group): string {
  if (i.k === 13 || i.k === 14) { const m = pupils(s); teach(m, i.k === 13 ? 0 : 1, 3); return `${m.length} trainees ${i.k === 13 ? "sing" : "dance"} better now.`; }
  if (i.k === 15 || !g) { const m = clash(s.trainees); for (const q of m) redress(s, q); return `${m.map((q) => q.n).join(", ")} ${m.length > 1 ? "have" : "has"} new clothes that go together.`; }
  const e = g.era;
  const m = crew(s, g.members);
  const here = present(s, g);
  switch (i.k) {
    case 0: {
      const kind = bestFor(TRACKS[i.a!]!.g, e.concept);
      g.desk = undefined;
      const desk = meet(s, g, 1);
      take(g, i.a!);
      if (e.result) { nextEra(s, g, kind); g.desk = desk; }
      settle(s, g, m);
      return `${g.name} will sing ${g.era.song.title}.`;
    }
    case 1: {
      // They stay until each part has had a few goes, and keep the best one
      for (const p of [0, 1, 2]) keep(e.song, [0, 1, 2].map((n) => record(s, g, e.song, p, n)).sort((a, b) => b.got - a.got)[0]!);
      const v = mean(e.song.rec!);
      return `${e.song.title} is recorded. ${v >= 75 ? "It sounds wonderful." : v >= 55 ? "It sounds good." : "You can still record it again."}`;
    }
    case 2: case 7: {
      teach(here, i.k === 2 ? 0 : 1, 3);
      return `${g.name} ${i.k === 2 ? "sing" : "dance"} better after the ${i.k === 2 ? "lessons" : "class"}.`;
    }
    case 3: case 4: {
      const l = looks(s, i)!;
      if (i.k === 4) reconcept(g, i.a!);
      e.fits = { ...e.fits, ...l.fits };
      if (e.result) g.love = clamp(g.love + 2);
      return i.k === 4 ? `${g.name} now have the ${CONCEPTS[i.a!]!.n} concept.` : `${g.name} have new stage outfits.`;
    }
    case 5: { const l = clash(m); for (const q of l) redress(s, q); return `${l.map((q) => q.n).join(", ")} ${l.length > 1 ? "have" : "has"} new clothes that go together.`; }
    case 6: { const n = steps(s, g, i.a!); e.moves = n.moves; e.form = n.form; return `${e.song.title} has a new dance.`; }
    case 8: {
      const c = post(s, g, i.a!, i.b ?? 0, 0);
      return c ? `"${caption(g, c, m.find((q) => q.id === c.star)?.n ?? g.name)}" has ${big(c.likes)} likes${c.hot ? " and is trending" : ""}.` : "The video did not work out this time.";
    }
    case 9: signDeal(s, g, i.a!); return `${g.name} signed with ${BRANDS[i.a!]!.n}. Now film the ad.`;
    case 10: launch(g, i.a!); return `${GOODS[i.a!]} of ${g.name} ${i.a === 1 ? "are" : "is"} in the shop.`;
    case 11: letter(s, g, letterText(g, m, i.b ? 0 : i.a!, i.b ?? 0), i.b ?? 0); return `${g.fandom} read the letter and wrote back.`;
    default: {
      const n = Math.round(300 + g.fans * 0.05);
      g.fans += n;
      return `${n.toLocaleString("en")} new fans found ${g.name}.`;
    }
  }
}

const boss = (job: Job, s: State) => (job ? job + 2 : s.week % 3);
/** What one person would do for one group. `must` comes up before everything else. */
function think(s: State, r: { r: number }, g: Group, job: Job, old: number[]): (Idea & { must?: boolean }) | undefined {
  const e = g.era;
  const m = crew(s, g.members);
  const fresh = mean(m.map((i) => i.en)) >= TIRED + 15;
  const by = boss(job, s);
  const idea = (k: number, more: Partial<Idea> = {}, must = false) => ({ k, by, g: g.id, must, ...more });
  if (job === 0) {
    if (e.ask || g.desk || (e.result && s.week - e.result.week >= 3)) {
      const list = g.desk?.list ?? offer(s, g);
      const own = eraSongs(e).map((x) => x.track);
      const a = [...list].filter((k) => !own.includes(k)).sort((x, y) => worth(s, y) + (CONCEPTS[e.concept]!.genres.includes(TRACKS[y]!.g) ? 15 : 0) - worth(s, x) - (CONCEPTS[e.concept]!.genres.includes(TRACKS[x]!.g) ? 15 : 0))[0];
      if (a !== undefined) return { ...idea(0, { a }, true), by: PRODUCERS.indexOf(producerOf(TRACKS[a]!.g)) };
    }
    const mine = PRODUCERS.indexOf(producerOf(e.song.genre));
    if (!e.result && !e.ask && e.song.track !== undefined && !isRecorded(e.song)) return { ...idea(1, {}, true), by: mine };
    return fresh && g.purse >= LESSON ? { ...idea(2), by: mine } : undefined;
  }
  if (job === 1) {
    if (clash(m).length && s.cash >= clash(m).length * REDRESS && !old.includes(5)) return idea(5);
    const other = CONCEPTS.flatMap((c, k) => (k !== e.concept && c.genres.includes(e.song.genre) ? [k] : []));
    if (!e.result && !e.ask && other.length && rnd(r) < 0.35 && !old.includes(4)) return idea(4, { a: pick(r, other), b: 0, c: int(r, 1, 99999) });
    return idea(3, { a: int(r, 0, TASTES.length - 1), b: int(r, 0, 2), c: int(r, 1, 99999) });
  }
  if (job === 2) {
    if (!e.result && !e.ask && !g.desk && danceScore(e.moves, e.form, e.concept, e.song, m).v < 70 && !old.includes(6)) {
      // A dance that is really different from the one they have
      for (let k = 0; k < 8; k++) { const a = int(r, 1, 99999); if (String(steps(s, g, a).moves) !== String(e.moves)) return idea(6, { a }, true); }
    }
    return fresh && g.purse >= LESSON ? idea(7) : undefined;
  }
  const out = isOut(g);
  const best = [...present(s, g)].sort((a, b) => b.s[1] - a.s[1])[0];
  const all: Idea[] = [];
  const ad = out ? work(s, g).offers[0] : undefined;
  if (ad) all.push(idea(9, { a: ad.b }));
  if (best && songs(g)[0] && !e.ask) all.push(out ? (rnd(r) < 0.5 ? idea(8, { a: 0, b: best.id }) : idea(8, { a: 2, b: best.id })) : idea(8, { a: 1, b: best.id }));
  const shop = [0, 1, 2, 3].filter((k) => !g.goods[k]!.on && goodsCost(k) <= g.purse - 6 && (k !== 3 || out));
  if (shop.length) all.push(idea(10, { a: pick(r, shop) }));
  all.push(!e.result && !e.ask && !g.promise ? idea(11, { a: 0, b: 4 }) : idea(11, { a: int(r, 1, 2) }));
  if (g.purse >= POSTER + 6) all.push(idea(12));
  const can = all.filter((i) => open(s, i));
  const other = can.filter((i) => !old.includes(i.k));
  return can.length ? pick(r, other.length ? other : can) : undefined;
}
/** How many ideas fit in one meeting. */
export const AGENDA = 6;
/** This week's meeting. The ideas stay the same all week, whatever you answer. */
export function meeting(s: State): Board {
  if (s.board?.week === s.week) return s.board;
  const old = s.board?.ideas.map((i) => i.k) ?? [];
  const r = { r: seed(`${s.company}/${s.salt ?? 0}/board/${s.week}`) };
  const jobs: Job[] = [0, 1, 2, 3];
  const all = s.groups.map((g) => jobs.map((j) => think(s, r, g, j, old)));
  const list: Idea[] = all.flat().filter((i) => i?.must).slice(0, AGENDA) as Idea[];
  for (let turn = 0; turn < Math.max(1, all.length) && list.length < AGENDA; turn++) for (const j of jobs) {
    const i = all.length ? all[(turn + j + s.week) % all.length]![j] : undefined;
    if (i && !i.must && list.length < AGENDA && !list.some((q) => q.by === i.by && q.k === i.k && q.g === i.g)) list.push(i);
  }
  // With room left over, someone speaks for the trainees
  if (s.trainees.length && !s.show) {
    const mine: Idea[] = [{ k: 13, by: s.week % 3, g: 0 }, { k: 14, by: 4, g: 0 }, ...(clash(s.trainees).length ? [{ k: 15, by: 3, g: 0 }] : [])].filter((i) => price(s, i).ok);
    const room = s.groups.length ? 1 : 3;
    for (let k = 0; k < Math.min(room, mine.length) && list.length < AGENDA; k++) list.push(mine[(k + (s.groups.length ? s.week : 0)) % mine.length]!);
  }
  const ideas = list.map(({ k, by, g, a, b, c }): Idea => ({ k, by, g, a, b, c })).sort((x, y) => STAFF[x.by]!.job - STAFF[y.by]!.job);
  s.board = { week: s.week, ideas, old };
  return s.board;
}
/** Where you can see what came of an idea. */
export const seeAt = (i: Idea): { k: "song" | "record" | "sing" | "stylist" | "members" | "dance" | "practice" | "clips" | "work" | "goods" | "fans" | "group"; id: number } | undefined =>
  i.g ? { k: (["song", "record", "sing", "stylist", "stylist", "members", "dance", "practice", "clips", "work", "goods", "fans", "group"] as const)[i.k] ?? "group", id: i.g } : undefined;
/** How someone thinks a group is doing: 0 well, 1 all right, 2 not so well. */
export function going(s: State, job: Job, g: Group): 0 | 1 | 2 {
  const m = crew(s, g.members);
  const e = g.era;
  const v = job === 0 ? songScore(e.song, e.concept, m, s.trend).v : job === 1 ? styleScore(g, e, m).v : job === 2 ? danceScore(e.moves, e.form, e.concept, e.song, m).v : g.love;
  return v >= 72 ? 0 : v >= 48 ? 1 : 2;
}
