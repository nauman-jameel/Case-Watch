import sheetsFor from "./sheets.json";
import sprite from "./sprite.svg.txt?raw";

const sheets = import.meta.glob("./sheets/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const pages = import.meta.glob("./pages/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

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
  const hrefs = [...new Set([board, ...extra].flatMap((b) => sheetsFor[b] as string[]))];
  return (
    <>
      {hrefs.map((h) => (
        <style key={h} data-sheet={h}>
          {sheetByHref[h]}
        </style>
      ))}
      {[board, ...extra].map((b) => (
        <style key={b} data-board={b}>
          {pages[`./pages/${b}.css`]}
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
