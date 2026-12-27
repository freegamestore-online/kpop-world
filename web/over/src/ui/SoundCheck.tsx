import { useSound } from "@freegamestore/games";
import { useEffect, useRef, useState } from "react";
import { solo } from "../audio/sing.ts";
import { hush, speak } from "../audio/speech.ts";
import { level, mute, stop, wake } from "../audio/synth.ts";
import { trouble } from "../audio/tape.ts";
import { YES } from "../game/speech.ts";
import { Btn } from "./kit.tsx";

const rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** One person talks, then sings without a band, and the game listens to itself: is there really sound? */
export function SoundCheck() {
  const { muted, toggle } = useSound();
  const [say, setSay] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const off = useRef(false);
  useEffect(() => { off.current = false; return () => { off.current = true; hush(); stop(); }; }, []);
  const heard = async (ms: number) => {
    const end = performance.now() + ms;
    let hits = 0;
    while (performance.now() < end && !off.current) {
      if (level() > 0.008 && ++hits > 5) return true;
      await rest(60);
    }
    return false;
  };
  const go = async () => {
    setBusy(true);
    trouble.last = "";
    if (muted) toggle();
    mute(false);
    stop();
    const c = wake();
    const out = ["Listening to talking"];
    setSay([...out]);
    level();
    const who = { n: "Yuna", from: "Seoul, Korea", man: false, age: 14, v: 1 };
    void speak(c, who, [YES]);
    out[0] = (await heard(12000)) ? "Talking works." : c?.state === "running" ? "No talking came through." : "Your device hasn't let the game play sound yet. Tap the check once more.";
    if (off.current) return;
    setSay([...out, "Listening to singing"]);
    await rest(1200);
    hush();
    await rest(500);
    const s = solo(3, { boy: false, voice: 0, skill: 80, rough: 0, seed: 1, rate: 1, at: 1000, mid: 0, high: 0 }, false, true);
    const sung = await heard(22000);
    if (sung) await rest(3500);
    s.stop();
    if (off.current) return;
    out[1] = sung ? "Singing works." : `No singing came through. ${trouble.last || "The recording opened but stayed silent"}.`;
    setSay([...out]);
    setBusy(false);
  };
  return (
    <div className="space-y-2">
      <Btn on={busy} off={busy} onClick={() => void go()}>{busy ? "Checking the sound" : "Check the sound"}</Btn>
      {say.map((t) => <p key={t} className="text-sm font-semibold" aria-live="polite">{t}</p>)}
    </div>
  );
}
