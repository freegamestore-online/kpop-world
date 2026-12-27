// The buttons for walking about in a room: a big round pad with four arrows, and two buttons that turn you.
import { useEffect, useRef } from "react";

/** Which way you push: x to the side, y towards you, and turn for looking round. */
export type Stick = { x: number; y: number; turn: number };
export const still = (): Stick => ({ x: 0, y: 0, turn: 0 });
/** How fast you walk and turn: metres and radians in a second. */
export const PACE = 3.8;
export const SPIN = 2.3;

const ARROWS = [["M50 8 64 26H36z", 0, -1], ["M50 92 36 74h28z", 0, 1], ["M8 50 26 36v28z", -1, 0], ["M92 50 74 64V36z", 1, 0]] as const;

/**
 * Press an arrow, or anywhere on the pad, and slide: you go at full speed from the first touch.
 * The finger may slide off the pad and still steers. Every finger works by itself, so you can walk and turn at once.
 */
export function Walk({ stick, onMove }: { stick: React.RefObject<Stick>; onMove: () => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const tips = useRef<(SVGPathElement | null)[]>([]);
  const finger = useRef<{ id: number; x: number; y: number } | undefined>(undefined);
  const set = (x: number, y: number) => {
    Object.assign(stick.current, { x, y });
    if (x || y) onMove();
    // Moved by hand, because drawing the whole screen again for every touch would slow the room down
    if (knob.current) knob.current.style.transform = `translate(${x * 60}%, ${y * 60}%)`;
    tips.current.forEach((p, i) => p?.setAttribute("opacity", x * ARROWS[i]![1] + y * ARROWS[i]![2] > 0.5 ? "1" : "0.55"));
  };
  const push = (e: React.PointerEvent) => {
    const f = finger.current;
    if (f?.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    const far = Math.hypot(dx, dy);
    if (far < 9) set(0, 0);
    else set(dx / far, dy / far);
  };
  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
    // A thumb that lands in the middle steers from where it landed
    const mid = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.17;
    finger.current = { id: e.pointerId, x: mid ? e.clientX : cx, y: mid ? e.clientY : cy };
    push(e);
  };
  const up = (e: React.PointerEvent) => {
    if (finger.current?.id !== e.pointerId) return;
    finger.current = undefined;
    set(0, 0);
  };
  const turn = (way: number) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); stick.current.turn = way; onMove(); },
    onPointerUp: () => { stick.current.turn = 0; },
    onPointerCancel: () => { stick.current.turn = 0; },
    onLostPointerCapture: () => { stick.current.turn = 0; },
  });
  // Leaving the game for a moment lets go of everything
  useEffect(() => {
    const none = () => { finger.current = undefined; stick.current.turn = 0; set(0, 0); };
    window.addEventListener("blur", none);
    document.addEventListener("visibilitychange", none);
    return () => { window.removeEventListener("blur", none); document.removeEventListener("visibilitychange", none); none(); };
  }, []);
  const round = "touch-none select-none border-2 border-white/85 bg-[#5d3a6e]/35 text-white backdrop-blur-[2px]";
  return (
    <>
      <div aria-label="Walk: press an arrow, or slide your thumb the way you want to go" role="group" className={`absolute bottom-2 left-2 size-32 rounded-full tall:side:size-40 pad:size-40 ${round}`} onPointerDown={down} onPointerMove={push} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={(e) => e.preventDefault()}>
        <svg aria-hidden="true" viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full" fill="currentColor">
          {ARROWS.map(([d], i) => <path key={d} ref={(p) => { tips.current[i] = p; }} d={d} opacity="0.55" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />)}
        </svg>
        <span ref={knob} className="pointer-events-none absolute inset-[34%] rounded-full border-2 border-white bg-btn/85 shadow" />
      </div>
      <div className="absolute right-2 bottom-2 flex gap-2">
        {[-1, 1].map((way) => (
          <button key={way} type="button" aria-label={way < 0 ? "Turn left" : "Turn right"} className={`grid size-14 place-items-center rounded-full tall:side:size-16 pad:size-16 ${round}`} {...turn(way)} onContextMenu={(e) => e.preventDefault()}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-7 ${way < 0 ? "" : "-scale-x-100"}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 18a8.5 8.5 0 0 0-14.5-8M5 4v6.4h6.4" /></svg>
          </button>
        ))}
      </div>
    </>
  );
}
