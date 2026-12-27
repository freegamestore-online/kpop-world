// The company's own people: three producers, the stylist, the choreographer and the marketing lead. All grown-ups, all made up.
import { type Fit, type Look } from "./look.ts";
import type { Person } from "./people.ts";

const look = (l: Partial<Look>): Look => ({ skin: 1, face: 1, eye: 1, iris: "#4a3328", brow: 1, lip: "#d98d8a", mark: 0, man: false, tall: 1.02, hair: 0, hairC: "#1f1a1d", tipC: "#1f1a1d", shadow: "", gem: 0, ...l });
const wear = (l: Look, f: Partial<Fit>): Fit => ({ hair: l.hair, hairC: l.hairC, tipC: l.tipC, lip: l.lip, shadow: "", gem: 0, top: 9, coat: 0, bottom: 7, shoes: 0, acc: 0, c1: "#8fb7d9", c2: "#3b4256", c3: "#f2efe8", pat: 0, plain: 2, ...f });
export const LOOKS = [
  look({ hair: 2, eye: 2 }),
  look({ man: true, hair: 10, tall: 0.98 }),
  look({ hair: 1, eye: 3, face: 2, hairC: "#2a1e1b", tipC: "#2a1e1b" }),
  look({ hair: 2, eye: 3, face: 0, hairC: "#231a1c", tipC: "#231a1c", lip: "#c9666f" }),
  look({ man: true, hair: 11, eye: 0, face: 2, tall: 1.03 }),
  look({ hair: 0, eye: 1, face: 1, hairC: "#33251f", tipC: "#33251f" }),
];
export const WEAR = [
  wear(LOOKS[0]!, { top: 5, c1: "#f0b8c4", c2: "#6b5f86", c3: "#5d6b8c", bottom: 0 }),
  wear(LOOKS[1]!, { top: 3, c1: "#4d5b6e", c2: "#272b35", c3: "#3a3f4b", bottom: 0, acc: 3 }),
  wear(LOOKS[2]!, { top: 9, c1: "#a9cdb6", c2: "#4a5368", acc: 4 }),
  wear(LOOKS[3]!, { top: 2, c1: "#f2ede6", c2: "#8d6f9e", c3: "#8d6f9e", coat: 4, bottom: 7, shoes: 2 }),
  wear(LOOKS[4]!, { top: 0, c1: "#f3f1ec", c2: "#3a4254", c3: "#7fb6c9", coat: 8, bottom: 5 }),
  wear(LOOKS[5]!, { top: 4, c1: "#ffe2a8", c2: "#4a4d6b", c3: "#4a4d6b", coat: 1, bottom: 0, shoes: 2 }),
];
/** The colours of their rooms. */
export const TINT = [["#b88fb8", "#f6d5df"], ["#5b6d92", "#c9d3ea"], ["#5f9a94", "#d6ebdf"], ["#c98aa6", "#fbe0e8"], ["#6f8fbf", "#d8e6f6"], ["#c99a5f", "#fbead0"]] as const;
export const staffer = (i: number): Person => ({ id: 900001 + i, look: LOOKS[i]!, fit: WEAR[i]! });
