import { useEffect, useMemo, useRef, useState } from "react";
import { type Booth, booked as outfit, studio } from "../art/booth.ts";
import { staffer } from "../art/staff.ts";
import { type Band, castOf, turns } from "../audio/band.ts";
import { lineAt, type Kind, type Player, play, sections, stop, wake, warm } from "../audio/synth.ts";
import { APP, booked, caption, type Clip, eraSongs, isRecorded, keep, KINDS, PARTS, post, posted, POSTS, present, PRODUCERS, producerOf, recast, record, share, type Take } from "../game/engine.ts";
import { TRACKS } from "../game/tracks.ts";
import { useQuiet } from "./Cast.tsx";
import { Art, Btn, cast, Pick, Screen, step, Tabs, useKeep } from "./kit.tsx";
import { useEra } from "./Make.tsx";
import { needsSong } from "./Producers.tsx";

const WHAT: Kind[] = ["verse", "chorus", "rap"];
/** The clip kind for videos from the studio. */
const FILM = 8;
type Run = "practise" | "take" | "film" | "whole";
/** Where a producers' song is recorded: the producers at the desk, and the group behind the glass. */
export function RecordRoom({ id }: { id: number }) {
  const { g, set, m: all, s, act, go, back, muted } = useEra(id);
  const [tab, setTab] = useKeep("tab", 0);
  const [which, setWhich] = useKeep("which", 0);
  const [part, setPart] = useKeep("part", 0);
  const [words, setWords] = useKeep("words", 0);
  const [run, setRun] = useState<Run>();
  const [red, setRed] = useState(false);
  const [line, setLine] = useState("");
  const [take, setTake] = useState<Take>();
  const [filmed, setFilmed] = useState(false);
  const [clip, setClip] = useState<Clip>();
  const tries = useRef([0, 0, 0]);
  const player = useRef<Player>(null);
  const ask = useRef(0);
  const bands = useRef(new Map<string, Band>());
  useQuiet();
  const m = g ? present(s, g) : all;
  const songs = g ? eraSongs(g.era) : [];
  const song = songs[which % Math.max(1, songs.length)];
  const halt = () => { ask.current++; stop(); player.current = null; setRun(undefined); setRed(false); setLine(""); };
  const what = run === "whole" ? "full" : WHAT[part]!;
  // Who sings on which beat, for the picture
  const list = useMemo(() => (song ? turns(song, sections(what), castOf(m)) : []), [song, what, m.length]);
  const done = useRef<() => void>(() => {});
  useEffect(() => {
    if (!run) return;
    const t = window.setInterval(() => {
      const q = player.current;
      if (!q) return;
      const b = q.beat();
      if (b >= q.length) return done.current();
      const k = b < 0 ? -1 : lineAt(q.at(b), b);
      setLine(k < 0 || song?.track === undefined ? "" : TRACKS[song.track]!.l[k]?.[0] ?? "");
    }, 100);
    return () => window.clearInterval(t);
  }, [run]);
  if (!g || !song) return null;
  if (needsSong(g)) return (
    <Screen title="Recording studio" sub="Nothing to record yet" onBack={back} art={<Art live label="An empty recording booth" draw={(x, w, h, dpr, t) => studio(x, w, h, dpr, t, -1, { cast: [], at: [], now: [], crew: [staffer(0), staffer(1)], c1: g.c1, c2: g.c2 })} />}>
      <p className="px-1 text-sm">{g.era.result ? "Their last song is out." : "The studio is ready."} First choose a new song with the producers. Then everyone comes here to record it.</p>
      <Btn kind="main" onClick={() => go({ k: "song", id }, true)}>Go to the producers</Btn>
    </Screen>
  );
  const mine = PRODUCERS.indexOf(producerOf(song.genre));
  const boss = PRODUCERS[mine]!.n;
  const front = booked(s, g, song, part);
  const name = (i: number) => m.find((q) => q.id === i)?.n ?? "";
  const start = async (kind: Run) => {
    halt();
    const turn = ask.current;
    wake();
    setTake(undefined);
    setRun(kind);
    const w = kind === "whole" ? "full" : WHAT[part]!;
    const who = castOf(m, kind === "whole" || kind === "take");
    const key = `${song.title} ${w} ${kind === "whole" || kind === "take"} ${song.parts.join("/")} ${m.map((i) => i.id).join()}`;
    let band = bands.current.get(key);
    if (!band) {
      band = await Promise.race([warm(song, w, who, () => turn !== ask.current), new Promise<undefined>((r) => setTimeout(r, 9000))]);
      if (band) bands.current.set(key, band);
    }
    if (turn !== ask.current) return;
    if (kind === "take" || kind === "film") setRed(true);
    player.current = play(song, { muted, what: w, cast: who, band, dry: kind === "practise" || kind === "film", low: m.filter((i) => i.man).length * 2 > m.length });
  };
  done.current = () => {
    const was = run;
    halt();
    if (was === "take") setTake(act((d) => { const x = d.groups.find((q) => q.id === id)!; return record(d, x, eraSongs(x.era)[which % songs.length]!, part, tries.current[part]!++); }));
    if (was === "film") setFilmed(true);
  };
  const move = (to: number) => { halt(); setTake(undefined); setPart(to); };
  const save = () => {
    const t = take!;
    set((e) => keep(eraSongs(e)[which % songs.length]!, t));
    setTake(undefined);
    const next = [1, 2].map((k) => (part + k) % 3).find((k) => !song.rec?.[k as 0]);
    if (next !== undefined) setPart(next);
  };
  const inside = tab === 2;
  const booth: Omit<Booth, "now"> = {
    cast: cast(m).map((d) => outfit(d, front.some((i) => i.id === d.id))),
    at: front.slice(0, inside ? 4 : 6).map((i) => i.id),
    crew: [staffer(mine), staffer((mine + 1) % 3)], c1: g.c1, c2: g.c2, red, inside,
  };
  const left = POSTS - posted(s, g);
  const got = song.rec?.[part as 0];
  const full = isRecorded(song);
  const says = run === "take" ? "Quiet, please. We are recording."
    : run ? "Listen to that."
    : take ? take.says
    : tab === 0 ? (part === 1 ? "The chorus is for everyone, unless you want it smaller." : `I hear ${name(share(m)[part as 0][0]!)} on the ${PARTS[part]!.toLowerCase()}. What do you think?`)
    : got ? (full ? "That is the whole song. I am proud of them." : `The ${PARTS[part]!.toLowerCase()} is done. On to the next part.`)
    : `Let them practise the ${PARTS[part]!.toLowerCase()} first, then we record it.`;
  return (
    <Screen
      title="Recording studio"
      sub={`${song.title}, with ${boss}`}
      onBack={back}
      art={
        <>
          <Art live label={`${g.name} behind the glass, ${boss} at the desk`} draw={(x, w, h, dpr, t) => {
            const b = player.current ? player.current.beat() : -1;
            const now = b < 0 ? [] : list.filter((q) => q.beat <= b).at(-1)?.ids ?? [];
            // Whoever sings has a microphone, also while the whole song plays
            studio(x, w, h, dpr, t, b, { ...booth, at: run === "whole" && now.length ? now.slice(0, 3) : booth.at, now });
          }} />
          {run ? <p className="pointer-events-none absolute inset-x-3 bottom-2 text-center text-lg leading-tight font-bold text-white [text-shadow:0_1px_6px_#000,0_0_3px_#000]" aria-live="polite">{line || (player.current ? "" : "Getting the voices ready")}</p> : null}
        </>
      }
    >
      {songs.length > 1 ? <div className="grid grid-cols-4 gap-1">{songs.map((x, i) => <Btn key={x.title} on={i === which % songs.length} className="px-1! text-[0.6875rem]!" onClick={() => { halt(); setTake(undefined); setFilmed(false); setWhich(i); setPart(0); tries.current = [0, 0, 0]; }}><span className="line-clamp-2">{x.title}</span></Btn>)}</div> : null}
      <Tabs list={["Give out parts", "Record", "Film"]} value={tab} onPick={(i) => { halt(); setTake(undefined); setTab(i); }} />
      <div className="grid grid-cols-3 gap-1">
        {PARTS.map((n, k) => <Btn key={n} on={k === part} className="flex-col gap-0!" onClick={() => move(k)}>{n}<span className="text-xs font-normal">{song.rec?.[k as 0] ? "Recorded" : "Not yet"}</span></Btn>)}
      </div>
      {inside ? null : <p className="min-h-11 rounded-2xl bg-panel px-3 py-1.5 text-sm leading-tight" aria-live="polite"><b>{boss}: </b>{says}</p>}
      {tab === 0 ? (
        <>
          <div className="grid grid-cols-6 gap-1">
            {m.map((i) => {
              const has = song.parts[part as 0].includes(i.id);
              return (
                <Btn key={i.id} on={has} label={`${i.n} sings the ${PARTS[part]!.toLowerCase()}`} className="px-0.5! text-[0.6875rem]! leading-none" onClick={() => set((e) => { const x = eraSongs(e)[which % songs.length]!; const p = x.parts[part as 0]; recast(x, part, has ? p.filter((q) => q !== i.id) : [...p, i.id]); })}>
                  <span className="w-full truncate">{i.n}<br />{Math.round(i.s[part === 2 ? 2 : 0])}</span>
                </Btn>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <Btn onClick={() => set((e) => { const x = eraSongs(e)[which % songs.length]!; share(m).forEach((p, k) => recast(x, k, p)); })}>Let {boss} decide</Btn>
            <Btn kind="main" onClick={() => setTab(1)}>Go and record</Btn>
          </div>
        </>
      ) : tab === 1 ? (
        <>
          {take && !run ? (
            <div className="grid grid-cols-2 gap-1.5"><Btn onClick={() => void start("take")}>Once more</Btn><Btn kind="main" onClick={save}>Keep this take</Btn></div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <Btn off={!!run && run !== "practise"} onClick={() => (run ? halt() : void start("practise"))}>{run === "practise" ? "Stop" : "Hear them practise"}</Btn>
              <Btn kind={full ? "soft" : "main"} off={!!run && run !== "take"} onClick={() => (run ? halt() : void start("take"))}>{run === "take" ? "Stop" : got ? "Record it again" : `Record the ${PARTS[part]!.toLowerCase()}`}</Btn>
            </div>
          )}
          {full && !take ? <Btn kind="main" off={!!run && run !== "whole"} onClick={() => (run ? halt() : void start("whole"))}>{run === "whole" ? "Stop" : "Hear the finished song"}</Btn> : null}
        </>
      ) : clip ? (
        <>
          <p className="rounded-2xl bg-panel px-3 py-2 text-sm leading-tight"><b>{clip.likes.toLocaleString("en")} likes</b> on {APP}{clip.hot ? ", and it is trending!" : "."} {clip.notes[0]?.[1]}</p>
          <div className="grid grid-cols-2 gap-1.5"><Btn onClick={() => { setClip(undefined); setFilmed(false); }}>Film another</Btn><Btn kind="main" onClick={() => go({ k: "clips", id })}>See it on {APP}</Btn></div>
        </>
      ) : (
        <>
          <Pick label="Words under the video" value={caption(g, { kind: FILM, line: words, song: g.era.song.title }, "")} onStep={(d) => setWords(step(words, d, KINDS[FILM]!.lines.length))} />
          <div className="grid grid-cols-2 gap-1.5">
            <Btn kind={filmed ? "soft" : "main"} onClick={() => (run ? halt() : void start("film"))}>{run ? "Stop" : filmed ? "Film it again" : "Film them practising"}</Btn>
            <Btn kind={filmed && left ? "main" : "soft"} off={!filmed || !left || !!run} onClick={() => setClip(act((d) => post(d, d.groups.find((q) => q.id === id)!, FILM, g.leader, words)))}>{left ? "Post for the fans" : "Next video next week"}</Btn>
          </div>
        </>
      )}
    </Screen>
  );
}
