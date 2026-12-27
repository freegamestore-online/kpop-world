// Brings in the game's source before each build. K-pop-World began at another address, and the files that have
// not changed since the move are read from there, at one fixed commit. Files named in OURS live in this
// repository and are left alone. To change one of the others, either add it here in full and put its path in
// the list, or add a patch to web/changes. Patches are applied in the order of their names.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const FROM = "https://codeload.github.com/freegamestore-online/budgie-kpop-studio/tar.gz/";
const COMMIT = "694d65c091969fcc4871f38386e09deeb53f137d";
/** Paths under web/ that this repository has its own version of. */
const OURS = new Set(["scripts/bring.mjs", "scripts/check-styling.mjs", "src/ui/Audition.tsx"]);

const web = fileURLToPath(new URL("..", import.meta.url));
const box = mkdtempSync(join(tmpdir(), "source-"));
try {
  let pack;
  for (let go = 1; !pack; go++) {
    try {
      const r = await fetch(FROM + COMMIT);
      if (!r.ok) throw new Error(`The source answered ${r.status}`);
      pack = Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (go > 3) throw e;
      await new Promise((done) => setTimeout(done, go * 2000));
    }
  }
  writeFileSync(join(box, "pack.tgz"), pack);
  execFileSync("tar", ["-xzf", "pack.tgz"], { cwd: box });
  const old = join(box, `budgie-kpop-studio-${COMMIT}`, "web");
  let n = 0;
  for (const part of ["src", "scripts", "public/refresh.js"]) {
    cpSync(join(old, part), join(web, part), {
      recursive: true,
      filter: (from) => {
        const path = relative(old, from).split(sep).join("/");
        if (OURS.has(path) && existsSync(join(web, path))) return false;
        if (/\.\w+$/.test(path)) n++;
        return true;
      },
    });
  }
  console.log(`Brought in ${n} files.`);
  for (const name of readdirSync(join(web, "changes")).filter((f) => f.endsWith(".patch")).sort()) {
    execFileSync("patch", ["-p1", "--forward", "--fuzz=0", "--no-backup-if-mismatch", "-r", "-", "-i", join("changes", name)], { cwd: web, stdio: "inherit" });
  }
  // Files that changed so much that a patch would be longer than the file: whole new versions, put in last.
  cpSync(join(web, "over"), web, { recursive: true });
  // Small exact replacements: "@ file", then blocks of "-" lines (found exactly once) and the "+" lines they become.
  for (const name of readdirSync(join(web, "changes")).filter((f) => f.endsWith(".edits")).sort()) {
    for (const part of readFileSync(join(web, "changes", name), "utf8").split("\n@ ").slice(1)) {
      const [file, ...blocks] = part.split(/\n\n(?=-)/);
      let text = readFileSync(join(web, file), "utf8");
      for (const block of blocks) {
        const lines = block.trimEnd().split("\n");
        const take = (sign) => lines.filter((l) => l[0] === sign).map((l) => l.slice(1)).join("\n");
        const at = text.indexOf(take("-"));
        if (at < 0 || text.indexOf(take("-"), at + 1) >= 0) throw new Error(`${name}, ${file}: not found exactly once: ${take("-")}`);
        text = text.slice(0, at) + take("+") + text.slice(at + take("-").length);
      }
      writeFileSync(join(web, file), text);
    }
  }
} finally {
  rmSync(box, { recursive: true, force: true });
}
