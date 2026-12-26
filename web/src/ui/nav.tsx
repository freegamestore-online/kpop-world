import type { State } from "../game/engine.ts";
import type { View } from "./views.ts";

/** The four parts of the game. Each keeps the screens you left open in it. */
type Step = View & { /** The part you came from, when that is another one. */ from?: number };
export type Nav = { tab: number; open: Step[][] };

/** Auditions and shows belong with the trainees, and a group's screens with the groups. */
const partOf = (v: View, now: number) => (v.k === "audition" || v.k === "show" || v.k === "form" ? 1 : v.k === "person" || !("id" in v) ? now : 2);
const put = (n: Nav, tab: number, list: Step[]): Nav => ({ tab, open: n.open.map((o, i) => (i === tab ? list : o)) });
export const go = (n: Nav, v: View): Nav => {
  const t = partOf(v, n.tab);
  return put(n, t, t === n.tab ? [...n.open[t]!, v] : [{ ...v, from: n.tab }]);
};
export const back = (n: Nav): Nav => {
  const list = n.open[n.tab]!;
  const m = put(n, n.tab, list.slice(0, -1));
  return { ...m, tab: list.at(-1)?.from ?? n.tab };
};
/** Closes the screens of this part, and of the one you go to. */
export const clear = (n: Nav, t = n.tab): Nav => put(put(n, n.tab, []), t, []);
/** Another part opens where you left it. The one you are in goes to its first screen. */
export const press = (n: Nav, t: number): Nav => (t === n.tab ? put(n, t, []) : { ...n, tab: t });
export const still = (n: Nav, has: (id: number) => boolean): Nav => ({ ...n, open: n.open.map((o) => o.filter((v) => !("id" in v) || v.k === "person" || has(v.id))) });
export const placeOf = (v: View | undefined, t: number) => (v ? `${v.k}${"id" in v ? `${v.id}.${v.who ?? ""}` : ""}` : `tab${t}`);

const PARTS = [
  { n: "Studio", d: "M4 11 12 4l8 7v9h-5v-6H9v6H4z" },
  { n: "Trainees", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6.5 8-6.500s8 2.5 8 6.500z" },
  { n: "Groups", d: "M8 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 8 11zM16.5 11a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM2 20c0-3.6 2.6-6 6-6s6 2.4 6 6zM15.5 20h6.500c0-3.3-2.3-5.6-5.5-5.6-.8 0-1.5.1-2.2.4.9 1.3 1.3 3 1.2 5.200z" },
  { n: "Charts", d: "M4 20v-7h4v7zM10 20V4h4v16zM16 20V9h4v11z" },
];
export function Nav({ s, at, deep, onPick }: { s: State; at: number; /** Inside a screen. Very short windows need the room, and have the back button. */ deep: boolean; onPick: (t: number) => void }) {
  const waits = s.hall ? "audition" : s.show && s.show.phase !== "wait" ? "show" : undefined;
  return (
    <nav aria-label="Main" className={`${deep ? "hidden tall:grid" : "grid"} shrink-0 grid-cols-4 border-t border-line bg-paper px-1 rail:flex rail:w-16 rail:flex-col rail:justify-center rail:gap-1 rail:border-t-0 rail:border-r rail:px-0.5`}>
      {PARTS.map((p, i) => (
        <button key={p.n} type="button" aria-current={i === at ? "page" : undefined} aria-label={i === 1 && waits ? `Trainees. Your ${waits} is waiting` : undefined} onClick={() => onPick(i)} className={`relative flex min-h-12 flex-col items-center justify-center rounded-2xl text-xs leading-tight font-bold active:scale-95 ${i === at ? "text-accent" : "text-muted"}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-6 w-10 rounded-full fill-current ${i === at ? "bg-btn" : ""}`}><path d={p.d} /></svg>
          {p.n}
          {i === 1 && waits && at !== 1 ? <span className="absolute top-1 left-1/2 ml-3 size-2.5 rounded-full bg-accent" /> : null}
        </button>
      ))}
    </nav>
  );
}
