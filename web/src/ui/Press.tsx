import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type Chat, talking } from "../art/press.ts";
import { hush, prepare, speak } from "../audio/speech.ts";
import { wake } from "../audio/synth.ts";
import { answer, type Clip, CLOSE, CORNER, type crew, front, type Group, type Idol, KINDS, OPEN, PRESS, reply, REPORTERS, type Talk } from "../game/engine.ts";
import { STATS } from "../game/data.ts";
import { asks, reporter, voiceOf } from "../game/speech.ts";
import { Art, Btn, cast, Screen, useGame } from "./kit.tsx";
import { Row } from "./Make.tsx";

type Crew = ReturnType<typeof crew>;
/** One thing that is said: by someone, or by whoever asks question `q`. */
type Say = { who?: Idol; q?: number; t: string; wave?: boolean };
const asker = (show: boolean, q: number) => (show ? CORNER : REPORTERS[asks(q)]!);
const voice = (l: Say) => l.who ?? reporter(asks(l.q ?? 0));
const lead = (g: Group, m: Crew) => m.find((i) => i.id === g.leader) ?? m[0]!;
const opening = (g: Group, m: Crew, show: boolean): Say => ({ who: lead(g, m), t: OPEN[show ? 1 : 0]!, wave: true });
const closing = (g: Group, m: Crew, show: boolean): Say => ({ who: lead(g, m), t: CLOSE[show ? 1 : 0]!, wave: true });

/** Says a line out loud, or gives you time to read it when the sound is off. */
function useVoice(l: Say | undefined, on: boolean, done: () => void) {
  const { muted } = useGame();
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    if (!l || !on) return;
    let timer = 0;
    let off = false;
    const read = 1100 + l.t.length * 48;
    const wait = (ms: number) => { if (!off) timer = window.setTimeout(() => end.current(), ms); };
    if (muted) wait(read);
    else void speak(wake(), voice(l), [l.t]).then((ms) => wait(ms ? ms + 350 : read), () => wait(read));
    return () => { off = true; window.clearTimeout(timer); hush(); };
  }, [l, on, muted]);
}
/** The picture with whoever is talking, and their words under it. */
function Scene({ g, m, show, l, top, children }: { g: Group; m: Crew; show: boolean; l?: Say; top?: ReactNode; children?: ReactNode }) {
  const people = useMemo(() => cast(front(m, g.leader), g.era.fits), [g.id, m.length, g.era.song.title]);
  const at = useRef<{ l?: Say; t: number }>({ t: 0 });
  return (
    <>
      <Art live label={`${g.name}: ${KINDS[show ? 7 : 6]!.n}`} draw={(x, w, h, dpr, t) => {
        if (at.current.l !== l) at.current = { l, t };
        const o: Chat = { show, cast: people, who: l?.who?.id ?? 0, at: at.current.t, wave: l?.wave, g };
        talking(x, w, h, dpr, t, o);
      }} />
      {top}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pt-10 pb-2 text-white" aria-live="polite">
        {l ? <><b className="block text-sm">{l.who ? l.who.n : asker(show, l.q ?? 0)}</b><span className="block text-base leading-snug">{l.t}</span></> : children}
      </div>
    </>
  );
}
/** A finished talk, played from start to end. */
export function TalkVideo({ g, m, c, under }: { g: Group; m: Crew; c: Pick<Clip, "kind" | "talk" | "song">; under: ReactNode }) {
  const [at, setAt] = useState(-1);
  const show = c.kind === 7;
  const lines = useMemo<Say[]>(() => [opening(g, m, show), ...(c.talk ?? []).flatMap((x): Say[] => [{ q: x[0], t: PRESS[x[0]]!.q }, { who: m.find((i) => i.id === x[1]) ?? lead(g, m), t: answer(x) }]), closing(g, m, show)], [c.talk, m.length]);
  useEffect(() => setAt(-1), [lines]);
  useVoice(lines[at], at >= 0, () => setAt((k) => (k + 1 < lines.length ? k + 1 : -1)));
  return <Scene g={g} m={m} show={show} l={lines[at]} top={<Btn className="absolute! top-2 left-2" onClick={() => { wake(); setAt(at < 0 ? 0 : -1); }}>{at < 0 ? "Play" : "Stop"}</Btn>}>{under}</Scene>;
}
/** The talk itself: a question comes, you choose who answers, three times. */
export function Interview({ g, m, show, qs, onDone, onBack }: { g: Group; m: Crew; show: boolean; qs: number[]; onDone: (t: Talk) => void; onBack: () => void }) {
  const { act, muted } = useGame();
  const [talk, setTalk] = useState<Talk>([]);
  const [l, setL] = useState<Say | undefined>(() => opening(g, m, show));
  const [busy, setBusy] = useState(true);
  const [star, setStar] = useState(g.leader);
  const n = talk.length;
  const q = qs[n];
  const who = m.find((i) => i.id === star) ?? m[0]!;
  const ask = (k: number) => { setL({ q: k, t: PRESS[k]!.q }); setBusy(true); };
  const next = () => { if (q === undefined) { setL(closing(g, m, show)); setBusy(true); } else ask(q); };
  const over = q === undefined && l?.wave;
  useVoice(l, busy, () => { setBusy(false); if (l?.wave && q !== undefined) ask(q); });
  useEffect(() => { if (!muted) { prepare(wake(), reporter(asks(qs[0]!)), [PRESS[qs[0]!]!.q]); for (const i of m.slice(0, 5)) prepare(wake(), i, [OPEN[0]!]); } }, []);
  const asked = l?.q !== undefined;
  return (
    <Screen title={KINDS[show ? 7 : 6]!.n} sub={over ? "That was the last question" : `Question ${Math.min(asked || !n ? n + 1 : n, qs.length)} of ${qs.length}`} onBack={onBack} art={<Scene g={g} m={m} show={show} l={l} />}>
      {asked ? (
        <>
          <p className="rounded-2xl bg-panel px-3 py-2 text-sm"><b>Who answers?</b> {[...new Set([PRESS[l.q!]!.k, 3])].map((k) => STATS[k]).join(" and ")} will help here.</p>
          <Row m={m} fits={g.era.fits} value={who.id} onPick={setStar} />
          <Btn kind="main" onClick={() => {
            const a = act((d) => reply(d, who, l.q!, voiceOf(who), talk.filter(([, , , good]) => !good).map(([, , k]) => k)));
            setTalk([...talk, a]);
            setL({ who, t: answer(a) });
            setBusy(true);
          }}>{who.n} answers</Btn>
        </>
      ) : over ? <Btn kind="main" onClick={() => { hush(); onDone(talk); }}>Post it</Btn>
        : <Btn kind="main" off={!n} onClick={next}>{!n ? "Listen" : q === undefined ? "Say goodbye" : "Next question"}</Btn>}
    </Screen>
  );
}
