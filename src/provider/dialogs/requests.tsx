/* Orders, referrals and procedures: the request dialogs and the request detail side panel.
   Ported from the boards OR-03, LS-05, OR-08 (place / revise an order), RF-01 + RF-02 (request a referral),
   PR-04 + PA-12 (schedule a procedure / propose a new date), RF-11 (schedule the initial appointment of a received
   referral), RF-12 (mark treatment as completed) and the detail panels OR-06..OR-15, RF-04..RF-09, LS-07b, PR-08, PR-09. */
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { BoardStyles, type Board } from "../../design/DesignStyles";
import {
  BODY_PARTS, ME, ORDER_TYPES, REFERRAL_PROVIDERS, TIME_SLOTS, TODAY, addDays, fmtDay, fmtShort, pcOf,
  type Request,
} from "../data";
import { useProvider } from "../store";
import { Icon, Modal, RvDropdown, pickFiles, useEscape } from "../ui";
import { CreateAppointmentDialog } from "./appointments";
import { RecordViewer } from "./records";

export interface DoneProps { onClose: () => void; onDone: (toast: string) => void }

/* ------------------------------------------------------------------ shared helpers */

/** Loads the page styles of the boards a request screen was ported from. The shared sheets (tokens, bundle, revamp)
    are already on every provider page, so only the boards' own page CSS is added, while the screen is mounted. */
export function RequestStyles({ boards }: { boards: Board[] }) {
  return <BoardStyles boards={boards} />;
}

const SHE: Record<string, string> = { "Alicia Reyes": "she" };
const pronoun = (name: string) => SHE[name] ?? "he";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const first = (name: string) => name.split(" ")[0];
const providerInfo = (name?: string) => REFERRAL_PROVIDERS.find((p) => p.name === name);
/** Drive distance shown in the provider picker (RF-01). */
const DISTANCE: Record<string, string> = {
  "Texas Spine Network": "3.1 mi", "San Antonio Spine Center": "79 mi", "North Texas Orthopedics": "195 mi",
  "Gulf Coast Pain Care": "165 mi", "Dallas Physical Therapy Alliance": "192 mi", "Houston Neurology Group": "162 mi",
};

type Seg = "done" | "current" | "upcoming" | "error";
type Tone = { tone: string; icon?: string; label: string };

function labelsOf(r: Request): string[] {
  if (r.kind === "Order") {
    const eq = r.orderType === "Medical equipment";
    return ["Placed", "Attorney approval", "Assigned to facility", eq ? "Shipped" : "Scheduled", eq ? "Delivered" : "Completed", "Results uploaded"];
  }
  if (r.kind === "Referral") return ["Created", "Attorney approval", "Scheduled", "Fulfilled", "Follow-up scheduled", "Treatment completed"];
  return ["Requested", "Attorney approval", "Scheduled", "Completed"];
}

/** Where a request sits in its pipeline: the current step index, and whether it failed there. */
function stepOf(r: Request): { idx: number; error: boolean; complete: boolean } {
  const s = r.status;
  if (s === "completed") return { idx: 99, error: false, complete: true };
  if (s === "rejected") return { idx: 1, error: true, complete: false };
  if (s === "pending" || s === "date-passed") return { idx: 1, error: false, complete: false };
  if (r.kind === "Order") {
    if (s === "assigned" || s === "awaiting-facility") return { idx: 2, error: false, complete: false };
    return { idx: 3, error: s === "missed", complete: false };
  }
  if (r.kind === "Referral") {
    if (s === "awaiting-provider" || s === "needs-scheduling" || s === "scheduled") return { idx: 2, error: false, complete: false };
    if (s === "fulfilled" || s === "no-show") return { idx: 3, error: s === "no-show", complete: false };
    return { idx: 4, error: false, complete: false };
  }
  if (s === "needs-scheduling") return { idx: 2, error: false, complete: false };
  return { idx: 3, error: false, complete: false };
}

/** The four or six step segments on a request row (OR-01, OR-11, RF-09, PR-02). */
export function RequestSteps({ r }: { r: Request }) {
  const labels = labelsOf(r);
  const { idx, error, complete } = stepOf(r);
  const segs: Seg[] = labels.map((_, i) => (complete || i < idx ? "done" : i === idx ? (error ? "error" : "current") : "upcoming"));
  const sub = complete ? (r.kind === "Procedure" ? "Completed" : labels[labels.length - 1]) : labels[idx];
  const aria = complete
    ? `Complete: ${r.kind === "Procedure" ? "Attended" : labels[labels.length - 1]}`
    : `Step ${idx + 1} of ${labels.length}: ${idx === 1 ? "Approval" : labels[idx]}`;
  return (
    <div className="row" role="group" aria-label={aria} style={{ gap: "var(--space-8)", flex: "0 1 300px", minWidth: 0, whiteSpace: "nowrap" }}>
      <span className="rq-seg" aria-hidden="true">{segs.map((s, i) => <i key={i} data-s={s}></i>)}</span>
      <span className="at-ph-sub">{sub}</span>
    </div>
  );
}

const when = (r: Request, d?: string) => (d ? `${fmtShort(d)}${r.time ? `, ${r.time}` : ""}` : "");

/** Row badge on the patient's Requests tab. */
export function rowBadge(r: Request): Tone {
  const d = r.eventDate ? fmtShort(r.eventDate) : "";
  if (r.kind === "Order") {
    switch (r.status) {
      case "pending": return { tone: "warning", icon: "clock", label: "Pending approval" };
      case "rejected": return { tone: "danger", icon: "circle-x", label: "Rejected by attorney" };
      case "assigned": return { tone: "brand", icon: "building-2", label: "Assigned to facility" };
      case "awaiting-facility": return { tone: "neutral", icon: "clock", label: "Awaiting facility onboarding" };
      case "scheduled": return { tone: "brand", icon: "calendar-check", label: `Scheduled ${when(r, r.eventDate)}` };
      case "shipped": return { tone: "brand", icon: "truck", label: `Shipped ${d}` };
      case "missed": return { tone: "danger", icon: "circle-alert", label: "Missed, attorney notified" };
      default: return { tone: "success", icon: "circle-check", label: "Results uploaded" };
    }
  }
  if (r.kind === "Referral") {
    switch (r.status) {
      case "pending": return { tone: "warning", icon: "clock", label: "Pending approval" };
      case "rejected": return { tone: "danger", icon: "circle-x", label: "Rejected by attorney" };
      case "awaiting-provider": return { tone: "neutral", icon: "clock", label: "Awaiting provider onboarding" };
      case "needs-scheduling": return { tone: "warning", icon: "clock", label: "Needs scheduling" };
      case "scheduled": return { tone: "brand", icon: "calendar", label: "Appointment scheduled" };
      case "fulfilled": return { tone: "success", icon: "circle-check", label: "Fulfilled" };
      case "no-show": return { tone: "danger", icon: "circle-alert", label: `No-show ${d}, attorney notified` };
      case "follow-up": return { tone: "brand", icon: "calendar", label: `Follow-up scheduled ${d}` };
      default: return { tone: "success", icon: "circle-check", label: "Treatment completed" };
    }
  }
  switch (r.status) {
    case "pending": return { tone: "warning", icon: "clock", label: "Pending approval" };
    case "date-passed": return { tone: "warning", icon: "triangle-alert", label: "Proposed date has passed" };
    case "rejected": return { tone: "danger", icon: "circle-x", label: "Rejected by attorney" };
    case "needs-scheduling": return { tone: "warning", icon: "clock", label: "Needs scheduling" };
    case "scheduled": return { tone: "brand", icon: "calendar-check", label: `Scheduled ${when(r, r.date)}` };
    default: return { tone: "success", icon: "circle-check", label: "Completed" };
  }
}

/** The .hx-st status pill used in the sidebar lists (LS-01, LS-02, LS-03, LS-07) and in the detail panel. */
export function listStatus(r: Request, inPanel = false): { s: string; icon?: string; label: string } {
  const d = r.eventDate ? fmtShort(r.eventDate) : "";
  const P = (label: string) => ({ s: "pending", icon: "clock", label });
  const X = { s: "rejected", icon: "circle-x", label: "Rejected by attorney" };
  if (r.kind === "Order") {
    switch (r.status) {
      case "pending": return P("Pending attorney approval");
      case "rejected": return X;
      case "assigned": return { s: "scheduled", label: "Assigned to facility" };
      case "awaiting-facility": return P("Awaiting facility onboarding");
      case "scheduled": return { s: "scheduled", label: `Scheduled ${d}` };
      case "shipped": return { s: "scheduled", label: `Shipped ${d}` };
      case "missed": return { s: "noshow", icon: "ban", label: `Missed ${d}` };
      default: return { s: "completed", icon: "circle-check", label: "Results uploaded" };
    }
  }
  if (r.kind === "Referral") {
    switch (r.status) {
      case "pending": return P("Pending attorney approval");
      case "rejected": return X;
      case "awaiting-provider": return P("Awaiting provider onboarding");
      case "needs-scheduling": return inPanel && r.direction !== "received" ? { s: "scheduled", label: "Approved" } : P("Needs scheduling");
      case "scheduled": return { s: "scheduled", label: `Scheduled ${d}` };
      case "fulfilled": return { s: "completed", icon: "circle-check", label: "Fulfilled" };
      case "no-show": return { s: "noshow", icon: "ban", label: `No-show ${d}` };
      case "follow-up": return { s: "scheduled", label: `Follow-up ${d}` };
      default: return { s: "completed", icon: "circle-check", label: "Treatment completed" };
    }
  }
  switch (r.status) {
    case "pending": return P("Pending attorney approval");
    case "needs-scheduling": return P("Needs scheduling");
    case "rejected": return X;
    case "date-passed": return P("Date passed, propose a new date");
    case "scheduled": return { s: "scheduled", label: "Scheduled" };
    default: return { s: "completed", icon: "circle-check", label: "Completed" };
  }
}

export function HxSt({ st }: { st: { s: string; icon?: string; label: string } }) {
  return <span className="hx-st" data-s={st.s}>{st.icon && <Icon name={st.icon} />}{st.label}</span>;
}

/** Sidebar portal for the request side panel (scrim aligned to the end, Esc and scrim close). */
function Sheet({ onClose, escape, boards, children }: { onClose: () => void; escape: boolean; boards: Board[]; children: React.ReactNode }) {
  useEscape(onClose, escape);
  return createPortal(
    <div className="scrim" data-align="end" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <RequestStyles boards={boards} />
      {children}
    </div>,
    document.body,
  );
}

function Req() { return <span className="field-req" aria-hidden="true">*</span>; }

function Seg2({ value, onChange }: { value: "Routine" | "Urgent"; onChange: (v: "Routine" | "Urgent") => void }) {
  return (
    <div className="hx-seg" style={{ display: "flex", alignSelf: "stretch" }}>
      {(["Routine", "Urgent"] as const).map((u) => (
        <button key={u} type="button" style={{ flex: 1 }} aria-pressed={value === u} onClick={() => onChange(u)}>{u}</button>
      ))}
    </div>
  );
}

function DialogHead({ icon, tone = "info", title, desc, onClose }: { icon: string; tone?: string; title: string; desc: string; onClose: () => void }) {
  return (
    <div className="panel-header">
      <span className="panel-icon" data-tone={tone}><Icon name={icon} /></span>
      <div className="panel-heading">
        <h2 className="panel-title" id="rq-dt">{title}</h2>
        <p className="panel-desc">{desc}</p>
      </div>
      <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
    </div>
  );
}

function PatientField({ value, onChange, hint }: { value: string; onChange: (v: string) => void; hint: string }) {
  const { patients } = useProvider();
  return (
    <div className="field">
      <label className="field-label" htmlFor="rq-pt">Patient <Req /></label>
      <div className="select">
        <select id="rq-pt" aria-label="Patient" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select a patient</option>
          {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <Icon name="chevron-down" />
      </div>
      <p className="field-hint">{hint}</p>
    </div>
  );
}

function DateTime({ date, time, onDate, onTime, dateLabel = "Date", timeLabel = "Time" }: { date: string; time: string; onDate: (v: string) => void; onTime: (v: string) => void; dateLabel?: string; timeLabel?: string }) {
  return (
    <div className="hx-row2">
      <div className="field">
        <label className="field-label" htmlFor="rq-date">{dateLabel} <Req /></label>
        <div className="input"><Icon name="calendar" /><input id="rq-date" type="date" value={date} min={TODAY} onChange={(e) => onDate(e.target.value)} /></div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="rq-time">{timeLabel} <Req /></label>
        <div className="select">
          <select id="rq-time" aria-label={timeLabel} value={time} onChange={(e) => onTime(e.target.value)}>
            {TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
          </select>
          <Icon name="chevron-down" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ OR-03 / LS-05 / OR-08 */

const TYPE_ICON: Record<string, string> = { Imaging: "image", "Lab work": "flask-conical", "Medical equipment": "package", Other: "ellipsis" };

/** OR-03 / LS-05 (no patientId shows a Patient field). Pass requestId to revise a rejected order (OR-08). */
export function PlaceOrderDialog({ onClose, onDone, patientId, requestId }: DoneProps & { patientId?: string; requestId?: string }) {
  const { requests, patient, attorneyOf, addRequest, updateRequest } = useProvider();
  const rev = requestId ? requests.find((r) => r.id === requestId) : undefined;
  const [pid, setPid] = useState(rev?.patientId ?? patientId ?? "");
  const [type, setType] = useState<(typeof ORDER_TYPES)[number]>(rev?.orderType ?? "Imaging");
  const [urgency, setUrgency] = useState<"Routine" | "Urgent">(rev?.urgency ?? "Routine");
  const [desc, setDesc] = useState(rev?.title ?? "");
  const [part, setPart] = useState(rev?.bodyPart ?? "");
  const [notes, setNotes] = useState(rev?.notes ?? "");
  const [files, setFiles] = useState<string[]>(rev?.records ?? []);
  const p = pid ? patient(pid) : undefined;
  const att = p ? attorneyOf(p).name : "the attorney";
  const ok = !!p && desc.trim().length > 0;

  const submit = () => {
    if (!ok || !p) return;
    const fields = { urgency, title: desc.trim(), bodyPart: part || undefined, notes: notes.trim() || undefined, records: files };
    if (rev) {
      updateRequest(rev.id, { ...fields, status: "pending", reason: undefined, rejectedOn: undefined, placed: TODAY });
      onDone(`Order resubmitted to ${att}`);
    } else {
      addRequest({ kind: "Order", patientId: p.id, orderType: type, status: "pending", ...fields });
      onDone(`Order sent to ${att} for approval`);
    }
  };

  return (
    <Modal onClose={onClose}>
      <RequestStyles boards={["OR-03-Place-order", "OR-08-Order-revise"]} />
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rq-dt" data-size="lg">
        {rev ? (
          <DialogHead icon="pencil" title="Revise order" desc={`Update the order and send it back to ${att}`} onClose={onClose} />
        ) : (
          <DialogHead icon="clipboard-list" title="Place an order" desc={patientId && p ? `For ${p.name} · Sent to ${att} for approval` : "Choose the patient, then fill in the order"} onClose={onClose} />
        )}
        <div className="panel-body stack">
          {rev?.reason && (
            <div className="alert" data-tone="danger" role="status">
              <Icon name="circle-x" />
              <div className="alert-content"><div className="alert-title">Attorney’s reason for rejection</div><div>{rev.reason}</div></div>
            </div>
          )}
          {!rev && !patientId && <PatientField value={pid} onChange={setPid} hint="Choose who the order is for. Their records are available to attach." />}
          {!rev && (
            <div className="field">
              <label className="field-label">Order type <Req /></label>
              <div className="hx-types" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
                {ORDER_TYPES.map((t) => (
                  <button key={t} type="button" className="hx-t" aria-pressed={type === t} onClick={() => setType(t)}><Icon name={TYPE_ICON[t]} />{t}</button>
                ))}
              </div>
            </div>
          )}
          <div className="field">
            <label className="field-label">Urgency <Req /></label>
            <Seg2 value={urgency} onChange={setUrgency} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="rq-desc">Description <Req /></label>
            <div className="input"><input id="rq-desc" type="text" value={desc} placeholder="e.g. X-ray, left shoulder" onChange={(e) => setDesc(e.target.value)} /></div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="rq-part">Body part</label>
            <div className="select">
              <select id="rq-part" aria-label="Body part" value={part} onChange={(e) => setPart(e.target.value)}>
                <option value="">Select a body part</option>
                {BODY_PARTS.map((b) => <option key={b}>{b}</option>)}
              </select>
              <Icon name="chevron-down" />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="rq-notes">Notes</label>
            <textarea id="rq-notes" className="textarea" rows={2} placeholder="Anything the attorney or facility should know (optional)" style={{ minHeight: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
          </div>
          <div className="field">
            <label className="field-label">Supporting records</label>
            <div>
              <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => pickFiles((n) => setFiles((f) => [...f, ...n.filter((x) => !f.includes(x))]))}>
                <Icon name="upload" />Upload supporting documents
              </button>
            </div>
            {files.length > 0 && (
              <div className="hx-files">
                {files.map((f) => (
                  <div className="hx-f" key={f}>
                    <span className="hx-f-i"><Icon name={/\.(jpe?g|png)$/i.test(f) ? "image" : "file-text"} /></span>
                    <div className="hx-f-b"><b>{f}</b><span>Attached</span></div>
                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Remove ${f}`} onClick={() => setFiles((all) => all.filter((x) => x !== f))}><Icon name="x" /></button>
                  </div>
                ))}
              </div>
            )}
            <p className="field-hint">PDF, JPG or PNG, up to 25 MB each. Optional.</p>
          </div>
        </div>
        <div className="panel-footer">
          <span className="pf-note"><Icon name="info" />Needs attorney approval</span>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!ok} onClick={submit}><Icon name="send" />{rev ? "Resubmit for approval" : "Submit for approval"}</button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ RF-01 + RF-02 */

const SPECIALTIES = ["Chiropractic", "Pain management", "Orthopedics", "Spine surgery", "Physical therapy", "Neurology"];

/** RF-01 then RF-02. Pass requestId to start a new referral from a rejected one (RF-06), prefilled. */
export function ReferralDialog({ onClose, onDone, patientId, requestId }: DoneProps & { patientId?: string; requestId?: string }) {
  const { requests, patient, attorneyOf, recordsOf, addRequest, addRecords } = useProvider();
  const from = requestId ? requests.find((r) => r.id === requestId) : undefined;
  const [pid, setPid] = useState(from?.patientId ?? patientId ?? "");
  const [step, setStep] = useState<1 | 2>(1);
  const [q, setQ] = useState("");
  const [spec, setSpec] = useState<string[]>([]);
  const [pick, setPick] = useState(from?.provider ?? "");
  const [urgency, setUrgency] = useState<"Routine" | "Urgent">(from?.urgency ?? "Routine");
  const [notes, setNotes] = useState(from?.notes ?? "");
  const [recs, setRecs] = useState<string[]>(from?.records ?? []);
  const p = pid ? patient(pid) : undefined;
  const att = p ? attorneyOf(p).name : "the attorney";
  const prov = providerInfo(pick);
  const vault = p ? [...new Set(recordsOf(p.id).filter((d) => !d.isBill).map((d) => d.title))] : [];
  const ql = q.trim().toLowerCase();
  const list = REFERRAL_PROVIDERS.filter((x) => (!spec.length || spec.includes(x.specialty)) && (!ql || `${x.name} ${x.specialty} ${x.city}`.toLowerCase().includes(ql)));
  const desc = p ? `Step ${step} of 2 · For ${p.name} · ${p.injury.label}` : `Step ${step} of 2`;

  const submit = () => {
    if (!p || !prov || !notes.trim()) return;
    addRequest({
      kind: "Referral", patientId: p.id, title: prov.specialty === "Spine surgery" ? "Spine surgery consult" : prov.specialty === "Orthopedics" ? "Orthopedic consult" : prov.specialty,
      direction: "sent", provider: prov.name, providerSpecialty: prov.specialty, urgency, status: "pending", notes: notes.trim(), records: recs,
    });
    onDone(`Referral sent to ${att} for approval`);
  };

  return (
    <Modal onClose={onClose}>
      <RequestStyles boards={["RF-01-Referral-pick-provider", "RF-02-Referral-details"]} />
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rq-dt" data-size="lg">
        <DialogHead icon="user-plus" title="Request a referral" desc={desc} onClose={onClose} />
        {step === 1 ? (
          <>
            <div className="panel-body stack">
              {!from && !patientId && <PatientField value={pid} onChange={(v) => { setPid(v); setRecs([]); }} hint="Choose who the referral is for. Their records are available to attach." />}
              <div className="rv-toolbar" style={{ padding: 0, display: "grid", gap: 8 }}>
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search providers" aria-label="Search providers" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <RvDropdown label="Specialty" options={SPECIALTIES} value={spec} onChange={setSpec} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }} role="radiogroup" aria-label="Providers">
                {list.map((x) => (
                  <label key={x.name} className="hx-dr" data-on={pick === x.name ? "" : undefined}>
                    <input type="radio" className="sr-only" name="rq-prov" checked={pick === x.name} onChange={() => setPick(x.name)} />
                    <span className="hx-rd"></span>
                    <span className="avatar" data-size="sm" data-tone="brand">{x.initials}</span>
                    <span className="hx-dr-t"><b>{x.name}</b><span>{x.specialty} · {x.city}</span></span>
                    <span className="d">{DISTANCE[x.name]}</span>
                  </label>
                ))}
                {list.length === 0 && <p className="field-hint">No providers match your search.</p>}
              </div>
            </div>
            <div className="panel-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={!p || !prov} onClick={() => setStep(2)}><Icon name="arrow-right" />Continue</button>
            </div>
          </>
        ) : (
          <>
            <div className="panel-body stack">
              {prov && (
                <div className="hx-prov">
                  <span className="avatar" data-size="sm" data-tone="brand">{prov.initials}</span>
                  <span className="hx-dr-t"><b>{prov.name}</b><span>{prov.specialty} · {prov.city}</span></span>
                  <a className="link" href="#" onClick={(e) => { e.preventDefault(); setStep(1); }}>Change</a>
                </div>
              )}
              <div className="field">
                <label className="field-label">Urgency <Req /></label>
                <Seg2 value={urgency} onChange={setUrgency} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rq-rnotes">Referral notes <Req /></label>
                <textarea id="rq-rnotes" className="textarea" rows={3} placeholder="Why you are referring the patient and what you need from the provider" style={{ minHeight: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
              </div>
              <div className="field">
                <label className="field-label">Attach records</label>
                <RvDropdown label="Supporting records" options={[...new Set([...vault, ...recs])]} value={recs} onChange={setRecs} />
                <p className="field-hint">
                  Patient records, prior treatment notes and imaging from {p ? `${first(p.name)}’s` : "the patient’s"} records.{" "}
                  <a className="link" href="#" onClick={(e) => { e.preventDefault(); if (p) pickFiles((n) => { if (!n.length) return; addRecords(p.id, n); setRecs((r) => [...r, ...n.filter((x) => !r.includes(x))]); }); }}>Upload new files</a>.
                </p>
              </div>
            </div>
            <div className="panel-footer">
              <span className="pf-note"><Icon name="info" />Needs attorney approval</span>
              <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>Back</button>
              <button type="button" className="btn btn-primary" disabled={!notes.trim()} onClick={submit}><Icon name="send" />Submit for approval</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ PR-04 / PA-12 */

/** PR-04: schedule an approved procedure, or propose a new date when the proposed one passed (PA-12). */
export function ScheduleProcedureDialog({ onClose, onDone, requestId }: DoneProps & { requestId: string }) {
  const { requests, patient, attorneyOf, appointments, addAppointments, updateAppointment, updateRequest } = useProvider();
  const r = requests.find((x) => x.id === requestId);
  const passed = !!r && (r.status === "date-passed" || ((r.status === "pending" || r.status === "rejected") && !!r.date && r.date < TODAY));
  const [date, setDate] = useState(addDays(TODAY, passed ? 9 : 10));
  const [time, setTime] = useState(r?.time && TIME_SLOTS.includes(r.time) ? r.time : "2:00 PM");
  const [notes, setNotes] = useState("");
  if (!r) return null;
  const p = patient(r.patientId);
  const att = p ? attorneyOf(p).name : "the attorney";
  const linked = appointments.find((a) => a.procedureId === r.id && a.status !== "Cancelled");

  const submit = () => {
    if (!date || !time || !p) return;
    if (passed) {
      updateRequest(r.id, { status: "pending", date, time });
      if (linked) updateAppointment(linked.id, { date, time, status: "Pending approval" });
      onDone(`New date sent to ${att} for approval`);
      return;
    }
    updateRequest(r.id, { status: "scheduled", date, time, notes: r.notes });
    if (linked) updateAppointment(linked.id, { date, time, status: "Scheduled", notes: notes.trim() || linked.notes });
    else addAppointments([{ patientId: p.id, date, time, type: "Procedure", status: "Scheduled", procedureId: r.id, notes: notes.trim() || undefined }]);
    onDone(`Procedure scheduled for ${fmtDay(date)}, ${time}`);
  };

  return (
    <Modal onClose={onClose}>
      <RequestStyles boards={["PR-04-Schedule-procedure", "PA-12-Procedure-date-passed"]} />
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rq-dt" data-size="lg">
        {passed ? (
          <DialogHead icon="clock" tone="warning" title="Propose a new date" desc="The proposed date passed while this procedure was pending approval" onClose={onClose} />
        ) : (
          <DialogHead icon="activity" tone="success" title="Schedule procedure" desc={`${r.title} · ${p?.name ?? ""} · Approved by ${att}`} onClose={onClose} />
        )}
        <div className="panel-body stack">
          {passed && (
            <div className="alert" data-tone="warning" role="alert">
              <Icon name="triangle-alert" />
              <div className="alert-content">
                <div className="alert-title">The proposed date has passed.</div>
                <div>This procedure is still waiting for {att}’s approval, so it was not scheduled. Propose a new date to keep it moving.</div>
              </div>
            </div>
          )}
          <div className="cx-card">
            <div className="cx-top">
              <span className="cx-ti"><Icon name="activity" /></span>
              <div className="cx-tx"><b>{r.title}</b><span>Procedure</span></div>
            </div>
            {passed ? (
              <>
                {r.date && <div className="cx-kv"><span className="cx-l"><Icon name="calendar" />Original proposal</span><span className="cx-v">{fmtDay(r.date)}{r.time ? ` · ${r.time}` : ""}</span></div>}
                <div className="cx-kv"><span className="cx-l"><Icon name="clock" />Submitted</span><span className="cx-v">{fmtShort(r.placed)}</span></div>
              </>
            ) : (
              <>
                {r.description && <div className="cx-kv cx-long"><span className="cx-l"><Icon name="file-text" />Description</span><span className="cx-v">{r.description}</span></div>}
                {r.notes && <div className="cx-kv cx-long"><span className="cx-l"><Icon name="file-text" />{r.requestedBy === "attorney" ? "Attorney’s notes" : "Notes"}</span><span className="cx-v">{r.notes}</span></div>}
              </>
            )}
          </div>
          {passed ? (
            <>
              <DateTime date={date} time={time} onDate={setDate} onTime={setTime} dateLabel="New proposed date" timeLabel="New proposed time" />
              <p className="field-hint">{att} is notified again. The patient is still not notified until approval.</p>
            </>
          ) : (
            <>
              <DateTime date={date} time={time} onDate={setDate} onTime={setTime} />
              <div className="field">
                <label className="field-label" htmlFor="rq-pnotes">Notes</label>
                <textarea id="rq-pnotes" className="textarea" rows={2} placeholder="Anything the patient should know (optional)" style={{ minHeight: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
              </div>
            </>
          )}
        </div>
        <div className="panel-footer">
          {passed ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Not now</button>
              <button type="button" className="btn btn-primary" disabled={!date} onClick={submit}><Icon name="send" />Send new date for approval</button>
            </>
          ) : (
            <>
              <span className="pf-note"><Icon name="info" />No attorney approval needed</span>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={!date} onClick={submit}><Icon name="calendar-plus" />Schedule procedure</button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ RF-11 */

/** RF-11: schedule the first appointment of a referral you received. Creates an Initial / Evaluation appointment. */
export function ScheduleInitialDialog({ onClose, onDone, requestId }: DoneProps & { requestId: string }) {
  const { requests, patient, addAppointments, updateRequest } = useProvider();
  const r = requests.find((x) => x.id === requestId);
  const [date, setDate] = useState(addDays(TODAY, 2));
  const [time, setTime] = useState("9:00 AM");
  const [notes, setNotes] = useState("");
  if (!r) return null;
  const p = patient(r.patientId);
  const submit = () => {
    if (!p || !date) return;
    addAppointments([{ patientId: p.id, date, time, type: "Initial / Evaluation", status: "Scheduled", notes: notes.trim() || undefined }]);
    updateRequest(r.id, { status: "scheduled", eventDate: date, time });
    onDone(`Initial appointment scheduled for ${fmtDay(date)}, ${time}`);
  };
  return (
    <Modal onClose={onClose}>
      <RequestStyles boards={["RF-11-Schedule-initial"]} />
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rq-dt" data-size="lg">
        <DialogHead icon="calendar-plus" title="Schedule initial appointment" desc={`For ${p?.name ?? ""}${r.receivedFrom ? ` · Referred by ${r.receivedFrom}` : ""}`} onClose={onClose} />
        <div className="panel-body stack">
          <dl className="hx-kv">
            <dt>Type</dt><dd>Initial / Evaluation<small>Set by the referral</small></dd>
            <dt>Referred by</dt><dd>{[r.provider, r.receivedFrom].filter(Boolean).join(" · ")}</dd>
          </dl>
          <DateTime date={date} time={time} onDate={setDate} onTime={setTime} />
          <div className="field">
            <label className="field-label" htmlFor="rq-inotes">Notes</label>
            <textarea id="rq-inotes" className="textarea" rows={3} placeholder="Anything the patient or attorney should know (optional)" style={{ minHeight: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
          </div>
        </div>
        <div className="panel-footer">
          <span className="pf-note"><Icon name="info" />No attorney approval needed</span>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!date} onClick={submit}><Icon name="calendar-plus" />Schedule appointment</button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ RF-12 */

/** RF-12: mark the patient's treatment as completed, with final records. Pass requestId to close that referral too (RF-13). */
export function MarkTreatmentCompletedDialog({ onClose, onDone, patientId, requestId }: DoneProps & { patientId: string; requestId?: string }) {
  const { patient, attorneyOf, addRecords, updateRequest, pushUpdate } = useProvider();
  const [date, setDate] = useState(TODAY);
  const [summary, setSummary] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const p = patient(patientId);
  if (!p) return null;
  const att = attorneyOf(p);
  const add = (names: string[]) => setFiles((f) => [...f, ...names.filter((n) => !f.includes(n))]);
  const submit = () => {
    if (!files.length || !date) return;
    addRecords(p.id, files);
    if (requestId) updateRequest(requestId, { status: "completed", eventDate: date, results: files, notes: summary.trim() || undefined });
    pushUpdate({ actor: "You", initials: ME.initials, text: `marked ${p.name}’s treatment as completed`, to: `/provider/patients/${p.id}` });
    onDone("Treatment marked as completed");
  };
  return (
    <Modal onClose={onClose}>
      <RequestStyles boards={["RF-12-Mark-treatment-completed"]} />
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="rq-dt" data-size="lg">
        <DialogHead icon="circle-check" title="Mark treatment as completed" desc={`${p.name} · Referred by ${att.name}`} onClose={onClose} />
        <div className="panel-body stack">
          <div className="hx-row2">
            <div className="field">
              <label className="field-label" htmlFor="rq-cdate">Completion date <Req /></label>
              <div className="input"><Icon name="calendar" /><input id="rq-cdate" type="date" value={date} max={TODAY} onChange={(e) => setDate(e.target.value)} /></div>
            </div>
            <div></div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="rq-sum">Treatment summary</label>
            <textarea id="rq-sum" className="textarea" rows={2} placeholder="Outcome and any follow-up the attorney should know about (optional)" style={{ minHeight: 0 }} value={summary} onChange={(e) => setSummary(e.target.value)}></textarea>
          </div>
          <div className="field">
            <label className="field-label">Final records <Req /></label>
            <label
              className="dropzone"
              data-state={drag ? "dragover" : undefined}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); add(Array.from(e.dataTransfer.files).map((f) => f.name)); }}
            >
              <input type="file" className="sr-only" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => { add(Array.from(e.target.files ?? []).map((f) => f.name)); e.target.value = ""; }} />
              <span className="dropzone-icon"><Icon name="upload" /></span>
              <span className="dropzone-text">
                <span className="dropzone-title">Drop files here or <span className="dropzone-action">browse</span></span>
                <span className="dropzone-hint">Treatment records, reports, referral forms, bills and imaging · up to 25 MB each</span>
              </span>
            </label>
          </div>
          {files.length > 0 && (
            <div className="hx-files">
              {files.map((f) => (
                <div className="hx-f" key={f}>
                  <span className="hx-f-i"><Icon name={/\.(jpe?g|png)$/i.test(f) ? "image" : "file-text"} /></span>
                  <div className="hx-f-b"><b>{f}</b><span>{(f.split(".").pop() ?? "pdf").toUpperCase()}</span></div>
                  <Icon name="circle-check" className="icon hx-ok" />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!files.length || !date} onClick={submit}><Icon name="circle-check" />Mark as completed</button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ request detail side panel */

const DETAIL_BOARDS: Record<string, Board[]> = {
  Order: ["OR-06-Order-pending", "OR-07-Order-rejected", "OR-12-Order-completed"],
  Referral: ["RF-04-Referral-pending", "RF-06-Referral-rejected"],
  Received: ["LS-07b-Referral-detail"],
  Procedure: ["PR-08-Procedure-pending", "PR-09-Procedure-attended"],
};

type TL = { label: string; sub?: string; s: "done" | "now" | "next" | "error" };
type Alert = { tone: string; icon: string; title: string; text: string };
type Info = { icon: string; k: string; v: React.ReactNode; small?: string };

function Timeline({ items }: { items: TL[] }) {
  return (
    <div className="hx-vs">
      <p className="hx-lab">Progress</p>
      <ol className="pa-tl">
        {items.map((t, i) => (
          <li key={i} data-s={t.s}>
            <span className="pa-dot">{t.s === "done" ? <Icon name="check" /> : t.s === "error" ? <Icon name="x" /> : null}</span>
            <div><b>{t.label}</b>{t.sub && <span>{t.sub}</span>}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Builds the timeline states from the request's current step; `subs` gives each step's caption. */
function timeline(r: Request, labels: string[], subs: (i: number, s: TL["s"]) => string | undefined): TL[] {
  const { idx, error, complete } = stepOf(r);
  return labels.map((label, i) => {
    const s: TL["s"] = complete || i < idx ? "done" : i === idx ? (error ? "error" : "now") : "next";
    return { label, s, sub: subs(i, s) };
  });
}

function Chips({ files }: { files: string[] }) {
  return <div className="hx-chips">{files.map((f) => <span className="hx-pc" key={f}><Icon name="paperclip" />{f}</span>)}</div>;
}

/** Request detail side panel for any order, referral or procedure (OR-06..OR-15, RF-04..RF-09, LS-07b, PR-08, PR-09). */
export function RequestDetail({ requestId, onClose, onToast }: { requestId: string; onClose: () => void; onToast: (t: string) => void }) {
  const { requests, patient, attorneyOf, recordsOf } = useProvider();
  const navigate = useNavigate();
  const [child, setChild] = useState<null | "order" | "referral" | "schedule" | "initial" | "complete" | "procedure" | { view: string }>(null);
  const r = requests.find((x) => x.id === requestId);
  const p = r ? patient(r.patientId) : undefined;
  const records = useMemo(() => (p ? recordsOf(p.id) : []), [p, recordsOf]);
  if (!r || !p) return null;
  const att = attorneyOf(p).name;
  const he = pronoun(att);
  const fn = first(p.name);
  const done = (t: string) => { setChild(null); onToast(t); };
  const rejected = r.rejectedOn ?? r.placed;
  const approved = r.approvedOn ?? r.placed;
  const ev = r.eventDate;
  const viewRecord = (name: string) => {
    const rec = records.find((d) => d.title === name);
    if (rec) setChild({ view: rec.id });
    else navigate(`/provider/patients/${p.id}?tab=documents`);
  };

  let title = r.title;
  let alert: Alert | null = null;
  let info: Info[] = [];
  let tl: TL[] = [];
  let footer: React.ReactNode = null;
  let body: React.ReactNode = null;
  const st = listStatus(r, true);
  const statusRow: Info = { icon: "activity", k: "Status", v: <HxSt st={st} /> };
  const revise = (label = "Revise and resubmit", to: typeof child = "order") => (
    <button type="button" className="btn btn-primary" onClick={() => setChild(to)}><Icon name="pencil" />{label}</button>
  );

  if (r.kind === "Order") {
    const fac = r.facility ?? "the facility";
    const eq = r.orderType === "Medical equipment";
    const nRes = r.results?.length ?? 0;
    alert = {
      pending: { tone: "warning", icon: "clock", title: `Waiting for ${att}`, text: `You are notified when ${he} approves or rejects it. ${cap(he)} chooses the facility when ${he} approves.` },
      rejected: { tone: "danger", icon: "circle-x", title: `Rejected by ${att} · ${fmtShort(rejected)}`, text: `Reason: ${r.reason ?? "No reason given."}` },
      assigned: { tone: "success", icon: "circle-check", title: `Approved by ${att} · ${fmtShort(approved)}`, text: `The order is assigned to ${fac}. The facility is notified in its portal and by email, and schedules the appointment.` },
      "awaiting-facility": { tone: "warning", icon: "clock", title: "Awaiting facility onboarding", text: `${fac} has not joined Case Watch yet. ${att} can send or resend the invitation. The order moves on as soon as the facility joins.` },
      scheduled: { tone: "info", icon: "calendar-check", title: `Scheduled ${ev ? fmtDay(ev) : ""}${r.time ? ` · ${r.time}` : ""}`, text: `${fac} set the date. The results are filed in ${fn}’s records when they are uploaded.` },
      shipped: { tone: "info", icon: "truck", title: `Shipped ${ev ? fmtShort(ev) : ""}`, text: `${fac} shipped the equipment to ${fn}.` },
      missed: { tone: "danger", icon: "circle-alert", title: `Missed ${ev ? fmtShort(ev) : ""}, attorney notified`, text: `${fn} missed the appointment at ${fac}. ${att} is notified.` },
      completed: { tone: "success", icon: "circle-check", title: "Completed", text: `${fac} uploaded ${nRes > 1 ? `${nRes} result documents` : "the results"}${ev ? ` on ${fmtShort(ev)}` : ""}. They are filed in ${fn}’s records, and ${fn}’s treatment progress is updated.` },
    }[r.status as string] ?? null;
    info = [
      statusRow,
      { icon: "clipboard-list", k: "Type", v: r.orderType ?? "Other" },
      { icon: "info", k: "Description", v: r.title },
      ...(r.bodyPart ? [{ icon: "user", k: "Body part", v: r.bodyPart }] : []),
      ...(r.urgency && r.status !== "completed" ? [{ icon: "flag", k: "Urgency", v: r.urgency }] : []),
      { icon: "calendar", k: "Placed", v: `${fmtShort(r.placed)} · by you` },
      ...(r.facility && r.status !== "pending" && r.status !== "rejected"
        ? [{ icon: "building-2", k: "Facility", v: r.facility, small: r.status === "awaiting-facility" ? `Invitation sent ${fmtShort(approved)}` : undefined }]
        : []),
    ];
    tl = timeline(r, labelsOf(r), (i, s) => {
      if (i === 0) return `${fmtShort(r.placed)} · by you`;
      if (i === 1) return s === "now" ? `Waiting for ${att}` : s === "error" ? `Rejected ${fmtShort(rejected)}` : s === "done" ? `${fmtShort(approved)} · ${att}` : undefined;
      if (i === 2) return s === "now" ? (r.status === "awaiting-facility" ? "Awaiting facility onboarding" : fac) : s === "done" ? fmtShort(approved) : undefined;
      if (i === 3) {
        if (r.status === "assigned") return eq ? "The facility ships it" : "The facility sets the date";
        if (s === "error") return ev ? `Missed ${fmtShort(ev)}` : "Missed";
        return s !== "next" && ev ? `${fmtShort(ev)}${r.time ? ` · ${r.time}` : ""}` : undefined;
      }
      return s === "done" && ev ? fmtShort(ev) : undefined;
    });
    body = (
      <>
        {r.notes && r.status !== "completed" && <section className="ad-sec"><h3 className="ad-h">Notes</h3><p className="ad-p">{r.notes}</p></section>}
        {r.records.length > 0 && r.status !== "completed" && <section className="ad-sec"><h3 className="ad-h">Supporting records</h3><Chips files={r.records} /></section>}
        {r.status === "completed" && nRes > 0 && (
          <section className="ad-sec">
            <h3 className="ad-h">{nRes > 1 ? `Results (${nRes})` : "Results"}</h3>
            <div className="hx-files">
              {r.results!.map((f) => {
                const rec = records.find((d) => d.title === f);
                return (
                  <div className="hx-f" key={f}>
                    <span className="hx-f-i"><Icon name={/images?/i.test(f) || /\.(jpe?g|png)$/i.test(f) ? "image" : "file-text"} /></span>
                    <div className="hx-f-b"><b>{f}</b><span>{[nRes === 1 ? fac : null, ev ? fmtShort(ev) : null, rec?.meta].filter(Boolean).join(" · ")}</span></div>
                    <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => viewRecord(f)}><Icon name="eye" />View record</button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </>
    );
    if (r.status === "rejected") footer = revise();
    if (r.status === "completed") footer = <button type="button" className="btn btn-primary" onClick={() => navigate(`/provider/patients/${p.id}?tab=documents`)}><Icon name="file-text" />Open in records</button>;
  } else if (r.kind === "Referral" && r.direction === "received") {
    title = "Referral details";
    const prov = r.provider ?? "the referring provider";
    alert = {
      "needs-scheduling": { tone: "warning", icon: "clock", title: "Schedule the patient’s first appointment", text: "This referral was approved and assigned to you — no appointment is booked yet." },
      scheduled: { tone: "info", icon: "calendar-check", title: "Initial appointment scheduled", text: `${ev ? fmtDay(ev) : ""}${r.time ? ` · ${r.time}` : ""}` },
      "no-show": { tone: "danger", icon: "circle-alert", title: `No-show ${ev ? fmtShort(ev) : ""}, attorney notified`, text: `${fn} missed the appointment. ${att} is notified.` },
      completed: { tone: "success", icon: "circle-check", title: "Treatment completed", text: `${att} is notified and your final records are filed to ${p.name}’s records.` },
    }[r.status as string] ?? null;
    info = [
      statusRow,
      { icon: "briefcase", k: "Referred by", v: prov, small: r.receivedFrom },
      ...(r.urgency ? [{ icon: "flag", k: "Urgency", v: r.urgency }] : []),
      { icon: "calendar-check", k: "Approved", v: `${fmtShort(approved)} · by ${att}` },
    ];
    tl = timeline(r, ["Referral created", "Attorney approved", "Appointment scheduled", "Appointment fulfilled", "Follow-up scheduled", "Treatment completed"], (i, s) => {
      if (i === 0) return `${fmtShort(r.placed)} · by ${prov}`;
      if (i === 1) return s === "done" ? `${fmtShort(approved)} · by ${att}` : undefined;
      if (i === 2) return r.status === "needs-scheduling" ? "Not booked yet" : s !== "next" && ev ? `${fmtShort(ev)}${r.time ? ` · ${r.time}` : ""}` : undefined;
      return undefined;
    });
    body = (
      <>
        {r.notes && <section className="ad-sec"><h3 className="ad-h">Referral notes</h3><p className="ad-p">{r.notes}</p></section>}
        {r.records.length > 0 && <section className="ad-sec"><h3 className="ad-h">Records sent</h3><Chips files={r.records} /></section>}
      </>
    );
    if (r.status === "needs-scheduling") footer = <button type="button" className="btn btn-primary" onClick={() => setChild("initial")}><Icon name="calendar-plus" />Schedule initial appointment</button>;
    else if (r.status !== "completed" && r.status !== "rejected" && r.status !== "pending") footer = <button type="button" className="btn btn-primary" onClick={() => setChild("complete")}><Icon name="circle-check" />Mark treatment completed</button>;
  } else if (r.kind === "Referral") {
    const prov = r.provider ?? "the provider";
    const meta = providerInfo(prov);
    alert = {
      pending: { tone: "warning", icon: "clock", title: `Waiting for ${att}`, text: `${cap(he)} can approve it, reject it with a reason, or change the receiving provider before approving.` },
      rejected: { tone: "danger", icon: "circle-x", title: `Rejected by ${att} · ${fmtShort(rejected)}`, text: `Reason: ${r.reason ?? "No reason given."}` },
      "needs-scheduling": r.changedFrom
        ? { tone: "success", icon: "circle-check", title: "Approved with a different provider", text: `${att} changed the receiving provider before approving. ${fn} is assigned to ${prov}, who schedules the first visit.` }
        : { tone: "success", icon: "circle-check", title: `Approved by ${att} · ${fmtShort(approved)}`, text: `${fn} is assigned to ${prov}, which has a pending first appointment to schedule. You, the new provider and ${fn} have been notified.` },
      "awaiting-provider": { tone: "warning", icon: "clock", title: "Awaiting provider onboarding", text: `${prov} has not joined Case Watch yet. ${att} can send or resend the invitation. The patient is assigned when the provider joins.` },
      scheduled: { tone: "info", icon: "calendar-check", title: `Appointment scheduled ${ev ? fmtShort(ev) : ""}`, text: `${prov} booked ${fn}’s first visit.` },
      fulfilled: { tone: "success", icon: "circle-check", title: "Appointment fulfilled", text: `${fn} attended the first visit at ${prov}.` },
      "no-show": { tone: "danger", icon: "circle-alert", title: `No-show ${ev ? fmtShort(ev) : ""}, attorney notified`, text: `${fn} missed the appointment at ${prov}. ${att} is notified.` },
      "follow-up": { tone: "info", icon: "calendar", title: `Follow-up scheduled ${ev ? fmtShort(ev) : ""}`, text: `${prov} booked a follow-up visit.` },
      completed: { tone: "success", icon: "circle-check", title: "Treatment completed", text: `${prov} marked the treatment as completed.` },
    }[r.status as string] ?? null;
    const small = r.status === "awaiting-provider"
      ? `Invitation sent ${fmtShort(approved)}`
      : [meta ? `${meta.specialty} · ${meta.city}` : r.providerSpecialty, r.changedFrom ? `was ${r.changedFrom}` : null].filter(Boolean).join(" · ");
    info = [
      statusRow,
      { icon: "stethoscope", k: "Referred to", v: prov, small: small || undefined },
      ...(r.urgency ? [{ icon: "flag", k: "Urgency", v: r.urgency }] : []),
      { icon: "calendar", k: "Requested", v: `${fmtShort(r.placed)} · by you` },
    ];
    tl = timeline(r, labelsOf(r), (i, s) => {
      if (i === 0) return `${fmtShort(r.placed)} · by you`;
      if (i === 1) return s === "now" ? `Waiting for ${att}` : s === "error" ? `Rejected ${fmtShort(rejected)}` : s === "done" ? `${fmtShort(approved)} · ${r.changedFrom ? "provider changed" : att}` : undefined;
      if (i === 2 && s === "now") return r.status === "awaiting-provider" ? "Awaiting provider onboarding" : r.status === "scheduled" && ev ? fmtShort(ev) : r.changedFrom ? prov : "Waiting for the new provider";
      if (i === 3 && s === "error") return ev ? `No-show ${fmtShort(ev)}` : "No-show";
      if (i === 4 && s === "now" && ev) return fmtShort(ev);
      return undefined;
    });
    body = (
      <>
        {r.notes && <section className="ad-sec"><h3 className="ad-h">Referral notes</h3><p className="ad-p">{r.notes}</p></section>}
        {r.records.length > 0 && <section className="ad-sec"><h3 className="ad-h">Records sent</h3><Chips files={r.records} /></section>}
        {r.status === "completed" && (r.results?.length ?? 0) > 0 && (
          <section className="ad-sec">
            <h3 className="ad-h">Final records</h3>
            <div className="hx-files">
              {r.results!.map((f) => (
                <div className="hx-f" key={f}>
                  <span className="hx-f-i"><Icon name="file-text" /></span>
                  <div className="hx-f-b"><b>{f}</b><span>{prov}</span></div>
                  <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => viewRecord(f)}><Icon name="eye" />View record</button>
                </div>
              ))}
            </div>
          </section>
        )}
      </>
    );
    if (r.status === "rejected") footer = <button type="button" className="btn btn-primary" onClick={() => setChild("referral")}><Icon name="user-plus" />Start a new referral</button>;
  } else {
    const byAtt = r.requestedBy === "attorney";
    const dt = r.date ? `${fmtDay(r.date)}${r.time ? ` · ${r.time}` : ""}` : undefined;
    alert = {
      pending: { tone: "warning", icon: "clock", title: `Waiting for ${att}`, text: `You are notified when ${he} approves or rejects it. The patient is not notified until ${he} approves.` },
      "date-passed": { tone: "warning", icon: "triangle-alert", title: "The proposed date has passed.", text: `This procedure is still waiting for ${att}’s approval, so it was not scheduled. Propose a new date to keep it moving.` },
      rejected: { tone: "danger", icon: "circle-x", title: `Rejected by ${att} · ${fmtShort(rejected)}`, text: r.reason ?? "No reason given." },
      "needs-scheduling": { tone: "success", icon: "circle-check", title: `Approved by ${att} · ${fmtShort(approved)}`, text: byAtt ? `${att} requested this procedure. Schedule it with ${fn}. No further approval is needed.` : `Schedule it with ${fn}. No further approval is needed.` },
      scheduled: { tone: "success", icon: "circle-check", title: `Scheduled for ${dt ?? ""}`, text: `${fn} is notified. Check-in works like any other appointment.` },
      completed: { tone: "success", icon: "circle-check", title: `Completed on ${r.date ? fmtDay(r.date) : ""}`, text: "The procedure is complete." },
    }[r.status as string] ?? null;
    tl = timeline(r, labelsOf(r), (i, s) => {
      if (i === 0) return `${fmtShort(r.placed)} · ${byAtt ? `by ${att}` : "by you"}`;
      if (i === 1) return s === "now" ? `Waiting for ${att}` : s === "error" ? `Rejected ${fmtShort(rejected)}` : s === "done" ? `${att} · ${fmtShort(approved)}` : undefined;
      if (i === 2) return r.status === "needs-scheduling" ? "Not scheduled yet" : s === "done" || s === "now" ? dt : undefined;
      if (i === 3) return s === "done" && r.date ? fmtShort(r.date) : s === "now" ? dt : undefined;
      return undefined;
    });
    body = (
      <div className="cx-card">
        <div className="cx-top">
          <span className="cx-ti"><Icon name="activity" /></span>
          <div className="cx-tx"><b>{r.title}</b><span>Procedure</span></div>
          <HxSt st={st} />
        </div>
        {r.description && <div className="cx-kv cx-long"><span className="cx-l"><Icon name="file-text" />Description</span><span className="cx-v">{r.description}</span></div>}
        {dt && <div className="cx-kv"><span className="cx-l"><Icon name="calendar" />{r.status === "scheduled" || r.status === "completed" ? "Date" : "Proposed date"}</span><span className="cx-v">{dt}</span></div>}
        <div className="cx-kv"><span className="cx-l"><Icon name="clock" />Requested</span><span className="cx-v">{fmtShort(r.placed)} · {byAtt ? `by ${att}` : "by you"}</span></div>
        {r.approvedOn && <div className="cx-kv"><span className="cx-l"><Icon name="circle-check" />Approved</span><span className="cx-v">{fmtShort(r.approvedOn)} · by {att}</span></div>}
        {r.notes && <div className="cx-kv cx-long"><span className="cx-l"><Icon name="file-text" />{byAtt ? "Attorney’s notes" : "Notes"}</span><span className="cx-v">{r.notes}</span></div>}
        {r.records.length > 0 && <div className="cx-kv cx-long"><span className="cx-l"><Icon name="paperclip" />Supporting records</span><span className="cx-v"><Chips files={r.records} /></span></div>}
      </div>
    );
    if (r.status === "rejected") footer = revise("Revise and resubmit", "procedure");
    if (r.status === "needs-scheduling") footer = <button type="button" className="btn btn-primary" onClick={() => setChild("schedule")}><Icon name="calendar-plus" />Schedule procedure</button>;
    if (r.status === "date-passed") footer = <button type="button" className="btn btn-primary" onClick={() => setChild("schedule")}><Icon name="send" />Propose a new date</button>;
  }

  return (
    <>
      <Sheet onClose={onClose} escape={!child} boards={DETAIL_BOARDS[r.kind === "Referral" && r.direction === "received" ? "Received" : r.kind]}>
        <div className="sheet pv-sheet" data-size="lg" role="dialog" aria-modal="true" aria-labelledby="rq-st">
          <div className="panel-header">
            <div className="panel-heading">
              <h2 className="panel-title" id="rq-st">{title}</h2>
              <p className="panel-desc">{r.kind} · {p.name}</p>
            </div>
            <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
          </div>
          <div className="panel-body stack">
            <div className="hx-dgrid">
              <div className="hx-col" style={{ gap: 14, minWidth: 0 }}>
                {alert && (
                  <div className="alert" data-tone={alert.tone} role="status">
                    <Icon name={alert.icon} />
                    <div className="alert-content"><div className="alert-title">{alert.title}</div>{alert.text && <div>{alert.text}</div>}</div>
                  </div>
                )}
                {info.length > 0 && (
                  <section className="ad-sec">
                    <h3 className="ad-h">Details</h3>
                    <ul className="ad-info">
                      {info.map((x) => (
                        <li key={x.k}>
                          <span className="ad-ic"><Icon name={x.icon} /></span>
                          <span className="ad-kv"><span>{x.k}</span><b>{x.v}{x.small && <small>{x.small}</small>}</b></span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {body}
              </div>
              <Timeline items={tl} />
            </div>
          </div>
          {footer && <div className="panel-footer">{footer}</div>}
        </div>
      </Sheet>
      {child === "order" && <PlaceOrderDialog requestId={r.id} onClose={() => setChild(null)} onDone={done} />}
      {child === "referral" && <ReferralDialog requestId={r.id} onClose={() => setChild(null)} onDone={done} />}
      {child === "schedule" && <ScheduleProcedureDialog requestId={r.id} onClose={() => setChild(null)} onDone={done} />}
      {child === "initial" && <ScheduleInitialDialog requestId={r.id} onClose={() => setChild(null)} onDone={done} />}
      {child === "complete" && <MarkTreatmentCompletedDialog patientId={p.id} requestId={r.id} onClose={() => setChild(null)} onDone={done} />}
      {child === "procedure" && <CreateAppointmentDialog patientId={p.id} initialType="Procedure" procedureId={r.id} onClose={() => setChild(null)} onDone={done} />}
      {child && typeof child === "object" && <RecordViewer recordId={child.view} onClose={() => setChild(null)} />}
    </>
  );
}

/** Avatar for a patient row (stable colour). */
export function PatientCell({ name, initials }: { name: string; initials: string }) {
  return (
    <div className="cell-primary">
      <span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(name)}>{initials}</span>
      <span>{name}</span>
    </div>
  );
}
