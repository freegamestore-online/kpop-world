import { useEffect, useMemo, useRef, useState } from "react";
import { boardroom, type Slide } from "../art/boardroom.ts";
import { staffer, TINT } from "../art/staff.ts";
import { hush, prepare, speak } from "../audio/speech.ts";
import { wake } from "../audio/synth.ts";
import { crew, brief, decideOn, FINE, going, GOING, HEY, type Idea, looks, meeting, NONE, PITCH, price, seeAt, SOON, STAFF, stillOpen, SURE, won } from "../game/engine.ts";
import { staffVoice } from "../game/speech.ts";
import { Art, Btn, cast, Screen, useGame, useKeep } from "./kit.tsx";
import type { View } from "./views.ts";

const ICONS = [0, 1, 1, 2, 2, 2, 3, 3, 4, 5, 6, 7, 8, 1, 3, 2];
type Said = { by?: number; t: string; wave?: boolean };

/** The room, with whoever is speaking and their words under them. The voice is theirs, and the words are the same. */
function Room({ said, idea, only }: { said: Said; idea?: Idea; /** Just this person, in their own room. */ only?: number }) {
  const { s, muted } = useGame();
  const g = idea ? s.groups.find((q) => q.id === idea.g) : undefined;
  const fits = idea ? looks(s, idea) : undefined;
  // What the wall shows was true when the idea came up
  const slide = useMemo<Slide | undefined>(() => {
    if (!idea) return;
    const m = g ? crew(s, g.members) : s.trainees.slice(0, 5);
    return { icon: ICONS[idea.k]!, title: brief(s, idea).t, cast: cast(m, fits ? fits.fits : g?.era.fits), c1: g?.c1 ?? "#ff9fc8", c2: g?.c2 ?? "#a9c8ff" };
  }, [idea]);
  const at = useRef<{ l?: Said; t: number }>({ t: 0 });
  const [talks, setTalks] = useState(false);
  useEffect(() => {
    if (said.by === undefined) return;
    let off = false;
    let timer = 0;
    const read = 900 + said.t.length * 45;
    setTalks(true);
    const rest = (ms: number) => { if (!off) timer = window.setTimeout(() => setTalks(false), ms); };
    if (muted) rest(read);
    else void speak(wake(), staffVoice(said.by), [said.t]).then((ms) => rest(ms || read), () => rest(read));
    return () => { off = true; window.clearTimeout(timer); hush(); };
  }, [said.by, said.t, idea, muted]);
  const tint = only === undefined ? undefined : TINT[only]!;
  return (
    <>
      <Art live label={said.by === undefined ? "Everyone at the table" : `${STAFF[said.by]!.n}, ${STAFF[said.by]!.role.toLowerCase()}`} draw={(x, w, h, dpr, t) => {
        if (at.current.l?.t !== said.t || at.current.l.by !== said.by) at.current = { l: said, t };
        boardroom(x, w, h, dpr, t, { staff: STAFF.map((_, i) => staffer(i)), by: said.by, at: at.current.t, talks, wave: said.wave && t - at.current.t < 2.4, slide, c1: tint?.[0] ?? "#f3a6cb", c2: tint?.[1] ?? "#a9c8ff" });
      }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pt-10 pb-2 text-white" aria-live="polite">
        {said.by === undefined ? null : <b className="block text-sm">{STAFF[said.by]!.n}, {STAFF[said.by]!.role.toLowerCase()}</b>}
        <span className="block text-base leading-snug">{said.t}</span>
      </div>
    </>
  );
}
/** What an idea means and what it costs, with your yes or no. */
function Card({ i, onAnswer }: { i: Idea; onAnswer: (yes: boolean) => void }) {
  const { s } = useGame();
  const cost = price(s, i);
  const b = brief(s, i);
  const gone = !stillOpen(s, i);
  return (
    <>
      <div className="rounded-2xl bg-panel p-3">
        <b className="block leading-tight">{b.t}</b>
        <p className="text-sm leading-snug">{b.d}</p>
        <p className={`pt-1 text-sm font-bold ${cost.ok ? "" : "text-danger"}`}>{cost.v ? `Costs ${won(cost.v)} from ${cost.from}` : "Costs nothing"}{cost.ok ? "" : ", and that is more than there is"}</p>
        {gone ? <p className="pt-1 text-sm">You already did this yourself.</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => onAnswer(false)}>No</Btn>
        <Btn kind="main" off={gone || !cost.ok} onClick={() => onAnswer(true)}>Yes, do it</Btn>
      </div>
    </>
  );
}
const place = (i: Idea): View | undefined => seeAt(i);
/** What came of a yes. */
function Result({ i }: { i: Idea }) {
  const { go } = useGame();
  const v = place(i);
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-panel p-3">
      <p className="min-w-0 flex-1 text-sm leading-snug"><b className="block">{i.ans ? "Done" : "Not now"}</b>{i.ans ? i.out : "Nothing changes."}</p>
      {i.ans && v ? <Btn onClick={() => go(v)}>See it</Btn> : null}
    </div>
  );
}
const turn = (n: number, k: number) => k % n;
const reply = (i: Idea, k: number) => (i.ans ? SURE : FINE)[turn(3, k)]!;

/** The board meeting: idea after idea, and you say yes or no. */
export function Meeting() {
  const { s, act, back, go, muted } = useGame();
  const b = s.board?.week === s.week ? s.board : undefined;
  const [at, setAt] = useKeep("idea", () => (b?.ideas.every((i) => i.ans !== undefined) ? b.ideas.length : -1));
  useEffect(() => { if (!b) act(meeting); }, [b]);
  const list = b?.ideas ?? [];
  const i = list[at];
  useEffect(() => { const n = list[at + 1]; if (n && !muted) prepare(wake(), staffVoice(n.by), [PITCH[n.k]!.t]); }, [at, list.length]);
  const yes = list.filter((q) => q.ans).length;
  const over = b && at >= list.length;
  if (!i) return (
    <Screen title="Board meeting" sub={over ? `You said yes to ${yes} of ${list.length} ideas` : `Week ${s.week}, you are the CEO`} onBack={back} art={<Room said={{ t: over ? "Thanks, boss. We're off to work!" : "Everyone is here. They have ideas, and you decide.", wave: true }} />}>
      {over ? (
        <ul className="min-h-0 space-y-1.5 overflow-y-auto" aria-label="What was decided">
          {list.map((q, k) => {
            const v = place(q);
            const what = <><b className="block leading-tight">{STAFF[q.by]!.n}: {q.ans ? "yes" : "no"}</b><span className="block leading-snug">{q.ans ? q.out : brief(s, q).t}</span></>;
            return <li key={k}>{q.ans && v ? <button type="button" onClick={() => go(v)} className="flex min-h-11 w-full items-center gap-2 rounded-2xl bg-panel px-3 py-2 text-left text-sm active:scale-[.98]"><span className="min-w-0 flex-1">{what}</span><span className="text-xl">›</span></button> : <div className="rounded-2xl bg-panel px-3 py-2 text-sm text-muted">{what}</div>}</li>;
          })}
          {list.length ? <li className="px-1 text-xs text-muted">The next meeting is next week, with new ideas.</li> : <li className="rounded-2xl bg-panel px-3 py-2 text-sm">No ideas yet. Hold an audition first, and there will be plenty.</li>}
        </ul>
      ) : <Btn kind="main" off={!b} onClick={() => { wake(); setAt(0); }}>Start the meeting</Btn>}
      {over ? <Btn kind="main" onClick={back}>Back to the studio</Btn> : <Btn kind="line" onClick={() => go({ k: "staff" })}>Talk to someone alone</Btn>}
    </Screen>
  );
  return (
    <Screen title="Board meeting" sub={`Idea ${at + 1} of ${list.length}`} onBack={back} art={<Room idea={i} said={{ by: i.by, t: i.ans === undefined ? PITCH[i.k]!.t : reply(i, at) }} />}>
      {i.ans === undefined ? <Card i={i} onAnswer={(yes) => act((d) => decideOn(d, meeting(d).ideas[at]!, yes))} /> : (
        <>
          <Result i={i} />
          <Btn kind="main" onClick={() => setAt(at + 1)}>{at + 1 < list.length ? "Next idea" : "End the meeting"}</Btn>
        </>
      )}
    </Screen>
  );
}
/** Your staff, one by one: what they would like to do, and how things are going. */
export function StaffRoom() {
  const { s, act, back } = useGame();
  const [who, setWho] = useKeep("who", -1);
  const [topic, setTopic] = useKeep<{ k: "hey" | "idea" | "going"; g?: number }>("topic", { k: "hey" });
  const b = s.board?.week === s.week ? s.board : undefined;
  useEffect(() => { if (!b) act(meeting); }, [b]);
  const p = STAFF[who];
  if (!p) return (
    <Screen title="Your staff" sub="Tap someone to talk to them" onBack={back} art={<Room said={{ t: "Six people work for you.", wave: true }} />}>
      <div className="grid grid-cols-2 gap-2">
        {STAFF.map((q, k) => (
          <button key={q.n} type="button" onClick={() => { wake(); setTopic({ k: "hey" }); setWho(k); }} className="min-h-14 rounded-2xl bg-panel px-3 py-1.5 text-left active:scale-[.98]">
            <b className="block leading-tight">{q.n}</b>
            <span className="block text-xs leading-tight text-muted">{q.role}, {q.d}</span>
          </button>
        ))}
      </div>
    </Screen>
  );
  const mine = b?.ideas.findIndex((i) => i.by === who && i.ans === undefined) ?? -1;
  const told = b?.ideas.some((i) => i.by === who);
  const i = topic.k === "idea" ? b?.ideas[topic.g ?? -1] : undefined;
  const g = s.groups.find((q) => q.id === topic.g);
  const t = i ? (i.ans === undefined ? PITCH[i.k]!.t : reply(i, topic.g!)) : topic.k === "idea" ? (s.groups.length || told ? NONE : SOON) : topic.k === "going" ? (g ? GOING[p.job][going(s, p.job, g)] : SOON) : HEY[turn(3, who + s.week)]!;
  const talk = (
    <>
      <Btn on={topic.k === "idea"} onClick={() => setTopic({ k: "idea", g: mine })}>What's your idea?</Btn>
      {(s.groups.length ? s.groups : [undefined]).map((q) => <Btn key={q?.id ?? 0} on={topic.k === "going" && topic.g === q?.id} onClick={() => setTopic({ k: "going", g: q?.id })}>How is {q?.name ?? "the first group"} doing?</Btn>)}
    </>
  );
  return (
    <Screen title={p.n} sub={`${p.role}, ${p.d}`} onBack={() => setWho(-1)} art={<Room key={who} only={who} idea={i} said={{ by: who, t, wave: topic.k === "hey" }} />}>
      {i ? i.ans === undefined ? <Card i={i} onAnswer={(yes) => act((d) => decideOn(d, meeting(d).ideas[topic.g!]!, yes))} /> : <Result i={i} /> : null}
      {i && i.ans === undefined ? null : <div className="grid min-h-0 gap-2 overflow-y-auto">{talk}</div>}
    </Screen>
  );
}
