// The vocal room: small and quiet, with padded walls, a piano to sit at and one door that people come in through.
import { alpha, type C2, heart, light, lin, mix, puff } from "./kit.ts";
import { boards, plant } from "./room.ts";

const [DOOR, WIDTH, TOP, FLOOR] = [0.025, 0.13, 0.2, 0.56];
/** Everything that stays still. The wall on the right comes towards you, so the room feels small. */
export function vocal(x: C2, w: number, h: number, c: string) {
  const floor = h * FLOOR;
  const turn = w * 0.76;
  const warm = mix("#f3dcc6", c, 0.12);
  x.fillStyle = lin(x, 0, 0, 0, floor, [[0, mix(warm, "#6b4a5e", 0.12)], [1, light(warm, 0.25)]]);
  x.fillRect(0, 0, w, floor);
  // Soft panels that keep the sound in
  const tuft = (l: number, t: number, a: number, b: number, col: string) => {
    x.fillStyle = col;
    x.beginPath();
    x.roundRect(l, t, a, b, Math.min(a, b) * 0.12);
    x.fill();
    x.fillStyle = lin(x, l, t, l, t + b, [[0, "rgba(255,255,255,0.4)"], [0.4, "rgba(255,255,255,0)"], [1, "rgba(70,30,60,0.16)"]]);
    x.fill();
    x.fillStyle = "rgba(90,45,75,0.3)";
    x.beginPath();
    x.arc(l + a / 2, t + b / 2, Math.max(1, h * 0.005), 0, 7);
    x.fill();
  };
  const [from, gap] = [w * 0.185, Math.max(1.5, w * 0.004)];
  const one = (turn - from) / 6;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) tuft(from + i * one + gap, h * 0.05 + j * h * 0.118 + gap, one - gap * 2, h * 0.118 - gap * 2, (i + j) % 2 ? mix("#e7b7a6", c, 0.2) : mix("#d99c97", c, 0.25));
  x.fillStyle = mix("#c58a6e", c, 0.08);
  x.fillRect(0, floor - h * 0.03, w, h * 0.03);
  boards(x, w, h, floor, "#c9986f", "#ecc9a0");
  // The wall on the right, coming towards you
  x.fillStyle = lin(x, turn, 0, w, 0, [[0, mix(warm, "#7a4a5a", 0.3)], [1, mix(warm, "#7a4a5a", 0.1)]]);
  x.beginPath();
  x.moveTo(turn, 0);
  x.lineTo(w, 0);
  x.lineTo(w, h * 0.8);
  x.lineTo(turn, floor);
  x.fill();
  x.fillStyle = mix("#a96f58", c, 0.08);
  x.beginPath();
  x.moveTo(turn, floor - h * 0.03);
  x.lineTo(w, h * 0.755);
  x.lineTo(w, h * 0.8);
  x.lineTo(turn, floor);
  x.fill();
  // A window into the corridor would let sound out, so there are only pictures of notes
  for (const [a, b, col] of [[0.8, 0.875, "#ffd9e6"], [0.9, 0.985, "#dfe2ff"]] as const) {
    const lean = (v: number) => (v - 0.76) * 0.5;
    x.fillStyle = "#fffaf4";
    x.beginPath();
    x.moveTo(w * a, h * (0.17 - lean(a) * 0.35));
    x.lineTo(w * b, h * (0.17 - lean(b) * 0.35));
    x.lineTo(w * b, h * (0.4 + lean(b) * 0.4));
    x.lineTo(w * a, h * (0.4 + lean(a) * 0.4));
    x.fill();
    x.fillStyle = col;
    x.fillRect(w * (a + 0.009), h * 0.19, w * (b - a - 0.018), h * 0.2);
    x.fillStyle = mix("#8a5fb0", c, 0.2);
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.font = `700 ${Math.min(h * 0.13, w * 0.06)}px Georgia, serif`;
    x.fillText(a < 0.85 ? "♪" : "♫", w * ((a + b) / 2), h * 0.29);
  }
  // The door, with a small round window
  const [dl, dw, dt] = [w * DOOR, w * WIDTH, h * TOP];
  x.fillStyle = "#fff4e6";
  x.fillRect(dl - w * 0.012, dt - h * 0.018, dw + w * 0.024, floor - dt + h * 0.018);
  leaf(x, dl, dt, dw, floor - dt, c);
  // The lamp over the door says when someone sings
  puff(x, dl + dw / 2, dt - h * 0.062, w * 0.07, h * 0.05, "#ffd27a", 0.8);
  x.fillStyle = "#ff7d9f";
  x.beginPath();
  x.roundRect(dl + dw * 0.12, dt - h * 0.085, dw * 0.76, h * 0.046, h * 0.012);
  x.fill();
  x.fillStyle = "#fffaf4";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `800 ${h * 0.028}px Manrope, Arial, sans-serif`;
  x.fillText("SINGING", dl + dw / 2, dt - h * 0.061, dw * 0.66);
  // A round rug where they stand, under a warm light
  x.fillStyle = mix("#f7c9d8", c, 0.25);
  x.beginPath();
  x.ellipse(w * 0.5, h * 0.86, Math.min(w * 0.33, h * 0.5), h * 0.11, 0, 0, 7);
  x.fill();
  x.strokeStyle = "#fff6ee";
  x.lineWidth = Math.max(2, h * 0.008);
  x.beginPath();
  x.ellipse(w * 0.5, h * 0.86, Math.min(w * 0.3, h * 0.455), h * 0.095, 0, 0, 7);
  x.stroke();
  puff(x, w * 0.5, h * 0.42, w * 0.34, h * 0.42, "#fff2d6", 0.5);
  plant(x, w * 0.2, h * 0.6, Math.min(w * 0.045, h * 0.07));
  stand(x, w * 0.5 + Math.min(w * 0.2, h * 0.3), h * 0.8, Math.min(h * 0.4, w * 0.5));
}
const leaf = (x: C2, l: number, t: number, a: number, b: number, c: string) => {
  x.fillStyle = lin(x, l, 0, l + a, 0, [[0, mix("#b9745a", c, 0.15)], [1, mix("#d08c6d", c, 0.15)]]);
  x.fillRect(l, t, a, b);
  x.strokeStyle = "rgba(90,40,40,0.25)";
  x.lineWidth = 1.5;
  x.strokeRect(l + a * 0.14, t + b * 0.52, a * 0.72, b * 0.4);
  x.fillStyle = "#fff1c8";
  x.beginPath();
  x.ellipse(l + a / 2, t + b * 0.27, a * 0.25, Math.min(b * 0.14, a * 0.25), 0, 0, 7);
  x.fill();
  x.fillStyle = "#ffe2a0";
  x.fillRect(l + a * 0.8, t + b * 0.53, a * 0.1, b * 0.06);
};
/** A stand with the words on it. */
function stand(x: C2, px: number, py: number, k: number) {
  puff(x, px, py, k * 0.22, k * 0.05, "#4a2f4a", 0.4);
  x.strokeStyle = "#5b4a63";
  x.lineWidth = Math.max(2, k * 0.022);
  x.beginPath();
  x.moveTo(px, py - k * 0.6);
  x.lineTo(px, py - k * 0.1);
  for (const d of [-1, 1]) { x.moveTo(px, py - k * 0.12); x.lineTo(px + d * k * 0.15, py); }
  x.stroke();
  x.save();
  x.translate(px, py - k * 0.68);
  x.transform(1, 0.08, -0.1, 1, 0, 0);
  x.fillStyle = "#5b4a63";
  x.fillRect(-k * 0.21, -k * 0.16, k * 0.42, k * 0.3);
  x.fillStyle = "#fffdf8";
  x.fillRect(-k * 0.18, -k * 0.14, k * 0.17, k * 0.24);
  x.fillRect(k * 0.01, -k * 0.14, k * 0.17, k * 0.24);
  x.fillStyle = "#b9a4c9";
  for (let i = 0; i < 5; i++) for (const l of [-0.16, 0.03]) x.fillRect(k * l, k * (-0.115 + i * 0.043), k * (i % 2 ? 0.09 : 0.12), k * 0.012);
  x.restore();
}
/** The door while somebody goes through: `open` runs from 0, shut, to 1. */
export function doorway(x: C2, w: number, h: number, c: string, open: number) {
  if (open <= 0) return;
  const [dl, dw, dt, b] = [w * DOOR, w * WIDTH, h * TOP, h * (FLOOR - TOP)];
  x.fillStyle = lin(x, 0, dt, 0, dt + b, [[0, "#ffe9c4"], [1, "#e9c79c"]]);
  x.fillRect(dl, dt, dw, b);
  x.save();
  x.beginPath();
  x.rect(dl, dt, dw, b);
  x.clip();
  leaf(x, dl, dt, dw * (1 - open * 0.82), b, c);
  x.restore();
}
/** You sit at the piano: its keys run along the bottom of the picture. `hit` is how hard the last note was. */
export function keys(x: C2, w: number, h: number, c: string, t: number, hit: number) {
  const top = h * 0.875;
  x.fillStyle = "rgba(70,30,50,0.25)";
  x.fillRect(0, top - h * 0.014, w, h * 0.02);
  x.fillStyle = lin(x, 0, top, 0, top + h * 0.05, [[0, mix("#8b5a4a", c, 0.12)], [0.25, mix("#b67d63", c, 0.12)], [1, mix("#6f4438", c, 0.12)]]);
  x.fillRect(0, top, w, h * 0.05);
  const n = Math.max(12, Math.round(w / Math.max(20, h * 0.05)));
  const a = w / n;
  const now = hit > 0.05 ? [Math.floor(n * 0.42), Math.floor(n * 0.42) + 2, Math.floor(n * 0.42) + 4].map((k) => (k + Math.floor(t * 0.7) * 2) % n) : [];
  for (let i = 0; i < n; i++) {
    x.fillStyle = now.includes(i) ? mix("#ffffff", light(c, 0.35), Math.min(0.75, hit)) : "#fffdf9";
    x.beginPath();
    x.roundRect(i * a + 0.7, top + h * 0.05, a - 1.4, h, 3);
    x.fill();
  }
  x.fillStyle = "#3d2c3a";
  for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) x.fillRect((i + 0.68) * a, top + h * 0.05, a * 0.62, h * 0.045);
  x.fillStyle = alpha("#ff7fae", 0.9);
  heart(x, w * 0.06, top + h * 0.024, h * 0.012);
}
