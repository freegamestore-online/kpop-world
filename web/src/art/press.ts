// Where groups talk: a press day in front of their own wall, and the table of an interview show.
import { castReady, people, waiting } from "./cast.ts";
import { logo } from "./goods.ts";
import { type C2, light, lin, mix, puff } from "./kit.ts";
import type { Figure } from "./people.ts";
import type { Pose } from "./look.ts";
import { blend, hello, idle } from "./pose.ts";
import { boards, plant, still } from "./room.ts";
import { type Dancer, METRE } from "./stage.ts";
import type { Group } from "../game/core.ts";
import { CORNER } from "../game/press.ts";

/** `who` is speaking (0 is a reporter), `at` is when they began, `wave` says hello. */
export type Chat = { /** At the table of an interview show. */ show: boolean; cast: Dancer[]; who: number; at: number; wave?: boolean; g: Pick<Group, "logo" | "name" | "c1" | "c2"> };

function wall(x: C2, w: number, h: number, o: Chat) {
  const { g } = o;
  still(x, `press ${g.name} ${g.c1} ${g.c2} ${JSON.stringify(g.logo)}`, w, h, (y) => {
    const floor = h * 0.8;
    y.fillStyle = lin(y, 0, 0, 0, floor, [[0, light(g.c1, 0.72)], [1, light(g.c2, 0.8)]]);
    y.fillRect(0, 0, w, floor);
    const cell = Math.min(w / 3, h * 0.3);
    const n = Math.ceil(w / cell / 2) + 1;
    for (let r = 0; r < 4; r++) for (let c = -n; c <= n; c++) {
      const [px, py] = [w / 2 + (c + (r % 2 ? 0.5 : 0)) * cell, h * 0.11 + r * cell * 0.62];
      if (py > floor - h * 0.06) continue;
      logo(y, g.logo, g.name, px, py, cell * 0.72, cell * 0.44);
    }
    // The seams between the panels
    y.fillStyle = "rgba(255,255,255,0.55)";
    for (let c = -n; c <= n; c += 2) y.fillRect(w / 2 + (c + 0.5) * cell - 1, 0, 2, floor);
    y.fillStyle = lin(y, 0, floor, 0, h, [[0, mix(g.c1, "#4b3f6b", 0.55)], [1, mix(g.c1, "#2f2748", 0.7)]]);
    y.fillRect(0, floor, w, h - floor);
    y.fillStyle = "rgba(255,255,255,0.75)";
    y.fillRect(0, floor - 2, w, 3);
  });
}
function corner(x: C2, w: number, h: number, seats: number, s: number) {
  still(x, `corner ${seats} ${Math.round(s * 100)}`, w, h, (y) => {
    const floor = h * 0.74;
    y.fillStyle = lin(y, 0, 0, 0, floor, [[0, "#ffd9e6"], [1, "#fff2e6"]]);
    y.fillRect(0, 0, w, floor);
    // A round window with evening light, bunting and a lamp
    const r = Math.min(w, h) * 0.24;
    y.fillStyle = "#ffffff";
    y.beginPath(); y.arc(w / 2, h * 0.25, r + 8, 0, 7); y.fill();
    y.fillStyle = lin(y, 0, h * 0.25 - r, 0, h * 0.25 + r, [[0, "#a9b8ff"], [0.7, "#ffc9de"], [1, "#ffe3bd"]]);
    y.beginPath(); y.arc(w / 2, h * 0.25, r, 0, 7); y.fill();
    y.fillStyle = "#ffffff";
    y.fillRect(w / 2 - 2, h * 0.25 - r, 4, r * 2);
    y.fillRect(w / 2 - r, h * 0.25 - 2, r * 2, 4);
    const flags = Math.max(7, Math.round(w / 60));
    for (let i = 0; i < flags; i++) {
      const u = (i + 0.5) / flags;
      const [px, py] = [u * w, h * 0.02 + Math.sin(u * Math.PI) * h * 0.05];
      y.fillStyle = ["#ff9fc2", "#a9d8ff", "#ffe08a", "#b9e8c4", "#d3bcff"][i % 5]!;
      y.beginPath(); y.moveTo(px - w / flags * 0.36, py); y.lineTo(px + w / flags * 0.36, py); y.lineTo(px, py + h * 0.045); y.fill();
    }
    boards(y, w, h, floor, "#e0b088", "#fff0dc");
    const half = Math.min(w * 0.49, (seats * 150 + 60) * s);
    if (w / 2 - half > h * 0.09) plant(y, w / 2 - half - h * 0.05, h * 0.88, h * 0.09);
  });
}
/** The long table that everyone sits behind, with cups and a little sign. */
function table(x: C2, w: number, h: number, half: number, top: number, s: number, g: Chat["g"]) {
  const l = w / 2 - half;
  puff(x, w / 2, h, half, 30 * s, "#5a3c78", 0.35);
  x.fillStyle = lin(x, 0, top, 0, h, [[0, light(g.c1, 0.35)], [1, mix(g.c1, "#6b4fa0", 0.35)]]);
  x.beginPath(); x.roundRect(l + 14 * s, top + 10 * s, half * 2 - 28 * s, h * 1.1 - top, 26 * s); x.fill();
  x.fillStyle = "rgba(255,255,255,0.28)";
  for (let i = 1; i < 9; i++) x.fillRect(l + (i / 9) * half * 2 - 2 * s, top + 40 * s, 4 * s, h - top);
  x.fillStyle = lin(x, 0, top - 12 * s, 0, top + 24 * s, [[0, "#fffdf9"], [1, "#efdcf5"]]);
  x.beginPath(); x.roundRect(l, top - 12 * s, half * 2, 36 * s, 18 * s); x.fill();
  for (const k of [-0.72, -0.24, 0.24, 0.72]) {
    const cx = w / 2 + k * half;
    x.fillStyle = k * k > 0.1 ? "#ff9fc2" : "#8fc7ff";
    x.beginPath(); x.roundRect(cx - 15 * s, top - 42 * s, 30 * s, 34 * s, [3 * s, 3 * s, 10 * s, 10 * s]); x.fill();
    x.fillStyle = "rgba(255,255,255,0.6)";
    x.fillRect(cx - 10 * s, top - 38 * s, 5 * s, 22 * s);
  }
  x.fillStyle = "#ffffff";
  x.beginPath(); x.roundRect(w / 2 - 170 * s, top + 62 * s, 340 * s, 74 * s, 37 * s); x.fill();
  x.fillStyle = mix(g.c1, "#4a2f7a", 0.65);
  x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `800 ${30 * s}px Fredoka, "Baloo 2", system-ui, sans-serif`;
  x.fillText(CORNER, w / 2, top + 100 * s, 310 * s);
}
/** Hands that help the words along, open and close to the body. */
const telling = (t: number, id: number): Pose => {
  const a = Math.sin(t * 1.9 + id), b = Math.sin(t * 2.7 + id * 1.3);
  return { ...idle(t, 2), ra: 19, rf: -78 - a * 14, la: 17, lf: id % 2 ? -70 - b * 16 : -20, front: 1, nod: Math.sin(t * 2.3) * 4, look: Math.sin(t * 0.9 + id) * 6, tip: a * 2 };
};
const ease = (u: number) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
let lens = { z: 1, x: 0, y: 0, t: 0 };

/** One moment of a press conference or an interview. The picture moves in on whoever speaks. */
export function talking(x: C2, w: number, h: number, dpr: number, t: number, o: Chat) {
  const n = o.cast.length;
  const seats = o.show ? Math.min(n, w > h ? 6 : 5) : 0;
  const back = n - (o.show ? seats : Math.min(n, w > h * 1.1 ? 7 : 5));
  const near = n - back;
  const wide = Math.max(near, back) * 150 + 120;
  const s = Math.min(w / wide, (h * (o.show ? 1.02 : back ? 0.78 : 0.84)) / 735);
  // Everyone sits behind the table, so it hides them from the waist down
  const base = o.show ? h * 0.8 + 330 * s : h * 0.95;
  const spots = o.cast.map((d, i) => {
    const far = i >= near;
    const k = far ? i - near : i;
    const m = far ? back : near;
    // The first ones stand in the middle
    const slot = m % 2 ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) : (k % 2 ? 1 : -1) * (Math.floor(k / 2) + 0.5);
    return { d, i, far, x: w / 2 + slot * 150 * s, y: base - (far ? (o.show ? 150 : 120) * s : 0), s: METRE * s * (far ? 0.97 : 1) };
  });
  const him = spots.find((p) => p.d.id === o.who);
  // The camera: a wide picture for questions, closer for an answer
  const to = him ? { z: Math.max(1.05, Math.min(1.9, h / ((back ? 660 : 470) * s))), x: him.x, y: him.y - 560 * s } : { z: 1, x: w / 2, y: h / 2 };
  const dt = Math.min(0.1, Math.max(0, t - lens.t));
  const q = lens.t && dt < 0.1 ? 1 - Math.exp(-dt * 4.2) : 1;
  lens = { z: lens.z + (to.z - lens.z) * q, x: lens.x + (to.x - lens.x) * q, y: lens.y + (to.y - lens.y) * q, t };
  const z = lens.z;
  const ox = Math.max(w - w * z, Math.min(0, w / 2 - lens.x * z));
  const oy = Math.max(h - h * z, Math.min(0, h * 0.42 - lens.y * z));
  x.save();
  x.translate(ox, oy);
  x.scale(z, z);
  if (o.show) corner(x, w, h, seats, s);
  else wall(x, w, h, o);
  for (const p of spots) if (!o.show) puff(x, p.x, p.y, 84 * s, 17 * s, "#2f1f55", 0.4);
  x.restore();
  const since = t - o.at;
  const list: Figure[] = [...spots].sort((a, b) => Number(b.far) - Number(a.far)).map((p) => {
    const says = p === him;
    const rest = idle(t, p.i);
    const up = ease(since / 0.5);
    let pose: Pose = rest;
    if (says && o.wave) pose = blend(rest, hello(t, p.i), up);
    else if (says) pose = blend(rest, telling(t, p.d.id), up);
    else if (him) pose = { ...rest, look: rest.look * 0.3 + Math.max(-26, Math.min(26, (him.x - p.x) / s / 9)) * up, nod: rest.nod + Math.max(0, Math.sin(t * 1.1 + p.i * 2)) * 5 };
    return { d: p.d, x: ox + p.x * z, y: oy + p.y * z, s: p.s * z, pose, mood: (t + p.i * 1.37) % 3.7 < 0.1 ? "blink" : says ? (Math.sin(t * 13) + Math.sin(t * 7.3) > -0.3 ? "talk" : "calm") : p.i % 3 === 1 ? "calm" : "smile" };
  });
  if (castReady()) people(x, w, h, dpr, list, t);
  else waiting(x, w, h);
  if (o.show && castReady()) {
    x.save();
    x.translate(ox, oy);
    x.scale(z, z);
    table(x, w, h, Math.min(w * 0.49, (seats * 150 + 60) * s), h * 0.8, s, o.g);
    x.restore();
  }
  // Soft camera lights from the reporters, never a bright flash
  if (!o.show) for (let k = 0; k < 3; k++) {
    const u = (t * 0.31 + k * 0.37) % 1;
    if (u < 0.16) puff(x, w * (0.12 + ((k * 0.41 + Math.floor(t * 0.31 + k * 0.37) * 0.23) % 0.8)), h * 0.97, h * 0.07, h * 0.07, "#ffffff", Math.sin((u / 0.16) * Math.PI) * 0.5);
  }
}
