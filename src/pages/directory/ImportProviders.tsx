import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DirectoryShell } from "../../components/DirectoryShell";
import { useEscape } from "../../components/AppShell";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import { useDirectory } from "../../lib/directory-context";
import { SPECIALTIES, demoImportRows, initials, validateImportRow, type ImportRow } from "../../lib/directory-data";

type Step = "upload" | "checking" | "map" | "preview" | "importing" | "failed";
type Filter = "ready" | "listed" | "fix";

const FIELDS = ["Provider name", "Specialty", "Clinic name", "Address / Location", "Phone number", "Email address", "Services offered"];
const COLUMNS = ["Provider", "Specialty", "Clinic", "Location", "Phone", "Email", "Services"];
const TEMPLATE = [
  COLUMNS.join(","),
  `"Dr. Jane Doe",Orthopedics,"Example Ortho Clinic","100 Main St, Austin, TX 78701",(512) 555-0100,jane@exampleortho.com,"Joint injections; Fracture care"`,
  `"Dr. John Roe",Chiropractic,"Example Chiropractic","200 Oak Ave, Round Rock, TX 78664",(512) 555-0101,john@examplechiro.com,"Spinal adjustment"`,
].join("\n");

function CsvIcon({ id = "csvG", w = 40, h = 48 }: { id?: string; w?: number; h?: number }) {
  return (
    <svg viewBox="0 0 40 48" width={w} height={h} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "color-mix(in srgb,var(--fg-accent) 62%,#fff)" }} /><stop offset="1" style={{ stopColor: "var(--fg-accent)" }} /></linearGradient></defs>
      <path d="M7 1h18l14 14v26a6 6 0 0 1-6 6H7a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6z" fill={`url(#${id})`} />
      <path d="M25 1v9a5 5 0 0 0 5 5h9z" style={{ fill: "color-mix(in srgb,var(--fg-accent) 30%,#fff)" }} />
      <text x="20" y="36" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="10" fontWeight="700" fill="#fff">CSV</text>
    </svg>
  );
}

function Check({ checked, indeterminate, label, onChange }: { checked: boolean; indeterminate?: boolean; label: string; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!indeterminate; }, [indeterminate]);
  return (
    <label className="check">
      <input ref={ref} type="checkbox" className={indeterminate ? "is-ind" : undefined} aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="check-box"><Icon name="check" className="icon i-check" /><Icon name="minus" className="icon i-minus" /></span>
    </label>
  );
}

function HowTo({ onTemplate }: { onTemplate: () => void }) {
  return (
    <div className="imx-tpl">
      <span className="imx-tic"><Icon name="file-text" /></span>
      <div className="imx-tt">
        <b>How to import</b>
        <ol>
          <li>Download the CSV template</li>
          <li>Delete the sample rows and add your providers, one per row</li>
          <li>Upload the filled CSV</li>
          <li>Map your columns and check the values</li>
          <li>Import the providers</li>
        </ol>
      </div>
      <button type="button" className="btn btn-secondary" onClick={onTemplate}><Icon name="download" /> Download template</button>
    </div>
  );
}

export default function ImportProviders() {
  const navigate = useNavigate();
  const { importRows } = useDirectory();
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [fileErr, setFileErr] = useState("");
  const [drag, setDrag] = useState(false);
  const [map, setMap] = useState<string[]>(COLUMNS);
  const [mapTried, setMapTried] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [filter, setFilter] = useState<Filter>("ready");
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [templateNote, setTemplateNote] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ready = rows.filter((r) => r.state === "ready");
  const listed = rows.filter((r) => r.state === "listed");
  const fix = rows.filter((r) => r.state === "fix");
  const shown = rows.filter((r) => r.state === filter);
  const stepIdx = step === "upload" || step === "checking" ? 0 : step === "map" ? 1 : 2;

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "case-watch-providers-template.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setTemplateNote(true);
  }

  function pick(f: File | undefined) {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setFileErr(`${f.name} is not a CSV file. Upload a .csv file.`); return; }
    if (f.size === 0) { setFileErr(`${f.name} is empty. Add at least one provider row and upload it again.`); return; }
    if (f.size > 5 * 1024 * 1024) { setFileErr(`${f.name} is larger than 5 MB. Split it into smaller files.`); return; }
    setFileErr("");
    setFile({ name: f.name, size: f.size });
    setStep("checking");
  }

  useEffect(() => {
    if (step !== "checking") return;
    const t = setTimeout(() => { setRows(demoImportRows()); setStep("map"); }, 1400);
    return () => clearTimeout(t);
  }, [step]);

  useEffect(() => {
    if (step !== "importing" || confirmCancel) return;
    if (progress >= ready.length) {
      const t = setTimeout(() => {
        importRows(ready);
        const skipped = listed.length;
        navigate("/directory/providers", { state: { toast: { title: `${ready.length} providers imported`, text: skipped ? `${skipped} already listed, skipped` : undefined } } });
      }, 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setProgress((p) => Math.min(ready.length, p + 3)), 120);
    return () => clearTimeout(t);
  }, [step, progress, confirmCancel]);

  function startOver() { setStep("upload"); setFile(null); setRows([]); setSel(new Set()); setMap(COLUMNS); setMapTried(false); setFilter("ready"); }
  function discard() { navigate("/directory/providers"); }

  const missing = map.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);
  function continueMap() {
    setMapTried(true);
    if (missing.length) return;
    setFilter(fix.length ? "fix" : "ready");
    setSel(new Set());
    setStep("preview");
  }

  function updateRow(rowNo: number, patch: Partial<ImportRow>) {
    setRows((list) => list.map((r) => (r.row === rowNo ? { ...r, ...patch } : r)));
  }
  function revalidate(rowNo: number) {
    setRows((list) => list.map((r) => {
      if (r.row !== rowNo) return r;
      const problem = validateImportRow(r);
      return problem ? { ...r, problem } : { ...r, problem: undefined, state: "ready" };
    }));
  }
  function deleteRows(ids: Set<number>) {
    setRows((list) => list.filter((r) => !ids.has(r.row)));
    setSel(new Set());
  }

  const allSel = shown.length > 0 && shown.every((r) => sel.has(r.row));
  const someSel = shown.some((r) => sel.has(r.row));
  const toggleAll = (v: boolean) => setSel(v ? new Set(shown.map((r) => r.row)) : new Set());
  const toggle = (id: number, v: boolean) => setSel((s) => { const n = new Set(s); if (v) n.add(id); else n.delete(id); return n; });

  useEffect(() => { if (step === "preview" && filter === "fix" && !fix.length) setFilter("ready"); }, [fix.length]);

  const banner = useMemo(() => {
    if (filter === "fix") return { bg: "#FDF0EE", text: <><b style={{ fontWeight: 600 }}>{fix.length} row{fix.length === 1 ? " needs" : "s need"} fixing.</b> Fix each value and update the row, or delete the rows.</> };
    if (filter === "listed") return { bg: "#FDF6E7", text: <><b style={{ fontWeight: 600 }}>{listed.length} row{listed.length === 1 ? " is" : "s are"} already in your directory.</b> They are matched by email and skipped, not duplicated.</> };
    const attention = listed.length + fix.length;
    return { bg: "var(--bg-primary-faint)", text: <><b style={{ fontWeight: 600 }}>{ready.length} of {rows.length} rows are ready to import.</b>{attention ? ` ${attention} row${attention === 1 ? " needs" : "s need"} attention: ${listed.length} already listed and ${fix.length} need fixing.` : " Every row is ready."}</> };
  }, [filter, rows]);

  const stepper = (
    <ol className="stepper imx-steps" data-orientation="horizontal" aria-label="Import steps">
      {["Upload file", "Map columns", "Preview import"].map((s, i) => (
        <li key={s} className="step" data-state={i < stepIdx ? "done" : i === stepIdx ? "current" : "upcoming"} aria-current={i === stepIdx ? "step" : undefined}>
          <span className="step-marker">{i < stepIdx ? <Icon name="check" /> : i + 1}</span>
          <span className="step-text"><span className="step-title">{s}</span></span>
        </li>
      ))}
    </ol>
  );

  const dropzone = (
    <>
      <label
        className="dropzone"
        aria-invalid={fileErr ? true : undefined}
        data-drag={drag ? "" : undefined}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
      >
        <input ref={fileRef} type="file" accept=".csv" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        <span className="dropzone-icon imx-csv"><CsvIcon /></span>
        <span className="dropzone-text">
          <span className="dropzone-title">Drop a CSV file here or <span className="dropzone-action">browse</span></span>
          <span className="dropzone-hint">.csv, up to 5 MB</span>
        </span>
        <span className="btn btn-secondary" data-size="sm"><Icon name="upload" /> Upload file</span>
      </label>
      {fileErr && <span className="imx-err" role="alert"><Icon name="circle-alert" /><span className="imx-err-t">{fileErr}</span></span>}
      {templateNote && !fileErr && <span className="imx-err" role="status" style={{ color: "var(--fg-success, #2f7a4f)" }}><Icon name="circle-check" /><span className="imx-err-t">Template downloaded. Fill it in, then upload it here.</span></span>}
    </>
  );

  const progressBlock = (
    <div className="imx-ld">
      <div className="imx-flow">
        <span className="imx-node"><CsvIcon id="csvL" w={48} h={58} /></span>
        <span className="imx-pipe" aria-hidden="true"><i></i><i></i><i></i></span>
        <span className="imx-node">
          <svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true">
            <defs><linearGradient id="tbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "color-mix(in srgb,var(--fg-accent) 62%,#fff)" }} /><stop offset="1" style={{ stopColor: "var(--fg-accent)" }} /></linearGradient></defs>
            <rect x="2" y="4" width="44" height="40" rx="8" fill="url(#tbG)" />
            <rect x="2" y="4" width="44" height="11" rx="8" fill="#fff" opacity=".28" />
            <path d="M2 15h44M2 25h44M2 35h44M17 15v29M32 15v29" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />
          </svg>
        </span>
      </div>
      <h2>Importing providers</h2>
      <div className="progress imx-prog" role="progressbar" aria-valuemin={0} aria-valuemax={ready.length} aria-valuenow={progress} aria-label={`${progress} of ${ready.length} providers imported`}>
        <div className="progress-bar" style={{ "--_value": `${ready.length ? Math.round((progress / ready.length) * 100) : 0}%` } as React.CSSProperties}></div>
      </div>
      <span className="imx-lc">{progress} of {ready.length}</span>
      <button type="button" className="btn btn-ghost" onClick={() => setConfirmCancel(true)}>Cancel import</button>
    </div>
  );

  return (
    <>
      <DesignStyles board="DK-05-Import-preview" />
      <DirectoryShell
        overlay={
          <>
            {confirmCancel && (
              <CancelDialog
                title="Cancel import?"
                text={`${progress} of ${ready.length} providers are imported so far. Cancelling stops the import and nothing is added.`}
                keep="Keep importing"
                stop="Cancel import"
                onKeep={() => setConfirmCancel(false)}
                onStop={() => { setConfirmCancel(false); setStep("preview"); setProgress(0); }}
              />
            )}
            {confirmDiscard && (
              <CancelDialog
                title="Discard import?"
                text="The file and any fixes you made are discarded. Nothing is added to your directory."
                keep="Keep editing"
                stop="Discard import"
                onKeep={() => setConfirmDiscard(false)}
                onStop={discard}
              />
            )}
          </>
        }
      >
        <main className="page imx">
          <div className="imx-top">
            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Back to providers" onClick={() => (rows.length ? setConfirmDiscard(true) : discard())}><Icon name="arrow-left" /></button>
            <span className="imx-file">{file && step !== "upload" ? file.name : "Import providers"}</span>
          </div>
          {step !== "importing" && step !== "failed" && stepper}

          <div className="imx-body">
            {step === "upload" && (
              <div className="imx-up">
                <h2>Upload a CSV file</h2>
                {dropzone}
                <HowTo onTemplate={downloadTemplate} />
              </div>
            )}
            {step === "checking" && file && (
              <div className="imx-up">
                <h2>Upload a CSV file</h2>
                <div className="imx-fl">
                  <Icon name="loader" />
                  <div className="imx-ft"><b>{file.name}</b><span>CSV · {Math.max(1, Math.round(file.size / 1024))} KB · Checking rows</span></div>
                </div>
                <HowTo onTemplate={downloadTemplate} />
              </div>
            )}
            {step === "map" && (
              <div className="imx-map">
                <div className="imx-mapl" role="list">
                  <div className="imx-row" data-head=""><span>Case Watch fields</span><span></span><span>File columns</span></div>
                  {FIELDS.map((f, i) => {
                    const bad = mapTried && !map[i];
                    return (
                      <div className="imx-row" role="listitem" key={f}>
                        <b>{f} <span className="field-req" aria-hidden="true">*</span></b>
                        <Icon name="arrow-right" />
                        <div className="imx-fld">
                          <div className="select" data-size="sm">
                            <select aria-label={`File column for ${f}`} aria-invalid={bad || undefined} value={map[i]} onChange={(e) => setMap((m) => m.map((x, j) => (j === i ? e.target.value : x)))}>
                              <option value="">Select column</option>
                              {COLUMNS.map((c) => <option key={c}>{c}</option>)}
                            </select>
                            <Icon name="chevron-down" />
                          </div>
                          {bad && <span className="fl-err" style={{ marginTop: 4 }}><Icon name="circle-alert" /> Choose a column for {f.toLowerCase()}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {step === "preview" && (
              <div className="imx-pv">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-16)", marginBottom: "var(--space-16)" }}>
                  <div className="fl-sum" role="group" aria-label="Filter rows">
                    {([["ready", ready.length, undefined, "ready"], ["listed", listed.length, "warning", "already listed"], ["fix", fix.length, "danger", "need fixing"]] as const).map(([k, n, tone, label]) => (
                      <button key={k} type="button" className="fl-chip" data-tone={tone} aria-pressed={filter === k} aria-current={filter === k ? "true" : undefined} onClick={() => { setFilter(k); setSel(new Set()); }}>
                        <Icon name="check" /><b>{n}</b> {label}
                      </button>
                    ))}
                  </div>
                  {sel.size > 0 && (
                    <button type="button" className="btn btn-danger im-del" data-size="sm" onClick={() => deleteRows(sel)}><Icon name="trash" /><span className="im-del-t">Delete {sel.size} row{sel.size === 1 ? "" : "s"}</span></button>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, minHeight: 56, boxSizing: "border-box", padding: "12px 16px", marginBottom: "var(--space-12)", borderRadius: "var(--radius-lg)", background: banner.bg, font: "var(--text-body-base)" }}>
                  <span>{banner.text}</span>
                  {filter !== "ready" && shown.length > 0 && (
                    <button type="button" className="btn btn-danger" data-size="sm" onClick={() => deleteRows(new Set(shown.map((r) => r.row)))}><Icon name="trash" />Delete all {shown.length}</button>
                  )}
                </div>
                {shown.length === 0 ? (
                  <div className="pm-empty" style={{ padding: "32px 24px" }}>
                    <Icon name="circle-check" />
                    <h3>{filter === "ready" ? "No rows are ready yet" : "Nothing left here"}</h3>
                    <p>{filter === "ready" ? "Fix the rows that need it, or start over with another file." : "Every row in this group has been fixed or deleted."}</p>
                  </div>
                ) : (
                  <div className="table-card">
                    <div className="table-scroll" tabIndex={0} role="region" aria-label="Providers to import">
                      <table className="table">
                        <thead>
                          <tr>
                            <th scope="col" className="col-check"><Check checked={allSel} indeterminate={!allSel && someSel} label="Select all rows" onChange={toggleAll} /></th>
                            {filter !== "ready" && <th scope="col"><Icon name="file-text" />Row</th>}
                            <th scope="col"><Icon name="user" />Provider</th>
                            <th scope="col"><Icon name="stethoscope" />Specialty</th>
                            {filter === "ready" ? <th scope="col"><Icon name="map-pin" />Location</th> : <th scope="col"><Icon name="phone" />Contact details</th>}
                            {filter === "ready" ? <th scope="col"><Icon name="list" />Services</th> : <th scope="col"><Icon name="map-pin" />Location</th>}
                            {filter === "ready" ? <th scope="col"><Icon name="circle-check" />Status</th> : <th scope="col"><span className="sr-only">{filter === "fix" ? "Actions" : "Status"}</span></th>}
                          </tr>
                        </thead>
                        <tbody>
                          {shown.map((r) => (
                            <PreviewRow key={r.row} r={r} filter={filter} selected={sel.has(r.row)} onSelect={(v) => toggle(r.row, v)} onEdit={(patch) => updateRow(r.row, patch)} onUpdate={() => revalidate(r.row)} />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
            {step === "importing" && progressBlock}
            {step === "failed" && (
              <div className="imx-ld">
                <span className="imx-fail"><Icon name="circle-alert" /></span>
                <h2>Import failed</h2>
                <span className="imx-lc">Nothing was imported. Your directory is unchanged.</span>
                <div style={{ display: "flex", gap: "var(--space-8)" }}>
                  <button type="button" className="btn btn-ghost" onClick={discard}>Discard import</button>
                  <button type="button" className="btn btn-primary" onClick={() => { setProgress(0); setStep("importing"); }}><Icon name="refresh-cw" />Try again</button>
                </div>
              </div>
            )}
          </div>

          {(step === "upload" || step === "checking" || step === "map" || step === "preview") && (
            <div className="imx-foot">
              <button type="button" className="btn btn-ghost imx-discard" onClick={() => (rows.length ? setConfirmDiscard(true) : discard())}>Discard import</button>
              {(step === "map" || step === "preview") && <button type="button" className="btn btn-secondary" onClick={startOver}>Start over</button>}
              {step === "preview" ? (
                <button type="button" className="btn btn-primary" disabled={!ready.length} onClick={() => { setProgress(0); setStep(file && /fail/i.test(file.name) ? "failed" : "importing"); }}>
                  Import {ready.length} provider{ready.length === 1 ? "" : "s"}
                </button>
              ) : (
                <button type="button" className="btn btn-primary" disabled={step !== "map"} onClick={continueMap}>Continue</button>
              )}
            </div>
          )}
        </main>
      </DirectoryShell>
    </>
  );
}

function PreviewRow({ r, filter, selected, onSelect, onEdit, onUpdate }: { r: ImportRow; filter: Filter; selected: boolean; onSelect: (v: boolean) => void; onEdit: (p: Partial<ImportRow>) => void; onUpdate: () => void }) {
  const fixInput = (key: "phone" | "name" | "specialty" | "email", type: string, placeholder: string) => (
    <div className="imx-fld">
      <div className="input imx-inv" data-size="sm">
        {key === "specialty" ? (
          <select aria-label="Specialty" aria-invalid="true" value={(SPECIALTIES as readonly string[]).includes(r.specialty) ? r.specialty : ""} onChange={(e) => onEdit({ specialty: e.target.value })} style={{ all: "unset", flex: 1 }}>
            <option value="">{r.specialty} (choose one)</option>
            {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
          </select>
        ) : (
          <input type={type} value={r[key]} placeholder={placeholder} aria-label={placeholder} aria-invalid="true" onChange={(e) => onEdit({ [key]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && onUpdate()} />
        )}
      </div>
      <span className="fl-err"><Icon name="circle-alert" />{r.problem?.message}</span>
    </div>
  );
  const bad = r.problem?.key;
  const who = (
    <div className="cell-primary">
      <span className="avatar" data-size="sm" data-tone="brand">{r.name ? initials(r.name) : "—"}</span>
      {bad === "name" ? (
        <div className="imx-fld">{fixInput("name", "text", "Provider name")}<span className="cell-secondary">{r.clinic}</span></div>
      ) : (
        <span className="at-cell2"><span>{r.name}</span><span className="cell-secondary">{r.clinic}</span></span>
      )}
    </div>
  );
  const loc = <span className="pl-loc"><span className="badge">{r.city}</span></span>;
  const check = <td className="col-check"><Check checked={selected} label={`Select ${r.name || `row ${r.row}`}`} onChange={onSelect} /></td>;

  if (filter === "ready") {
    return (
      <tr aria-selected={selected} data-st="ready">
        {check}
        <td>{who}</td>
        <td>{r.specialty}</td>
        <td>{loc}</td>
        <td><span className="badge">{r.services[0]}</span>{r.services.length > 1 && <> <span className="badge" data-tone="brand">+{r.services.length - 1}</span></>}</td>
        <td><span className="badge" data-tone="success">Ready</span></td>
      </tr>
    );
  }
  return (
    <tr className={filter === "fix" ? "imx-bad" : undefined} aria-selected={selected}>
      {check}
      <td className="cell-secondary">{r.row}</td>
      <td>{who}</td>
      <td>{bad === "specialty" ? fixInput("specialty", "text", "Specialty") : <span className="cell-secondary">{r.specialty}</span>}</td>
      <td>
        {bad === "phone" ? (
          <div className="imx-fld">{fixInput("phone", "tel", "(000) 000-0000")}<span className="cell-secondary">{r.email}</span></div>
        ) : bad === "email" ? (
          <div className="imx-fld"><span>{r.phone}</span>{fixInput("email", "email", "name@clinic.com")}</div>
        ) : (
          <span className="at-cell2"><span>{r.phone}</span><span className="cell-secondary">{r.email}</span></span>
        )}
      </td>
      <td>{loc}</td>
      <td style={{ textAlign: "right" }}>
        {filter === "fix" ? (
          <button type="button" className="btn btn-secondary im-rupd" data-size="sm" onClick={onUpdate}><Icon name="refresh-cw" />Update</button>
        ) : (
          <span className="badge" data-tone="warning">Already listed</span>
        )}
      </td>
    </tr>
  );
}

function CancelDialog({ title, text, keep, stop, onKeep, onStop }: { title: string; text: string; keep: string; stop: string; onKeep: () => void; onStop: () => void }) {
  useEscape(onKeep);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onKeep()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="im-cx" data-size="sm" style={{ "--_w": "480px" } as React.CSSProperties}>
        <div className="panel-header">
          <span className="panel-icon" data-tone="danger"><Icon name="circle-alert" /></span>
          <div className="panel-heading"><h2 className="panel-title" id="im-cx">{title}</h2><p className="panel-desc">{text}</p></div>
          <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onKeep}><Icon name="x" /></button>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onKeep}>{keep}</button>
          <button type="button" className="btn btn-danger" onClick={onStop}>{stop}</button>
        </div>
      </div>
    </div>
  );
}
