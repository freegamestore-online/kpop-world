import { useSound } from "@freegamestore/games";
import { useEffect, useRef, useState } from "react";
import { hall } from "../art/hall.ts";
import type { Mood, Pose } from "../art/look.ts";
import { bow, idle } from "../art/pose.ts";
import type { Dancer } from "../art/stage.ts";
import { TUNES } from "../audio/sing.ts";
import { wake } from "../audio/synth.ts";
import { HELLO, TRAITS } from "../game/data.ts";
import { auditionFee, callBack, callNext, earlier, finish, hold, type Idol, LINE, type Line, lookOf, MAX_TRAINEES, pass, places, rate, rated, said, side, SIGN, swapKind, won } from "../game/engine.ts";
import { open } from "../game/ask.ts";
import { intro } from "../game/past.ts";
import { Age, Art, Btn, Face, GroupPick, Screen, Stars, Tabs, useGame } from "./kit.tsx";
import { acting, HALL, Louder, own, scratched, useTurn, Words } from "./Turn.tsx";

const PARTS = ["Meeting", "Singing", "Dance", "Choose"];
/** Which stars belong to each part: the talk, then singing and emotion, then dance and visuals. */
const MARKS: [string, number][][] = [[["Stars", 4]], [["Singing", 0], ["Emotion", 1]], [["Dance", 2], ["Visuals", 3]]];
const WALK = 2300;

/** What Kiwi noticed, to help you decide. */
function hint(i: Idol, step: number): string {
  const [v, d, , c] = i.s;
  if (step === 1) return `${v >= 50 ? "On the tune all the way." : v >= 32 ? "A few notes slipped." : "Missed a lot of notes."} ${c >= 50 ? "You could feel the words." : "Looked a little nervous."}`;
  return `${d >= 50 ? "Sharp and right on the beat." : d >= 32 ? "Nice, but a bit late at times." : "Late, and forgot some moves."} ${c >= 50 ? "Lights up the room." : "Quiet on stage so far."}`;
}

export function Audition() {
  const { s } = useGame();
  const h = s.hall;
  // Kept here, so talking to someone again doesn't undo your choices
  const [ids, setIds] = useState<number[]>([]);
  if (!h || !s.audition.length) return <Invite />;
  if (h.step === 3) return h.see === undefined ? <Board ids={ids} setIds={setIds} /> : <Room key={`again${h.see}`} who={h.see} />;
  return <Room key={h.step} />;
}

function Invite() {
  const { s, act, back } = useGame();
  const full = s.trainees.length >= MAX_TRAINEES;
  const fee = auditionFee(s);
  const later = s.groups.length + s.past.length > 0;
  return (
    <Screen
      title="New audition"
      sub={`Up to ${LINE} people come in one by one, ${fee ? `for ${won(fee)}` : "for free this time"}`}
      onBack={back}
      art={<Art live label="The empty audition room" draw={(x, w, h, dpr, t) => hall(x, w, h, dpr, t, { walk: 1, c: HALL })} />}
    >
      <p className="rounded-2xl border-2 border-line bg-panel p-3 text-sm">{full ? "All your trainee places are taken. Form a group or let someone go first." : later ? "A new group starts with its own audition. Everyone who comes is new, nobody from an earlier one. Girl group or boy group?" : "Girl group or boy group? Press one and the audition starts."}</p>
      <GroupPick off={full} onPick={(b) => act((d) => hold(d, false, b))} />
    </Screen>
  );
}

const hello = (i: Idol) => HELLO[i.id % HELLO.length]!.replace("{n}", i.n).replace("{a}", String(i.age)) + " " + intro(i);
/** Everything said so far, newest at the bottom, like a script. Built from the bottom up, so the newest line stays in view when its size changes. */
function Script({ i, lines }: { i: Idol; lines: Line[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollTop = 0; }, [lines.length, i.id]);
  return (
    <div ref={box} className="flex h-20 min-h-14 shrink flex-col-reverse overflow-y-auto rounded-2xl border-2 border-line bg-panel px-3 py-2 text-base leading-snug md:px-4 md:text-xl side:h-auto side:flex-1 [@media(min-height:740px)]:h-32" aria-live="polite" aria-label="What was said">
      <div className="space-y-1">
        {lines.map(([who, text], k) => (
          <p key={k} className={who === 2 ? "text-sm text-muted" : k === lines.length - 1 ? "font-bold" : ""}>{who === 2 ? null : <b className={who ? "text-accent" : "text-ink"}>{who ? i.n : "You"}: </b>}{text}</p>
        ))}
      </div>
    </div>
  );
}

const SING = "Could you sing the song you prepared?";
const DANCE = "Could you show us the dance you prepared?";
/** What you asked each person since the game was opened. */
const asked = new Map<string, string[]>();

/** Someone in front of your desk. With `who`, they were called back in from the board. */
function Room({ who }: { who?: number }) {
  const { s, act, back } = useGame();
  const { muted } = useSound();
  const h = s.hall!;
  const again = who !== undefined;
  const i = (again ? s.audition.find((p) => p.id === who) : s.audition[h.at]) ?? s.audition[0]!;
  // Each part of the audition starts with its own turn, but you can ask for the others at any time
  const base = again ? (h.part ?? 0) : h.step;
  const [ask, setAsk] = useState<{ id: number; tab: number; more: number }>({ id: i.id, tab: base, more: 0 });
  const { tab: step, more } = ask.id === i.id ? ask : { tab: base, more: 0 };
  const [round, setRound] = useState(0);
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState(false);
  // Who you leaned in to look at. A new person always starts from your chair
  const [close, setClose] = useState<number>();
  const near = useRef({ v: 0, at: 0 });
  const since = useRef(performance.now());
  const spoke = useRef(0);
  const now = useRef(i.id);
  const gone = useRef<Dancer>(undefined);
  const seen = useRef<Dancer>(lookOf(i));
  if (now.current !== i.id) {
    now.current = i.id;
    gone.current = seen.current;
    seen.current = lookOf(i);
    since.current = performance.now();
  }
  // Their own song first. "Another song" asks for one more
  const pick = (own(i.id).song + more) % TUNES.length;
  const wait = () => WALK - (performance.now() - since.current);
  const run = useTurn(i, step, pick, round, wait);
  useEffect(() => {
    if (step) return;
    const k = window.setTimeout(() => { spoke.current = performance.now(); }, Math.max(60, wait()) + 900);
    return () => window.clearTimeout(k);
  }, [i.id, step]);
  const key = `${i.id}${i.n}`;
  const had = [...(asked.get(key) ?? []), ...(h.talk[i.id] ?? []).filter((l) => l[0] === 0).map((l) => l[1])];
  const say = (you: string, answer: string) => {
    asked.set(key, [...(asked.get(key) ?? []), you]);
    spoke.current = performance.now();
    act((d) => said(d, i.id, [0, you], [1, answer]));
  };
  const show = (tab: number) => {
    if (!muted) wake();
    setMenu(false);
    setAsk({ id: i.id, tab, more: 0 });
    setRound(round + 1);
    const you = tab === 1 ? SING : DANCE;
    if (tab && !again && !step && !had.includes(you)) say(you, tab === 1 ? `Yes! This is ${TUNES[own(i.id).song]!.t}.` : "Yes! I made it up at home.");
  };
  const next = (fn: Parameters<typeof act>[0]) => {
    if (!muted) wake();
    setMenu(false);
    setPage(0);
    act(fn);
  };
  const move = (all: boolean) => next((d) => { if (all) d.hall!.at = d.audition.length - 1; callNext(d); });
  const leave = () => act((d) => { d.hall!.see = undefined; });
  const toBoard = () => next((d) => { d.hall!.left = undefined; d.hall!.at = 0; d.hall!.step = 3; });
  const last = !again && h.at === s.audition.length - 1;
  const then = ["On to the singing", "On to the dancing", "See the board"][h.step] ?? "";
  const marks = h.rate[i.id] ?? [];
  const lines: Line[] = [[1, hello(i)], ...(h.talk[i.id] ?? [])];
  // Three at a time: two about them, and in between the song or dance they prepared until you have seen both
  const left = open(i, had);
  const some = [0, 1, 2].map((k) => left[(page * 3 + k) % left.length]!).map((q) => ({ say: q.say, on: () => say(q.say, q.a(i)) }));
  const turn = again ? 0 : !had.includes(SING) ? 1 : !had.includes(DANCE) ? 2 : 0;
  if (turn) some[1] = { say: turn === 1 ? SING : DANCE, on: () => show(turn) };
  const away = !again && step !== base;
  const from = i.from.startsWith("Seoul") ? i.from : `from ${i.from}`;
  return (
    <Screen
      over={s.company}
      title={i.n}
      sub={`${i.age} years old, ${from}`}
      onBack={again ? leave : back}
      right={again ? <Btn kind="main" onClick={leave}>To the board</Btn> : <Btn kind="line" on={menu} label="More choices" onClick={() => setMenu(!menu)}>More</Btn>}
      art={
        <>
          <Art
            live
            label={`The audition room from your desk. ${i.n} stands in front of you.${scratched()}`}
            draw={(x, w, hh, dpr, t) => {
              const a = acting(i, step, pick, run.tick.current(), t);
              const here = performance.now() - since.current;
              const talking = performance.now() - spoke.current < 1900 && spoke.current > 0;
              let pose: Pose = a?.pose ?? idle(t, i.id % 5);
              const mood: Mood = a?.mood ?? (talking && !step ? "talk" : "smile");
              const hi = (here - WALK) / 1500;
              if (!step && !again && hi > 0 && hi < 1) pose = bow(hi);
              const zoom = near.current;
              const move = Math.min(0.1, (performance.now() - zoom.at) / 1000) * 1.8;
              zoom.at = performance.now();
              zoom.v = here < WALK ? 0 : Math.max(0, Math.min(1, zoom.v + (close === i.id && step < 2 ? move : -move)));
              hall(x, w, hh, dpr, t, { near: zoom.v, now: lookOf(i), gone: gone.current, walk: Math.min(1, here / WALK), pose, mood, c: HALL });
            }}
          />
          <p className="absolute top-2 left-2 rounded-full bg-white/85 px-3 py-1 text-sm leading-tight font-bold text-[#5d3a6e]">{again ? "Back in the room" : `${PARTS[h.step]} ${h.at + 1} of ${s.audition.length}`}</p>
          {step < 2 ? <Btn kind="line" className="absolute! top-2 right-2 shadow-lg" label={close === i.id ? "Back to your desk" : `Look closer at ${i.n}'s face and hair`} onClick={() => setClose(close === i.id ? undefined : i.id)}>{close === i.id ? "− Back" : "+ Closer"}</Btn> : null}
          {!again && earlier(s) ? <Btn kind="line" className="absolute! bottom-2 left-2 shadow-lg" label={`Go back to ${earlier(s)!.n}`} onClick={() => next(callBack)}>‹ {earlier(s)!.n}</Btn> : null}
          <Louder step={step} />
        </>
      }
    >
      {menu ? (
        <div className="flex flex-col gap-1.5 side:flex-1 side:justify-end">
          {h.step && step ? <Btn onClick={() => show(0)}>Talk to {i.n}</Btn> : null}
          {step === 1 ? <Btn onClick={() => { setMenu(false); setAsk({ id: i.id, tab: 1, more: more + 1 }); }}>Hear another song</Btn> : null}
          <Btn onClick={() => { setMenu(false); act(swapKind); }}>Change to a {h.boys ? "girl" : "boy"} group</Btn>
          {h.step < 2 ? <Btn onClick={() => move(true)}>Skip ahead to the {h.step ? "dancing" : "singing"}</Btn> : null}
          <Btn onClick={toBoard}>Go straight to the board</Btn>
          <Btn off={s.audition.length < 5} onClick={() => next((d) => pass(d, i.id))}>Send {i.n} home</Btn>
          <Btn kind="main" onClick={() => setMenu(false)}>Close</Btn>
        </div>
      ) : (
        <>
          {again ? <Tabs list={["Talk", "Their song", "Their dance"]} value={step} onPick={show} /> : null}
          {step ? <Words i={i} step={step} pick={pick} turn={run} /> : <Script i={i} lines={lines} />}
          {step ? <p className="px-1 text-center text-sm leading-tight md:text-base"><b>Kiwi:</b> {hint(i, step)}</p> : null}
          {step ? null : some.map((q, k) => <Btn key={k} className={`w-full px-3 text-sm md:min-h-13 md:text-lg ${k === 2 ? "[@media(max-height:640px)]:hidden" : ""}`} onClick={q.on}>{q.say}</Btn>)}
          {MARKS[step]!.map(([label, k]) => <Stars key={label} label={label} value={marks[k] ?? 0} onPick={(v) => act((d) => rate(d, i.id, k, v))} />)}
          {step === 2 ? <p className="px-1 text-center text-xs leading-tight text-muted">Visuals means style and stage presence.</p> : null}
          <div className={`grid gap-1.5 md:text-base ${again ? "grid-cols-1" : "grid-cols-2"}`}>
            {step ? <Btn className="text-base!" onClick={() => setRound(round + 1)}>{step === 1 ? "Sing again" : "Dance again"}</Btn> : <Btn kind="line" className="text-base!" onClick={() => setPage(page + 1)}>Other questions</Btn>}
            {again ? null : away ? <Btn kind="main" className="text-base!" onClick={() => show(base)}>{base ? `Back to the ${base === 1 ? "singing" : "dancing"}` : "Keep talking"}</Btn> : <Btn kind="main" className="text-base!" label={last ? then : "Thank you. Next, please"} onClick={() => move(false)}>{last ? then : "Next"}</Btn>}
          </div>
        </>
      )}
    </Screen>
  );
}

/** Pressed the wrong one? This changes between girls and boys until the survival show starts. */
function SwitchKind({ className = "" }: { className?: string }) {
  const { s, act } = useGame();
  const to = s.hall!.boys ? "girl" : "boy";
  return <Btn kind="line" className={`text-xs! ${className}`} label={`Change to a ${to} group`} onClick={() => act(swapKind)}>⇄ {to === "boy" ? "Boy" : "Girl"} group</Btn>;
}

/** Everyone's picture with your stars, where you decide who goes into the show. */
function Board({ ids, setIds }: { ids: number[]; setIds: (v: number[]) => void }) {
  const { s, act, back, go } = useGame();
  const h = s.hall!;
  const [last, setLast] = useState<number>();
  const list = [...s.audition].sort((a, b) => rated(s, b.id) - rated(s, a.id));
  const i = list.find((p) => p.id === last);
  const max = places(s);
  const tap = (id: number) => {
    setLast(id);
    setIds(ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < max ? [...ids, id] : ids);
  };
  const marks = i ? (h.rate[i.id] ?? []) : [];
  const words = [["Talk", 4], ["Singing", 0], ["Emotion", 1], ["Dance", 2], ["Visuals", 3]] as const;
  return (
    <Screen title="Your audition board" sub={ids.length >= max ? `All ${max} places in the show are taken` : `${list.length} ${h.boys ? "boys" : "girls"}, ${max} places in the show. ${ids.length} picked`} onBack={back} right={<SwitchKind />}>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-6 gap-1 rounded-2xl border-2 border-line bg-cork p-1 side:grid-cols-8 [@media(max-height:480px)]:grid-cols-12">
        {list.map((p) => {
          const on = ids.includes(p.id);
          const n = rated(s, p.id);
          return (
            <button key={p.id} type="button" aria-pressed={on} aria-label={`${p.n}, ${n ? `${n.toFixed(1)} stars` : "no stars yet"}${on ? ", picked" : ""}`} onClick={() => tap(p.id)} className={`relative flex min-h-0 flex-col overflow-hidden rounded-lg bg-panel shadow-sm ${on ? "ring-3 ring-accent" : p.id === last ? "ring-2 ring-ink" : ""}`}>
              <Face d={lookOf(p)} mood={on ? "joy" : "smile"} c={on ? "#ffb0d3" : "#dfe6fb"} className="min-h-0 w-full flex-1" />
              {on ? <span className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-accent text-[10px] text-white">✓</span> : <Age i={p} />}
              <span className="w-full truncate px-0.5 text-center text-[11px] leading-tight font-bold">{p.n}</span>
              <span className={`w-full truncate text-center text-[11px] leading-tight font-bold ${n ? "text-star" : "text-muted"}`}>{n ? `★ ${n.toFixed(1)}` : "No stars"}</span>
            </button>
          );
        })}
      </div>
      <div className="flex min-h-9 items-center">
        <p className="line-clamp-3 min-w-0 flex-1 px-1 text-sm leading-tight">
          {i ? <><b>{i.n}, {i.age}, {i.from}.</b> {TRAITS[i.trait]!.n}. {marks.some(Boolean) ? words.filter(([, k]) => marks[k]).map(([w, k]) => `${w} ${marks[k]}`).join(", ") : "No stars yet"}.</> : "Tap the people who go into your survival show. You can call anyone back in to talk, sing or dance again."}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {(["Talk again", "Hear song again", "See dance again"] as const).map((n, k) => <Btn key={n} className="px-1!" off={!i} label={i ? `${n}: ${i.n}` : n} onClick={() => { wake(); act((d) => { d.hall!.see = i!.id; d.hall!.part = k as 0; }); }}>{n}</Btn>)}
      </div>
      <Btn kind="main" onClick={() => { const n = act((d) => { const b = d.hall!.boys; finish(d, ids); return side(d, b).length; }); back(); if (ids.length && n >= 4 && (!s.show || s.show.phase === "done")) go({ k: "show" }); }}>{ids.length ? `Send ${ids.length} to the survival show${s.cash >= ids.length * SIGN ? ` for ${won(ids.length * SIGN)}` : ""}` : "Send everyone home"}</Btn>
    </Screen>
  );
}
