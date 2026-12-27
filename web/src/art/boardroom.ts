// The board room: everyone at the long table, and whoever has an idea stands beside the screen on the wall.
import { castReady, people, waiting } from "./cast.ts";
import { type C2, dark, light, lin, mix, puff } from "./kit.ts";
import type { Figure, Person } from "./people.ts";
import { blend, hello, idle } from "./pose.ts";
import { telling } from "./press.ts";
import { boards, city, plant, still } from "./room.ts";
import { type Dancer, METRE } from "./stage.ts";

/** What is on the wall: a picture for the kind of idea, the people it is for, and a heading. */
export type Slide = { icon: number; title: string; cast: Dancer[]; c1: string; c2: string };
export type Boardroom = { staff: Person[]; /** Who stands up. */ by?: number; /** When they began to speak, and whether they still do. */ at: number; talks?: boolean; wave?: boolean; slide?: Slide; c1: string; c2: string };
const TALL = 735;
const WALL = "#f3e6f4";

function back(x: C2, w: number, h: number, floor: number, c1: string, c2: string, window: boolean) {
  x.fillStyle = lin(x, 0, 0, 0, floor, [[0, mix(WALL, c1, 0.18)], [1, mix("#fff8f2", c2, 0.16)]]);
  x.fillRect(0, 0, w, floor);
  // Wooden panels along the lower wall
  const pt = floor - h * 0.17;
  x.fillStyle = mix("#d9b493", c1, 0.16); x.fillRect(0, pt, w, floor - pt);
  x.fillStyle = "rgba(90,50,60,0.14)";
  for (let k = 0; k * h * 0.16 < w; k++) x.fillRect(k * h * 0.16, pt, 2, floor - pt);
  x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(0, pt - 3, w, 4);
  if (window) for (const k of [0.04, 0.35, 0.66]) {
    const [l, t, ww, wh] = [w * k, h * 0.07, w * 0.29, h * 0.46];
    city(x, l, t, ww, wh, false, Math.round(k * 100));
    x.strokeStyle = "#ffffff"; x.lineWidth = Math.max(4, h * 0.012);
    x.strokeRect(l, t, ww, wh);
    x.beginPath(); x.moveTo(l + ww / 2, t); x.lineTo(l + ww / 2, t + wh); x.stroke();
  }
  boards(x, w, h, floor, "#c9a088", "#fff0e2");
}
/** Small pictures for the kinds of ideas: a note, a microphone, a hanger, steps, a video, a tag, a bag, a letter and a poster. */
export function icon(x: C2, k: number, cx: number, cy: number, r: number) {
  x.save();
  x.translate(cx, cy); x.scale(r, r);
  x.lineWidth = 0.17; x.lineCap = "round"; x.lineJoin = "round";
  const line = (...p: number[]) => { x.beginPath(); x.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i]!, p[i + 1]!); x.stroke(); };
  const dot = (a: number, b: number, q: number, e = q) => { x.beginPath(); x.ellipse(a, b, q, e, 0, 0, 7); x.fill(); };
  const box = (l: number, t: number, w: number, h: number, q: number, fill = false) => { x.beginPath(); x.roundRect(l, t, w, h, q); if (fill) x.fill(); else x.stroke(); };
  if (k === 0) { dot(-0.42, 0.55, 0.27, 0.21); dot(0.5, 0.38, 0.27, 0.21); line(-0.2, 0.5, -0.2, -0.62, 0.72, -0.8, 0.72, 0.33); }
  else if (k === 1) { box(-0.3, -0.85, 0.6, 1, 0.3, true); x.beginPath(); x.arc(0, -0.1, 0.56, 0.15, Math.PI - 0.15); x.stroke(); line(0, 0.46, 0, 0.82); line(-0.3, 0.82, 0.3, 0.82); }
  else if (k === 2) { x.beginPath(); x.arc(0, -0.55, 0.2, Math.PI, Math.PI * 2.5); x.stroke(); line(0, -0.35, 0, -0.2, 0.85, 0.42, -0.85, 0.42, 0, -0.2); }
  else if (k === 3) { for (const [a, b] of [[-0.45, 0.3], [0.4, -0.3]] as const) { dot(a, b, 0.24, 0.36); dot(a, b + 0.5, 0.16, 0.14); } }
  else if (k === 4) { box(-0.85, -0.62, 1.7, 1.24, 0.24); x.beginPath(); x.moveTo(-0.22, -0.32); x.lineTo(0.4, 0); x.lineTo(-0.22, 0.32); x.fill(); }
  else if (k === 5) { line(-0.75, -0.1, -0.1, -0.75, 0.75, -0.75, 0.75, 0.1, 0.1, 0.75, -0.75, -0.1); dot(0.38, -0.38, 0.14); }
  else if (k === 6) { box(-0.65, -0.35, 1.3, 1.15, 0.14); x.beginPath(); x.arc(0, -0.35, 0.34, Math.PI, 0); x.stroke(); }
  else if (k === 7) { box(-0.85, -0.58, 1.7, 1.16, 0.14); line(-0.8, -0.5, 0, 0.12, 0.8, -0.5); }
  else { box(-0.6, -0.85, 1.2, 1.7, 0.08); dot(0, -0.25, 0.26); line(-0.3, 0.32, 0.3, 0.32); line(-0.18, 0.58, 0.18, 0.58); }
  x.restore();
}
/** The heading, in one or two lines that always fit. */
function heading(x: C2, text: string, cx: number, cy: number, w: number, size: number) {
  x.font = `700 ${size}px Fredoka, "Baloo 2", system-ui, sans-serif`;
  const words = text.split(" ");
  let rows = [text];
  if (x.measureText(text).width > w) {
    let best = Infinity;
    for (let k = 1; k < words.length; k++) {
      const two = [words.slice(0, k).join(" "), words.slice(k).join(" ")];
      const m = Math.max(...two.map((r) => x.measureText(r).width));
      if (m < best) { best = m; rows = two; }
    }
  }
  const wide = Math.max(...rows.map((r) => x.measureText(r).width));
  const q = Math.min(1, w / wide);
  x.font = `700 ${size * q}px Fredoka, "Baloo 2", system-ui, sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle";
  rows.forEach((r, i) => x.fillText(r, cx, cy + (i - (rows.length - 1) / 2) * size * q * 1.12));
}
function wallScreen(x: C2, l: number, t: number, w: number, h: number, dpr: number, W: number, H: number, time: number, o: Slide) {
  const f = Math.max(4, h * 0.022);
  puff(x, l + w / 2, t + h / 2, w * 0.62, h * 0.66, "#ffffff", 0.35);
  x.fillStyle = "#3d3158";
  x.beginPath(); x.roundRect(l - f, t - f, w + f * 2, h + f * 2, f * 2); x.fill();
  x.save();
  x.beginPath(); x.roundRect(l, t, w, h, f); x.clip();
  x.fillStyle = lin(x, l, t, l + w, t + h, [[0, light(o.c1, 0.45)], [1, light(o.c2, 0.35)]]);
  x.fillRect(l, t, w, h);
  x.fillStyle = x.strokeStyle = "rgba(255,255,255,0.75)";
  const strip = h * 0.27;
  const r = Math.min(h * 0.12, w * 0.1);
  icon(x, o.icon, l + r * 1.5, t + r * 1.5, r);
  icon(x, o.icon, l + w - r * 1.5, t + r * 1.5, r);
  const n = o.cast.length;
  if (n) {
    const s = Math.min(((h - strip) * 0.9) / TALL, (w * 0.94) / (n * 165 + 60));
    const foot = t + h - strip + 8 * s;
    const list = o.cast.map((d, i): Figure => ({ d, x: l + w / 2 + (i - (n - 1) / 2) * 165 * s, y: foot, s: METRE * s, pose: idle(time, i + 3), mood: (time + i * 1.3) % 3.9 < 0.1 ? "blink" : "smile" }));
    for (const p of list) puff(x, p.x, p.y, 70 * s, 12 * s, "#4a3470", 0.3);
    if (castReady()) people(x, W, H, dpr, list, time);
  }
  x.fillStyle = "rgba(61,49,88,0.92)"; x.fillRect(l, t + h - strip, w, strip);
  x.fillStyle = "#ffffff";
  heading(x, o.title, l + w / 2, t + h - strip / 2, w * 0.92, Math.min(strip * 0.42, w * 0.085));
  x.restore();
}
function table(x: C2, w: number, h: number, top: number, half: number, s: number, c: string, seats: number[]) {
  puff(x, w / 2, h, half, 30 * s, "#5a3c78", 0.35);
  x.fillStyle = lin(x, 0, top, 0, h, [[0, mix("#a8785f", c, 0.12)], [1, dark("#8a5f4c", 0.12)]]);
  x.beginPath(); x.roundRect(w / 2 - half + 16 * s, top + 8 * s, half * 2 - 32 * s, h * 1.1 - top, 20 * s); x.fill();
  x.fillStyle = lin(x, 0, top - 14 * s, 0, top + 22 * s, [[0, "#f3d9c2"], [1, "#d3a98c"]]);
  x.beginPath(); x.roundRect(w / 2 - half, top - 14 * s, half * 2, 36 * s, 18 * s); x.fill();
  // Papers and cups
  seats.forEach((cx, i) => {
    x.fillStyle = "#ffffff";
    x.beginPath(); x.moveTo(cx - 44 * s, top - 2 * s); x.lineTo(cx + 26 * s, top - 2 * s); x.lineTo(cx + 18 * s, top - 12 * s); x.lineTo(cx - 34 * s, top - 12 * s); x.fill();
    x.fillStyle = ["#ff9fc2", "#8fc7ff", "#ffd27a"][i % 3]!;
    x.beginPath(); x.roundRect(cx + 44 * s, top - 38 * s, 26 * s, 32 * s, [3 * s, 3 * s, 9 * s, 9 * s]); x.fill();
  });
}
/** One moment of a meeting. With nobody standing up, you see the whole table. */
export function boardroom(x: C2, w: number, h: number, dpr: number, t: number, o: Boardroom) {
  const face = (i: number, says: boolean): Figure["mood"] => ((t + 0.3 + i * 1.37) % 3.7 < 0.1 ? "blink" : says ? (Math.sin(t * 13) + Math.sin(t * 7.3) > -0.3 ? "talk" : "calm") : "smile");
  const up = Math.min(1, Math.max(0, (t - o.at) / 0.5));
  const ease = up * up * (3 - 2 * up);
  const floor = h * 0.86;
  if (o.by === undefined) {
    const n = o.staff.length;
    still(x, `board wide ${o.c1} ${o.c2}`, w, h, (y) => back(y, w, h, floor, o.c1, o.c2, true));
    const s = Math.min((w * 0.97) / (n * 150 + 70), (h * 0.8) / TALL);
    const top = Math.min(h * 0.8, h * 0.5 + 330 * s);
    const base = top + 330 * s;
    const seats = o.staff.map((_, i) => w / 2 + (i - (n - 1) / 2) * 150 * s);
    const list = o.staff.map((d, i): Figure => ({ d, x: seats[i]!, y: base, s: METRE * s, pose: o.wave ? blend(idle(t, i), hello(t, i), ease * (i % 2 ? 0.6 : 1)) : idle(t, i), mood: face(i, false) }));
    if (castReady()) people(x, w, h, dpr, list, t);
    else waiting(x, w, h);
    if (castReady()) table(x, w, h, top, Math.min(w * 0.49, (n * 75 + 40) * s), s, o.c1, seats);
    return;
  }
  still(x, `board near ${o.c1} ${o.c2} ${o.slide ? 1 : 0}`, w, h, (y) => { back(y, w, h, floor, o.c1, o.c2, !o.slide); plant(y, w * (o.slide ? 0.035 : 0.12), h * 0.93, h * 0.1); });
  const d = o.staff[o.by]!;
  // They stand beside the screen, or in the middle when you just talk
  const s = o.slide ? Math.min((h * 1.25) / TALL, (w * 0.4) / 250) : Math.min((h * 1.3) / TALL, (w * 0.8) / 250);
  const cx = o.slide ? Math.max(w * 0.17, 125 * s) : w / 2;
  const base = Math.max(h * 0.95, h * 0.12 + (TALL + 8) * s);
  if (o.slide) {
    const l = cx + 118 * s;
    const sw = w * 0.965 - l;
    const sh = Math.min(h * 0.74, sw * 0.95);
    wallScreen(x, l, h * 0.09 + (h * 0.74 - sh) * 0.4, sw, sh, dpr, w, h, t, o.slide);
  }
  const rest = idle(t, o.by);
  const pose = o.wave ? blend(rest, hello(t, o.by), ease) : o.talks ? blend(rest, telling(t, d.id), ease) : rest;
  puff(x, cx, base, 84 * s, 16 * s, "#2f1f55", 0.35);
  if (castReady()) people(x, w, h, dpr, [{ d, x: cx, y: base, s: METRE * s, pose, mood: face(o.by, !!o.talks) }], t);
  else waiting(x, w, h);
}
