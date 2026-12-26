// Press conferences and interviews: made-up reporters ask about songs, practice and group life, and you choose who answers.
import { clamp, type Group, type Idol, rnd, shuffle, type State } from "./core.ts";
import { present } from "./practice.ts";

/** Whoever asks. The papers and the show are invented. */
export const REPORTERS = ["The Chorus Paper", "Night Bus Music", "Encore Morning"];
export const CORNER = "Soundcheck Corner";
/** How many questions make one video. */
export const ASKED = 3;
type Q = { q: string; /** The skill that helps. */ k: 0 | 1 | 2 | 3; /** For a press day about a new song. */ song?: boolean; a: [string, string, string, string] };
export const PRESS: Q[] = [
  { q: "What did you think when you first heard the new song?", k: 0, song: true, a: [
    "I played it eleven times on the bus home. The driver knows it now.",
    "I wanted to dance before the chorus even came. That's a good sign, right?",
    "I was quiet at first. Then I was humming it the whole next day, so I knew.",
    "I thought the high part was a joke. It was not a joke."] },
  { q: "Which part of the dance took the longest to learn?", k: 1, song: true, a: [
    "One turn in the second verse. We did it so many times that the floor squeaked.",
    "The part where we change places. We kept bumping into each other and saying sorry.",
    "The very first step, funnily enough. Everybody has to breathe in together.",
    "The footwork. It looks small, but I still count it in my head."] },
  { q: "What should people listen for in the song?", k: 0, song: true, a: [
    "The voices behind the last chorus. That is all of us together, in one room.",
    "The quiet bit before the end. I hold my breath there every time.",
    "The bass. Put your headphones on and you can hear it walking around.",
    "The very last word. We recorded it on a rainy day, and I think you can hear that."] },
  { q: "How did you get ready for the first stage?", k: 1, song: true, a: [
    "Slow first, then fast. If it is clean when it's slow, it will be clean on stage.",
    "We filmed every run and watched it together afterwards. That was scary, but it helped.",
    "We sang while running on the spot. It sounds silly, but it works.",
    "Everyone taught one part to the others. I was a strict teacher. I'm sorry."] },
  { q: "What was the funniest moment in the recording studio?", k: 0, song: true, a: [
    "I sang a whole verse with nothing switched on. It was my best one, of course.",
    "I came in one line early, very loudly, and nobody could stop laughing.",
    "I bowed to the microphone to say thank you.",
    "The producer asked for one more take, and we all said yes before the question was even over."] },
  { q: "What are you most proud of this time?", k: 1, song: true, a: [
    "That we finish together. Every arm, every breath.",
    "My low notes. I was scared of them last year.",
    "That we changed the ending ourselves, and the coach kept it.",
    "How we looked after each other when it was hard."] },
  { q: "Who laughs the most in the practice room?", k: 3, a: [
    "Me. One wrong step and I'm on the floor laughing.",
    "All of us, if it's late in the evening.",
    "Not me, I try to look serious. It works for about a minute.",
    "Whoever is standing at the back. They see everything."] },
  { q: "What have you learned from each other?", k: 3, a: [
    "How to say sorry quickly and start again. That's the best skill in a group.",
    "To ask for help. I used to practise the same mistake alone.",
    "To breathe together. You can feel it on stage when we do.",
    "That everyone is nervous, even the calm ones."] },
  { q: "Do you still get nervous before you go on stage?", k: 3, a: [
    "So nervous that I once put my shoes on the wrong feet.",
    "Yes, until the music starts. Then my body knows what to do.",
    "We hold hands in a circle just before. After that it's fine.",
    "A little. But being nervous means that I care about it."] },
  { q: "What would you like to say to your fans?", k: 3, a: [
    "Thank you for waiting. We practised a lot, so please enjoy it!",
    "Your light sticks look like stars from where we stand.",
    "We read your letters before we go on stage. They really help.",
    "Please sing along loudly. We can hear you, I promise!"] },
  { q: "If you could change one rule in the practice room, what would it be?", k: 2, a: [
    "Music on, from the moment we open the door.",
    "Whoever comes last has to choose the playlist. It's harder than it sounds.",
    "No mirrors for the first ten minutes. Just feel it first.",
    "A nap corner. I have asked four times."] },
  { q: "How do you learn the fast parts so quickly?", k: 2, a: [
    "I say them very slowly while I brush my teeth.",
    "I clap the beat first and put the words on top later.",
    "I write them out by hand. My notebook is a mess, but it's in my head.",
    "I don't! I get it wrong twenty times. You only hear number twenty-one."] },
  { q: "What do you do when practice is not going well?", k: 3, a: [
    "We stop, drink some water and start again from the easy part.",
    "I ask the others to watch me. They always see what I miss.",
    "We play our very first song. Then we remember how far we've come.",
    "I sit on the bench for a bit. Then I try once more."] },
  { q: "What comes next for the group?", k: 3, a: [
    "More songs, more stages, and one day an album that nobody can stop playing.",
    "A bigger stage. But with the same bunch of people.",
    "I want to learn to write songs. My first one rhymes rain with rain.",
    "First a good night's sleep. Then practice on Monday."] },
];
/** Answers from someone the question did not suit. Sweet, but short. */
export const SHY: [string, string, string, string] = [
  "Um, we worked really hard on it. Please listen to it a lot!",
  "Sorry, I'm a bit nervous. We're really happy to be here!",
  "That is a good question. I think, yes. Yes, I think so.",
  "I had an answer ready, and now it's gone. Thank you for asking!"];
export const OPEN = ["Hello, everyone! Thank you for coming today.", "Hi! We're so happy to be here."];
export const CLOSE = ["Thank you, everyone. See you on stage!", "Thank you for listening. That was fun!"];
/** One question in a video: which one, who answered, which answer, and whether it went well. */
export type Talk = [q: number, who: number, a: number, good: 0 | 1][];
/** Each voice has two of the four answers, so people who sit side by side rarely say the same. */
export const mine = <T,>(l: readonly T[], v: number) => l.filter((_, k) => (k + v) % 2 === 0);
export const answer = ([q, , a, good]: Talk[number]) => (good ? PRESS[q]!.a : SHY)[a]!;

/** Questions for one video, none from the last one. */
export function questions(s: State, g: Group, press: boolean): number[] {
  const old = (g.feed ?? []).flatMap((c) => c.talk ?? []).slice(0, 6).map(([q]) => q);
  const all = shuffle(s, PRESS.map((_, i) => i)).sort((a, b) => Number(old.includes(a)) - Number(old.includes(b)));
  const about = all.filter((i) => PRESS[i]!.song);
  const rest = all.filter((i) => !PRESS[i]!.song);
  return press ? [about[0]!, about[1]!, rest[0]!] : rest.slice(0, ASKED);
}
/** How well a question suits someone, from 0 to 100. */
export const suits = (i: Idol, q: number) => i.s[PRESS[q]!.k] * 0.55 + i.s[3] * 0.45;
/** Someone answers. `v` is their voice. */
export function reply(s: State, i: Idol, q: number, v: number, used: number[]): Talk[number] {
  const good = suits(i, q) + (rnd(s) - 0.5) * 24 >= 42 ? 1 : 0;
  const can = mine([0, 1, 2, 3], v);
  const free = good ? can : can.filter((a) => !used.includes(a));
  const l = free.length ? free : can;
  return [q, i.id, l[Math.floor(rnd(s) * l.length)]!, good];
}
/** A press conference belongs to a song, once. Interviews are for any week. */
export const pressDue = (g: Group) => (g.era.result || g.past.length > 0) && !(g.feed ?? []).some((c) => c.kind === 6 && c.song === g.era.song.title) && !!g.era.song.title;
/** How the whole talk went, from 0 to 100. */
export function talked(s: State, g: Group, talk: Talk): number {
  const m = present(s, g);
  const who = new Set(talk.map(([, w]) => w)).size;
  const v = talk.reduce((n, [q, w, , good]) => { const i = m.find((x) => x.id === w); return n + (good ? 46 : 20) + (i ? suits(i, q) * 0.25 : 0); }, 0) / Math.max(1, talk.length);
  return clamp(v + (who - 1) * 5);
}
