/* Records dialogs, ported from the design boards:
   UploadDialog  RU-02 (empty), RU-03 (files), RU-04 (errors), RU-05 (done toast); BL-02 (bill), BL-03 (bill toast);
                 DC-03 / LS-06 (no patient yet: patient picker first).
   RespondDialog RU-08 (respond), RU-08b (partial), RU-08c (upload error), RU-08d (possible match).
   RecordViewer  RU-06 (view a record). */
import { useEffect, useRef, useState } from "react";
import { fmtShort, parse, type RecordDoc, type RecordRequest, type Uploader } from "../data";
import { useProvider } from "../store";
import { Icon, Modal } from "../ui";
import "../css/records.css";

export interface DoneProps { onClose: () => void; onDone: (toast: string) => void }

/* ---------- shared helpers (also used by the tabs and pages of this area) ---------- */

/** Tone of the "Uploaded by" tag and the From avatar (RU-01). */
export const UPLOADER_TONE: Record<Uploader, string> = { Attorney: "green", "Other provider": "amber", Facility: "slate", You: "purple" };

const IMG_EXT = ["jpg", "jpeg", "png", "dcm", "dicom"];
const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");
const isBillName = (name: string) => /^bill\b/i.test(name);

/** Icon and data-k for a document row (RU-01): bill, image or PDF. */
export function docKind(r: Pick<RecordDoc, "title" | "isBill">): { k: "bill" | "img" | "pdf"; icon: string } {
  if (r.isBill || isBillName(r.title)) return { k: "bill", icon: "receipt" };
  if (IMG_EXT.includes(extOf(r.title))) return { k: "img", icon: "image" };
  return { k: "pdf", icon: "file-text" };
}

/** "Ana Morales’s" */
export const possessive = (name: string) => `${name}’s`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------- file intake: real File objects, type and size checks (RU-04) ---------- */

const OK_EXT = ["pdf", "jpg", "jpeg", "png", "dcm", "dicom"];
const MAX_BYTES = 25 * 1024 * 1024;
const fmtBytes = (b: number) => (b >= 1024 * 1024 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

interface Item { key: string; name: string; meta: string; icon: string; error?: string; progress: number }
let itemSeq = 0;

function intake(f: File, billMode: boolean): Item {
  const ext = extOf(f.name);
  const type = ext ? ext.toUpperCase() : "File";
  let error: string | undefined;
  if (!OK_EXT.includes(ext)) error = "This file type isn’t supported. Use PDF, JPG, PNG or DICOM.";
  else if (f.size > MAX_BYTES || /large/i.test(f.name)) error = "Larger than 25 MB. Compress it or split the file.";
  const bill = billMode || isBillName(f.name);
  const icon = error && !OK_EXT.includes(ext) ? "file" : bill ? "receipt" : IMG_EXT.includes(ext) ? "image" : "file-text";
  const meta = `${type} · ${fmtBytes(f.size)}${!billMode && isBillName(f.name) ? " · Bill" : ""}`;
  return { key: `f${++itemSeq}`, name: f.name, meta, icon, error, progress: error ? 100 : 0 };
}

/** Files picked or dropped into a dialog, with a simulated upload progress bar (RU-03). */
function useFiles(billMode = false) {
  const [items, setItems] = useState<Item[]>([]);
  const uploading = items.some((i) => !i.error && i.progress < 100);
  useEffect(() => {
    if (!uploading) return;
    const t = setInterval(() => setItems((all) => all.map((i) => (i.error || i.progress >= 100 ? i : { ...i, progress: Math.min(100, i.progress + 18 + Math.round(Math.random() * 14)) }))), 160);
    return () => clearInterval(t);
  }, [uploading]);
  const add = (files: File[]) => files.length && setItems((all) => [...all, ...files.map((f) => intake(f, billMode))]);
  const remove = (key: string) => setItems((all) => all.filter((i) => i.key !== key));
  const good = items.filter((i) => !i.error);
  return { items, good, bad: items.length - good.length, add, remove };
}

function Dropzone({ onFiles }: { onFiles: (f: File[]) => void }) {
  const [drag, setDrag] = useState(false);
  return (
    <label
      className="dropzone"
      data-dragging={drag ? "" : undefined}
      onDragEnter={(e) => { e.preventDefault(); setDrag(true); }}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; if (!drag) setDrag(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles(Array.from(e.dataTransfer.files)); }}
    >
      <input type="file" className="sr-only" multiple onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <span className="dropzone-icon"><Icon name="upload" /></span>
      <span className="dropzone-text">
        <span className="dropzone-title">Drop files here or <span className="dropzone-action">browse</span></span>
        <span className="dropzone-hint">Treatment records, reports, referral forms, bills and imaging · up to 25 MB each</span>
      </span>
    </label>
  );
}

function FileList({ items, onRemove }: { items: Item[]; onRemove: (key: string) => void }) {
  if (!items.length) return null;
  return (
    <div className="hx-files">
      {items.map((it) => {
        const busy = !it.error && it.progress < 100;
        return (
          <div key={it.key} className="hx-f" data-bad={it.error ? "" : undefined}>
            <span className="hx-f-i"><Icon name={it.icon} /></span>
            <div className="hx-f-b">
              <b>{it.name}</b>
              {it.error ? <span className="bad">{it.error}</span> : <span>{it.meta}</span>}
              {busy && <div className="hx-bar"><i style={{ width: `${it.progress}%` }}></i></div>}
            </div>
            {it.error || busy ? (
              <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Remove ${it.name}`} onClick={() => onRemove(it.key)}><Icon name="x" /></button>
            ) : (
              <Icon name="circle-check" className="icon hx-ok" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function Header({ icon, tone, title, desc, onClose }: { icon: string; tone: string; title: string; desc: string; onClose: () => void }) {
  return (
    <div className="panel-header">
      <span className="panel-icon" data-tone={tone}><Icon name={icon} /></span>
      <div className="panel-heading">
        <h2 className="panel-title" id="rec-dt">{title}</h2>
        <p className="panel-desc">{desc}</p>
      </div>
      <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
    </div>
  );
}

/* ---------- RU-02..RU-05, BL-02, DC-03, LS-06 ---------- */

/** RU-02..RU-05 (records) or BL-02 (bill). With no patientId it shows a Patient field (DC-03, LS-06). */
export function UploadDialog({ onClose, onDone, patientId, mode = "records" }: DoneProps & { patientId?: string; mode?: "records" | "bill" }) {
  const s = useProvider();
  const bill = mode === "bill";
  const [pid, setPid] = useState(patientId ?? "");
  const p = s.patient(pid);
  const f = useFiles(bill);
  const n = f.items.length;
  const ready = f.good.length;

  const desc = !patientId
    ? bill ? "Choose the patient, then add the bill" : "Add records to a patient’s file"
    : `For ${p?.name ?? ""}${n ? ` · ${f.bad ? `${ready} of ${n} files ready` : plural(n, "file")}` : ""}`;

  const upload = () => {
    if (!p || !ready) return;
    const names = f.good.map((i) => i.name);
    const metas = f.good.map((i) => i.meta.replace(/ · Bill$/, ""));
    let msg: string;
    if (bill) {
      s.addBill(p.id, names, metas);
      msg = `${ready === 1 ? "Bill" : plural(ready, "bill")} added to ${possessive(p.name)} records`;
    } else {
      s.addRecords(p.id, names, { metas });
      msg = `${plural(ready, "file")} added to ${possessive(p.name)} records`;
    }
    onClose();
    onDone(msg);
  };

  return (
    <Modal onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rec-dt" data-size="lg">
        <Header icon="upload" tone="info" title="Upload records" desc={desc} onClose={onClose} />
        <div className="panel-body stack">
          {!patientId && (
            <div className="field">
              <label className="field-label" htmlFor="rec-patient">Patient <span className="field-req" aria-hidden="true">*</span></label>
              <div className="select">
                <select id="rec-patient" aria-label="Patient" value={pid} onChange={(e) => setPid(e.target.value)}>
                  <option value="">Select a patient</option>
                  {s.patients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <Icon name="chevron-down" />
              </div>
              <p className="field-hint">{bill ? "The bill is filed in this patient’s records." : "Choose whose records these are."}</p>
            </div>
          )}
          <Dropzone onFiles={f.add} />
          <FileList items={f.items} onRemove={f.remove} />
          {patientId && !bill && p && (
            <p className="field-hint">Files go straight into {possessive(p.name.split(" ")[0])} records. No category needed. The attorney reviews and sorts them.</p>
          )}
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!ready || !p} onClick={upload}>
            <Icon name="upload" />{ready ? `Upload ${plural(ready, "file")}` : "Upload"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- RU-08..RU-08d ---------- */

const STOP = new Set(["from", "with", "this", "that", "the", "and", "for", "results", "report", "records"]);
const words = (t: string) => t.toLowerCase().replace(/\.[a-z0-9]+$/, "").split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w));

/** RU-08d: one of your own uploads that may already answer a requested item. */
function possibleMatch(req: RecordRequest, docs: RecordDoc[]) {
  const want = words(req.title);
  const billOk = /bill/i.test(req.title);
  let best: { doc: RecordDoc; score: number } | null = null;
  for (const d of docs) {
    if (d.by !== "You" || (d.isBill && !billOk)) continue;
    const have = new Set(words(d.title));
    const score = want.filter((w) => have.has(w) || (w.startsWith("bill") && [...have].some((h) => h.startsWith("bill")))).length;
    if (score && (!best || score > best.score)) best = { doc: d, score };
  }
  return best?.doc;
}

const joinNames = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** RU-08..RU-08d: respond to the attorney's open record requests for a patient. */
export function RespondDialog({ onClose, onDone, patientId, requestIds }: DoneProps & { patientId: string; requestIds?: string[] }) {
  const s = useProvider();
  const p = s.patient(patientId);
  // The requests are fixed when the dialog opens, so they do not disappear while sending.
  const [reqs] = useState(() => (requestIds ? s.recordRequests.filter((r) => requestIds.includes(r.id) && r.status === "open") : s.openRequestsOf(patientId)));
  const [on, setOn] = useState<Set<string>>(() => new Set(reqs.map((r) => r.id)));
  const f = useFiles(false);
  const docsRef = useRef(s.recordsOf(patientId));

  if (!p) return null;
  const toggle = (id: string) => setOn((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const checked = reqs.filter((r) => on.has(r.id));
  const partial = checked.length < reqs.length;
  const names = joinNames([...new Set(reqs.map((r) => r.by))]);
  const match = checked.map((r) => ({ r, d: possibleMatch(r, docsRef.current) })).find((m) => m.d);
  const canSend = checked.length > 0 && f.good.length > 0 && f.bad === 0;

  const send = () => {
    if (!canSend) return;
    s.respondToRequests(checked.map((r) => r.id), f.good.map((i) => i.name), f.good.map((i) => i.meta.replace(/ · Bill$/, "")));
    onClose();
    onDone(`Records sent to ${joinNames([...new Set(checked.map((r) => r.by))])}`);
  };

  return (
    <Modal onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rec-dt" data-size="lg">
        <Header icon="clipboard-list" tone="warning" title="Upload requested documents" desc={`For ${p.name} · ${p.treatment}`} onClose={onClose} />
        <div className="panel-body stack">
          <div className="alert" data-tone="warning" role="status">
            <Icon name="clipboard-list" />
            <div className="alert-content">
              <div className="alert-title">{names} requested these records for {p.name}</div>
              <div>{partial ? "You can send what you have now — anything left unchecked stays open as part of this request." : "Upload them here. The request closes when you send."}</div>
            </div>
          </div>
          {match?.d && (
            <div className="alert" data-tone="warning" role="status">
              <Icon name="circle-alert" />
              <div className="alert-content">
                <div className="alert-title">{match.r.title} may already be on file</div>
                <div>{match.d.title} was uploaded {fmtShort(match.d.date)} — check it before sending a duplicate.</div>
              </div>
            </div>
          )}
          {reqs.length > 0 && (
            <div className="hx-pick">
              {reqs.map((r) => {
                const isOn = on.has(r.id);
                return (
                  <div
                    key={r.id}
                    className="hx-pk"
                    role="checkbox"
                    aria-checked={isOn}
                    tabIndex={0}
                    onClick={() => toggle(r.id)}
                    onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(r.id); } }}
                  >
                    <span className="hx-cb" data-on={isOn ? "" : undefined}><Icon name="check" /></span>
                    {r.title}
                    {!isOn && <> <small>Not ready yet</small></>}
                  </div>
                );
              })}
            </div>
          )}
          <Dropzone onFiles={f.add} />
          <FileList items={f.items} onRemove={f.remove} />
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!canSend} onClick={send}>
            <Icon name="send" />{partial && checked.length ? `Send ${checked.length} of ${reqs.length}, keep request open` : "Send records"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- RU-06 ---------- */

const fmtFull = (iso: string) => `${fmtShort(iso)}, ${parse(iso).getFullYear()}`;

/** RU-06: view a record. */
export function RecordViewer({ recordId, onClose, onToast }: { recordId: string; onClose: () => void; onToast?: (t: string) => void }) {
  const s = useProvider();
  const r = s.records.find((x) => x.id === recordId);
  if (!r) return null;
  const p = s.patient(r.patientId);
  const size = r.meta.split(" · ").slice(0, 2).join(" · ");
  return (
    <Modal onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rec-dt" data-size="lg">
        <Header icon={docKind(r).icon} tone="info" title={r.title} desc={`Shared in ${p ? possessive(p.name) : "the patient’s"} records · View only`} onClose={onClose} />
        <div className="panel-body stack">
          <div className="hx-pv">
            <div className="hx-pg"><i className="h"></i><i></i><i></i><i style={{ width: "80%" }}></i><i></i><i style={{ width: "55%" }}></i><i></i><i></i><i style={{ width: "70%" }}></i></div>
          </div>
          <dl className="hx-kv">
            <dt>Uploaded by</dt>
            <dd>{r.from} <span className="rv-tag" data-tone={UPLOADER_TONE[r.by]} style={{ marginLeft: 6 }}>{r.by}</span></dd>
            <dt>Date</dt>
            <dd>{fmtFull(r.date)}</dd>
            <dt>Size</dt>
            <dd>{size}</dd>
          </dl>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" onClick={() => { onToast?.(`Downloading ${r.title}`); onClose(); }}><Icon name="download" />Download</button>
        </div>
      </div>
    </Modal>
  );
}
