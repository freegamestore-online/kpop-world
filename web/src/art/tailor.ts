// The tailor's room: turns the loose stock pieces into clean sleeves, jackets and pleated skirts.
import type { V3 } from "./gl.ts";

export type Piece = { pos: Float32Array<ArrayBuffer>; nor: ArrayLike<number>; uv: Float32Array<ArrayBuffer>; idx: Uint16Array<ArrayBuffer>; jnt: ArrayLike<number>; wgt: ArrayLike<number>; runs: [string, number, number][] };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smooth normals from the shape itself, the same on both sides of a seam. */
function normals(pos: Float32Array, idx: Uint16Array): Int8Array {
  const key = (i: number) => `${Math.round(pos[i * 3]! * 4000)},${Math.round(pos[i * 3 + 1]! * 4000)},${Math.round(pos[i * 3 + 2]! * 4000)}`;
  const sum = new Map<string, V3>();
  const keys = Array.from({ length: pos.length / 3 }, (_, i) => key(i));
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [idx[f]! * 3, idx[f + 1]! * 3, idx[f + 2]! * 3];
    const e = [0, 1, 2].map((k) => pos[b + k]! - pos[a + k]!) as V3, g = [0, 1, 2].map((k) => pos[c + k]! - pos[a + k]!) as V3;
    const n: V3 = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    for (const v of [a, b, c]) {
      const s = sum.get(keys[v / 3]!) ?? [0, 0, 0];
      for (let k = 0; k < 3; k++) s[k]! += n[k]!;
      sum.set(keys[v / 3]!, s);
    }
  }
  const out = new Int8Array(pos.length);
  keys.forEach((k, i) => {
    const s = sum.get(k) ?? [0, 0, 1];
    const l = Math.hypot(...s) || 1;
    for (let j = 0; j < 3; j++) out[i * 3 + j] = (s[j]! / l) * 127;
  });
  return out;
}

/** Sleeves become even tubes that narrow to the wrist, with only a hint of the old folds. */
function sleeves(p: Piece, arm: V3[], wide: number, narrow: number, from: number): Piece {
  const pos = p.pos.slice();
  const [a, b, c] = arm as [V3, V3, V3];
  const mid = (x: number): [number, number] => {
    const [l, r] = x < b[0] ? [a, b] : [b, c];
    const t = Math.max(0, Math.min(1, (x - l[0]) / (r[0] - l[0])));
    return [mix(l[1], r[1], t), mix(l[2], r[2], t)];
  };
  // The usual thickness at each place along the arm
  const bins = new Map<number, [number, number]>();
  const at = (x: number) => Math.round(x / 0.02);
  const each = (f: (i: number, x: number, y: number, z: number, r: number) => void) => {
    for (let i = 0; i < pos.length; i += 3) {
      const x = Math.abs(p.pos[i]!);
      if (x < from || p.pos[i + 1]! < a[1] - 0.17) continue;
      const [my, mz] = mid(x);
      const [y, z] = [p.pos[i + 1]! - my, p.pos[i + 2]! - mz];
      f(i, x, y, z, Math.hypot(y, z));
    }
  };
  each((_i, x, _y, _z, r) => { const n = bins.get(at(x)) ?? [0, 0]; bins.set(at(x), [n[0] + r, n[1] + 1]); });
  each((i, x, y, z, r) => {
    const n = bins.get(at(x))!;
    const usual = n[0] / n[1];
    const want = mix(wide, narrow, ease(a[0] + 0.06, c[0], x)) * (1 + Math.max(-0.16, Math.min(0.16, (r / usual - 1) * 0.35)));
    const k = ease(from, from + 0.07, x);
    const s = mix(1, want / Math.max(r, 1e-4), k);
    const [my, mz] = mid(x);
    pos[i + 1] = my + y * s;
    pos[i + 2] = mz + z * s;
  });
  return { ...p, pos, nor: normals(pos, p.idx) };
}

/** Trims the width and depth of the body part. */
function trim(p: Piece, throat: number, x: number, z: number, edge: number): Piece {
  const pos = p.pos.slice();
  for (let i = 0; i < pos.length; i += 3) {
    const ax = Math.abs(pos[i]!), y = pos[i + 1]!;
    const k = (1 - ease(edge, edge + 0.07, ax)) * ease(throat - 0.02, throat - 0.13, y);
    if (y > throat - 0.02) continue;
    pos[i]! *= mix(1, x, k);
    pos[i + 2] = mix(pos[i + 2]!, 0.012 + (pos[i + 2]! - 0.012) * z, k);
  }
  return { ...p, pos, nor: normals(pos, p.idx) };
}

/** A skirt with real folds, as long as the old one. It follows the legs the way the old one did. */
function skirt(old: Piece, folds: number): Piece {
  let [top, low] = [-9, 9];
  for (let i = 1; i < old.pos.length; i += 3) { top = Math.max(top, old.pos[i]!); low = Math.min(low, old.pos[i]!); }
  const rows = 9;
  const step = 6;
  const cols = folds * step;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], jnt: number[] = [], wgt: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = mix(top, low, v);
    const out = ease(0, 0.55, v) * 0.45 + v * 0.55;
    for (let c = 0; c <= cols; c++) {
      const a = (c / cols) * Math.PI * 2;
      const f = (c % step) / step;
      // Each fold rises slowly and tucks back under the next one
      const fold = (f < 0.75 ? f / 0.75 : (1 - f) / 0.25) * mix(0.003, 0.021, v) + Math.sin(a * 3 + 1) * 0.006 * v;
      const x = Math.sin(a) * (mix(0.112, 0.212, out) + fold);
      const z = Math.cos(a) * (Math.cos(a) > 0 ? mix(0.104, 0.158, out) : mix(0.09, 0.168, out)) + Math.cos(a) * fold + mix(0.012, 0, v);
      pos.push(x, y, z);
      uv.push(c / step, v);
      let [best, far] = [0, 9];
      for (let i = 0; i < old.pos.length; i += 3) {
        const d = (old.pos[i]! - x) ** 2 + (old.pos[i + 1]! - y) ** 2 * 3 + (old.pos[i + 2]! - z) ** 2;
        if (d < far) [best, far] = [i / 3, d];
      }
      for (let k = 0; k < 4; k++) { jnt.push(old.jnt[best * 4 + k]!); wgt.push(old.wgt[best * 4 + k]!); }
      if (r && c) {
        const [q, o] = [r * (cols + 1) + c, (r - 1) * (cols + 1) + c];
        idx.push(o - 1, q - 1, q, o - 1, q, o);
      }
    }
  }
  // Neighbours share their pull, so the cloth bends without corners
  const n = pos.length / 3;
  const all = Array.from({ length: n }, (_, i) => { const m = new Map<number, number>(); for (let k = 0; k < 4; k++) m.set(jnt[i * 4 + k]!, (m.get(jnt[i * 4 + k]!) ?? 0) + wgt[i * 4 + k]!); return m; });
  let now = all;
  for (let pass = 0; pass < 6; pass++) now = now.map((m, i) => {
    const r = Math.floor(i / (cols + 1)), c = i % (cols + 1) % cols;
    const o = new Map<number, number>();
    const add = (q: Map<number, number>, w: number) => q.forEach((v, k) => o.set(k, (o.get(k) ?? 0) + v * w));
    const g = (rr: number, cc: number) => now[Math.max(0, Math.min(rows, rr)) * (cols + 1) + (cc + cols) % cols]!;
    add(m, 0.3); add(g(r, c - 2), 0.25); add(g(r, c + 2), 0.25); add(g(r - 1, c), 0.1); add(g(r + 1, c), 0.1);
    return o;
  });
  now.forEach((m, i) => {
    const four = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = four.reduce((q, [, v]) => q + v, 0) || 1;
    for (let k = 0; k < 4; k++) { jnt[i * 4 + k] = four[k]?.[0] ?? 0; wgt[i * 4 + k] = Math.round(((four[k]?.[1] ?? 0) / sum) * 255); }
  });
  const P = new Float32Array(pos), I = new Uint16Array(idx);
  return { pos: P, nor: normals(P, I), uv: new Float32Array(uv), idx: I, jnt, wgt, runs: [["all", 0, idx.length]] };
}

/** New pieces cut from the old ones. */
export function tailor(sex: "girl" | "boy", joints: Record<string, V3>, get: (n: string) => Piece | undefined): Record<string, Piece> {
  const arm = [joints.leftUpperArm!, joints.leftLowerArm!, joints.leftHand!];
  const throat = joints.neck![1];
  const girl = sex === "girl";
  const out: Record<string, Piece> = {};
  const [dress, hoodie, pleats] = [get("dress"), get("hoodie"), get("pleats")];
  if (dress) out.dress = girl ? sleeves(dress, arm, 0.058, 0.04, 0.16) : sleeves(dress, arm, 0.07, 0.048, 0.19);
  if (hoodie) {
    out.jacket = trim(girl ? sleeves(hoodie, arm, 0.051, 0.035, 0.14) : sleeves(hoodie, arm, 0.062, 0.041, 0.17), throat, girl ? 0.9 : 0.96, girl ? 0.92 : 0.95, girl ? 0.13 : 0.16);
    out.fitted = trim(girl ? sleeves(hoodie, arm, 0.046, 0.031, 0.13) : sleeves(hoodie, arm, 0.056, 0.041, 0.16), throat, girl ? 0.8 : 0.88, girl ? 0.84 : 0.88, girl ? 0.13 : 0.16);
  }
  if (pleats) out.skirt = skirt(pleats, 22);
  return out;
}

/**
 * What a tailor adds on top of the plain cloth, drawn by the graphics chip. Q: waist, throat, half the body's width.
 * Z.x, the cut: 1 blazer, 2 bomber, 3 biker, 4 long coat, 5 denim, 6 band jacket, 7 tweed, 8 track top, 9 utility vest, 10 shirt and tie,
 * 11 satin shirt, 12 colour blocks, 13 skirt, 14 trousers, 15 knit, 16 plain top with a chain.
 * Z.y, the cloth: 1 rib, 2 denim, 3 satin, 4 leather, 5 tweed, 6 velvet. Z.z: gold or silver. Z.w: belt, or the skirt's pattern.
 */
export const DETAIL = `
uniform vec4 Q; uniform vec4 Z;
float gap(float cut,float open,float top,float flare){
 float v=(R.y-Q.x)/(Q.y-Q.x);
 if(cut<.5) return open*(.35+.65*smoothstep(top-.02,top-.25,R.y))+flare*max(0.,.95-R.y);
 if(cut<1.5||(cut>3.5&&cut<4.5)) return Q.z*(v>.30?.03+.50*smoothstep(.30,1.02,v):.03+.5*max(0.,.02-v));
 if(cut>2.5&&cut<3.5) return open*(.55+.75*smoothstep(.1,1.,v));
 return open*(.75+.35*smoothstep(.5,1.,v));
}
float box(vec2 p,vec2 c,vec2 b){vec2 q=abs(p-c)-b;return max(q.x,q.y);}
float on(float e){return 1.-smoothstep(-.003,.003,e);}
float edge(float e,float w){return 1.-smoothstep(w*.5,w,abs(e));}
vec3 sewn(vec3 b,float ax,float cut,float d,vec3 M,inout float gloss){
 float k=floor(Z.x+.5),f=floor(Z.y+.5); float tall=Q.y-Q.x; float v=(R.y-Q.x)/tall; float x=ax/Q.z;
 bool arm=ax>.17&&R.y>.95; bool body=!arm; bool fr=R.z>0.&&body; float sl=arm?1.:0.;
 vec3 metal=(Z.z>0.5?vec3(.96,.76,.36):vec3(.86,.88,.93))*(.72+.4*d); vec2 p=vec2(ax,R.y);
 // Cloth
 if(f==1.) b*=.93+.09*sin((arm?R.y:atan(R.x,R.z)*.16)*420.);
 else if(f==2.) b*=.92+.1*h2(floor(vec2(R.x+R.y,R.y-R.x)*260.))+.08*smoothstep(.35,.0,abs(M.x));
 else if(f==3.) gloss=.34*pow(max(0.,1.-abs(M.x*.7+M.y*.55-.18)),7.)*(.4+.6*dot(b,vec3(.33)));
 else if(f==4.) gloss=.42*pow(max(0.,1.-abs(M.y-.28-M.x*.25)),14.)+.10*pow(1.-clamp(M.z,0.,1.),2.);
 else if(f==5.){ float n=h2(floor(R.xy*vec2(230.,150.))); b=mix(b,n>.78?C2:n<.22?mix(b,vec3(1.),.4):b,.3); }
 else if(f==6.){ b*=.88; gloss=.2*pow(1.-clamp(M.z,0.,1.),2.)*dot(b,vec3(.5)); }
 vec3 low=b*.6;
 if(k==1.||k==4.){ // blazer and long coat: lapels, buttons, pocket flaps
  if(fr){
   float w=Q.z*.40*smoothstep(.27,.72,v)*(1.-.25*smoothstep(.78,1.,v)); float e=ax-cut-w;
   if(v>.27){ if(e<0.) b=C2*(b/max(C1,vec3(.04)));
    b=mix(b,low,on(abs(R.y-Q.x-tall*.74-(ax-cut)*.35)-.005)*step(w*.35,ax-cut)*step(e,0.)); b=mix(b,low,edge(e,.007)); }
   b=mix(b,low,on(ax-cut-.004)*step(v,.3)*.8);
   for(int i=0;i<2;i++){ vec2 c=vec2(Q.z*.31,Q.x+tall*(.20-float(i)*.22)); float r=length(p-c); b=mix(b,low*.7,edge(r-.0125,.004)); b=mix(b,metal,on(r-.0115)); }
   float t=box(p,vec2(Q.z*.66,Q.x-tall*.14),vec2(Q.z*.21,.016)); b=mix(b,low,edge(t,.006));
  }
  if(k==4.&&body){ float t=abs(R.y-Q.x-.005)-.02; b=mix(b,b*.8,on(t)); b=mix(b,low,edge(t,.005)); if(fr) b=mix(b,metal,edge(box(p,vec2(0.,Q.x+.005),vec2(.022,.024)),.007)); }
 } else if(k==2.||k==8.){ // bomber and track top: ribbed ends, a zip, stripes on the sleeves
  float rib=max(step(R.y,X.y+.034)*(1.-sl),step(X.x-.034,ax)*sl); rib=max(rib,step(Q.y-.036,R.y)*step(ax,.12));
  if(k==8.){ b=mix(b,C2,sl*step(abs(M.y-.72),.13)); if(body&&fr) b=mix(b,C2,step(.62,v)*step(v,.70)); if(body&&fr) b=mix(b,C2*.8,step(.70,v)*step(v,.72)); }
  b=mix(b,(k==2.?C2:b*.86)*(.88+.14*sin((arm?R.y:R.x)*520.)),rib);
  if(fr){ b=mix(b,metal,on(ax-cut-.007)); if(k==2.) b=mix(b,low*.8,on(box(vec2(ax-(R.y-Q.x)*.35,R.y),vec2(Q.z*.62-.02,Q.x+.05),vec2(.005,.03)))); }
 } else if(k==3.){ // biker: wide collar, slanted zips, buckle
  if(fr){ float w=Q.z*.46*smoothstep(.22,.8,v); float e=ax-cut-w; if(v>.25){ if(e<0.) b=b*1.4+.05; b=mix(b,metal,edge(e,.008)); }
   b=mix(b,metal,on(box(vec2(ax-(R.y-Q.x)*.45,R.y),vec2(Q.z*.62-.02,Q.x+.085),vec2(.005,.035)))); }
  b=mix(b,metal,edge(ax-X.x+.055,.007)*sl);
  if(body){ b=mix(b,low,edge(R.y-X.y-.03,.006)); if(fr) b=mix(b,metal,edge(box(p,vec2(Q.z*.42,X.y+.014),vec2(.014,.010)),.006)); }
 } else if(k==5.){ // denim jacket: pale thread, chest pockets, buttons
  float s=0.; if(body) s=max(edge(v-.66,.014),edge(R.y-X.y-.034,.005));
  if(fr){ s=max(s,edge(box(p,vec2(Q.z*.56,Q.x+tall*.56),vec2(Q.z*.2,.03)),.005)); s=max(s,edge(ax-Q.z*(.40+.22*(1.-v)),.005)*step(v,.44)); s=max(s,edge(ax-cut-.022,.005)); }
  s=max(s,edge(ax-X.x+.04,.005)*sl); b=mix(b,vec3(.95,.82,.60),s*.8);
  if(fr) for(int i=0;i<4;i++) b=mix(b,metal,on(length(p-vec2(cut+.011,Q.x+tall*(.06+.25*float(i))))-.0065));
 } else if(k==6.){ // band jacket: rows of cord between buttons, stand collar, piping
  float t=0.;
  if(fr&&v<.93){ float w=Q.z*(.34+.34*clamp(v,0.,1.)); float row=(v-.04)*6.; float h=abs(fract(row)-.5)*tall/6.; float ok=step(0.,row)*step(row,5.); t=on(h-.0055)*step(ax,w)*ok;
   t=max(t,on(length(vec2(ax-w,h))-.0115)*ok); t=max(t,edge(ax,.007)); }
  t=max(t,step(X.x-.016,ax)*sl); t=max(t,edge(ax-X.x+.05,.007)*sl); if(body) t=max(t,step(R.y,X.y+.014)); if(v>.94&&body) t=max(t,max(step(1.09,v),edge(v-.955,.014)));
  b=mix(b,metal,t); gloss+=t*.12*pow(d,6.);
 } else if(k==7.){ // tweed: braid along every edge, buttons, four pockets
  float t=step(X.x-.014,ax)*sl; if(body) t=max(t,max(step(R.y,X.y+.014),step(Q.y-.022,R.y)));
  if(fr){ t=max(t,on(ax-cut-.013)); for(int i=0;i<2;i++){ vec2 c=vec2(Q.z*.58,Q.x+tall*(.13+.42*float(i))); float q=box(p,c,vec2(Q.z*.2,.026)); t=max(t,on(abs(R.y-c.y-.022)-.006)*step(q,0.)); b=mix(b,low,edge(q,.005)*.6); } }
  b=mix(b,C2*(.9+.14*sin((R.x+R.y)*600.))*(.75+.3*d),t);
  if(fr) for(int i=0;i<4;i++) b=mix(b,metal,on(length(p-vec2(cut+.026,Q.x+tall*(.1+.24*float(i))))-.0095));
 } else if(k==9.){ // utility vest: pockets, straps and clips
  if(fr){ b=mix(b,mix(metal,low,.5),on(ax-cut-.006));
   for(int i=0;i<2;i++){ vec2 c=vec2(Q.z*.56,Q.x+tall*(.14+.42*float(i))); float q=box(p,c,vec2(Q.z*.27,.036-.008*float(i))); if(q<0.) b*=1.12; b=mix(b,low*.8,edge(q,.007)); b=mix(b,C2,on(box(p,c+vec2(0.,.014),vec2(Q.z*.055,.02)))); }
   b=mix(b,low,edge(v-.36,.016)); }
  if(body){ b=mix(b,low*.7,on(abs(R.y-X.y-.02)-.012)); if(fr) b=mix(b,metal,on(box(p,vec2(cut+.018,X.y+.02),vec2(.013,.012)))); }
 } else if(k==10.||k==11.){ // shirts: collar, buttons, and a slim tie on the first
  if(fr){ float e=R.y-(Q.y-.075+ax*.35); b=mix(b,low,edge(e,.007)*step(ax,.085)*.8);
   if(k==10.){ float w=mix(.017,.027,clamp((Q.y-.09-R.y)/.24,0.,1.)); float z=on(ax-w)*step(R.y,Q.y-.075)*step(Q.x+.02,R.y); z=max(z,on(ax-.018+(Q.y-.055-R.y)*.18)*step(R.y,Q.y-.045)*step(Q.y-.08,R.y)); b=mix(b,C3*(.72+.35*d),z); }
   else { b=mix(b,low,edge(ax-.012,.005)*.6); for(int i=0;i<4;i++) b=mix(b,metal,on(length(p-vec2(0.,Q.x+tall*(.12+.2*float(i))))-.006)); } }
  b=mix(b,low,edge(ax-X.x+.036,.006)*sl*.7);
 } else if(k==12.){ // colour blocks across chest and sleeves
  vec3 g=b/max(C1,vec3(.04)); if(arm||v>.62) b=C2*g; if(body) b=mix(b,C3*g,edge(v-.60,.05)); b=mix(b,C3*g,step(X.x-.03,ax)*sl); if(body) b=mix(b,C3*g,step(Q.y-.03,R.y));
 } else if(k==13.){ // skirt: folds, a waistband and a pattern
  float u=fract(U.x); vec3 g=b/max(C1,vec3(.04));
  if(Z.w>.5&&Z.w<1.5){ b=mix(b,C2*g,.42*step(.5,fract(U.x*.5+.1))+.42*step(.55,fract(U.y*3.2+.2))); b=mix(b,C3*g,.75*max(edge(fract(U.x*.5+.1)-.25,.06),edge(fract(U.y*3.2+.2)-.28,.06))); }
  else if(Z.w>1.5&&Z.w<2.5) b=mix(b,C2*g,max(on(abs(U.y-.84)-.022),on(abs(U.y-.93)-.014)));
  else if(Z.w>2.5) { b=mix(b,mix(C1,vec3(1.),.4)*g,step(.52,U.y)); b*=mix(.72,1.,smoothstep(.0,.06,U.y-.52)*step(.52,U.y)+step(U.y,.52)); }
  b*=mix(1.,.70,smoothstep(.70,.86,u)*(1.-smoothstep(.93,1.,u)*.4)*smoothstep(0.,.25,U.y)); b*=1.+.08*smoothstep(.45,.7,u)*step(u,.72);
 } else if(k==14.){ // trousers: a pressed line, pockets, belt
  if(R.z>0.){ b=mix(b,b*1.12+.015,edge(ax-.082,.007)*step(R.y,.86)); b=mix(b,low,edge((ax-.105)+(R.y-Q.x+.07)*.5,.005)*step(Q.x-.11,R.y)*step(R.y,Q.x-.02)*.8); }
  if(Z.w>1.5){ float q=box(p,vec2(.155,Q.x-.36),vec2(.045,.05)); b=mix(b,low,edge(q,.007)); b=mix(b,low,on(abs(R.y-Q.x+.335)-.004)*step(q,0.)); } // cargo pockets
  if(Z.w>.5&&abs(Z.w-2.)>.5){ b=mix(b,vec3(.10,.09,.12)*(.7+.5*d),on(abs(R.y-Q.x+.012)-.014)); if(R.z>0.) b=mix(b,metal,edge(box(p,vec2(0.,Q.x-.012),vec2(.018,.014)),.006)); }
 } else if(k==15.) b*=1.-.14*max(step(X.x-.03,ax)*sl,step(R.y,X.y+.03)*(1.-sl));
 else if(k==16.&&fr) b=mix(b,metal,edge(R.y-(Q.y-.085+ax*ax*9.),.005)*step(ax,.075));
 return b;
}`;
