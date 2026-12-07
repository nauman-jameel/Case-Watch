/* Appointment dialogs and the appointment side panel, ported from the provider boards:
   PA-06 Create appointment, PA-07 Create recurring, PA-08 Create procedure (PA-09 toast), PA-15 Reschedule, PA-16 Cancel,
   CK-01 Awaiting check-in (panel), CK-01b (q93j) confirm manual check-in, CK-02 Checked in (panel),
   AL-01 / AL-02 Update status, AL-03 / AL-04 confirmation toasts,
   PA-10 Procedure rejected (panel), PA-11 Revise procedure, PA-12 Propose a new date, PA-13 Procedure approved (panel).
   Styles come from the boards: pages add APPT_DIALOG_BOARDS to their DesignStyles. */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  APPT_TYPES, ME, TIME_SLOTS, TODAY, addDays, daysBetween, fmtDay, fmtLong, fmtMon, fmtShort, dayNum, parse, toIso,
  type Appointment, type ApptStatus, type ApptType, type Request,
} from "../data";
import { useProvider } from "../store";
import { Icon, pickFiles, useEscape, useOutsideClose } from "../ui";
import type { Board } from "../../design/DesignStyles";

export interface DoneProps { onClose: () => void; onDone: (toast: string) => void }

/* ---------- shared bits ---------- */

/**
 * Boards whose CSS these dialogs and panels need. Pages that open them add these to `<DesignStyles extra>`.
 * Together they carry every rule the PA-06..PA-16, CK-01/CK-02 and AL-01/AL-02 dialogs use (the other boards add nothing new).
 * On a page whose own board must win (AP-01), list the page board after these.
 */
export const APPT_DIALOG_BOARDS = [
  "PA-06-Create-appointment", "PA-07-Create-recurring", "PA-10-Procedure-rejected", "PA-11-Procedure-revise",
  "PA-12-Procedure-date-passed", "PA-15-Reschedule", "CK-01-Awaiting-check-in", "CK-01-Awaiting-check-in-q93j",
] as const satisfies readonly Board[];

/** Scrim + portal. `align="end"` is the side-panel variant (`.scrim[data-align=end]` + `.sheet`). */
function Scrim({ onClose, align, children }: { onClose: () => void; align?: "end"; children: React.ReactNode }) {
  useEscape(onClose);
  return createPortal(
    <div className="scrim" data-align={align} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>,
    document.body,
  );
}

function Header({ icon, tone = "info", title, desc, onClose }: { icon: string; tone?: string; title: string; desc?: string; onClose: () => void }) {
  return (
    <div className="panel-header">
      <span className="panel-icon" data-tone={tone}><Icon name={icon} /></span>
      <div className="panel-heading">
        <h2 className="panel-title" id="dt">{title}</h2>
        {desc && <p className="panel-desc">{desc}</p>}
      </div>
      <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
    </div>
  );
}

const Req = () => <span className="field-req" aria-hidden="true">*</span>;

function DateField({ label, value, onChange, min }: { label: string; value: string; onChange: (v: string) => void; min?: string }) {
  return (
    <div className="field">
      <label className="field-label">{label} <Req /></label>
      <div className="input">
        <Icon name="calendar" />
        <input type="date" aria-label={label} value={value} min={min} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const opts = TIME_SLOTS.includes(value) ? TIME_SLOTS : [value, ...TIME_SLOTS];
  return (
    <div className="field">
      <label className="field-label">{label} <Req /></label>
      <div className="select">
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
          {opts.map((t) => <option key={t}>{t}</option>)}
        </select>
        <Icon name="chevron-down" />
      </div>
    </div>
  );
}

/** "Today, 10:30 AM" or "Wed, Nov 19 · 2:00 PM". */
export const whenOf = (a: { date: string; time: string }) => (a.date === TODAY ? `Today, ${a.time}` : `${fmtDay(a.date)} · ${a.time}`);
/** "Today, Tuesday, Nov 18" or "Friday, Nov 21, 2026". */
const heroDay = (iso: string) => (iso === TODAY ? `Today, ${fmtLong(iso).replace(/, \d{4}$/, "")}` : fmtLong(iso));

/** Toast with a second line (AL-03, AL-04, PA-09). Pass "Title\nText" to `show`. */
export function useApptToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const close = useCallback(() => setMsg(null), []);
  const node = msg ? <ApptToast msg={msg} onClose={close} /> : null;
  return [node, setMsg] as const;
}
function ApptToast({ msg, onClose }: { msg: string; onClose: () => void }) {
  useLayoutEffect(() => {
    const t = setTimeout(onClose, 3600);
    return () => clearTimeout(t);
  }, [onClose, msg]);
  const [title, text] = msg.split("\n");
  return createPortal(
    <div className="toast-region cw-toast-region">
      <div className="toast" role="status" data-tone="success">
        <Icon name="circle-check" />
        <div className="toast-content">
          <p className="toast-title" style={{ margin: 0 }}>{title}</p>
          {text && <p className="toast-text" style={{ margin: 0 }}>{text}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- how an appointment shows in a list (PA-05, AP-01, PA-10/11) ---------- */

export const TYPE_ICON: Record<ApptType, string> = {
  "Initial / Evaluation": "user-check", "Follow-up": "refresh-cw", "Recurring session": "repeat", Examination: "stethoscope", Procedure: "activity",
};

/** Tile state, tag colour and label of an appointment, taking a linked procedure's approval state into account. */
export function apptLook(a: Appointment, proc?: Request): { s?: string; t?: string; label: string } {
  if (a.status === "Pending approval") {
    if (proc?.status === "rejected") return { s: "m", t: "red", label: "Rejected" };
    if (proc?.status === "date-passed") return { s: "p", t: "amber", label: "Date passed" };
    return { s: "p", t: "amber", label: "Pending approval" };
  }
  if (a.status === "Completed") return { s: "a", t: "green", label: "Completed" };
  if (a.status === "No-show") return { s: "m", t: "red", label: "No-show" };
  if (a.status === "Cancelled") return { label: "Cancelled" };
  return { s: "u", t: "lilac", label: "Scheduled" };
}

export function CheckInSource({ a }: { a: Appointment }) {
  if (!a.checkIn) return null;
  return a.checkIn.source === "QR"
    ? <span><Icon name="qr-code" />Patient scan (QR)</span>
    : <span><Icon name="user-check" />Manual check-in</span>;
}

export type ApptAction = "detail" | "checkin" | "status" | "reschedule" | "cancel" | "revise" | "propose";

/** Row menu (AP-02). Today's Scheduled visits not yet checked in get "Check in manually"; checked-in or past ones get "Update status". */
export function apptMenu(a: Appointment, proc?: Request): { action: ApptAction; label: string; icon: string; danger?: boolean; sep?: boolean }[] {
  const items: ReturnType<typeof apptMenu> = [{ action: "detail", label: "View details", icon: "eye" }];
  if (proc && a.status === "Pending approval") {
    if (proc.status === "rejected") items.push({ action: "revise", label: "Revise and resubmit", icon: "pencil" });
    if (proc.status === "date-passed") items.push({ action: "propose", label: "Propose a new date", icon: "clock" });
  }
  const due = a.date <= TODAY;
  if (a.status === "Scheduled" && a.date === TODAY && !a.checkIn) items.push({ action: "checkin", label: "Check in manually", icon: "user-check" });
  else if (due && (a.status === "Scheduled" || a.status === "Completed" || a.status === "No-show")) items.push({ action: "status", label: "Update status", icon: "circle-check" });
  if (a.status === "Scheduled" && a.date >= TODAY && !a.checkIn) items.push({ action: "reschedule", label: "Reschedule", icon: "calendar" });
  if ((a.status === "Scheduled" && !a.checkIn && a.date >= TODAY) || a.status === "Pending approval") items.push({ action: "cancel", label: "Cancel appointment", icon: "x", danger: true, sep: true });
  return items;
}

/** The ⋯ button and its `.menu.ap-menu` (AP-02). */
export function ApptMenuButton({ a, label, onAction }: { a: Appointment; label: string; onAction: (k: ApptAction) => void }) {
  const { requests } = useProvider();
  const proc = a.procedureId ? requests.find((r) => r.id === a.procedureId) : undefined;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  useEscape(close, open);
  return (
    <span className="ap-act" ref={ref}>
      <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Actions for ${label}`} aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
        <Icon name="ellipsis" />
      </button>
      {open && (
        <div className="menu ap-menu" role="menu" data-floating="" onClick={(e) => e.stopPropagation()}>
          {apptMenu(a, proc).map((it) => (
            <span key={it.action} style={{ display: "contents" }}>
              {it.sep && <div className="menu-sep" role="separator"></div>}
              <button type="button" className="menu-item" role="menuitem" data-tone={it.danger ? "danger" : undefined} onClick={() => { setOpen(false); onAction(it.action); }}>
                <Icon name={it.icon} />{it.label}
              </button>
            </span>
          ))}
        </div>
      )}
    </span>
  );
}

/** Opens the right dialog or panel for a row action. Render `node` somewhere on the page. */
export function useApptDialogs(onToast: (t: string) => void) {
  const [d, setD] = useState<{ k: ApptAction; id: string } | null>(null);
  const close = useCallback(() => setD(null), []);
  const done = useCallback((t: string) => { setD(null); onToast(t); }, [onToast]);
  let node: React.ReactNode = null;
  if (d) {
    const p = { appointmentId: d.id, onClose: close, onDone: done };
    if (d.k === "detail") node = <AppointmentDetail appointmentId={d.id} onClose={close} onToast={onToast} />;
    else if (d.k === "checkin") node = <CheckInDialog {...p} />;
    else if (d.k === "status") node = <UpdateStatusDialog {...p} />;
    else if (d.k === "reschedule") node = <RescheduleDialog {...p} />;
    else if (d.k === "cancel") node = <CancelDialog {...p} />;
    else if (d.k === "revise") node = <ReviseProcedureDialog {...p} />;
    else if (d.k === "propose") node = <ProposeDateDialog {...p} />;
  }
  const open = useCallback((k: ApptAction, id: string) => setD({ k, id }), []);
  return [node, open] as const;
}

/** A row's click: procedures whose date passed go straight to PA-12, everything else opens the detail panel. */
export function rowAction(a: Appointment, proc?: Request): ApptAction {
  return a.status === "Pending approval" && proc?.status === "date-passed" ? "propose" : "detail";
}

/* ---------- PA-06 / PA-07 / PA-08 Create appointment ---------- */

const FREQS = ["Weekly", "Daily", "Every 2 weeks", "Monthly"] as const;
type Freq = (typeof FREQS)[number];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dowOf = (iso: string) => (parse(iso).getDay() + 6) % 7; // Mon = 0

function joinAnd(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

function recurDates(start: string, freq: Freq, days: number[], ends: "sessions" | "date", count: number, until: string): string[] {
  const out: string[] = [];
  const max = ends === "sessions" ? Math.max(0, Math.min(count || 0, 104)) : 104;
  if (!start || max === 0) return out;
  if (freq === "Monthly") {
    const s = parse(start);
    for (let i = 0; out.length < max && i < 104; i++) {
      const d = new Date(s.getFullYear(), s.getMonth() + i, s.getDate());
      const iso = toIso(d);
      if (ends === "date" && (!until || iso > until)) break;
      out.push(iso);
    }
    return out;
  }
  const weekStart = addDays(start, -dowOf(start));
  for (let i = 0; out.length < max && i < 730; i++) {
    const iso = addDays(start, i);
    if (ends === "date" && (!until || iso > until)) break;
    if (freq === "Daily") { out.push(iso); continue; }
    if (!days.includes(dowOf(iso))) continue;
    if (freq === "Every 2 weeks" && Math.floor(daysBetween(weekStart, iso) / 7) % 2 === 1) continue;
    out.push(iso);
  }
  return out;
}

function seriesLabel(freq: Freq, days: number[]) {
  const names = joinAnd([...days].sort().map((d) => DOW[d]));
  if (freq === "Daily") return "Every day";
  if (freq === "Monthly") return "Monthly";
  return freq === "Weekly" ? `Every ${names}` : `Every other ${names}`;
}

/** Supporting records list with upload (PA-08, PA-11). */
function SupportingRecords({ files, setFiles }: { files: string[]; setFiles: (f: string[]) => void }) {
  return (
    <div className="field">
      <label className="field-label">Supporting records</label>
      <div>
        <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => pickFiles((names) => setFiles([...files, ...names.filter((n) => !files.includes(n))]))}>
          <Icon name="upload" />Upload supporting documents
        </button>
      </div>
      {files.length > 0 && (
        <div className="hx-files">
          {files.map((f) => (
            <div className="hx-f" key={f}>
              <span className="hx-f-i"><Icon name="file-text" /></span>
              <div className="hx-f-b"><b>{f}</b><span>Attached</span></div>
              <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Remove ${f}`} onClick={() => setFiles(files.filter((x) => x !== f))}><Icon name="x" /></button>
            </div>
          ))}
        </div>
      )}
      <p className="field-hint">PDF, JPG or PNG, up to 25 MB each. Optional.</p>
    </div>
  );
}

/** PA-06 / PA-07 / PA-08. With no patientId the dialog shows a Patient field first. */
export function CreateAppointmentDialog({ patientId, initialType, procedureId, onClose, onDone }: DoneProps & { patientId?: string; initialType?: ApptType; procedureId?: string }) {
  const { patients, patient, attorneyOf, requests, addAppointments, addRequest, updateRequest, appointments, updateAppointment } = useProvider();
  const proc = procedureId ? requests.find((r) => r.id === procedureId) : undefined;
  const [pid, setPid] = useState(patientId ?? proc?.patientId ?? "");
  const p = pid ? patient(pid) : undefined;
  const att = p ? attorneyOf(p) : undefined;
  const [type, setType] = useState<ApptType>(proc ? "Procedure" : initialType ?? "Follow-up");
  const [date, setDate] = useState(proc?.date && proc.date >= TODAY ? proc.date : addDays(TODAY, 7));
  const [time, setTime] = useState(proc?.time ?? "10:30 AM");
  const [notes, setNotes] = useState(proc?.notes ?? "");
  // recurring
  const [freq, setFreq] = useState<Freq>("Weekly");
  const [days, setDays] = useState<number[]>(() => [dowOf(addDays(TODAY, 7))]);
  const [ends, setEnds] = useState<"sessions" | "date">("sessions");
  const [count, setCount] = useState(12);
  const [until, setUntil] = useState(addDays(TODAY, 63));
  // procedure
  const [name, setName] = useState(proc?.title ?? "");
  const [desc, setDesc] = useState(proc?.description ?? "");
  const [files, setFiles] = useState<string[]>(proc?.records ?? []);

  const recurring = type === "Recurring session";
  const procedure = type === "Procedure";
  const weekly = freq === "Weekly" || freq === "Every 2 weeks";
  const dates = useMemo(() => (recurring ? recurDates(date, freq, days, ends, count, until) : []), [recurring, date, freq, days, ends, count, until]);
  const ok = !!p && !!date && !!time && (!recurring || dates.length > 0) && (!procedure || (name.trim() !== "" && desc.trim() !== ""));

  function submit() {
    if (!p || !ok) return;
    if (procedure) {
      const fields = { title: name.trim(), description: desc.trim(), date, time, notes: notes.trim() || undefined, records: files, status: "pending" as const, reason: undefined };
      let reqId = proc?.id;
      if (proc) updateRequest(proc.id, fields);
      else reqId = addRequest({ kind: "Procedure", patientId: p.id, requestedBy: "you", ...fields }).id;
      const linked = appointments.find((a) => a.procedureId === reqId && a.status !== "Cancelled");
      if (linked) updateAppointment(linked.id, { date, time, status: "Pending approval", checkIn: undefined });
      else addAppointments([{ patientId: p.id, date, time, type: "Procedure", status: "Pending approval", procedureId: reqId, notes: notes.trim() || undefined }]);
      onDone(`Procedure sent to ${att?.name} for approval\nPending attorney approval. The patient has not been notified.`);
      return;
    }
    if (recurring) {
      const series = seriesLabel(freq, days);
      addAppointments(dates.map((d) => ({ patientId: p.id, date: d, time, type, status: "Scheduled" as ApptStatus, series, notes: notes.trim() || undefined })));
      onDone("Sessions created");
      return;
    }
    addAppointments([{ patientId: p.id, date, time, type, status: "Scheduled", notes: notes.trim() || undefined }]);
    onDone("Appointment created");
  }

  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="lg">
        <Header icon="calendar" title="Create appointment" desc={p ? `For ${p.name} · Referred by ${att?.name}` : undefined} onClose={onClose} />
        <div className="panel-body stack">
          {!patientId && !proc && (
            <div className="field">
              <label className="field-label">Patient <Req /></label>
              <div className="select">
                <select aria-label="Patient" value={pid} onChange={(e) => setPid(e.target.value)}>
                  <option value="">Select a patient</option>
                  {patients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <Icon name="chevron-down" />
              </div>
              <p className="field-hint">Choose who the appointment is for.</p>
            </div>
          )}
          <div className="field">
            <label className="field-label">Appointment type <Req /></label>
            <div className="hx-types">
              {APPT_TYPES.map((t) => (
                <button key={t} type="button" className="hx-t" aria-pressed={type === t} disabled={!!proc && t !== "Procedure"} onClick={() => setType(t)}>
                  <Icon name={TYPE_ICON[t]} />{t}
                </button>
              ))}
            </div>
          </div>

          {procedure && (
            <>
              <div className="field">
                <label className="field-label">Procedure name <Req /></label>
                <div className="input"><input type="text" value={name} placeholder="e.g. Lumbar epidural steroid injection" onChange={(e) => setName(e.target.value)} /></div>
              </div>
              <div className="field">
                <label className="field-label">Description <Req /></label>
                <textarea className="textarea" rows={2} placeholder="What the procedure involves and why it is recommended" style={{ minHeight: 0 }} value={desc} onChange={(e) => setDesc(e.target.value)}></textarea>
              </div>
            </>
          )}

          {recurring && (
            <>
              <div className="field">
                <label className="field-label">Frequency <Req /></label>
                <div className="select">
                  <select aria-label="Frequency" value={freq} onChange={(e) => setFreq(e.target.value as Freq)}>
                    {FREQS.map((f) => <option key={f}>{f}</option>)}
                  </select>
                  <Icon name="chevron-down" />
                </div>
              </div>
              {weekly && (
                <div className="field">
                  <label className="field-label">Days <Req /></label>
                  <div className="tags" role="group" aria-label="Days">
                    {DOW.map((d, i) => (
                      <button key={d} type="button" className="chip" aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>{d}</button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="hx-row2">
            <DateField label={procedure ? "Proposed date" : recurring ? "Start date" : "Date"} value={date} min={TODAY} onChange={setDate} />
            <TimeField label={procedure ? "Proposed time" : "Time"} value={time} onChange={setTime} />
          </div>

          {recurring && (
            <>
              <div className="field">
                <span className="field-label" id="hx-ends-l">Ends <Req /></span>
                <div className="choice-list hx-ends" role="radiogroup" aria-labelledby="hx-ends-l">
                  <label className="radio"><input type="radio" name="hx-ends" value="sessions" checked={ends === "sessions"} onChange={() => setEnds("sessions")} /><span className="radio-box"></span>After a number of sessions</label>
                  <label className="radio"><input type="radio" name="hx-ends" value="date" checked={ends === "date"} onChange={() => setEnds("date")} /><span className="radio-box"></span>On a date</label>
                </div>
              </div>
              <div className="hx-row2">
                {ends === "sessions" ? (
                  <div className="field">
                    <label className="field-label">Number of sessions <Req /></label>
                    <div className="input"><input type="number" min={1} max={104} value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
                  </div>
                ) : (
                  <DateField label="End date" value={until} min={date} onChange={setUntil} />
                )}
                <div></div>
              </div>
              {dates.length > 0 && (
                <div className="hx-sum">
                  <Icon name="repeat" />
                  <span>
                    <b style={{ fontWeight: 600 }}>{dates.length} {dates.length === 1 ? "session" : "sessions"}</b> · {weekly ? joinAnd([...days].sort().map((d) => DOW[d])) : freq === "Daily" ? "Every day" : "Monthly"} · {time} · {fmtShort(dates[0])} to {fmtShort(dates[dates.length - 1])}
                  </span>
                </div>
              )}
            </>
          )}

          <div className="field">
            <label className="field-label">Notes</label>
            <textarea className="textarea" rows={procedure ? 2 : 3} placeholder={procedure ? "Anything else the attorney should know (optional)" : "Anything the patient or attorney should know (optional)"} style={{ minHeight: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
          </div>

          {procedure && <SupportingRecords files={files} setFiles={setFiles} />}
        </div>
        <div className="panel-footer">
          <span className="pf-note"><Icon name="info" />{procedure ? "Needs attorney approval" : "No attorney approval needed"}</span>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          {procedure ? (
            <button type="button" className="btn btn-primary" disabled={!ok} onClick={submit}><Icon name="send" />Submit for approval</button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={!ok} onClick={submit}>
              <Icon name="calendar-plus" />{recurring ? `Create ${dates.length} ${dates.length === 1 ? "session" : "sessions"}` : "Create appointment"}
            </button>
          )}
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- PA-15 Reschedule ---------- */

function useAppt(id: string) {
  const ctx = useProvider();
  const a = ctx.appointments.find((x) => x.id === id);
  const p = a ? ctx.patient(a.patientId) : undefined;
  const proc = a?.procedureId ? ctx.requests.find((r) => r.id === a.procedureId) : undefined;
  const att = p ? ctx.attorneyOf(p) : undefined;
  return { ctx, a, p, proc, att };
}

function Tile({ a, s, className }: { a: { date: string }; s?: string; className?: string }) {
  return <span className={`calc-tile${className ? ` ${className}` : ""}`} data-s={s}><span>{fmtMon(a.date)}</span><b>{dayNum(a.date)}</b></span>;
}

/** PA-15. A procedure's new date goes back to the attorney for approval (PA-13 note). */
export function RescheduleDialog({ appointmentId, onClose, onDone }: DoneProps & { appointmentId: string }) {
  const { ctx, a, p, proc } = useAppt(appointmentId);
  const [date, setDate] = useState(a ? (a.date >= TODAY ? addDays(a.date, 2) : addDays(TODAY, 2)) : TODAY);
  const [time, setTime] = useState(a?.time ?? "10:30 AM");
  if (!a || !p) return null;
  const changed = date !== a.date || time !== a.time;
  function save() {
    if (!a) return;
    if (proc) {
      ctx.updateRequest(proc.id, { date, time, status: "pending" });
      ctx.updateAppointment(a.id, { date, time, status: "Pending approval", checkIn: undefined });
    } else ctx.updateAppointment(a.id, { date, time, checkIn: undefined });
    onDone(proc ? "Sent for approval" : "Rescheduled");
  }
  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="lg">
        <Header icon="calendar" title="Reschedule appointment" desc={`${a.type} · ${p.name}`} onClose={onClose} />
        <div className="panel-body stack">
          <div className="cx-card">
            <div className="cx-top">
              <Tile a={a} s={apptLook(a, proc).s} />
              <div className="cx-tx"><b>{proc ? proc.title : a.type}</b><span><Icon name="clock" />Currently {fmtDay(a.date)} · {a.time}</span></div>
            </div>
          </div>
          <div className="hx-row2 hx-stack">
            <DateField label="New date" value={date} min={TODAY} onChange={setDate} />
            <TimeField label="New time" value={time} onChange={setTime} />
          </div>
        </div>
        <div className="panel-footer">
          {proc && <span className="pf-note"><Icon name="info" />New date needs attorney approval</span>}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!changed || !date} onClick={save}><Icon name="calendar" />Reschedule</button>
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- PA-16 Cancel ---------- */

export function CancelDialog({ appointmentId, onClose, onDone }: DoneProps & { appointmentId: string }) {
  const { ctx, a, p, proc } = useAppt(appointmentId);
  if (!a || !p) return null;
  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="sm">
        <Header icon="ban" tone="danger" title="Cancel this appointment?" desc="The patient and attorney will be notified. This can’t be undone." onClose={onClose} />
        <div className="panel-body stack">
          <div className="cx-card">
            <div className="cx-top">
              <Tile a={a} s={apptLook(a, proc).s} />
              <div className="cx-tx"><b>{proc ? proc.title : a.type}</b><span><Icon name="clock" />{fmtDay(a.date)} · {a.time}</span></div>
            </div>
          </div>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Keep appointment</button>
          <button type="button" className="btn btn-danger" onClick={() => { ctx.cancelAppointment(a.id); onDone("Appointment cancelled"); }}>Cancel appointment</button>
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- CK-01b (q93j) confirm manual check-in ---------- */

export function CheckInDialog({ appointmentId, onClose, onDone }: DoneProps & { appointmentId: string }) {
  const { ctx, a, p } = useAppt(appointmentId);
  if (!a || !p) return null;
  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="sm" style={{ width: 505 }}>
        <Header icon="user-check" title={`Check in ${p.name}?`} desc="Use this when the patient could not scan the QR code" onClose={onClose} />
        <div className="panel-body stack">
          <div className="cx-card">
            <div className="cx-top"><span className="cx-ti"><Icon name="calendar" /></span><div className="cx-tx"><b>{whenOf(a)}</b><span>Appointment</span></div></div>
            <div className="cx-top ck-row"><span className="cx-ti"><Icon name="user" /></span><div className="cx-tx"><b>{p.name}</b><span>Patient</span></div></div>
            <div className="cx-top ck-row"><span className="cx-ti"><Icon name="user-check" /></span><div className="cx-tx"><b>{ME.name}</b><span>Checked in by</span></div></div>
          </div>
          <p className="field-hint">The attorney portal and the patient app update right away.</p>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => { ctx.checkIn(a.id, "Manual"); onDone(`${p.name} is checked in`); }}><Icon name="user-check" />Check in</button>
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- AL-01 / AL-02 Update status, AL-03 / AL-04 toasts ---------- */

const STATUS_OPTS: { v: ApptStatus; b: string; s: string }[] = [
  { v: "Scheduled", b: "Scheduled", s: "The visit has not happened yet." },
  { v: "Completed", b: "Completed", s: "The patient attended." },
  { v: "No-show", b: "No-show", s: "The patient did not attend." },
];

export function UpdateStatusDialog({ appointmentId, onClose, onDone }: DoneProps & { appointmentId: string }) {
  const { ctx, a, p, att } = useAppt(appointmentId);
  const [v, setV] = useState<ApptStatus>(a && (a.status === "Completed" || a.status === "No-show") ? a.status : "Completed");
  if (!a || !p) return null;
  function save() {
    if (!a || !p) return;
    ctx.setApptStatus(a.id, v);
    if (v === "Completed") onDone("Marked as completed\nAttorney portal and patient app are updated.");
    else if (v === "No-show") onDone(`Marked as no-show\n${att?.name} has been notified.`);
    else onDone("Marked as scheduled\nAttorney portal and patient app are updated.");
  }
  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="lg">
        <Header icon="refresh-cw" tone={v === "No-show" ? "danger" : "info"} title="Update status" desc={`${a.type} · ${p.name} · ${a.date === TODAY ? `Today, ${a.time}` : `${fmtDay(a.date)}, ${a.time}`}`} onClose={onClose} />
        <div className="panel-body stack">
          <div className="hx-opts">
            {STATUS_OPTS.map((o) => (
              <button key={o.v} type="button" className="hx-o" aria-pressed={v === o.v} onClick={() => setV(o.v)}>
                <i></i><div><b>{o.b}</b><span>{o.s}</span></div>
              </button>
            ))}
          </div>
          {v !== "Scheduled" && (
            <>
              <p className="hx-lab" style={{ marginTop: 4 }}>What happens next</p>
              {v === "Completed" ? (
                <ul className="hx-ck">
                  <li><Icon name="check" /><span><b>Treatment progress continues</b> for {p.name}.</span></li>
                  <li><Icon name="check" /><span>{att?.name} sees <b>Completed</b> in the attorney portal right away.</span></li>
                  <li><Icon name="check" /><span>The patient app shows the visit as <b>Completed</b>.</span></li>
                </ul>
              ) : (
                <ul className="hx-ck">
                  <li><Icon name="check" /><span>The visit is flagged in the attorney’s tracking.</span></li>
                  <li><Icon name="check" /><span>The attorney gets a <b>missed appointment</b> alert.</span></li>
                  <li><Icon name="check" /><span>You can still create a new appointment for the patient.</span></li>
                </ul>
              )}
            </>
          )}
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          {v === "No-show" ? (
            <button type="button" className="btn btn-danger" onClick={save}>Mark as no-show</button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={v === a.status} onClick={save}><Icon name="circle-check" />{v === "Completed" ? "Mark as completed" : "Mark as scheduled"}</button>
          )}
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- PA-11 Revise procedure ---------- */

export function ReviseProcedureDialog({ appointmentId, onClose, onDone }: DoneProps & { appointmentId: string }) {
  const { ctx, a, p, proc, att } = useAppt(appointmentId);
  const [name, setName] = useState(proc?.title ?? "");
  const [desc, setDesc] = useState(proc?.description ?? "");
  const [date, setDate] = useState(proc?.date && proc.date > TODAY ? proc.date : addDays(TODAY, 14));
  const [time, setTime] = useState(proc?.time ?? a?.time ?? "2:00 PM");
  const [notes, setNotes] = useState(proc?.notes ?? "");
  const [files, setFiles] = useState<string[]>(proc?.records ?? []);
  if (!a || !p || !proc) return null;
  const ok = name.trim() !== "" && desc.trim() !== "" && !!date;
  function save() {
    if (!a || !proc) return;
    ctx.updateRequest(proc.id, { title: name.trim(), description: desc.trim(), date, time, notes: notes.trim() || undefined, records: files, status: "pending", reason: undefined });
    ctx.updateAppointment(a.id, { date, time, status: "Pending approval" });
    onDone("Resubmitted");
  }
  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="lg">
        <Header icon="pencil" title="Revise procedure" desc={`Update the request and send it back to ${att?.name}`} onClose={onClose} />
        <div className="panel-body stack">
          {proc.reason && (
            <div className="alert" data-tone="danger" role="alert">
              <Icon name="circle-alert" />
              <div className="alert-content"><div className="alert-title">Rejected by {att?.name}</div><div>{proc.reason}</div></div>
            </div>
          )}
          <div className="field">
            <label className="field-label">Procedure name <Req /></label>
            <div className="input"><input type="text" value={name} placeholder="e.g. Lumbar epidural steroid injection" onChange={(e) => setName(e.target.value)} /></div>
          </div>
          <div className="field">
            <label className="field-label">Description <Req /></label>
            <textarea className="textarea" rows={2} placeholder="What the procedure involves and why it is recommended" style={{ minHeight: 0 }} value={desc} onChange={(e) => setDesc(e.target.value)}></textarea>
          </div>
          <div className="hx-row2">
            <DateField label="Proposed date" value={date} min={TODAY} onChange={setDate} />
            <TimeField label="Proposed time" value={time} onChange={setTime} />
          </div>
          <div className="field">
            <label className="field-label">Notes</label>
            <textarea className="textarea" rows={2} placeholder="Anything else the attorney should know (optional)" style={{ minHeight: 0 }} value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
          </div>
          <SupportingRecords files={files} setFiles={setFiles} />
        </div>
        <div className="panel-footer">
          <span className="pf-note"><Icon name="info" />Needs attorney approval</span>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!ok} onClick={save}><Icon name="send" />Resubmit for approval</button>
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- PA-12 Propose a new date ---------- */

export function ProposeDateDialog({ appointmentId, onClose, onDone }: DoneProps & { appointmentId: string }) {
  const { ctx, a, p, proc, att } = useAppt(appointmentId);
  const [date, setDate] = useState(addDays(TODAY, 9));
  const [time, setTime] = useState(proc?.time ?? a?.time ?? "2:00 PM");
  if (!a || !p || !proc) return null;
  function save() {
    if (!a || !proc) return;
    ctx.updateRequest(proc.id, { date, time, status: "pending" });
    ctx.updateAppointment(a.id, { date, time, status: "Pending approval" });
    onDone("Sent for approval");
  }
  return (
    <Scrim onClose={onClose}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="lg">
        <Header icon="clock" tone="warning" title="Propose a new date" desc="The proposed date passed while this procedure was pending approval" onClose={onClose} />
        <div className="panel-body stack">
          <div className="alert" data-tone="warning" role="alert">
            <Icon name="triangle-alert" />
            <div className="alert-content">
              <div className="alert-title">The proposed date has passed.</div>
              <div>This procedure is still waiting for {att?.name}’s approval, so it was not scheduled. Propose a new date to keep it moving.</div>
            </div>
          </div>
          <div className="cx-card">
            <div className="cx-top"><span className="cx-ti"><Icon name="activity" /></span><div className="cx-tx"><b>{proc.title}</b><span>Procedure</span></div></div>
            <div className="cx-kv"><span className="cx-l"><Icon name="calendar" />Original proposal</span><span className="cx-v">{fmtDay(proc.date ?? a.date)} · {proc.time ?? a.time}</span></div>
            <div className="cx-kv"><span className="cx-l"><Icon name="clock" />Submitted</span><span className="cx-v">{fmtShort(proc.placed)}</span></div>
          </div>
          <div className="hx-row2">
            <DateField label="New proposed date" value={date} min={addDays(TODAY, 1)} onChange={setDate} />
            <TimeField label="New proposed time" value={time} onChange={setTime} />
          </div>
          <p className="field-hint">{att?.name} is notified again. The patient is still not notified until approval.</p>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Not now</button>
          <button type="button" className="btn btn-primary" disabled={!date} onClick={save}><Icon name="send" />Send new date for approval</button>
        </div>
      </div>
    </Scrim>
  );
}

/* ---------- CK-01 / CK-02 / PA-10 / PA-13 appointment side panel ---------- */

/** CK-01 / CK-02 appointment detail side panel; procedure appointments show PA-10 (rejected) and PA-13 (approved). */
export function AppointmentDetail({ appointmentId, onClose, onToast }: { appointmentId: string; onClose: () => void; onToast: (t: string) => void }) {
  const { a, p, proc, att } = useAppt(appointmentId);
  const [sub, setSub] = useState<ApptAction | null>(null);
  const back = useCallback(() => setSub(null), []);
  /** Check-in returns to the panel (CK-02); every other action closes it with a toast (AL-03, AL-04). */
  const subDone = (t: string) => { onToast(t); if (sub === "checkin") setSub(null); else onClose(); };
  if (!a || !p) return null;

  const dp = { appointmentId, onClose: back, onDone: subDone };
  if (sub === "checkin") return <CheckInDialog {...dp} />;
  if (sub === "status") return <UpdateStatusDialog {...dp} />;
  if (sub === "reschedule") return <RescheduleDialog {...dp} />;
  if (sub === "revise") return <ReviseProcedureDialog {...dp} />;
  if (sub === "propose" || (proc?.status === "date-passed" && a.status === "Pending approval")) return <ProposeDateDialog {...dp} onClose={sub ? back : onClose} />;

  const look = apptLook(a, proc);
  const pending = a.status === "Pending approval";
  const procPanel = !!proc && (pending || (a.status === "Scheduled" && a.date > TODAY));

  if (procPanel && proc) {
    const rejected = proc.status === "rejected";
    return (
      <Scrim onClose={onClose} align="end">
        <div className="sheet pv-sheet" data-size="lg" role="dialog" aria-modal="true" aria-labelledby="dt">
          <div className="panel-header">
            <div className="panel-heading"><h2 className="panel-title" id="dt">Procedure appointment</h2><p className="panel-desc">{p.name}</p></div>
            <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
          </div>
          <div className="panel-body stack">
            {rejected && (
              <div className="alert" data-tone="danger" role="alert">
                <Icon name="circle-alert" />
                <div className="alert-content"><div className="alert-title">Rejected by {att?.name}</div>{proc.reason && <div>{proc.reason}</div>}</div>
              </div>
            )}
            {!pending && (
              <div className="alert" data-tone="success" role="status">
                <Icon name="circle-check" />
                <div className="alert-content">
                  <div className="alert-title">Approved by {att?.name}{proc.approvedOn ? ` · ${fmtShort(proc.approvedOn)}` : ""}</div>
                  <div>The patient has been notified. Check-in and attendance now work like any other appointment.</div>
                </div>
              </div>
            )}
            <div className="cx-card">
              <div className="cx-top">
                <span className="cx-ti"><Icon name="activity" /></span>
                <div className="cx-tx"><b>{proc.title}</b><span>Procedure</span></div>
                {rejected ? <span className="hx-st" data-s="rejected"><Icon name="circle-x" />Rejected by attorney</span>
                  : pending ? <span className="hx-st" data-s="pending"><Icon name="clock" />Pending attorney approval</span>
                  : <span className="hx-st" data-s="scheduled">Scheduled</span>}
              </div>
              {pending ? (
                <>
                  <div className="cx-kv"><span className="cx-l"><Icon name="calendar" />Proposed</span><b>{fmtDay(a.date)} · {a.time}</b></div>
                  <div className="cx-kv"><span className="cx-l"><Icon name="clock" />Submitted</span><b>{fmtShort(proc.placed)} · to {att?.name}</b></div>
                </>
              ) : (
                <>
                  <div className="cx-kv"><span className="cx-l"><Icon name="calendar" />When</span><span className="cx-v">{fmtDay(a.date)} · {a.time}</span></div>
                  <div className="cx-kv"><span className="cx-l"><Icon name="qr-code" />Check-in</span><span className="cx-v"><span className="cell-secondary">Opens on the day of the appointment</span></span></div>
                </>
              )}
            </div>
          </div>
          {rejected ? (
            <div className="panel-footer"><button type="button" className="btn btn-primary" onClick={() => setSub("revise")}><Icon name="pencil" />Revise and resubmit</button></div>
          ) : !pending ? (
            <div className="panel-footer">
              <span className="pf-note"><Icon name="info" />New date needs attorney approval</span>
              <button type="button" className="btn btn-secondary" onClick={() => setSub("reschedule")}><Icon name="calendar" />Reschedule</button>
            </div>
          ) : null}
        </div>
      </Scrim>
    );
  }

  const today = a.date === TODAY;
  const checkedIn = !!a.checkIn;
  const awaiting = a.status === "Scheduled" && today && !checkedIn;
  let footer: React.ReactNode = null;
  if (awaiting) footer = <button type="button" className="btn btn-primary" onClick={() => setSub("checkin")}><Icon name="user-check" />Check in manually</button>;
  else if (a.date <= TODAY && (a.status === "Scheduled" || a.status === "Completed" || a.status === "No-show")) footer = <button type="button" className="btn btn-primary" onClick={() => setSub("status")}><Icon name="circle-check" />Update status</button>;
  else if (a.status === "Scheduled") footer = <button type="button" className="btn btn-secondary" onClick={() => setSub("reschedule")}><Icon name="calendar" />Reschedule</button>;

  return (
    <Scrim onClose={onClose} align="end">
      <div className="sheet pv-sheet" data-size="lg" role="dialog" aria-modal="true" aria-labelledby="dt">
        <div className="panel-header">
          <div className="panel-heading"><h2 className="panel-title" id="dt">{proc ? proc.title : a.type}</h2></div>
          <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="panel-body stack">
          {checkedIn && a.status === "Scheduled" && (
            <div className="alert" data-tone="success" role="status">
              <Icon name="circle-check" />
              <div className="alert-content"><div className="alert-title">{p.name} is checked in</div><div>When the visit ends, update the status to Completed or No-show.</div></div>
            </div>
          )}
          <div className="ad-hero">
            <Tile a={a} s={look.s} className="ad-tile" />
            <div className="ad-when"><b>{heroDay(a.date)}</b><span><Icon name="clock" />{a.time}</span></div>
            <span className="v2-tag" data-t={look.t}>{look.label}</span>
          </div>
          <section className="ad-sec">
            <h3 className="ad-h">Details</h3>
            <ul className="ad-info">
              <li><span className="ad-ic"><Icon name="calendar" /></span><span className="ad-kv"><span>Appointment type</span><b>{a.type}</b></span></li>
              {a.series && <li><span className="ad-ic"><Icon name="repeat" /></span><span className="ad-kv"><span>Repeats</span><b>{a.series}</b></span></li>}
              {checkedIn && a.checkIn ? (
                <li>
                  <span className="ad-ic" data-t="g"><Icon name={a.checkIn.source === "QR" ? "qr-code" : "user-check"} /></span>
                  <span className="ad-kv"><span>Check-in</span><b>{a.checkIn.source === "QR" ? `Patient scan (QR) · ${a.checkIn.time}` : `Manual check-in by ${ME.name} · ${a.checkIn.time}`}</b></span>
                </li>
              ) : awaiting ? (
                <li><span className="ad-ic"><Icon name="qr-code" /></span><span className="ad-kv"><span>Check-in</span><b>Waiting for the patient to scan the QR code</b></span></li>
              ) : a.status === "Scheduled" && a.date > TODAY ? (
                <li><span className="ad-ic"><Icon name="qr-code" /></span><span className="ad-kv"><span>Check-in</span><b>Opens on the day of the appointment</b></span></li>
              ) : null}
              {checkedIn && <li><span className="ad-ic"><Icon name="refresh-cw" /></span><span className="ad-kv"><span>Synced to</span><b>Attorney portal, patient app</b></span></li>}
              {a.notes && <li><span className="ad-ic"><Icon name="file-text" /></span><span className="ad-kv"><span>Notes</span><b>{a.notes}</b></span></li>}
            </ul>
          </section>
        </div>
        {footer && <div className="panel-footer">{footer}</div>}
      </div>
    </Scrim>
  );
}
