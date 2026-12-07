import { use, useEffect, useState } from "react";
import sheetsFor from "./sheets.json";
import sprite from "./sprite.svg.txt?raw";

const sheets = import.meta.glob("./sheets/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
/* Board page styles are split into one chunk per board and fetched on demand, so the app does not ship all of them up front. */
const pageLoaders = import.meta.glob("./pages/*.css", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;
const loaded = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

function loadBoard(b: string): Promise<string> {
  let p = pending.get(b);
  if (!p) {
    const loader = pageLoaders[`./pages/${b}.css`];
    p = (loader ? loader() : Promise.resolve("")).then((css) => (loaded.set(b, css), css));
    pending.set(b, p);
  }
  return p;
}

type Tracked = Promise<unknown> & { status?: string; value?: unknown };
const groups = new Map<string, Tracked>();
/** One stable promise per set of boards, so a suspended render resumes with the same promise. */
function loadBoards(boards: string[]) {
  const key = boards.join("|");
  let p = groups.get(key);
  if (!p) {
    const t: Tracked = Promise.all(boards.map(loadBoard));
    t.status = "pending";
    /* React reads status/value off a promise, so a settled one resumes at once instead of suspending again. */
    t.then(() => { t.status = "fulfilled"; t.value = undefined; });
    groups.set(key, (p = t));
  }
  return p;
}

/** After the first screen is up, fetch the remaining board styles in the background, so later dialogs and steps never wait. */
let preloadStarted = false;
function preloadAll() {
  if (preloadStarted) return;
  preloadStarted = true;
  const names = Object.keys(pageLoaders).map((k) => k.slice("./pages/".length, -".css".length));
  const idle = (cb: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(cb) : setTimeout(cb, 200));
  const next = () => {
    const batch = names.splice(0, 8);
    if (batch.length) Promise.all(batch.map(loadBoard)).then(() => idle(next));
  };
  idle(next);
}

const sheetByHref: Record<string, string> = {
  "ds/sina/tokens.css": sheets["./sheets/tokens.css"],
  "ds/sina/components/bundle.css": sheets["./sheets/bundle.css"],
  "revamp.css": sheets["./sheets/revamp.css"],
  "flows.css": sheets["./sheets/flows.css"],
  "review.css": sheets["./sheets/review.css"],
  "treatment.css": sheets["./sheets/treatment.css"],
  "mobile.css": sheets["./sheets/mobile.css"],
  /* The app carries these rules itself (index.css), so the design's attorney-sync sheet is not loaded. */
  "attorney-sync.css": "",
};

export type Board = keyof typeof sheetsFor;

/** Renders the exact stylesheets a design board links, followed by that board's own page styles. */
export function DesignStyles({ board, extra = [] }: { board: Board; extra?: Board[] }) {
  const boards = [...new Set<string>([board, ...extra])];
  /* Wait for this screen's styles before showing it (route changes keep the previous screen up meanwhile). */
  use(loadBoards(boards) as Promise<unknown>);
  useEffect(preloadAll, []);
  const hrefs = [...new Set([board, ...extra].flatMap((b) => sheetsFor[b] as string[]))];
  return (
    <>
      {hrefs.map((h) => (
        <style key={h} data-sheet={h}>
          {sheetByHref[h]}
        </style>
      ))}
      {boards.map((b) => (
        <style key={b} data-board={b}>
          {loaded.get(b)}
        </style>
      ))}
    </>
  );
}

/** Page styles of extra boards for an in-page piece such as a dialog. It never suspends the page: styles not fetched yet
    (rare, as they preload in the background) are added the moment they arrive. */
export function BoardStyles({ boards }: { boards: Board[] }) {
  const [, rerender] = useState(0);
  const missing = boards.filter((b) => !loaded.has(b));
  useEffect(() => {
    if (missing.length) loadBoards(missing).then(() => rerender((n) => n + 1));
  }, [missing.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {boards.map((b) => (
        <style key={b} data-board={b}>
          {loaded.get(b) ?? ""}
        </style>
      ))}
    </>
  );
}

export function IconSprite() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: "none" }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: sprite }}
    />
  );
}

export function Icon({ name, className = "icon", style }: { name: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} aria-hidden="true" style={style}>
      <use href={`#i-${name}`} />
    </svg>
  );
}

/** Stylesheets for the add-patient flow modals: step 1 patient, step 2 case (body map), step 3 assign provider. */
export function dialogBoards(kind?: string): Board[] {
  if (!kind) return [];
  if (kind === "case" || kind === "start") return ["FL-P05-Add-patient", "FL-P05b-Add-patient-optional-ze8p"];
  if (kind === "treatment") return ["FL-P05-Add-patient", "FL-P05c-Assign-provider-gnhb"];
  return ["FL-P05-Add-patient"];
}
