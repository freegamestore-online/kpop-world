// The questions you can put to a trainee, each with answers written for exactly that question.
import { HOMES, RIVALS } from "./data.ts";
import { past, story, teacher } from "./past.ts";
import type { Talker } from "./talk.ts";

/** 0 K-pop, 1 music, 2 training, 3 life as a trainee. */
type Kind = 0 | 1 | 2 | 3;
export type Question = { say: string; kind: Kind; a: (i: Talker) => string };

const roll = (id: number, k: number) => {
  const v = Math.sin(id * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
const good = (i: Talker, k: number) => i.s[k]! >= 50;
const order = (i: Talker) => [0, 1, 2, 3].sort((a, b) => i.s[b]! - i.s[a]!);
/** Everyone has a favourite group of their own, always an invented one. */
const fave = (i: Talker, k = 0) => RIVALS[(i.id * 5 + k * 7) % RIVALS.length]!;
const isNew = (i: Talker) => past(i).kind === "fresh";
const SKILL = ["singing", "dancing", "rapping", "talking to a crowd"];

type Lines = string[] | ((i: Talker) => string[]);
const LIST: [Kind, string, Lines][] = [
  // K-pop
  [0, "Who is your favourite K-pop group?", (i) => [`${fave(i)}! I know every dance they've ever done.`, `${fave(i)}. Their live singing sounds just like the record.`, `It used to be ${fave(i, 1)}, but now it's ${fave(i)}. Their last song is so good!`, `${fave(i)}, because they never do the same thing twice.`]],
  [0, "Which idol do you look up to?", (i) => [`The leader of ${fave(i)}. They always check that everyone is all right.`, `The main dancer of ${fave(i)}. Every move has a reason.`, `The rapper in ${fave(i)}. Every word is clear, even when it's fast.`, `The main singer of ${fave(i)}. They still take lessons, even now.`]],
  [0, "What was the first K-pop dance you learned?", (i) => [`One by ${fave(i)}. It took me two weeks, and I still remember all of it.`, `The chorus of an old ${fave(i, 1)} song. I did it at every school party.`, `A ${fave(i)} dance, with my friends. We argued about who stood in the middle!`]],
  [0, "What makes a great K-pop song?", ["A first line you remember after one listen.", "The quiet bit right before the last chorus. That's where I get goosebumps.", "A beat that makes you move before you know the words.", "When every member gets a part that suits their voice."]],
  [0, "Which concept would suit you?", (i) => [["Something soft and dreamy, with a big vocal part.", "An elegant one, where the voice does the work."], ["Bold and powerful, with a hard dance break.", "Sporty and fast. I want people to get tired just from watching!"], ["Dark and cool, with a heavy beat.", "Street style, with loud colours and louder rap."], ["Bright and fun. I like it when the crowd smiles back.", "Something playful, like a story with a surprise at the end."]][order(i)[0]!]!],
  [0, "What was your first concert like?", (i) => [`It was ${fave(i)}, with my family. I lost my voice from singing along.`, "The lights went down, and I knew I wanted to be up there.", `${fave(i)}. We sat right at the back, and it was still the best night ever.`, "Loud! I could feel the drums in my chest the whole time."]],
  [0, "Which part would you like in a group?", (i) => [["Main singer. I'd love to have the long note at the end.", "A singing part, please. I'll take the harmonies too!"], ["Main dancer. Give me the dance break!", "I'd like to be the one who helps everyone with the steps."], ["The rap parts. I even practise them on the bus.", "Rapper. I like the moment when the beat drops and it's my turn."], ["The one who opens the song. I like that first second when it's quiet.", "I'd like to be the one who talks to the crowd between songs."]][order(i)[0]!]!],
  [0, "What would you like as a stage name?", ["Something short that's easy to shout from the back row!", "My own name is fine. My family would be proud to see it up there.", "I haven't picked one. I think the group should decide together.", "One that means something bright, like morning."]],
  [0, "What would your group's light stick be like?", ["A little star that changes colour with every song.", "Something that clicks, so the whole hall can keep the beat.", "A moon! Then the hall would look like the night sky.", "Simple and bright, so you can see it from the last row."]],
  [0, "What do you watch for in other groups?", ["Their feet. You can tell who practised by the feet.", "How they pass the song from one person to the next.", "What they do when it isn't their part. The best ones never switch off.", "Their breathing. I want to know how they sing after a jump!"]],
  // Music
  [1, "What music do you listen to?", (i) => [["Slow songs in the morning, dance songs on the way to practice.", "Ballads, mostly. I sing along on the bus and people stare!"], ["Anything with a good beat. I make up steps while I listen.", `${fave(i)} on repeat, and then some old disco.`], ["Hip hop. I write the words down to see how they fit.", `Rap, funk and a lot of ${fave(i)}.`], ["Bright pop. It wakes me up before school.", "Live concert recordings. I like hearing the crowd sing."]][order(i)[0]!]!],
  [1, "What kind of songs suit your voice?", (i) => (good(i, 0) ? ["Big ballads. I like long notes.", "Songs with a strong chorus. I can keep going without running out of air.", "Songs that start small and grow."] : ["Low, gentle ones. High songs still scare me a little.", "Short lines, so I have time to breathe.", "Cheerful songs. I sing better when I'm smiling."])],
  [1, "Which song is stuck in your head today?", (i) => [`The chorus of the new ${fave(i)} song. It's been there since Monday.`, "The one I'm singing for you. I dreamed about it last night!", "The practice song from my vocal class. My whole family knows it by now.", `An old ${fave(i, 1)} song. My friend hummed it once, and that was it.`]],
  [1, "Do you write your own songs?", (i) => (i.trait === 6 ? ["Yes, all the time! I have a notebook full of melodies.", "I do. I've finished three, and one of them is even good."] : ["I write little tunes on my phone. Most of them are eight seconds long!", "I've finished one song. It's about missing the last bus.", "Not yet, but I write down lines when I like how they sound.", "I tried once. The first line was great, and then I got stuck!"])],
  [1, "Do you play an instrument?", (i) => (past(i).kind === "piano" ? ["Yes, the piano. It helps me hear the right note before I sing it.", "The piano. I work out the chords of every song I like."] : ["A few chords on the guitar. My fingers hurt!", "Not yet. I'd like to learn the drums.", "I'm learning the keyboard at school, one hand at a time.", "Only the recorder, and my family asked me to stop!"])],
  [1, "Which is harder for you, singing or dancing?", (i) => (i.s[0]! < i.s[1]! ? ["Singing. My body learns quickly, but my voice takes time.", "Singing. In a dance I can see the mistake, but a note is just gone."] : ["Dancing. I hear the beat, and then my feet arrive a bit later.", "Dancing. I have to go over the steps many more times than the tune."])],
  [1, "Can you sing high notes?", (i) => (good(i, 0) ? ["Yes, they're my favourite part. I just have to warm up first.", "I can. The trick is to stay relaxed."] : ["Some days. On other days my voice cracks a little.", "Not all of them yet. I go up one note a month."])],
  [1, "Can you rap?", (i) => (good(i, 2) ? ["Yes. Give me a beat and I'll give you sixteen bars!", "I can. I started by copying fast parts, and now I write my own."] : ["Slowly! I practise with tongue twisters.", "Not really yet. My words trip over each other when it gets fast.", "A little, if the beat isn't too quick."])],
  [1, "How do you put feeling into a song?", (i) => (good(i, 3) ? ["I pick one person in the room and tell them the story.", "I read the words like a letter first. Then I sing them."] : ["I'm still learning that. My coach says I think about the notes too much.", "I try to remember a day that felt like the song."])],
  // Training
  [2, "How long have you trained?", (i) => [story(i), story(i, 1)]],
  [2, "Who taught you?", teacher],
  [2, "What is your strongest skill?", (i) => {
    const k = order(i)[0]!;
    if (k === 3) return ["Talking to a crowd. I'm the one who does the school announcements!", "I think it's the way I talk to people. I can wake a room up."];
    return i.s[k]! < 50 ? [`My ${SKILL[k]}, I think. I'm still a beginner, though.`] : isNew(i) ? [`My ${SKILL[k]}. I'm new to training, but that part came quickly.`] : [`My ${SKILL[k]}. I've worked on it for a long time.`];
  }],
  [2, "What do you still need to work on?", (i) => {
    const low = SKILL[order(i)[3]!]!;
    return [`${low === SKILL[3] ? "Talking to a crowd" : `My ${low}`}. I'm working on it every week.`, `${low.charAt(0).toUpperCase() + low.slice(1)}. I know it's behind the rest, so it gets extra time.`];
  }],
  [2, "How do you learn a new dance?", ["I learn eight counts at a time, then I join them up.", "I watch the feet first. The arms come later.", "In front of the mirror, slowly, until my body remembers it.", "I film myself and check one step at a time."]],
  [2, "How do you look after your voice?", ["Warm water, and no shouting at school. That part is hard!", "I warm up before I sing, and I stop when it feels scratchy.", "I sleep a lot before a big day. My voice can tell.", "I hum for ten minutes before anything loud."]],
  [2, "What do you do if you make a mistake on stage?", ["I keep going. If I smile, most people never notice.", "I breathe, find the beat and join back in.", "I finish the song first, then I work out what went wrong.", "I check a teammate, and we get back in step together."]],
  [2, "How do you take advice from a coach?", ["I write it down, then I try it three times.", "I like it when coaches are direct. It saves time.", "Sometimes it stings a bit, but it always helps.", "I ask questions until I really understand."]],
  [2, "What did you practise this week?", (i) => (order(i)[0] === 0 ? ["Long notes. My neighbours know the song by heart now.", "The second verse. I kept breathing in the wrong place."] : ["Turns, mostly. I got dizzy, but they're cleaner now.", "The chorus, about a hundred times!", "Singing and dancing at the same time. It's a lot of breathing!"])],
  [2, "How do you warm up?", ["Neck, shoulders, ankles, and then one silly dance to wake up.", "I stretch while I sing scales, so I save time.", "I walk through the whole dance once, very slowly.", "I run up and down the stairs, and then I hum."]],
  [2, "What do you do when a move just won't work?", ["I leave it, do something else and come back in ten minutes.", "I slow it down until it's almost boring. Then it works.", "I ask a friend to do it next to me.", "I say the counts out loud. My feet listen to my voice."]],
  // Life as a trainee
  [3, "Where are you from?", (i) => { const far = i.from.split("raised in ")[1]; return far ? [`I was born in Seoul, but I grew up in ${far}.`] : (HOMES[i.from] ?? HOMES.Korea!).map((h) => `I'm from ${h}.`); }],
  [3, "Why do you want to be an idol?", ["Music got me through hard weeks. I want to do that for someone else.", "On stage I'm not shy any more. I want to feel that every day.", "I want to work hard at one thing with people who love it too.", "I made up a dance for my school and everyone joined in. That was it for me."]],
  [3, "What is a normal day like for you?", ["School, homework, vocal class, then dance until dinner. I sleep very well!", "I practise a little before school and a lot after it.", "Stretching, scales, dance, notes from the coach, and then the same dance again."]],
  [3, "How do you fit practice around school?", ["Homework first, always. That's the rule at home.", "I learn words for tests while I stretch. It works!", "I make a plan on Sunday, and I keep one day free to rest."]],
  [3, "Are you nervous today?", ["A little! But it's the good kind of nervous.", "My hands are shaking, but my voice is fine.", "I was, until I saw the budgie on your desk.", "Yes, but I'd be more worried if I wasn't."]],
  [3, "What are you like in a team?", (i) => [["I tell jokes when everyone is tired.", "I stay until every step is right.", "Show me once and I can copy it, so I help the others catch up.", "I get everyone excited before we go on.", "I'm quiet at first. Give me a week!", "When friends argue, I help them talk.", "I'm always writing little melodies for us.", "I like making sure we match, right down to our shoes."][i.trait % 8]!]],
  [3, "Could you lead a group?", (i) => [["Yes, if I can make people laugh first.", "I think so. I notice small mistakes early.", "I'd like to try. I learn fast.", "On stage, yes. Off stage I'm still learning.", "Maybe later. I'd rather listen first.", "Yes. I'm good at hearing both sides.", "I could lead the music, for sure.", "I'd rather help the leader than be one."][i.trait % 8]!]],
  [3, "What would you do if your group disagreed?", ["I'd listen first. Most arguments are just tired people.", "I'd suggest a break, and then we'd talk it through.", "We'd try both ideas and film them. The video usually decides!", "I'd say sorry quickly if it was me. Then we'd go again."]],
  [3, "What is your dream stage?", ["An outdoor stage at night, with light sticks all the way to the back.", "My home town first. After that, everywhere!", "A big hall where people sing our song back to us.", "The end-of-year show. I've watched it with my family every winter."]],
  [3, "What is your biggest goal?", ["To hear a whole hall sing one of our songs.", "To stand in a circle with my group and say we did it.", "To write a song people hum on the bus.", "To still love this in ten years."]],
  [3, "What would you say to your first fans?", ["Thank you for finding us before anyone else did!", "I'd tell them we'll practise even harder.", "I'd want to know which part of the song they like best.", "Probably nothing. I'd be too happy to talk!"]],
  [3, "Why should I pick you?", ["Because I won't give up. I'll be the first one in and the last one out.", "I learn from every mistake, and I help the people around me.", "I may not be the best today, but I improve fast. Please watch me.", "I've waited a long time for this, and I'm ready to work."]],
  [3, "What will you do if you don't get in?", ["I'd be sad for a day. Then I'd go back to practice.", "I'd ask what I was missing, fix it and try again.", "I'd cheer for the people who did, and come back next year."]],
];
export const QUESTIONS: Question[] = LIST.map(([kind, say, l], n) => ({
  say,
  kind,
  a: (i) => {
    const list = typeof l === "function" ? l(i) : l;
    return list[Math.floor(roll(i.id, n + 1) * list.length)]!;
  },
}));

/** The questions still open for this person, in an order of their own: every few cover different subjects. */
export function open(i: Talker, asked: string[]): Question[] {
  const by = [0, 1, 2, 3].map((k) => QUESTIONS.map((q, n) => ({ q, r: roll(i.id, n + 60) })).filter((v) => v.q.kind === k).sort((a, b) => a.r - b.r).map((v) => v.q));
  const first = i.id % 4;
  const all: Question[] = [];
  for (let n = 0; n < QUESTIONS.length; n++) for (let k = 0; k < 4; k++) {
    const q = by[(first + k) % 4]![n];
    if (q) all.push(q);
  }
  const left = all.filter((q) => !asked.includes(q.say));
  // Once you have asked nearly everything, they start again
  return left.length >= 3 ? left : all;
}
