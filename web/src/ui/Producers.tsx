import { useEffect, useRef, useState } from "react";
import { type C2, dark, light } from "../art/kit.ts";
import type { Fit, Look } from "../art/look.ts";
import { lineup } from "../art/stage.ts";
import { lineAt, type Player, play, stop, voiced, wake } from "../audio/synth.ts";
import { CONCEPTS, GENRES } from "../game/data.ts";
import { chosen, crew, eraSongs, type Group, hunch, type Idol, meet, nextEra, PRODUCERS, producerOf, settle, songOf, take } from "../game/engine.ts";
import { TRACKS } from "../game/tracks.ts";
import { useQuiet } from "./Cast.tsx";
import { Art, Btn, room, Screen, Tabs, useGame } from "./kit.tsx";
import { useEra } from "./Make.tsx";

const look = (l: Partial<Look>): Look => ({ skin: 1, face: 1, eye: 1, iris: "#4a3328", brow: 1, lip: "#d98d8a", mark: 0, man: false, tall: 1.02, hair: 0, hairC: "#1f1a1d", tipC: "#1f1a1d", shadow: "", gem: 0, ...l });
const wear = (l: Look, f: Partial<Fit>): Fit => ({ hair: l.hair, hairC: l.hairC, tipC: l.tipC, lip: l.lip, shadow: "", gem: 0, top: 9, coat: 0, bottom: 7, shoes: 0, acc: 0, c1: "#8fb7d9", c2: "#3b4256", c3: "#f2efe8", pat: 0, plain: 2, ...f });
const LOOKS = [look({ hair: 2, eye: 2 }), look({ man: true, hair: 10, tall: 0.98 }), look({ hair: 1, eye: 3, face: 2, hairC: "#2a1e1b", tipC: "#2a1e1b" })];
const WEAR = [wear(LOOKS[0]!, { top: 5, c1: "#f0b8c4", c2: "#6b5f86", c3: "#5d6b8c", bottom: 0 }), wear(LOOKS[1]!, { top: 3, c1: "#4d5b6e", c2: "#272b35", c3: "#3a3f4b", bottom: 0, acc: 3 }), wear(LOOKS[2]!, { top: 9, c1: "#a9cdb6", c2: "#4a5368", acc: 4 })];
const TINT = [["#b88fb8", "#f6d5df"], ["#5b6d92", "#c9d3ea"], ["#5f9a94", "#d6ebdf"]] as const;

/** Speakers behind the producer and a mixing desk in front. The lights follow the beat. */
function gear(x: C2, w: number, h: number, c: string, beat: number) {
  const u = Math.min(w, h * 1.3);
  const top = h * 0.8;
  const hit = beat < 0 ? 0 : (1 - (beat % 1)) ** 2;
  x.fillStyle = dark(c, 0.42);
  x.beginPath();
  x.moveTo(w / 2 - u * 0.44, top);
  x.lineTo(w / 2 + u * 0.44, top);
  x.lineTo(w / 2 + u * 0.52, h);
  x.lineTo(w / 2 - u * 0.52, h);
  x.fill();
  x.fillStyle = light(c, 0.35);
  x.fillRect(w / 2 - u * 0.44, top - 4, u * 0.88, 5);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const px = w / 2 + (i - (n - 1) / 2) * u * 0.052;
    const on = beat < 0 ? 0.15 : 0.35 + 0.6 * Math.abs(Math.sin(beat * 2.1 + i * 1.7)) * (0.55 + hit * 0.45);
    for (let k = 0; k < 5; k++) {
      x.fillStyle = k / 5 < on ? ["#8fe3b0", "#8fe3b0", "#f6df8a", "#f6b98a", "#f58fa6"][k]! : "rgba(255,255,255,0.14)";
      x.fillRect(px - u * 0.014, top + h * 0.075 - k * h * 0.013, u * 0.028, h * 0.008);
    }
    x.fillStyle = "rgba(255,255,255,0.22)";
    x.fillRect(px - 1, top + h * 0.095, 2, h * 0.075);
    x.fillStyle = light(c, 0.7);
    x.beginPath();
    x.roundRect(px - u * 0.013, top + h * (0.1 + 0.05 * Math.abs(Math.sin(i * 2.4 + 1))), u * 0.026, h * 0.016, 3);
    x.fill();
  }
}
function speakers(x: C2, w: number, h: number, c: string, beat: number) {
  const u = Math.min(w * 0.24, h * 0.24);
  const hit = beat < 0 ? 0 : (1 - (beat % 1)) ** 3;
  for (const side of [-1, 1]) {
    const px = w / 2 + side * Math.min(w * 0.36, h * 0.52);
    x.fillStyle = dark(c, 0.5);
    x.beginPath();
    x.roundRect(px - u / 2, h * 0.36, u, u * 1.6, u * 0.08);
    x.fill();
    for (const [y, r] of [[0.42, 0.2], [1.05, 0.36]] as const) {
      for (const [k, col] of [[1, light(c, 0.25)], [0.82, dark(c, 0.3)], [0.32, light(c, 0.45)]] as const) {
        x.fillStyle = col;
        x.beginPath();
        x.arc(px, h * 0.36 + u * y, u * r * k * (1 + hit * 0.06), 0, 7);
        x.fill();
      }
    }
  }
}

/** The concept that suits a song best and is not the one the group has now. */
const suits = (genre: number, now: number) => {
  const all = CONCEPTS.map((_, i) => i).filter((i) => CONCEPTS[i]!.genres.includes(genre));
  return all.includes(now) ? now : (all[0] ?? now);
};
export const needsSong = (g: Group) => !!g.desk || !!g.era.ask || !!g.era.result;

/** Where producers play their songs, and you take one or ask for the next. */
export function Producers({ g, m, back }: { g: Group; m: Idol[]; back: () => void }) {
  const { s, act, go, muted } = useGame();
  const d = g.desk;
  const mine = (x: typeof s) => x.groups.find((q) => q.id === g.id)!;
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState<number[]>([]);
  const [words, setWords] = useState("");
  const player = useRef<Player>(null);
  const ask = useRef(0);
  useQuiet();
  const k = d?.list[at % d.list.length] ?? 0;
  const genre = TRACKS[k]!.g;
  const p = producerOf(genre);
  const who = PRODUCERS.indexOf(p);
  const halt = () => { ask.current++; stop(); player.current = null; setOn(false); setWords(""); };
  const listen = async () => {
    if (on) return halt();
    wake();
    setOn(true);
    setWords("");
    const turn = ++ask.current;
    const song = songOf(k, m);
    // Wait for the voices, but never for long
    await Promise.race([voiced(song, !!song.low), new Promise((r) => setTimeout(r, 9000))]);
    if (turn !== ask.current) return;
    player.current = play(song, { muted, what: "demo" });
    setHeard((h) => [...h, k]);
  };
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => {
      const q = player.current;
      if (!q) return;
      const b = q.beat();
      if (b >= q.length) return halt();
      const line = b < 0 ? -1 : lineAt(q.at(b), b);
      setWords(line < 0 ? "" : TRACKS[k]!.l[line]![0]);
    }, 100);
    return () => window.clearInterval(t);
  }, [on, k]);
  if (!d) {
    const start = (size: 1 | 4) => act((x) => { meet(x, mine(x), size); });
    return (
      <Screen title="The producers" sub={`New music for ${g.name}`} onBack={back} art={<Art live label="Three producers in the studio" draw={(x, w, h, dpr, t) => { room(x, w, h, "#8e84b8", "#eadff2"); lineup(x, LOOKS.map((l, i) => ({ id: 900001 + i, look: l, fit: WEAR[i]! })), w, h, dpr, t, 0, "smile", 0.96); }} />}>
        <p className="px-1 text-sm">{PRODUCERS.map((q) => `${q.n} makes ${q.d}`).join(". ")}. They play you their songs, and you choose.</p>
        <Btn kind="main" onClick={() => start(1)}>One new song</Btn>
        <Btn onClick={() => start(4)}>An album with 4 songs</Btn>
      </Screen>
    );
  }
  const album = d.size === 4;
  const took = d.took.includes(k);
  const next = (to: number) => { halt(); setAt(to); };
  const sign = () => {
    halt();
    act((x) => {
      const q = mine(x);
      const kind = suits(TRACKS[q.desk!.took[0]!]!.g, q.era.concept);
      if (q.era.result) {
        const desk = q.desk;
        nextEra(x, q, kind);
        q.desk = desk;
      }
      settle(x, q, crew(x, q.members));
    });
    go({ k: "era", id: g.id });
  };
  const pick = () => {
    act((x) => take(mine(x), k));
    if (!album) sign();
    else if (!took && d.took.length < 3) next(at + 1);
  };
  const seen = heard.includes(k) && !(on && !player.current);
  return (
    <Screen
      title={TRACKS[k]!.t}
      sub={`${GENRES[genre]!.n} by ${p.n}, song ${(at % d.list.length) + 1} of ${d.list.length}`}
      onBack={back}
      art={
        <>
          <Art live label={`${p.n} at the mixing desk`} draw={(x, w, h, dpr, t) => {
            const b = on && player.current ? player.current.beat() : -1;
            const [c, c2] = TINT[who]!;
            room(x, w, h, c, c2);
            speakers(x, w, h, c, b);
            lineup(x, [{ id: 900001 + who, look: LOOKS[who]!, fit: WEAR[who]! }], w, h, dpr, t, 0, on ? "smile" : "talk", 0.96);
            gear(x, w, h, c, b);
          }} />
          {on ? <p className="pointer-events-none absolute inset-x-4 top-4 text-center text-xl leading-tight font-bold text-white [text-shadow:0_1px_6px_#000]" aria-live="polite">{words || (player.current ? "" : "Getting the voices ready")}</p> : null}
        </>
      }
    >
      <Tabs list={["One song", "Album, 4 songs"]} value={Number(album)} onPick={(i) => act((x) => { meet(x, mine(x), i ? 4 : 1); })} />
      <p className="min-h-11 rounded-2xl bg-panel px-3 py-2 text-sm leading-tight">{seen ? hunch(s, k) : p.hi[k % p.hi.length]}{seen && CONCEPTS[g.era.concept]!.genres.includes(genre) && !g.era.result ? ` It suits ${CONCEPTS[g.era.concept]!.n}.` : ""}</p>
      {album ? (
        <div className="grid grid-cols-4 gap-1">
          {[0, 1, 2, 3].map((i) => {
            const t = d.took[i];
            return t === undefined ? <span key={i} className="grid min-h-11 place-items-center rounded-2xl border-2 border-dashed border-line text-xs text-muted">Song {i + 1}</span> : (
              <Btn key={i} label={`${TRACKS[t]!.t}${i ? ". Make it the lead song" : ", the lead song"}`} on={!i} className="flex-col gap-0! px-1! text-[11px]!" onClick={() => act((x) => { const q = mine(x).desk!; q.took = [t, ...q.took.filter((v) => v !== t)]; })}>
                {i ? null : <span className="font-normal">Lead song</span>}<span className="line-clamp-2">{TRACKS[t]!.t}</span>
              </Btn>
            );
          })}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-1.5">
        <Btn kind={heard.includes(k) ? "soft" : "main"} onClick={() => void listen()}>{on ? "Stop" : heard.includes(k) ? "Listen again" : "Listen"}</Btn>
        <Btn onClick={() => next(at + 1)}>{took ? "Next song" : "Not this one, next"}</Btn>
      </div>
      {album && chosen(g) ? <div className="grid grid-cols-2 gap-1.5"><Btn off={!took} onClick={() => act((x) => take(mine(x), k))}>Put this back</Btn><Btn kind="main" onClick={sign}>Use these 4 songs</Btn></div>
        : <Btn kind={heard.includes(k) ? "main" : "soft"} onClick={pick}>{album ? (took ? "Put it back" : "Add to the album") : g.past.length || g.era.result ? "Pick this song" : `${g.name} will debut with this`}</Btn>}
      {g.era.ask || g.era.result ? null : <Btn kind="line" onClick={() => { halt(); act((x) => { mine(x).desk = undefined; }); }}>Keep {eraSongs(g.era)[0]!.title}</Btn>}
    </Screen>
  );
}

/** The song of this era: its words, and who sings what. */
export function SongRoom({ id }: { id: number }) {
  const { g, set, m, back, muted, act } = useEra(id);
  const [tab, setTab] = useState(0);
  const [which, setWhich] = useState(0);
  const [on, setOn] = useState(false);
  const [line, setLine] = useState(-1);
  const player = useRef<Player>(null);
  const halt = () => { stop(); player.current = null; setOn(false); setLine(-1); };
  useQuiet();
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => { const q = player.current; if (q) { const b = q.beat(); if (b >= q.length) return halt(); setLine(b < 0 ? -1 : lineAt(q.at(b), b)); } }, 120);
    return () => window.clearInterval(t);
  }, [on]);
  if (!g) return null;
  if (needsSong(g)) return <Producers g={g} m={m} back={back} />;
  const all = eraSongs(g.era);
  const song = all[which % all.length]!;
  const track = song.track === undefined ? undefined : TRACKS[song.track];
  const roles = ["Verse", "Chorus", "Rap"];
  return (
    <Screen
      title={song.title}
      sub={`${GENRES[song.genre]!.n}${track ? ` by ${producerOf(song.genre).n}` : ""}${all.length > 1 ? `, ${which % all.length ? `song ${(which % all.length) + 1}` : "lead song"} of the album` : ""}`}
      onBack={back}
      right={<Btn kind="main" onClick={() => { if (on) return halt(); wake(); player.current = play(song, { muted, what: track ? "full" : true, low: m.filter((i) => i.man).length * 2 > m.length }); setOn(true); }}>{on ? "Stop" : "Play"}</Btn>}
      art={<Art live label={`${g.name} recording`} draw={(x, w, h, dpr, t) => { room(x, w, h, dark(g.c1, 0.35), light(g.c2, 0.4)); lineup(x, m.map((i) => ({ id: i.id, look: i.look, fit: i.fit })), w, h, dpr, t, 0, on && line >= 0 && ((player.current?.beat() ?? 0) % 1) < 0.6 ? "sing" : "smile", 0.96); }} />}
    >
      {all.length > 1 ? <div className="grid grid-cols-4 gap-1">{all.map((x, i) => <Btn key={x.title} on={i === which} className="px-1! text-[11px]!" onClick={() => { halt(); setWhich(i); }}><span className="line-clamp-2">{x.title}</span></Btn>)}</div> : null}
      <Tabs list={["Words", "Who sings what"]} value={tab} onPick={setTab} />
      {tab ? [0, 2].map((k) => (
        <div key={k}>
          <p className="text-xs font-bold">{roles[k]} {k ? "goes to" : "is sung by"}</p>
          <div className="grid grid-cols-6 gap-1">
            {m.map((i) => {
              const has = song.parts[k as 0].includes(i.id);
              return (
                <Btn key={i.id} on={has} className="px-0.5! text-[11px]! leading-none" onClick={() => set((e) => { const p = eraSongs(e)[which % all.length]!.parts; p[k as 0] = has ? p[k as 0].filter((x) => x !== i.id) : [...p[k as 0], i.id]; })}>
                  <span className="w-full truncate">{i.n}<br />{Math.round(i.s[k as 0])}</span>
                </Btn>
              );
            })}
          </div>
        </div>
      )) : (
        <ol className="rounded-2xl bg-panel px-3 py-2 text-[13px] leading-[1.35]">
          {(track ? track.l.map((l) => l[0]) : song.words).map((l, i) => <li key={i} className={`${track && (i === 6 || i === 10) ? "mt-1.5" : ""} ${i === line ? "font-bold" : on && track ? "text-muted" : ""}`}>{l}</li>)}
        </ol>
      )}
      <Btn kind="line" onClick={() => { halt(); act((x) => { meet(x, x.groups.find((q) => q.id === id)!, all.length > 1 ? 4 : 1); }); }}>{track ? "Ask the producers for another" : "Ask the producers for a song"}</Btn>
    </Screen>
  );
}
