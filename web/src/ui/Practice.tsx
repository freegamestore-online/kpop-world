import { useEffect, useRef, useState } from "react";
import { fan } from "../art/crowd.ts";
import type { Pose } from "../art/look.ts";
import { idle, singing, walk } from "../art/pose.ts";
import { type Body, dressed, type Eye, type Hit, NEAR, practice, seat, settle, sit, YOU } from "../art/practice.ts";
import { lines, plan, troupe } from "../art/troupe.ts";
import { place, singer, solo, TUNES } from "../audio/sing.ts";
import { play, sections, stop, wake } from "../audio/synth.ts";
import { awayText, benched, decide, front, getUp, goThrough, type Group, type Idol, lookOf, NOTES, openFaults, present, rehearsal, sitOut, sungBy, tell, undecided } from "../game/engine.ts";
import { aside, QUESTIONS } from "../game/chat.ts";
import { Art, Btn, Face, Pick, Screen, step, useGame, useGroup } from "./kit.tsx";
import { Louder } from "./Turn.tsx";

type Spot = { x: number; z: number; face: number; low: boolean; go?: number };
type Run = { kind: 1 | 2; key: number; who: number[]; at: number };
const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
/** Where people stand about when nothing is going on. */
const stand = (k: number, n: number) => ({ x: ((k % 4) - (Math.min(4, n - Math.floor(k / 4) * 4) - 1) / 2) * 1.35 - 0.4, z: 4.9 - Math.floor(k / 4) * 1.35 + (k % 2) * 0.35 });

/** Someone is resting at home: choose who sings their part, or let the song wait. */
export function Cover({ g }: { g: Group }) {
  const { s, act } = useGame();
  const a = undecided(g);
  if (!a) return null;
  const pick = (id: number) => act((d) => decide(d.groups.find((q) => q.id === g.id)!, a.id, id));
  return (
    <div className="space-y-1.5 rounded-2xl border-2 border-tintline bg-panel p-2 text-sm">
      <p className="leading-tight">{awayText(s, g, a.id)}</p>
      <p className="font-bold">Who covers their part until then?</p>
      <div className="grid grid-cols-4 gap-1">{present(s, g).map((i) => <Btn key={i.id} className="px-1! text-xs!" onClick={() => pick(i.id)}>{i.n}</Btn>)}</div>
      <Btn kind="line" className="w-full" onClick={() => pick(0)}>Nobody. The song waits for them.</Btn>
    </div>
  );
}

export function Practice({ id }: { id: number }) {
  const { s, act, back, muted } = useGame();
  const g = useGroup(id);
  const [run, setRun] = useState<Run>();
  const [one, setOne] = useState(0);
  const [tab, setTab] = useState(0);
  const [talk, setTalk] = useState<Record<number, [number, string][]>>({});
  const [hint, setHint] = useState("");
  const [page, setPage] = useState(0);
  const [word, setWord] = useState({ line: 0, at: -1 });
  const beat = useRef<() => number>(() => -1);
  const eye = useRef<Eye>({ x: 0.6, z: 0.8, yaw: 0 });
  const spots = useRef(new Map<number, Spot>());
  const hits = useRef<Hit[]>([]);
  const goal = useRef<{ id?: number; x?: number; z?: number; yaw?: number } | undefined>(undefined);
  const stick = useRef({ x: 0, y: 0 });
  const keys = useRef(new Set<string>());
  const last = useRef(0);
  const spoke = useRef({ id: 0, at: -9e9 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const now = useRef({ s, g, run });
  now.current = { s, g, run };

  const finish = (heard: boolean) => {
    const r = now.current.run;
    stop();
    beat.current = () => -1;
    setRun(undefined);
    if (!r || !heard) return;
    act((d) => goThrough(d, d.groups.find((q) => q.id === id)!, r.kind));
    const q = now.current.g!;
    const left = openFaults(now.current.s, q).filter((f) => (f.kind < 5) === (r.kind === 1));
    const name = left[0] && present(now.current.s, q).find((i) => i.id === left[0]!.id)?.n;
    setHint(name ? `I saw ${left.length === 1 ? "one thing" : `${left.length} things`} to fix. Watch ${name} next time, or go over and tell them.` : r.kind === 1 ? "No slips at all. Go and tell them how good that was!" : "Every voice sat right. Go and tell them!");
  };
  // The dance: everyone finds their place, then the music starts
  useEffect(() => {
    if (run?.kind !== 1 || !now.current.g) return;
    const song = now.current.g.era.song;
    let timer = 0;
    const start = window.setTimeout(() => {
      const p = play(song, { muted, what: true, low: !!present(now.current.s, now.current.g!)[0]?.man });
      beat.current = p.beat;
      timer = window.setInterval(() => p.beat() >= p.length && finish(true), 150);
    }, 2400);
    return () => { window.clearTimeout(start); window.clearInterval(timer); stop(); beat.current = () => -1; };
    // One start per run
  }, [run?.key, muted]);
  // The singing: one voice after another, two lines each
  useEffect(() => {
    if (run?.kind !== 2 || !now.current.g) return;
    const i = present(now.current.s, now.current.g).find((q) => q.id === run.who[one]);
    if (!i) return finish(one > 0);
    let timer = 0;
    let off = () => {};
    setWord({ line: 0, at: -1 });
    const start = window.setTimeout(() => {
      const flat = openFaults(now.current.s, now.current.g!).some((f) => f.id === i.id && f.kind === 5);
      const p = solo(tune, singer({ ...i, s: [flat ? Math.min(i.s[0], 24) : Math.max(i.s[0], 52), i.s[1], i.s[2], i.s[3]] }), muted);
      off = p.stop;
      beat.current = p.beat;
      timer = window.setInterval(() => {
        const n = place(tune, p.beat());
        setWord((w) => (w.line === n.line && w.at === n.at ? w : n));
        if (p.beat() < 17.4) return;
        window.clearInterval(timer);
        p.stop();
        beat.current = () => -1;
        if (one + 1 < run.who.length) setOne(one + 1);
        else finish(true);
      }, 60);
    }, one ? 700 : 2000);
    return () => { window.clearTimeout(start); window.clearInterval(timer); off(); beat.current = () => -1; };
    // One start per singer
  }, [run?.key, run?.kind, one, muted]);
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement).tagName === "INPUT";
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (typing(e) || e.ctrlKey || e.metaKey || !/^(arrow(up|down|left|right)|[wasdqe])$/.test(k)) return;
      e.preventDefault();
      keys.current.add(k);
      goal.current = undefined;
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const none = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", none);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", none); };
  }, []);
  const [at, setAt] = useState(0);
  if (!g) return null;
  const e = g.era;
  const tune = (g.id * 3 + g.past.length) % TUNES.length;
  const here = present(s, g);
  const up = here.filter((i) => !benched(g, i));
  const i = here.find((q) => q.id === at);
  const faults = openFaults(s, g);
  const singerNow = run?.kind === 2 ? here.find((q) => q.id === run.who[one]) : undefined;
  const say = (who: Idol, ...l: [number, string][]) => {
    spoke.current = { id: who.id, at: performance.now() };
    setTalk((v) => ({ ...v, [who.id]: [...(v[who.id] ?? []), ...l].slice(-4) }));
  };
  const start = (kind: 1 | 2) => {
    if (!muted) wake();
    setAt(0);
    setOne(0);
    setHint("");
    // For a dance you stand by the mirrors, where a coach does, so you see their faces
    goal.current = kind === 1 ? undefined : { x: 0, z: 2.2, yaw: 0 };
    if (kind === 1) eye.current = { x: 0, z: 6.95, yaw: Math.PI };
    setRun({ kind, key: performance.now(), who: front(up, g.leader).map((q) => q.id), at: performance.now() });
  };
  const choose = (who: number) => {
    setAt(who);
    if (!run) goal.current = { id: who };
  };
  const note = (kind: number) => {
    if (!i) return;
    const r = act((d) => tell(d, d.groups.find((q) => q.id === id)!, i.id, kind));
    say(i, [0, kind ? `${NOTES[kind]}.` : "That was really good!"], [1, r.say]);
  };
  const bench = () => {
    if (!i) return;
    const off = benched(g, i);
    const r = act((d) => (off ? getUp : sitOut)(d, d.groups.find((q) => q.id === id)!, i.id));
    say(i, [0, off ? "Do you feel like joining in again?" : "Take a break. You've earned it."], [1, r]);
    if (run?.kind === 2) finish(false);
  };

  const draw: Parameters<typeof Art>[0]["draw"] = (x, w, h, dpr, t) => {
    const dt = Math.max(0, Math.min(0.1, t - last.current));
    last.current = t;
    const b = beat.current();
    const clock = performance.now() / 1000;
    const you = eye.current;
    const dancing = run?.kind === 1;
    // Where the music puts everyone, in metres
    const ids = front(up, g.leader).map((q) => q.id);
    const p = dancing ? plan(ids, e.form, lines(sungBy(g), sections(true), ids.length), false) : undefined;
    const set = p ? troupe(p, ids, e.moves, b, t, clock, faults) : [];
    const wide = Math.max(1, ...set.map((v) => (Math.abs(v.x) / 400) * 1.75 / 3.3));
    let [sat, k] = [0, 0];
    const bodies: Body[] = here.map((q, n) => {
      const low = benched(g, q);
      const d = set.find((v) => v.id === q.id);
      const to = low ? seat(sat++) : d ? { x: (-d.x / 400) * 1.75 / wide, z: Math.max(1, Math.min(4.3, 2.7 - (d.z / 400) * 1.2)) } : stand(k++, up.length);
      const v = spots.current.get(q.id) ?? { x: to.x, z: to.z, face: low ? -Math.PI / 2 : Math.PI, low };
      spots.current.set(q.id, v);
      const [dx, dz] = [to.x - v.x, to.z - v.z];
      const far = Math.hypot(dx, dz);
      let pose: Pose;
      let mood: Body["mood"] = "calm";
      v.low = low && far < 0.12;
      if (d && b >= 0) {
        const close = 1 - Math.exp(-dt * 9);
        v.x += dx * close;
        v.z += dz * close;
        v.face = turnTo(v.face, 0, dt * 9);
        pose = d.pose;
        mood = d.oops ? "sad" : d.sings ? "sing" : "calm";
      } else if (far > 0.1) {
        const go = Math.min(far, dt * (low ? 1.2 : 1.9));
        v.x += (dx / far) * go;
        v.z += (dz / far) * go;
        v.face = turnTo(v.face, Math.atan2(dx, dz), dt * 8);
        pose = walk(t + n * 0.3);
      } else {
        const toYou = Math.atan2(you.x - v.x, you.z - v.z);
        const heeds = Math.hypot(you.x - v.x, you.z - v.z) < 3.4 || at === q.id || run?.kind === 2;
        v.face = turnTo(v.face, low ? -Math.PI / 2 : d ? 0 : heeds ? toYou : (n * 2.3) % 6.28, dt * 5);
        const talking = spoke.current.id === q.id && performance.now() - spoke.current.at < 2200;
        const mine = singerNow?.id === q.id && b >= 0;
        const shy = mine && faults.some((f) => f.id === q.id && f.kind === 6);
        pose = low ? sit(t, n) : mine ? singing(q.id, b, shy ? 0.05 : q.s[3] / 100, t) : idle(t, n);
        if (shy) pose = { ...pose, nod: 30, bow: 9 };
        if (low) pose = { ...pose, look: Math.max(-55, Math.min(55, (Math.atan2(Math.sin(toYou + Math.PI / 2), Math.cos(toYou + Math.PI / 2)) * 180) / Math.PI)) * (heeds ? 0.8 : 0) };
        mood = mine ? "sing" : talking ? "talk" : at === q.id || d ? "smile" : "calm";
      }
      return { d: dressed({ ...lookOf(q, e.fits[q.id] ?? q.fit) }), x: v.x, z: v.z, face: v.face, pose, mood, tag: q.n, low: v.low };
    });
    // You: keys and the round pad walk, a drag looks round, and a tap walks you over
    const on = (a: string, z = a) => Number(keys.current.has(a) || keys.current.has(z));
    const ahead = -stick.current.y + on("arrowup", "w") - on("arrowdown", "s");
    const side = stick.current.x + on("d") - on("a");
    you.yaw += (on("arrowright", "e") - on("arrowleft", "q")) * dt * 1.9;
    const target = goal.current;
    let walks = Math.hypot(ahead, side) > 0.08;
    if (walks) {
      const f = (Math.min(1, Math.hypot(ahead, side)) / Math.hypot(ahead, side)) * 2 * dt;
      you.x += (Math.sin(you.yaw) * ahead + Math.cos(you.yaw) * side) * f;
      you.z += (Math.cos(you.yaw) * ahead - Math.sin(you.yaw) * side) * f;
    } else if (target) {
      const who = target.id === undefined ? undefined : spots.current.get(target.id);
      const [gx, gz] = who ? [who.x, who.z] : [target.x ?? you.x, target.z ?? you.z];
      const [dx, dz] = [gx - you.x, gz - you.z];
      const far = Math.hypot(dx, dz);
      const until = who ? NEAR + 0.25 : 0.06;
      if (far > until) {
        const f = Math.min(far - until, dt * 2.4) / far;
        you.x += dx * f;
        you.z += dz * f;
        walks = true;
      }
      const face = target.yaw !== undefined ? target.yaw : Math.atan2(dx, dz);
      you.yaw = turnTo(you.yaw, face, dt * 4.5);
      if (!who && far <= until + 0.02 && Math.abs(Math.sin((you.yaw - face) / 2)) < 0.01) goal.current = undefined;
    }
    eye.current = settle(you, bodies);
    const me = eye.current;
    const mirror: Body = { d: { ...fan(YOU[(s.me ?? 0) % YOU.length]!), id: -9 - (s.me ?? 0) }, x: me.x, z: me.z, face: me.yaw, pose: walks ? walk(t) : idle(t, 1), mood: "smile" };
    hits.current = practice(x, w, h, dpr, t, me, bodies, { c1: g.c1, c2: g.c2, name: g.name, me: mirror, pick: at || singerNow?.id });
  };

  // One finger on the picture: drag to look round, tap someone to walk over
  const drag = useDrag((dx) => { goal.current = undefined; eye.current.yaw -= dx * 0.0062; }, (px, py) => {
    const hit = hits.current.filter((q) => Math.abs(px - q.x) < Math.max(22, q.w / 2) && Math.abs(py - q.y) < Math.max(22, q.h / 2)).sort((a, z) => a.far - z.far)[0];
    if (hit) choose(hit.id);
  });
  const pad = (ev: React.PointerEvent, end = false) => {
    if (!end && ev.type !== "pointerdown" && !ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
    if (ev.type === "pointerdown") ev.currentTarget.setPointerCapture(ev.pointerId);
    const r = ev.currentTarget.getBoundingClientRect();
    let [px, py] = end ? [0, 0] : [(ev.clientX - r.left - r.width / 2) / 34, (ev.clientY - r.top - r.height / 2) / 34];
    const l = Math.max(1, Math.hypot(px, py));
    [px, py] = [px / l, py / l];
    stick.current = { x: px, y: py };
    if (!end) goal.current = undefined;
    setKnob({ x: px, y: py });
  };
  const said = i ? (talk[i.id] ?? []).slice(-2) : [];
  const out = !!e.result;
  const first = rehearsal(s, g).runs === 0 && !rehearsal(s, g).heard;
  const kiwi = hint || (out ? `${e.song.title} is out. You can still practise it, and the next song starts with a new era.` : first ? "Watch a practice first. Everyone has their own moves, so look for someone who looks lost." : faults.length ? "Practise again and look for what is still off." : "Everyone is ready for the stage.");
  const l = TUNES[tune]!.lines[word.line]!;
  return (
    <Screen
      title={i ? `${i.n}, ${i.age}` : "Practice room"}
      sub={i ? (benched(g, i) ? "Resting on the bench" : `Energy ${Math.round(i.en)}`) : run ? (run.kind === 1 ? `Dancing to ${e.song.title}` : `Singing ${TUNES[tune]!.t}, the coach's practice song`) : g.name}
      onBack={i ? () => setAt(0) : back}
      right={run ? <Btn kind="line" onClick={() => finish(beat.current() > 24 || one > 1)}>Stop</Btn> : null}
      art={
        <>
          <Art live label={`The practice room, through your own eyes. ${here.map((q) => q.n).join(", ")} ${here.length > 1 ? "are" : "is"} here.`} draw={draw} />
          <div className="absolute inset-0 touch-none" {...drag} />
          <div aria-label="Walk: push in the direction you want to go" role="img" className="absolute bottom-2 left-2 grid size-24 touch-none place-items-center rounded-full border-2 border-white/80 bg-white/35" onPointerDown={pad} onPointerMove={pad} onPointerUp={(v) => pad(v, true)} onPointerCancel={(v) => pad(v, true)}>
            {/* dynamic: the knob follows your thumb */}
            <span className="block size-11 rounded-full border-2 border-white bg-btn/80 shadow" style={{ transform: `translate(${knob.x * 24}px, ${knob.y * 24}px)` }} />
          </div>
          {run ? <p className="pointer-events-none absolute inset-x-0 top-2 mx-auto w-fit max-w-[92%] rounded-full bg-white/90 px-3 py-1 text-center text-sm font-bold text-[#5d3a6e]">{run.kind === 1 ? "Look for anyone who is lost" : singerNow ? `${singerNow.n} sings` : ""}</p> : null}
          <Louder step={run ? (run.kind === 2 ? 1 : 2) : 0} />
        </>
      }
    >
      {run?.kind === 2 ? (
        <p className="rounded-2xl border-2 border-line bg-panel px-2 py-1 text-center text-base leading-tight font-bold">
          {l.w.map((v, n) => <span key={n} className={n === word.at ? "text-accent underline" : n < word.at ? "" : "text-muted"}>{v.endsWith("-") ? v.slice(0, -1) : `${v} `}</span>)}
        </p>
      ) : null}
      {i ? (
        <>
          <div className="min-h-11 rounded-2xl bg-panel px-3 py-1.5 text-base leading-snug" aria-live="polite">
            {said.length ? said.map(([k, v], n) => <p key={n} className={k === 1 ? "font-bold" : "text-sm text-muted"}>{k === 0 ? "You: " : ""}{v}</p>) : <p>{aside(i, benched(g, i))}</p>}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <Btn on={!tab} className="text-xs!" onClick={() => setTab(0)}>Feedback</Btn>
            <Btn on={tab === 1} className="text-xs!" onClick={() => setTab(1)}>Talk</Btn>
            <Btn kind="line" className="px-1! text-xs!" onClick={bench}>{benched(g, i) ? "Join in again?" : "Take a rest"}</Btn>
          </div>
          {tab ? (
            <>
              {[0, 1, 2].map((n) => (page * 3 + n) % QUESTIONS.length).map((n) => <Btn key={n} className={`w-full px-3 ${n % 3 === 2 ? "[@media(max-height:640px)]:hidden" : ""}`} onClick={() => say(i, [0, QUESTIONS[n]!.say], [1, QUESTIONS[n]!.a(i, faults.filter((f) => f.id === i.id)[0]?.kind ?? 0, n)])}>{QUESTIONS[n]!.say}</Btn>)}
              <Btn kind="line" onClick={() => setPage(page + 1)}>Other questions</Btn>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((k) => <Btn key={k} className="px-1! text-xs!" onClick={() => note(k)}>{NOTES[k]}</Btn>)}
              <Btn kind="main" className="col-span-3" onClick={() => note(0)}>That was really good!</Btn>
            </div>
          )}
        </>
      ) : (
        <>
          <Cover g={g} />
          {g.away?.filter((a) => a !== undecided(g)).map((a) => <p key={a.id} className="px-1 text-center text-xs leading-tight">{awayText(s, g, a.id)}</p>)}
          {run ? <p className="px-1 text-center text-xs leading-tight text-muted">Tap someone to tell them what you noticed.</p> : <p className="px-1 text-center text-xs leading-tight"><b>Kiwi:</b> {kiwi}</p>}
          <div className="grid grid-cols-6 gap-1">
            {here.map((q) => (
              <button key={q.id} type="button" aria-label={`${q.n}, energy ${Math.round(q.en)}${benched(g, q) ? ", resting" : ""}`} onClick={() => choose(q.id)} className="relative flex h-14 flex-col overflow-hidden rounded-lg bg-panel side:h-12">
                <Face d={dressed(lookOf(q, e.fits[q.id] ?? q.fit))} className="min-h-0 w-full flex-1" />
                <span className="w-full truncate text-center text-[11px] font-bold">{q.n}</span>
                {benched(g, q) ? <span className="absolute top-0.5 right-0.5 rounded-full bg-white/85 px-1 text-[10px] leading-4 font-bold text-[#5d3a6e]">Rests</span> : null}
              </button>
            ))}
          </div>
          {run ? null : (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                <Btn kind="main" off={!up.length} onClick={() => start(1)}>Dance practice</Btn>
                <Btn kind="main" off={!up.length} onClick={() => start(2)}>Singing practice</Btn>
              </div>
              {undecided(g) ? null : <Pick label="You, in the mirror" value={`Look ${(s.me ?? 0) + 1} of ${YOU.length}`} onStep={(d) => act((v) => { v.me = step(v.me ?? 0, d, YOU.length); })} />}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/** A drag gives how far the finger moved; a short touch gives where it was. */
function useDrag(move: (dx: number) => void, tap: (x: number, y: number) => void) {
  const from = useRef<{ x: number; y: number; at: number; far: number } | undefined>(undefined);
  return {
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture?.(e.pointerId); from.current = { x: e.clientX, y: e.clientY, at: performance.now(), far: 0 }; },
    onPointerMove: (e: React.PointerEvent) => {
      const f = from.current;
      if (!f) return;
      const dx = e.clientX - f.x;
      f.far += Math.hypot(dx, e.clientY - f.y);
      f.x = e.clientX;
      f.y = e.clientY;
      if (f.far > 8) move(dx);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const f = from.current;
      from.current = undefined;
      if (!f || f.far > 8 || performance.now() - f.at > 600) return;
      const r = e.currentTarget.getBoundingClientRect();
      tap(e.clientX - r.left, e.clientY - r.top);
    },
    onPointerCancel: () => { from.current = undefined; },
  };
}
