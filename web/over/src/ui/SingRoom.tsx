import { useEffect, useRef, useState } from "react";
import { hall } from "../art/hall.ts";
import { dressed } from "../art/practice.ts";
import { idle, singing } from "../art/pose.ts";
import { type Band, castOf } from "../audio/band.ts";
import { LEAD, place, singer, solo, TUNES } from "../audio/sing.ts";
import { hush, speak, speaking } from "../audio/speech.ts";
import { level, lineAt, play, stop, voiced, wake, warm } from "../audio/synth.ts";
import { aside, QUESTIONS } from "../game/chat.ts";
import { awayText, benched, getUp, goThrough, type Idol, lookOf, NOTES, openFaults, present, rehearsal, sitOut, tell, undecided } from "../game/engine.ts";
import { TRACKS } from "../game/tracks.ts";
import { Art, Btn, Face, Screen, useGame, useGroup } from "./kit.tsx";
import { Cover } from "./Practice.tsx";
import { Louder } from "./Turn.tsx";

type Part = "verse" | "chorus" | "rap" | "full" | "warm";
const ASK: [Part, string][] = [["verse", "The verse"], ["chorus", "The chorus"], ["rap", "The rap"], ["full", "The whole song"]];

/** The singing room: a small vocal room. Call somebody in through the door and ask for the song, or for one part of it. */
export function SingRoom({ id }: { id: number }) {
  const { s, act, back, muted, go } = useGame();
  const g = useGroup(id);
  const [at, setAt] = useState(0);
  const [run, setRun] = useState<Part>();
  const [words, setWords] = useState<{ l: string[]; at: number }>();
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(0);
  const [talk, setTalk] = useState<Record<number, [number, string][]>>({});
  const [ready, setReady] = useState(false);
  const door = useRef<{ gone?: number; from: number }>({ from: -1 });
  const beat = useRef<() => number>(() => -1);
  const turn = useRef(0);
  const off = useRef(() => {});
  const bands = useRef(new Map<string, Band>());
  const did = useRef(false);
  const halt = () => { turn.current++; off.current(); off.current = () => {}; beat.current = () => -1; setRun(undefined); setWords(undefined); setReady(false); };
  // Nobody goes on singing or talking once you have left
  useEffect(() => () => { turn.current++; off.current(); stop(); hush(); }, []);
  if (!g) return null;
  const e = g.era;
  const here = present(s, g);
  const i = here.find((q) => q.id === at);
  const tune = (g.id * 3 + g.past.length) % TUNES.length;
  const song = e.song.track === undefined ? undefined : e.song;
  const own = openFaults(s, g).filter((f) => f.kind > 4);
  const next = openFaults(s, g).length - own.length;
  const mine = own.find((f) => f.id === at)?.kind ?? 0;
  const say = (who: Idol, ...l: [number, string][]) => {
    if (!muted) void speak(wake(), who, l.filter((q) => q[0] === 1).map((q) => q[1]));
    setTalk((v) => ({ ...v, [who.id]: [...(v[who.id] ?? []), ...l].slice(-2) }));
  };
  const call = (who: number) => {
    if (who === at) return;
    halt();
    hush();
    door.current = { gone: at || undefined, from: -1 };
    setAt(who);
    setTab(0);
    const p = here.find((q) => q.id === who);
    if (p && !muted) void speak(wake(), p, [aside(p, benched(g, p), !did.current)], at ? 2600 : 1500);
  };
  const ask = async (what: Part) => {
    if (!i) return;
    halt();
    hush();
    wake();
    const now = ++turn.current;
    setRun(what);
    // Somebody who still has trouble with the tune sounds like it
    const who = { ...i, s: [mine === 5 ? Math.min(i.s[0], 24) : Math.max(i.s[0], 52), i.s[1], i.s[2], i.s[3]] as Idol["s"] };
    let end = LEAD + 16.4;
    let read: (b: number) => { l: string[]; at: number } | undefined;
    if (what === "warm" || !song) {
      const p = solo(tune, singer(who), muted);
      off.current = p.stop;
      beat.current = p.beat;
      read = (b) => { const n = place(tune, b); return { l: TUNES[tune]!.lines[n.line]!.w, at: n.at }; };
    } else {
      const cast = castOf([who], false);
      const key = `${song.title} ${what} ${i.id} ${mine === 5}`;
      const gone = () => now !== turn.current;
      let band = bands.current.get(key);
      if (!band) {
        band = await Promise.race([warm(song, what, cast, gone), new Promise<undefined>((r) => setTimeout(r, 15000))]);
        if (!band && !gone()) await Promise.race([voiced(song, !!i.man), new Promise((r) => setTimeout(r, 15000))]);
        if (band) bands.current.set(key, band);
      }
      if (gone()) return;
      const p = play(song, { muted, what, cast, band, dry: true, low: !!i.man });
      off.current = stop;
      beat.current = p.beat;
      end = p.length;
      const lines = TRACKS[song.track!]!.l;
      read = (b) => { const k = b < 0 ? -1 : lineAt(p.at(b), b); return k < 0 || !lines[k] ? undefined : { l: [lines[k]![0]], at: 0 }; };
    }
    setReady(true);
    const timer = window.setInterval(() => {
      const b = beat.current();
      const n = read(b);
      setWords((w) => (w?.at === n?.at && w?.l.join() === n?.l.join() ? w : n));
      if (b < end) return;
      halt();
      if (did.current) return;
      did.current = true;
      act((d) => goThrough(d, d.groups.find((q) => q.id === id)!, 2));
    }, 80);
    const quit = off.current;
    off.current = () => { window.clearInterval(timer); quit(); };
  };
  const note = (kind: number) => {
    if (!i) return;
    const r = act((d) => tell(d, d.groups.find((q) => q.id === id)!, i.id, kind, true));
    say(i, [0, kind ? `${NOTES[kind]}.` : "That was really good!"], [1, r.say]);
  };
  const bench = () => {
    if (!i) return;
    const rests = benched(g, i);
    halt();
    const r = act((d) => (rests ? getUp : sitOut)(d, d.groups.find((q) => q.id === id)!, i.id));
    say(i, [0, rests ? "Do you feel like joining in again?" : "Take a break. You've earned it."], [1, r]);
  };
  const look = (q?: Idol) => q && dressed(lookOf(q, e.fits[q.id] ?? q.fit));
  const tired = !!i && benched(g, i);
  const said = i ? talk[i.id] ?? [] : [];
  const spent = here.every((q) => benched(g, q));
  const resting = g.plan === 1;
  const kiwi = spent ? (resting ? "They're resting this week. You can still call someone in to talk." : "Everyone is too tired to sing today. A week of rest gives their energy back.")
    : !(rehearsal(s, g).heard & 2) ? "Tap someone to call them in. Then ask for the whole song, or just one part."
    : own.length ? `I heard ${own.length === 1 ? "one thing" : `${own.length} things`} to fix. Call ${here.find((q) => q.id === own[0]!.id)?.n ?? "them"} in and listen.` : "Every voice sits right. Call them in and tell them!";
  return (
    <Screen
      title={i ? `${i.n}, ${i.age}` : "Singing room"}
      sub={i ? (tired ? "Resting today" : run ? `Singing ${run === "warm" || !song ? `${TUNES[tune]!.t}, the coach's practice song` : song.title}` : `Energy ${Math.round(i.en)}`) : g.name}
      onBack={back}
      right={run ? <Btn kind="line" onClick={halt}>Stop</Btn> : i ? <Btn kind="line" onClick={() => call(0)}>Send out</Btn> : null}
      art={
        <>
          <Art live label={i ? `${i.n} stands in the small singing room, and you sit at the piano` : "The small singing room is empty, and you sit at the piano"} draw={(x, w, h, dpr, t) => {
            const o = door.current;
            if (o.from < 0) o.from = t;
            const go = here.find((q) => q.id === o.gone);
            const b = beat.current();
            const sings = b >= 0;
            const talks = !sings && !!i && speaking();
            const pose = !i ? undefined : sings ? singing(i.id, b, mine === 6 ? 0.05 : i.s[3] / 100, t) : idle(i.id, t);
            if (pose && sings && mine === 6) { pose.nod = 30; pose.bow = 9; }
            hall(x, w, h, dpr, t, { now: look(i), gone: look(go), walk: Math.min(1, (t - o.from) / (go && i ? 2.8 : 1.6)), pose, mood: sings ? (mine === 6 ? "calm" : "sing") : talks ? "talk" : i ? "smile" : undefined, c: g.c1, sings: sings ? level() : 0 });
          }} />
          <Louder step={run ? 1 : 0} at="top-2 left-2" />
        </>
      }
    >
      {i ? null : <Cover g={g} />}
      {i ? (
        <>
          <div className="flex min-h-14 flex-col justify-center rounded-2xl bg-panel px-3 py-1.5 text-base leading-snug" aria-live="polite">
            {run ? (
              <p className="text-center font-bold">{words ? words.l.map((v, n) => <span key={n} className={n === words.at ? "text-accent" : n < words.at ? "" : "text-muted"}>{`${v} `}</span>) : ready ? "♪" : `${i.n} takes a breath…`}</p>
            ) : said.length ? said.map(([k, v], n) => <p key={n} className={k === 1 ? "font-bold" : "text-sm text-muted"}>{k === 0 ? "You: " : ""}{v}</p>) : <p>{aside(i, tired, !did.current)}</p>}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {["Sing", "Feedback", "Talk"].map((n, k) => <Btn key={n} on={tab === k} className="text-xs!" onClick={() => setTab(k)}>{n}</Btn>)}
          </div>
          {tab === 2 ? (
            <>
              {[0, 1].map((n) => (page * 2 + n) % QUESTIONS.length).map((n) => <Btn key={n} className="w-full px-3" onClick={() => { halt(); say(i, [0, QUESTIONS[n]!.say], [1, QUESTIONS[n]!.a(i, mine, n)]); }}>{QUESTIONS[n]!.say}</Btn>)}
              <div className="grid grid-cols-2 gap-1.5">
                <Btn kind="line" onClick={() => setPage(page + 1)}>Other questions</Btn>
                <Btn kind="line" onClick={bench}>{tired ? "Join in again?" : "Take a rest"}</Btn>
              </div>
            </>
          ) : tab === 1 ? (
            <div className="grid grid-cols-2 gap-1.5">
              {[5, 6].map((k) => <Btn key={k} onClick={() => { halt(); note(k); }}>{NOTES[k]}</Btn>)}
              <Btn kind="main" className="col-span-2" onClick={() => { halt(); note(0); }}>That was really good!</Btn>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {(song ? ASK : []).map(([k, n]) => <Btn key={k} kind={k === "full" ? "main" : undefined} on={run === k} off={tired} onClick={() => void ask(k)}>{n}</Btn>)}
              <Btn className="col-span-2" on={run === "warm"} off={tired} onClick={() => void ask("warm")}>{`Practice song: ${TUNES[tune]!.t}`}</Btn>
            </div>
          )}
        </>
      ) : undecided(g) ? null : (
        <>
          {g.away?.map((a) => <p key={a.id} className="px-1 text-center text-xs leading-tight">{awayText(s, g, a.id)}</p>)}
          <p className="px-1 text-center text-sm leading-tight"><b>Kiwi:</b> {kiwi}</p>
        </>
      )}
      <div className={`grid gap-1 ${here.length < 6 ? "grid-cols-5" : "grid-cols-6"}`}>
        {here.map((q) => (
          <button key={q.id} type="button" aria-pressed={q.id === at} aria-label={`Call ${q.n} in, energy ${Math.round(q.en)}${benched(g, q) ? ", resting" : ""}`} onClick={() => call(q.id)} className={`relative flex h-14 flex-col overflow-hidden rounded-lg border-2 bg-panel pad:h-24 lg:tall:h-20 ${q.id === at ? "border-accent" : "border-transparent"}`}>
            <Face d={dressed(lookOf(q, e.fits[q.id] ?? q.fit))} className="min-h-0 w-full flex-1" />
            <span className="w-full truncate text-center text-[0.6875rem] font-bold">{q.n}</span>
            {benched(g, q) ? <span className="w-full text-center text-[0.6875rem] leading-3 text-muted">Rests</span> : null}
          </button>
        ))}
      </div>
      {i || undecided(g) ? null : (
        <div className="grid grid-cols-2 gap-1.5">
          {spent && !resting ? <Btn kind="main" onClick={() => act((d) => { d.groups.find((q) => q.id === id)!.plan = 1; })}>Let them rest this week</Btn> : null}
          <Btn className={`relative ${spent && !resting ? "" : "col-span-2"}`} onClick={() => { hush(); go({ k: "practice", id }, true); }}>
            To the dance room
            {next && !e.result ? <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-accent px-1 text-xs text-paper">{next}</span> : null}
          </Btn>
        </div>
      )}
    </Screen>
  );
}
