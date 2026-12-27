// The recording studio: you stand behind the producers and look through the glass at the singers.
import { castReady, people, waiting } from "./cast.ts";
import { type C2, dark, light, lin, mix, puff } from "./kit.ts";
import type { Figure, Person } from "./people.ts";
import { cosy } from "./look.ts";
import { blend, idle, singing } from "./pose.ts";
import { boards, still } from "./room.ts";
import { type Dancer, METRE } from "./stage.ts";

/** What people wear to record: their own comfy clothes, no glasses, and big headphones for whoever sings. */
export const booked = (d: Dancer, phones: boolean): Dancer => ({ ...d, fit: { ...cosy(d.id, d.fit, true), ...(phones ? { acc: 3 } : {}) } });
export type Booth = {
  cast: Dancer[]; /** Who stands at the microphones. */ at: number[]; /** Who sings right now. */ now: number[];
  crew: Person[]; c1: string; c2: string; /** The red light is on. */ red?: boolean; /** Filmed from inside the booth, for the fans. */ inside?: boolean;
};
const HEAD = 735;

/** The booth: soft panels in two colours, a wooden floor and a rug. */
function booth(x: C2, w: number, h: number, l: number, top: number, ww: number, wh: number, floor: number, c1: string, c2: string) {
  x.save();
  x.beginPath(); x.rect(l, top, ww, wh); x.clip();
  x.fillStyle = lin(x, 0, top, 0, floor, [[0, mix(c1, "#6a5590", 0.42)], [1, mix(c1, "#fff0ea", 0.35)]]);
  x.fillRect(l, top, ww, wh);
  const p = Math.max(26, Math.min(ww / 9, wh / 4.2));
  const cols = Math.ceil(ww / p / 2) * 2 + 1;
  for (let r = 0; r * p < floor - top - p * 0.2; r++) for (let c = 0; c < cols; c++) {
    const [px, py] = [l + ww / 2 + (c - cols / 2) * p, top + r * p];
    const col = mix((r + c) % 2 ? c1 : c2, "#54427a", 0.4);
    x.fillStyle = lin(x, px, py, px + p, py + p, [[0, light(col, 0.26)], [0.5, col], [1, dark(col, 0.22)]]);
    x.beginPath(); x.roundRect(px + 1.5, py + 1.5, p - 3, p - 3, p * 0.12); x.fill();
    // The folds of the foam
    x.fillStyle = "rgba(255,255,255,0.10)";
    for (let k = 1; k < 4; k++) if ((r + c) % 2) x.fillRect(px + 3, py + (k * p) / 4, p - 6, 1.5); else x.fillRect(px + (k * p) / 4, py + 3, 1.5, p - 6);
  }
  x.save();
  x.beginPath(); x.rect(l, floor, ww, top + wh - floor); x.clip();
  boards(x, w, h, floor, "#c99b78", "#ffe9d4");
  x.fillStyle = mix(c2, "#fff4ee", 0.5);
  x.beginPath(); x.ellipse(l + ww / 2, floor + (top + wh - floor) * 0.75, ww * 0.4, (top + wh - floor) * 0.5, 0, 0, 7); x.fill();
  x.restore();
  // Warm lamps from above
  for (const k of [0.22, 0.5, 0.78]) puff(x, l + ww * k, top + wh * 0.04, ww * 0.16, wh * 0.4, "#ffe6bd", 0.34);
  x.restore();
}
/** A big studio microphone on a stand, with a round shield in front of it. */
function mic(x: C2, px: number, mouth: number, feet: number, s: number, on: boolean) {
  const r = 27 * s;
  x.lineCap = "round";
  x.strokeStyle = "#3d3850"; x.lineWidth = 7 * s;
  x.beginPath(); x.moveTo(px + 104 * s, feet); x.lineTo(px + 104 * s, mouth + 84 * s); x.lineTo(px + 80 * s, mouth + 62 * s); x.stroke();
  x.beginPath(); x.moveTo(px + 68 * s, feet + 6 * s); x.lineTo(px + 104 * s, feet - 16 * s); x.lineTo(px + 140 * s, feet + 6 * s); x.stroke();
  if (on) puff(x, px + 76 * s, mouth + 32 * s, 80 * s, 80 * s, "#ffd7e6", 0.55);
  const [mx, my] = [px + 78 * s, mouth + 34 * s];
  x.fillStyle = lin(x, mx - r, 0, mx + r, 0, [[0, "#f4f1f8"], [0.35, "#cfc8dc"], [1, "#837a99"]]);
  x.beginPath(); x.roundRect(mx - r, my - 46 * s, r * 2, 92 * s, r); x.fill();
  x.strokeStyle = "rgba(60,50,90,0.45)"; x.lineWidth = Math.max(0.7, 2.4 * s);
  for (let k = -3; k < 1; k++) { x.beginPath(); x.moveTo(mx - r * 0.9, my + k * 11 * s); x.lineTo(mx + r * 0.9, my + k * 11 * s); x.stroke(); }
  x.fillStyle = "#e8b85c"; x.fillRect(mx - r, my + 8 * s, r * 2, 7 * s);
  // The shield stands between the mouth and the microphone
  x.fillStyle = "rgba(40,32,62,0.34)"; x.strokeStyle = "#2f2944"; x.lineWidth = 4.5 * s;
  x.beginPath(); x.ellipse(px + 45 * s, my - 4 * s, 11 * s, 34 * s, 0.12, 0, 7); x.fill(); x.stroke();
}
/** Faders, buttons, little screens and speakers. Everything on it moves with the song. */
function desk(x: C2, w: number, h: number, top: number, c1: string, beat: number, red: boolean) {
  const u = Math.min(w, h * 1.5);
  const hit = beat < 0 ? 0 : (1 - (beat % 1)) ** 2;
  const level = (i: number) => (beat < 0 ? 0.08 : (0.35 + 0.6 * Math.abs(Math.sin(beat * 2.3 + i * 1.9))) * (0.6 + hit * 0.4));
  const wood = "#4b3d63";
  // Two speakers on stands at the ends, and two screens between them
  for (const side of [-1, 1]) {
    const [cx, sw, sh] = [w / 2 + side * Math.min(w * 0.44, u * 0.62), u * 0.1, h * 0.15];
    x.fillStyle = "#2f2845"; x.beginPath(); x.roundRect(cx - sw / 2, top - sh * 0.86, sw, sh, sw * 0.12); x.fill();
    for (const [y, r] of [[-0.62, 0.17], [-0.27, 0.34]] as const) for (const [k, c] of [[1, "#56496f"], [0.8, "#241e36"], [0.3, "#8d7fae"]] as const) {
      x.fillStyle = c; x.beginPath(); x.arc(cx, top + sh * y, Math.min(sw, sh * 0.62) * r * k * (1 + hit * 0.07), 0, 7); x.fill();
    }
    const [mx, mw, mh] = [w / 2 + side * u * 0.115, u * 0.205, h * 0.1];
    x.fillStyle = "#2a2340"; x.beginPath(); x.roundRect(mx - mw / 2, top - mh * 0.92, mw, mh, 5); x.fill();
    x.fillStyle = side < 0 ? "#1d2c44" : "#33203f"; x.fillRect(mx - mw / 2 + 3, top - mh * 0.92 + 3, mw - 6, mh - 6);
    // The sound of every voice, running past
    for (let r = 0; r < 3; r++) for (let i = 0; i < 20; i++) {
      const v = Math.abs(Math.sin((i + Math.floor(Math.max(0, beat) * 4)) * (1.3 + r * 0.37) + side)) * (beat < 0 ? 0.35 : 1);
      x.fillStyle = ["#8fd8ff", "#ff9fc8", "#ffe08a"][r]!;
      x.fillRect(mx - mw / 2 + 6 + (i / 20) * (mw - 12), top - mh * 0.92 + mh * (0.25 + r * 0.25) - v * mh * 0.09, (mw - 12) / 32, v * mh * 0.18 + 1);
    }
  }
  x.fillStyle = lin(x, 0, top, 0, h, [[0, light(wood, 0.2)], [0.12, wood], [1, dark(wood, 0.45)]]);
  x.beginPath(); x.moveTo(w * 0.03, top); x.lineTo(w * 0.97, top); x.lineTo(w * 1.04, h); x.lineTo(-w * 0.04, h); x.fill();
  x.fillStyle = light(mix(c1, wood, 0.45), 0.2); x.fillRect(w * 0.03, top - 3, w * 0.94, 5);
  const n = Math.max(14, Math.min(34, Math.round(w / (h * 0.036))));
  const deep = h - top;
  for (let i = 0; i < n; i++) {
    const px = w * 0.07 + (i / (n - 1)) * w * 0.86;
    const uw = (w * 0.86) / n;
    // Meter, two knobs, a lit button and a fader
    for (let k = 0; k < 5; k++) {
      x.fillStyle = k / 5 < level(i) ? ["#8fe3b0", "#8fe3b0", "#d9e88c", "#f6cf8a", "#f58fa6"][k]! : "rgba(255,255,255,0.13)";
      x.fillRect(px - uw * 0.28, top + deep * (0.2 - k * 0.032), uw * 0.56, deep * 0.022);
    }
    for (const [k, c] of [[0.29, "#ffb3d1"], [0.38, "#a8d8ff"]] as const) {
      x.fillStyle = "#2b2440"; x.beginPath(); x.arc(px, top + deep * k, uw * 0.27, 0, 7); x.fill();
      x.strokeStyle = c; x.lineWidth = Math.max(1, uw * 0.1);
      const a = Math.sin(i * 2.7 + k * 9) * 2;
      x.beginPath(); x.moveTo(px, top + deep * k); x.lineTo(px + Math.sin(a) * uw * 0.24, top + deep * k - Math.cos(a) * uw * 0.24); x.stroke();
    }
    x.fillStyle = [red ? "#ff6f8f" : "#6d5a80", "#ffe08a", "#9be0c0"][i % 3]!;
    x.beginPath(); x.roundRect(px - uw * 0.24, top + deep * 0.46, uw * 0.48, deep * 0.05, 2); x.fill();
    x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(px - 1, top + deep * 0.56, 2, deep * 0.32);
    x.fillStyle = "#f3edf9"; x.beginPath(); x.roundRect(px - uw * 0.24, top + deep * (0.6 + 0.2 * Math.abs(Math.sin(i * 2.4 + 1))), uw * 0.48, deep * 0.06, 3); x.fill();
  }
}
/** Producers from behind, in their chairs. */
function chairs(x: C2, w: number, h: number, dpr: number, crew: Person[], beat: number) {
  const s = Math.min((h * 0.92) / HEAD, (w * 0.62) / HEAD);
  const bob = beat < 0 ? 0 : (1 - (beat % 1)) ** 2 * h * 0.006;
  still(x, `booth crew ${crew.map((d) => d.id).join()}`, w, h, (y) => {
    const spots = crew.map((d, i) => ({ d, x: w / 2 + (i - (crew.length - 1) / 2) * Math.min(w * 0.46, h * 0.86) }));
    const head = h * 0.545;
    people(y, w, h, dpr, spots.map((p, i): Figure => ({ d: p.d, x: p.x, y: head + HEAD * s, s: METRE * s, pose: { ...idle(1 + i, 0), yaw: i ? 172 : 188, look: 0, la: 34, lf: 62, ra: 34, rf: 62, front: 1 }, mood: "calm", still: true })), 1);
    for (const p of spots) {
      const cw = 205 * s;
      const cy = head + 205 * s;
      y.fillStyle = lin(y, p.x - cw / 2, 0, p.x + cw / 2, 0, [[0, "#5b4b7c"], [0.3, "#7b69a3"], [1, "#443761"]]);
      y.beginPath(); y.roundRect(p.x - cw / 2, cy, cw, h, 46 * s); y.fill();
      y.strokeStyle = "rgba(255,255,255,0.22)"; y.lineWidth = 3 * s;
      y.beginPath(); y.roundRect(p.x - cw / 2 + 14 * s, cy + 14 * s, cw - 28 * s, h, 36 * s); y.stroke();
    }
  }, bob);
}

export function studio(x: C2, w: number, h: number, dpr: number, t: number, beat: number, o: Booth) {
  const room = o.inside ? { l: 0, top: 0, ww: w, wh: h } : { l: w * 0.045, top: h * 0.055, ww: w * 0.91, wh: h * 0.6 };
  const { l, top, ww, wh } = room;
  const floor = top + wh * (o.inside ? 0.78 : 0.86);
  still(x, `booth ${o.inside ? 1 : 0} ${o.c1} ${o.c2}`, w, h, (y) => {
    const wall = "#6c5a8e";
    y.fillStyle = lin(y, 0, 0, 0, h, [[0, mix(wall, "#f0dcef", 0.25)], [1, dark(wall, 0.25)]]);
    y.fillRect(0, 0, w, h);
    booth(y, w, h, l, top, ww, wh, floor, o.c1, o.c2);
  });
  const front = o.at.length ? o.cast.filter((d) => o.at.includes(d.id)) : o.cast;
  const behind = o.cast.filter((d) => !front.includes(d));
  // Everyone fits, however small the picture is. The glass ends at the knees.
  const tall = (wh * (o.inside ? 0.86 : 0.93)) / (HEAD * (o.inside ? 1 : 0.8));
  const s = Math.min(tall, (ww * 0.96) / Math.max(front.length * 215, behind.length * 150 + 60, 380));
  const base = o.inside ? h * 0.95 : Math.max(floor + wh * 0.07, Math.min(top + wh * 0.1 + HEAD * s, top + wh + HEAD * s * 0.24));
  const list: Figure[] = [];
  const b = Math.max(0, beat);
  const sings = (id: number) => beat >= 0 && o.now.includes(id);
  const face = (id: number, i: number): Figure["mood"] => (sings(id) ? (b % 1 < 0.7 ? "sing" : "calm") : (t + 0.3 + i * 1.37) % 3.7 < 0.1 ? "blink" : "smile");
  behind.forEach((d, i) => list.push({ d, x: w / 2 + (i - (behind.length - 1) / 2) * Math.min(420 * s, (ww * 0.9) / behind.length), y: base - 95 * s, s: METRE * s * 0.9, pose: idle(t, i + 1), mood: face(d.id, i) }));
  const spots = front.map((d, i) => ({ d, x: w / 2 - 34 * s + (i - (front.length - 1) / 2) * Math.min(420 * s, (ww * 0.94) / front.length) }));
  for (const [i, p] of spots.entries()) {
    const own = singing(p.d.id, b, 0.25, t);
    const pose = beat < 0 ? idle(t, i) : sings(p.d.id) ? blend(idle(t, i), own, 0.7) : { ...idle(t, i), nod: Math.sin(b * Math.PI) * 3 };
    list.push({ d: p.d, x: p.x, y: base, s: METRE * s, pose, mood: face(p.d.id, i) });
  }
  x.save();
  x.beginPath(); x.rect(l, top, ww, wh); x.clip();
  for (const f of list) puff(x, f.x, f.y, 84 * s, 17 * s, "#2f1f45", 0.4);
  if (castReady()) people(x, w, h, dpr, list, t);
  else waiting(x, w, h * 0.7);
  for (const p of spots) mic(x, p.x, base - (HEAD - 98) * s * (p.d.look.tall || 1), base + 6 * s, s, sings(p.d.id));
  x.restore();
  if (!o.inside) {
    // The glass: a cool tint, two bands of light and a thick frame
    x.fillStyle = "rgba(190,215,255,0.07)"; x.fillRect(l, top, ww, wh);
    x.save();
    x.beginPath(); x.rect(l, top, ww, wh); x.clip();
    x.fillStyle = "rgba(255,255,255,0.09)";
    for (const [k, d] of [[0.06, 0.1], [0.19, 0.035], [0.8, 0.07]] as const) {
      x.beginPath(); x.moveTo(l + ww * k + wh * 0.3, top); x.lineTo(l + ww * (k + d) + wh * 0.3, top); x.lineTo(l + ww * (k + d) - wh * 0.1, top + wh); x.lineTo(l + ww * k - wh * 0.1, top + wh); x.fill();
    }
    x.restore();
    const f = Math.max(6, h * 0.018);
    x.strokeStyle = "#4a3c66"; x.lineWidth = f; x.beginPath(); x.roundRect(l - f / 2, top - f / 2, ww + f, wh + f, f); x.stroke();
    x.strokeStyle = "rgba(255,255,255,0.3)"; x.lineWidth = 1.5; x.beginPath(); x.roundRect(l - f, top - f, ww + f * 2, wh + f * 2, f * 1.4); x.stroke();
    desk(x, w, h, h * 0.755, o.c1, beat, !!o.red);
    if (castReady()) chairs(x, w, h, dpr, o.crew, beat);
  }
  // The light that says a take is running
  const lw = Math.max(84, Math.min(w * 0.2, 130));
  const on = o.red && (o.inside || t % 1.4 < 1);
  x.font = `800 ${lw * 0.132}px Fredoka, "Baloo 2", system-ui, sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = o.red ? (on ? "#ff4f78" : "#c23c5e") : "rgba(52,40,78,0.86)";
  const [lx, ly] = o.inside ? [w - lw / 2 - 10, 10] : [l + lw / 2 + h * 0.022, top + h * 0.022];
  x.beginPath(); x.roundRect(lx - lw / 2, ly, lw, lw * 0.27, lw * 0.08); x.fill();
  x.fillStyle = o.red ? "#ffffff" : "#cfc0e4";
  x.fillText("RECORDING", lx, ly + lw * 0.145);
}
