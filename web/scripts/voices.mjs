// Makes the sung lines of the producers' songs while the game is being built, one sound file for each song and voice.
// What the live game already has is taken from there, so only new or changed songs are sung again.
// It never stops a build: a song without a file plays its tune on a soft lead instead.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const MODEL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2";
const LIVE = process.env.VOICE_LIVE ?? "https://kpop-world.freegamestore.online/voice/";
const MINUTES = Number(process.env.VOICE_MINUTES ?? 32);
const VERSION = "1";
const BPM = [124, 142, 112, 126, 94, 80];
// Three girls' voices, then three boys' voices. Each is a blend, so it is nobody's own voice.
const VOICES = [
  { mix: [[3, 0.5], [38, 0.5]], young: 117, low: 0 },
  { mix: [[2, 0.5], [37, 0.5]], young: 117, low: 0 },
  { mix: [[40, 0.5], [3, 0.5]], young: 117, low: 0 },
  { mix: [[49, 0.5], [14, 0.5]], young: 110, low: -7 },
  { mix: [[16, 0.5], [14, 0.5]], young: 110, low: -7 },
  { mix: [[11, 0.4], [14, 0.6]], young: 110, low: -7 },
];
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const out = here("../public/voice");
const ok = (f) => existsSync(f) && statSync(f).size > 8000;

async function main() {
  const text = readFileSync(here("../src/game/tracks.ts"), "utf8");
  const tracks = JSON.parse(text.slice(text.indexOf("= [") + 2, text.indexOf("\n]") + 2));
  mkdirSync(out, { recursive: true });
  const want = tracks.flatMap((t, k) => VOICES.map((v, i) => {
    const job = { key: t.k + v.low, bpm: BPM[t.g], lines: t.l, mix: v.mix, young: v.young };
    return { ...job, name: `${k}-${i}-${createHash("sha256").update(VERSION + JSON.stringify(job)).digest("hex").slice(0, 10)}.mp3` };
  }));
  const only = process.env.VOICE_ONLY?.split(",");
  const jobs = only ? want.filter((j) => only.includes(j.name.split("-").slice(0, 2).join("-"))) : want;
  // [file name, where its sound first gets loud]
  const first = new Map();
  const keep = () => writeFileSync(`${out}/index.json`, JSON.stringify(Object.fromEntries(want.filter((j) => first.has(j.name)).map((j) => [j.name.split("-").slice(0, 2).join("-"), [j.name, first.get(j.name)]]))));
  if (existsSync(`${out}/index.json`)) for (const [n, a] of Object.values(JSON.parse(readFileSync(`${out}/index.json`, "utf8")))) if (ok(`${out}/${n}`)) first.set(n, a);
  if (LIVE) try {
    const r = await fetch(`${LIVE}index.json`, { signal: AbortSignal.timeout(20000) });
    const have = r.ok ? new Map(Object.values(await r.json())) : new Map();
    const get = jobs.filter((j) => have.has(j.name) && !first.has(j.name));
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let j = get.pop(); j; j = get.pop()) try {
        const f = await fetch(LIVE + j.name, { signal: AbortSignal.timeout(60000) });
        const b = Buffer.from(await f.arrayBuffer());
        if (!f.ok || b.length < 8000 || b.subarray(0, 60).toString("latin1").includes("<")) continue;
        writeFileSync(`${out}/${j.name}`, b);
        first.set(j.name, have.get(j.name));
      } catch { /* It is sung again below. */ }
    }));
  } catch { /* Nothing is live yet. */ }
  keep();
  const left = jobs.filter((j) => !first.has(j.name));
  console.log(`Voices: ${first.size} ready, ${left.length} to sing.`);
  if (!left.length) return;

  const work = process.env.VOICE_WORK ?? `${tmpdir()}/voices`;
  const home = `${work}/kokoro-multi-lang-v1_0`;
  const until = Date.now() / 1000 + MINUTES * 60;
  mkdirSync(work, { recursive: true });
  const run = (cmd, args) => execFileSync(cmd, args, { stdio: ["ignore", "ignore", "inherit"] });
  let python = process.env.VOICE_PYTHON;
  if (!python) {
    run("python3", ["-m", "venv", `${work}/py`]);
    python = `${work}/py/bin/python`;
    run(python, ["-m", "pip", "install", "-q", "numpy", "scipy", "onnx", "onnxruntime", "soundfile"]);
  }
  if (!existsSync(`${home}/model.onnx`)) {
    run("curl", ["-fsSL", "--retry", "3", "-o", `${work}/model.tar.bz2`, MODEL]);
    run("tar", ["xjf", `${work}/model.tar.bz2`, "-C", work]);
    rmSync(`${work}/model.tar.bz2`);
  }
  // Whole songs first, so that a build that runs out of time still leaves complete ones
  writeFileSync(`${work}/jobs.json`, JSON.stringify(left));
  const args = (k, n) => ["-I", here("voices.py"), home, `${work}/jobs.json`, out, String(k), String(n), String(until)];
  if (!existsSync(`${home}/sing.onnx`)) run(python, args(0, 0));
  const n = Math.min(4, availableParallelism());
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done) => {
    const p = spawn(python, args(k, n), { stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, OMP_NUM_THREADS: "1" } });
    let rest = "";
    p.stdout.on("data", (d) => {
      const rows = (rest + d).split("\n");
      rest = rows.pop();
      for (const r of rows) { const [name, at] = JSON.parse(r); first.set(name, at); }
      keep();
    });
    p.on("close", done);
    p.on("error", done);
  })));
  console.log(`Voices: ${first.size} of ${want.length} ready.`);
}
await main().catch((e) => console.log(`Voices: left as they are. ${e.message}`));
