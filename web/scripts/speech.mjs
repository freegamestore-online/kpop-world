// Records what trainees say while the game is being built: 14 voices, one sound file for each of them and each subject.
// What the live game already has is taken from there. It never stops a build: a line without a recording is only shown as text.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const MODEL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2";
const LIVE = process.env.VOICE_LIVE ?? "https://kpop-world.freegamestore.online/voice/";
const MINUTES = Number(process.env.SPEECH_MINUTES ?? 130);
const VERSION = "1";
const SOME = 14;
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const out = here("../public/voice");
const ok = (f) => existsSync(f) && statSync(f).size > 2000;

async function main() {
  const say = "const { spoken, tag } = await import(process.argv[1]); const s = spoken(); process.stdout.write(JSON.stringify({ books: s.books.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map((t) => [tag(t), t])]))), names: s.names.map((n) => [n.v, tag(n.t), n.t, n.n, n.h, n.from]) }))";
  const { books, names } = JSON.parse(execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "--input-type=module", "-e", say, here("../src/game/speech.ts")], { maxBuffer: 1 << 26 }));
  const VOICES = JSON.parse(readFileSync(here("speakers.json"), "utf8"));
  mkdirSync(out, { recursive: true });
  // The start of every audition first, for all voices, so a build that runs out of time leaves the least important lines for the next one
  const order = ["name", "age", "intro", ...[...new Set(books.flatMap((b) => Object.keys(b)))].filter((k) => k !== "age" && k !== "intro" && k !== "room"), "room"];
  const want = order.flatMap((k) => VOICES.flatMap((voice, v) => {
    const all = k === "name" ? names.filter((n) => n[0] === v).map(([, ...l]) => l) : (books[v][k] ?? []);
    return Array.from({ length: Math.ceil(all.length / SOME) }, (_, n) => {
      const lines = all.slice(n * SOME, (n + 1) * SOME);
      const hash = createHash("sha256").update(VERSION + JSON.stringify([voice, lines])).digest("hex").slice(0, 10);
      return { v, voice, lines, name: `s${v}-${k}${n || ""}-${hash}.mp3` };
    });
  }));
  const only = process.env.SPEECH_ONLY && new RegExp(process.env.SPEECH_ONLY);
  const jobs = only ? want.filter((j) => only.test(j.name)) : want;
  // file name -> [where its sound first gets loud, { line: [start, length] }]
  const made = new Map();
  const book = (v) => `speech-${v}.json`;
  const keep = () => VOICES.forEach((_, v) => writeFileSync(`${out}/${book(v)}`, JSON.stringify(Object.fromEntries(want.filter((j) => j.v === v && made.has(j.name)).map((j) => [j.name, made.get(j.name)])))));
  for (const [v] of VOICES.entries()) if (existsSync(`${out}/${book(v)}`)) for (const [n, m] of Object.entries(JSON.parse(readFileSync(`${out}/${book(v)}`, "utf8")))) if (ok(`${out}/${n}`)) made.set(n, m);
  if (LIVE) try {
    const have = new Map((await Promise.all(VOICES.map(async (_, v) => {
      const r = await fetch(LIVE + book(v), { signal: AbortSignal.timeout(20000) });
      return r.ok ? Object.entries(await r.json()) : [];
    }))).flat());
    const get = jobs.filter((j) => have.has(j.name) && !made.has(j.name));
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let j = get.pop(); j; j = get.pop()) try {
        const f = await fetch(LIVE + j.name, { signal: AbortSignal.timeout(60000) });
        const b = Buffer.from(await f.arrayBuffer());
        if (!f.ok || b.length < 2000 || b.subarray(0, 60).toString("latin1").includes("<")) continue;
        writeFileSync(`${out}/${j.name}`, b);
        made.set(j.name, have.get(j.name));
      } catch { /* It is said again below. */ }
    }));
  } catch { /* Nothing is live yet. */ }
  keep();
  const left = jobs.filter((j) => !made.has(j.name));
  console.log(`Speech: ${made.size} of ${want.length} ready, ${left.length} to record.`);
  if (!left.length || !MINUTES) return;

  const work = process.env.VOICE_WORK ?? `${tmpdir()}/voices`;
  const home = `${work}/kokoro-multi-lang-v1_0`;
  const until = Date.now() / 1000 + MINUTES * 60;
  mkdirSync(work, { recursive: true });
  const run = (cmd, args) => execFileSync(cmd, args, { stdio: ["ignore", "ignore", "inherit"] });
  let python = process.env.VOICE_PYTHON ?? (existsSync(`${work}/py/bin/python`) ? `${work}/py/bin/python` : "");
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
  if (!existsSync(`${home}/sing.onnx`)) run(python, ["-I", here("voices.py"), home, "-", out, "0", "0", "0"]);
  writeFileSync(`${work}/speech.json`, JSON.stringify(left));
  const n = Math.min(4, availableParallelism());
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done) => {
    const p = spawn(python, ["-I", here("speech.py"), home, `${work}/speech.json`, out, String(k), String(n), String(until)], { stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, OMP_NUM_THREADS: "1" } });
    let rest = "";
    p.stdout.on("data", (d) => {
      const rows = (rest + d).split("\n");
      rest = rows.pop();
      for (const r of rows) { const [name, ...m] = JSON.parse(r); made.set(name, m); }
      keep();
    });
    p.on("close", done);
    p.on("error", done);
  })));
  console.log(`Speech: ${made.size} of ${want.length} ready.`);
}
await main().catch((e) => console.log(`Speech: left as it is. ${e.message}`));
