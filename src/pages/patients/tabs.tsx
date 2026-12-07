import { useEffect, useRef, useState } from "react";
import { DialogFrame } from "../../components/patients";
import { PopoverMenu, RvDropdown } from "../../components/controls";
import { useEscape, useOutsideClose } from "../../components/AppShell";
import { Icon, type Board } from "../../design/DesignStyles";
import { usePatients } from "../../lib/patients-context";
import { TODAY, addDays, billCodesFor, fmtShort, parseApptDate, type Appointment, type Bill, type BillStatus, type DocTag, type PatientView, type Request, type Todo } from "../../lib/patients-data";
import type { Tab } from "./PatientDetail";

export interface TabProps {
  patient: PatientView;
  onToast: (t: string) => void;
  setBoards: (b: Board[]) => void;
  goTab: (t: Tab, extra?: Record<string, string>) => void;
  onRequestRecords: () => void;
}

function Hd({ title, children, onRequestRecords }: { title: string; children?: React.ReactNode; onRequestRecords?: () => void }) {
  return (
    <div className="pdw-hd">
      <h2 className="pdw-ttl">{title}</h2>
      <div className="pdw-hacts">
        {onRequestRecords && (
          <span className="tooltip-wrap">
            <button type="button" className="icon-btn btn-ghost" aria-label="Request records" data-size="sm" onClick={onRequestRecords}><Icon name="file-text" /></button>
            <span className="tooltip" role="tooltip">Request records</span>
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

/** Side sheet with the design's open/closing animation (.ad-scrim[data-state]). */
function useSheet<T>() {
  const [item, setItem] = useState<T | null>(null);
  const [closing, setClosing] = useState(false);
  const timer = useRef<number>(0);
  const open = (x: T) => { clearTimeout(timer.current); setClosing(false); setItem(x); };
  const close = () => {
    if (!item || closing) return;
    setClosing(true);
    timer.current = window.setTimeout(() => { setItem(null); setClosing(false); }, 240);
  };
  return { item, closing, open, close };
}

function Sheet({ title, state, onClose, children, footer }: { title: string; state: "open" | "closing"; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  useEscape(onClose);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, onClose, state === "open");
  return (
    <div className="scrim ad-scrim" data-align="end" data-state={state}>
      <div className="sheet ad-sheet" ref={ref} role="dialog" aria-modal="true" aria-labelledby="ad-t">
        <div className="panel-header">
          <div className="panel-heading"><h2 className="panel-title" id="ad-t">{title}</h2></div>
          <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="panel-body ad-body" data-swap="false">{children}</div>
        {footer}
      </div>
    </div>
  );
}

function DetailRows({ rows }: { rows: { k: string; v: string; sub?: string; ic: string; t?: string }[] }) {
  return (
    <section className="ad-sec">
      <h3 className="ad-h">Details</h3>
      <ul className="ad-info">
        {rows.map((r) => (
          <li key={r.k}>
            <span className="ad-ic" data-t={r.t ?? ""}><Icon name={r.ic} /></span>
            <span className="ad-kv"><span>{r.k}</span><b>{r.v}</b>{r.sub ? <small>{r.sub}</small> : null}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- Overview (V2-05) ---------------- */

export function OverviewTab({ patient, onToast, goTab, onRequestRecords }: TabProps) {
  const { toggleTodo } = usePatients();
  const o = patient.overview;
  const open = o.todos.filter((t) => !t.done).length;

  function act(t: Todo) {
    if (t.go) goTab(t.go.tab, { ...(t.go.req ? { req: t.go.req } : {}), ...(t.go.bill ? { bill: t.go.bill } : {}) });
    else onToast(t.toast ?? `Message sent to ${patient.treatmentProvider}`);
  }

  return (
    <>
      <Hd title="Overview" onRequestRecords={onRequestRecords} />
      <div className="ov">
        {o.kpis.length > 0 && (
          <div className="svC ov-stats" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
            {o.kpis.map((k, i) => (
              <div className="svC-t ov-kpi" data-t={k.t} style={{ "--i": i } as React.CSSProperties} key={k.label}>
                <span className="svC-w"><Icon name={k.icon} /></span>
                <div className="ov-kb"><span className="ov-kl">{k.label}</span><b>{k.value}<small>{k.small}</small></b></div>
              </div>
            ))}
          </div>
        )}
        {o.milestones.length > 0 && (
          <section className="v2-card">
            <div className="v2-between">
              <h3>Milestones</h3>
              {o.milestoneBadge && <span className="badge" data-tone={o.milestoneBadge.tone}>{o.milestoneBadge.label}</span>}
            </div>
            <ol className="stepper" data-variant="progress" style={{ marginTop: "var(--space-16)" }}>
              {o.milestones.map((m) => (
                <li className="step" data-state={m.state} key={m.title}>
                  <span className="step-marker">{m.state === "done" ? <Icon name="check" /> : null}</span>
                  <span className="step-text"><span className="step-title">{m.title}</span>{m.desc && <span className="step-desc">{m.desc}</span>}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <section className="v2-card">
          <div className="v2-between">
            <h3>To do</h3>
            <span className="ov-count">{open} open</span>
          </div>
          {o.todos.length === 0 ? (
            <p style={{ margin: "var(--space-12) 0 0", font: "var(--text-body-base)", color: "var(--fg-secondary)" }}>Nothing to do yet. Tasks show here as the treatment moves along.</p>
          ) : (
            <ul className="ov-todos">
              {o.todos.map((t) => (
                <li className="ov-todo" key={t.id} data-done={t.done ? "" : undefined} style={t.done ? { opacity: 0.55 } : undefined}>
                  <label className="check">
                    <input type="checkbox" aria-label={`Mark done: ${t.title}`} checked={!!t.done} onChange={() => toggleTodo(patient.id, patient.treatmentId, t.id)} />
                    <span className="check-box">
                      <svg className="icon i-check" aria-hidden="true"><use href="#i-check"></use></svg>
                      <svg className="icon i-minus" aria-hidden="true"><use href="#i-minus"></use></svg>
                    </span>
                  </label>
                  <span className="ov-sev" data-s={t.sev}></span>
                  <span className="ov-tt"><b style={t.done ? { textDecoration: "line-through" } : undefined}>{t.title}</b><span>{t.desc}</span></span>
                  {t.badge && !t.done ? <span className="badge" data-tone={t.badge.tone}>{t.badge.label}</span> : <span className="ov-due" aria-hidden="true"></span>}
                  <button type="button" className="btn btn-secondary" data-size="sm" disabled={t.done} onClick={() => act(t)}>{t.action}</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

/* ---------------- Appointments (V2-06A) ---------------- */

const TONE: Record<Appointment["status"], [string, string]> = {
  Upcoming: ["lilac", "u"], "Pending approval": ["amber", "p"], Missed: ["red", "m"], Attended: ["green", "a"], Approved: ["green", "u"], Rejected: ["red", "m"],
};
function splitDate(d: string) {
  const [wd, md] = d.split(", ");
  const [mon, day] = md.split(" ");
  return { wd, md, mon: mon.toUpperCase(), day, when: new Date(d.replace(/^\w+, /, "")) };
}

export function AppointmentsTab({ patient, onToast, onRequestRecords }: TabProps) {
  const { decideAppointment } = usePatients();
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [prov, setProv] = useState("");
  const sheet = useSheet<number>();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const list = patient.appointments.map((a, i) => ({ a, i, ...splitDate(a.date) }));
  const filtered = list.filter((x) => (!type || x.a.type === type) && (!status || x.a.status === status) && (!prov || x.a.provider === prov));
  const groups: [string, typeof filtered][] = [
    ["Today", filtered.filter((x) => x.when.toDateString() === TODAY.toDateString())],
    ["Upcoming", filtered.filter((x) => x.when > TODAY && x.when.toDateString() !== TODAY.toDateString()).sort((a, b) => +a.when - +b.when)],
    ["Past", filtered.filter((x) => x.when < TODAY && x.when.toDateString() !== TODAY.toDateString())],
  ];
  const providers = [...new Set(patient.appointments.map((a) => a.provider))];

  const sel = sheet.item != null ? list[sheet.item] : null;
  const rows = sel
    ? [
        { k: "Provider", v: sel.a.provider, ic: "briefcase" },
        { k: "Appointment type", v: sel.a.type, ic: "calendar" },
        ...(sel.a.procedure ? [{ k: "Procedure", v: sel.a.procedure, ic: "file-text" }] : []),
        ...(sel.a.checkin ? [{ k: "Check-in", v: sel.a.checkin, ic: sel.a.status === "Attended" ? "circle-check" : "circle-alert", t: sel.a.status === "Attended" ? "g" : "r" }] : []),
        ...(sel.a.resched ? [{ k: "Reschedule", v: sel.a.resched, ic: "refresh-cw", t: sel.a.resched.startsWith("Not") ? "r" : "" }] : []),
        ...(sel.a.note ? [{ k: "Note", v: sel.a.note, ic: "info" }] : []),
      ]
    : [];

  if (!patient.appointments.length) {
    return (
      <>
        <Hd title="Appointments" onRequestRecords={onRequestRecords} />
        <div className="fl-empty fl-empty-sm"><span className="fl-badge"><Icon name="calendar" /></span><h2>No appointments yet</h2><p>The provider books visits once the treatment starts.</p></div>
      </>
    );
  }

  return (
    <>
      <Hd title="Appointments" onRequestRecords={onRequestRecords}>
        <span className="tooltip-wrap">
          <button type="button" className="icon-btn btn-ghost" aria-label="Create referral" data-size="sm" onClick={() => onToast("Referrals are created from the Approvals tab")}><Icon name="plus" /></button>
          <span className="tooltip" role="tooltip">Create referral</span>
        </span>
      </Hd>
      <div className="rv-toolbar">
        {[
          ["Type", type, setType, ["Initial/Evaluation", "Follow-up", "Recurring", "Examination", "Procedure"]],
          ["Status", status, setStatus, ["Attended", "Missed", "Upcoming", "Pending approval"]],
          ["Provider", prov, setProv, providers],
        ].map(([label, val, set, opts]) => (
          <div className="select" data-size="sm" key={label as string}>
            <select aria-label={label as string} value={val as string} onChange={(e) => (set as (v: string) => void)(e.target.value)}>
              <option value="">{label as string}</option>
              {(opts as string[]).map((o) => <option key={o}>{o}</option>)}
            </select>
            <Icon name="chevron-down" />
          </div>
        ))}
      </div>
      <div className="ap-list">
        {groups.map(([label, items]) =>
          items.length ? (
            <div key={label} style={{ display: "contents" }}>
              <h3 className="ap-month">{label}</h3>
              <ul className="ap-ul">
                {items.map((x) => (
                  <li className="ap-card" role="button" tabIndex={0} key={x.i} data-sel={!sheet.closing && sheet.item === x.i ? "true" : "false"} onClick={() => { setRejecting(false); sheet.open(x.i); }} onKeyDown={(e) => e.key === "Enter" && sheet.open(x.i)}>
                    <span className="ap-date"><span className="calc-tile" data-s={TONE[x.a.status][1]}><span>{x.mon}</span><b>{x.day}</b></span></span>
                    <span className="ap-meta"><span><Icon name="calendar" />{x.a.date}</span><span><Icon name="clock" />{x.a.time}</span></span>
                    <span className="ap-main">
                      <span className="ap-prov">
                        {x.a.facility ? (
                          <span className="avatar ap-fac" data-size="sm"><Icon name="building-2" /></span>
                        ) : (
                          <span className="avatar" data-size="sm">{x.a.provider.replace("Dr. ", "").split(" ").map((w) => w[0]).join("")}</span>
                        )}
                        <span className="ap-pt"><b>{x.a.provider}</b><span>{x.a.facility ? "Facility" : "Provider"}</span></span>
                      </span>
                    </span>
                    <span className="ap-type"><span className="tag">{x.a.type}</span></span>
                    <span className="v2-tag" data-t={TONE[x.a.status][0]}>{x.a.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
        {!filtered.length && <p className="ap-month">No appointments match these filters.</p>}
      </div>

      {sel && (
        <Sheet
          title={sel.a.type}
          state={sheet.closing ? "closing" : "open"}
          onClose={sheet.close}
          footer={
            sel.a.status === "Pending approval" ? (
              <div className="panel-footer row" style={{ gap: "var(--space-8)", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-danger" onClick={() => setRejecting(true)}>Reject</button>
                <button type="button" className="btn btn-primary" onClick={() => { decideAppointment(patient.id, patient.treatmentId, sel.i, "approve"); onToast(`${sel.a.procedure ?? sel.a.type} approved. ${sel.a.provider} has been notified.`); }}>Approve</button>
              </div>
            ) : undefined
          }
        >
          <div className="ad-hero">
            <span className="calc-tile ad-tile" data-s={TONE[sel.a.status][1]}><span>{sel.mon}</span><b>{sel.day}</b></span>
            <div className="ad-when"><b>{sel.wd}, {sel.md}</b><span><Icon name="clock" />{sel.a.time}</span></div>
            <span className="v2-tag" data-t={TONE[sel.a.status][0]}>{sel.a.status}</span>
          </div>
          <DetailRows rows={rows} />
        </Sheet>
      )}

      {rejecting && sel && (
        <div className="scrim rj-scrim">
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="rj-title">
            <div className="panel-header">
              <span className="panel-icon" data-tone="danger"><Icon name="circle-alert" /></span>
              <div className="panel-heading">
                <h2 className="panel-title" id="rj-title">Reject {sel.a.procedure ?? sel.a.type}?</h2>
                <p className="panel-desc">{sel.a.provider} is told it was rejected, with your reason. The patient is not notified.</p>
              </div>
              <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={() => setRejecting(false)}><Icon name="x" /></button>
            </div>
            <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
              <div className="field">
                <label className="field-label" htmlFor="rj-reason">Reason<span className="field-req" aria-hidden="true">*</span></label>
                <textarea className="textarea" id="rj-reason" placeholder="Tell the provider why" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus></textarea>
              </div>
            </div>
            <div className="panel-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setRejecting(false)}>Cancel</button>
              <button type="button" className="btn btn-danger" disabled={!reason.trim()} onClick={() => { decideAppointment(patient.id, patient.treatmentId, sel.i, "reject"); setRejecting(false); setReason(""); onToast(`Rejected. ${sel.a.provider} has your reason.`); }}>Reject procedure</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- Calendar (V2-06C) ---------------- */

const EV_STATUS: Record<string, string> = { a: "Attended", m: "Missed", u: "Upcoming", p: "Pending approval", c: "Rejected" };
const EV_S: Record<Appointment["status"], string> = { Attended: "a", Missed: "m", Upcoming: "u", Approved: "u", "Pending approval": "p", Rejected: "c" };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const weekStart = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
function toMinutes(t: string) {
  const m = t.match(/(\d+):(\d+)\s*(AM|PM)/);
  if (!m) return 9 * 60;
  let h = Number(m[1]) % 12;
  if (m[3] === "PM") h += 12;
  return h * 60 + Number(m[2]);
}
const fmtClock = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

export function CalendarTab({ patient }: TabProps) {
  const appts = patient.appointments.map((a, i) => ({ a, i, d: parseApptDate(a.date), min: toMinutes(a.time) }));
  const thisWeek = weekStart(TODAY);
  const [start, setStart] = useState(() => {
    const upcoming = appts.filter((x) => x.d >= thisWeek).sort((x, y) => +x.d - +y.d)[0];
    const latest = [...appts].sort((x, y) => +y.d - +x.d)[0];
    return weekStart(upcoming?.d ?? latest?.d ?? TODAY);
  });
  const days = DAYS.map((n, i) => ({ n, d: addDays(start, i) }));
  const end = days[6].d;
  const label = `${fmtShort(start)} – ${fmtShort(end)}, ${end.getFullYear()}`;
  const todayIdx = days.findIndex((x) => x.d.toDateString() === TODAY.toDateString());
  const tile = todayIdx >= 0 ? TODAY : start;
  const inWeek = appts.filter((x) => x.d >= start && x.d <= end);
  const hasEarlier = appts.some((x) => x.d < start);
  const hasLater = appts.some((x) => x.d > end);

  return (
    <div className="calx">
      <div className="cx-r1">
        <div className="calc-id">
          <span className="calc-tile" aria-hidden="true"><span>{MONS[tile.getMonth()]}</span><b>{tile.getDate()}</b></span>
          <div>
            <div className="cx-dt">
              <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><Icon name="chevron-left" /></button>
              <h3 className="calc-t">{label}</h3>
              <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><Icon name="chevron-right" /></button>
            </div>
            <p style={{ margin: 0, font: "var(--text-body-sm)", color: "var(--fg-secondary)" }}>
              {inWeek.length ? `${inWeek.length} appointment${inWeek.length > 1 ? "s" : ""} this week` : `No appointments this week${hasEarlier || hasLater ? " · use the arrows to browse" : ""}`}
            </p>
          </div>
        </div>
        <div className="cx-tools">
          <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setStart(thisWeek)}>Today</button>
          <div className="select" data-size="sm">
            <select aria-label="Period" defaultValue="This week"><option>Day</option><option>This week</option><option>Month</option></select>
            <Icon name="chevron-down" />
          </div>
        </div>
      </div>
      <div className="cx" role="grid" aria-label={`Appointments, week of ${label}`} tabIndex={0}>
        <div className="cx-head" role="row">
          <div className="cx-gut"></div>
          {days.map(({ n, d }, i) => (
            <div className="cx-day" role="columnheader" key={n} aria-current={i === todayIdx ? "date" : undefined} data-we={i > 4 ? "" : undefined}><b>{d.getDate()}</b><span>{n}</span></div>
          ))}
        </div>
        <div className="cx-body">
          <div className="cx-times" aria-hidden="true">
            {["9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM"].map((t, i) => <span className="cx-t" key={t} style={{ top: `${72 * (i + 1)}px` }}>{t}</span>)}
          </div>
          {days.map(({ n, d }, i) => (
            <div className="cx-col" role="gridcell" aria-label={`${n} ${d.getDate()}`} key={n} data-today={i === todayIdx ? "" : undefined} data-we={i > 4 ? "" : undefined}>
              {inWeek.filter((x) => x.d.toDateString() === d.toDateString()).map((x) => {
                const dur = x.a.type === "Procedure" ? 90 : x.a.facility ? 75 : 60;
                const top = Math.max(0, Math.min(560, ((x.min - 8 * 60) / 60) * 72 + 3));
                const h = (dur / 60) * 72 - 6;
                const s = EV_S[x.a.status];
                const title = x.a.procedure ?? x.a.type;
                const tm = `${x.a.time} – ${fmtClock(x.min + dur)} · ${x.a.provider}`;
                return (
                  <button type="button" className="cx-ev" data-s={s} data-tall={h > 70 ? "" : undefined} style={{ top: `${top}px`, height: `${h}px` }} key={x.i} aria-label={`${title}, ${tm}, ${EV_STATUS[s]}`} title={`${title} · ${x.a.status}`}>
                    {h > 70 && <span className="cx-ic"><Icon name={x.a.facility ? "building-2" : x.a.type === "Procedure" ? "file-text" : "calendar"} /></span>}
                    <span className="cx-tt">{title}</span>
                    <span className="cx-tm">{tm}</span>
                  </button>
                );
              })}
              {i === todayIdx && <div className="cx-now" style={{ top: "516px" }} aria-label="Now, 3:10 PM"></div>}
            </div>
          ))}
        </div>
      </div>
      <div className="cx-leg">
        {Object.entries(EV_STATUS).map(([s, l]) => <span key={s}><i data-s={s}></i>{l}</span>)}
      </div>
    </div>
  );
}

/* ---------------- Approvals (V2-07) ---------------- */

const TYPE_IC = { Referral: "arrow-right", Order: "inbox", Procedure: "calendar" } as const;
const ini = (by: string) => (by === "You" ? "JC" : by === "Document upload" ? "DU" : by.split(" ").filter((w) => /^[A-Z]/.test(w) && w !== "Dr.").slice(0, 2).map((w) => w[0]).join(""));

export function ApprovalsTab({ patient, onToast, setBoards, onRequestRecords, openId }: TabProps & { openId?: string }) {
  const { decideRequest } = usePatients();
  const start = patient.requests.find((r) => r.id === openId)?.type ?? "Referral";
  const [tab, setTab] = useState<Request["type"]>(start);
  const [status, setStatus] = useState<string[]>([]);
  const [prov, setProv] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const sheet = useSheet<string>();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => { if (openId) sheet.open(openId); }, [openId]);
  useEffect(() => { setBoards(sheet.item ? ["V2-07b-Orders-referrals-detail-open"] : []); return () => setBoards([]); }, [!!sheet.item]);

  const label = (r: Request) => (r.status === "Pending approval" ? "Awaiting approval" : r.status);
  const list = patient.requests.filter(
    (r) => r.type === tab && (!status.length || status.includes(label(r))) && (!prov.length || prov.includes(r.to)) && (!q || `${r.title} ${r.to} ${r.id}`.toLowerCase().includes(q.toLowerCase())),
  );
  const approvals = list.filter((r) => r.act === "decide");
  const rest = list.filter((r) => r.act !== "decide");
  const r = patient.requests.find((x) => x.id === sheet.item);

  const row = (x: Request) => (
    <div className="list-row rq2-row rq3" role="button" tabIndex={0} key={x.id} data-sel={!sheet.closing && sheet.item === x.id ? "true" : "false"} onClick={() => { setRejecting(false); sheet.open(x.id); }} onKeyDown={(e) => e.key === "Enter" && sheet.open(x.id)}>
      <span className="rq2-ic"><Icon name={TYPE_IC[x.type]} /></span>
      <div className="rq3-main">
        <span className="list-row-title">{x.title}</span>
        <span className="rq3-sub">{x.type === "Order" ? "Facility: " : "To: "}{x.to} · {x.body} · {x.id}</span>
      </div>
      <span className="rq2-who">
        <span className="avatar" data-size="sm" data-tone="brand">{ini(x.by)}</span>
        <span className="rq2-whot"><b>{x.by === "Document upload" ? "From a document" : x.by === "You" ? "Jordan Cole (you)" : x.by}</b><span>Requested by · {x.on}</span></span>
      </span>
      <span className="rq3-urg"><span className="badge" data-tone={x.urgency === "Urgent" ? "danger" : "neutral"}>{x.urgency}</span></span>
      <span className="rq3-st"><span className="tag-status" data-tone={x.tone}>{label(x)}</span><span className="rq3-next" data-t={x.ageT}>{x.age}</span></span>
      <span className="rq2-go"><Icon name="chevron-right" /></span>
    </div>
  );

  const rows = r
    ? [
        { k: r.type === "Order" ? "Facility" : "Provider", v: r.to, sub: r.toSub, ic: "briefcase" },
        { k: "Body part", v: r.body, ic: "map-pin" },
        { k: r.urgency === "Equipment" ? "Category" : "Urgency", v: r.urgency, ic: r.urgency === "Urgent" ? "triangle-alert" : "info", t: r.urgency === "Urgent" ? "r" : "" },
        ...(r.records ? [{ k: "Records", v: r.records, ic: "file-text" }] : []),
        ...(r.reason ? [{ k: "Rejection reason", v: r.reason, ic: "x" }] : []),
        ...(r.act !== "decide" ? [{ k: "Next step", v: r.next, sub: r.nextSub, ic: r.nextT === "g" ? "circle-check" : r.nextT === "r" ? "circle-alert" : "clock", t: r.nextT }] : []),
      ]
    : [];

  return (
    <>
      <Hd title="Approvals" onRequestRecords={onRequestRecords}>
        <button type="button" className="btn btn-primary" data-size="sm" onClick={() => onToast("Referral creation comes in the next build")}><Icon name="plus" />Create referral</button>
      </Hd>
      <div className="rq">
        <div className="tabs rq-tabs" role="tablist" aria-label="Request type">
          {([["Referral", "Referrals"], ["Order", "Orders"], ["Procedure", "Procedures"]] as const).map(([v, l]) => (
            <button key={v} type="button" role="tab" className="tab" aria-selected={tab === v} onClick={() => setTab(v)}>
              {l}<span className="badge">{patient.requests.filter((x) => x.type === v).length}</span>
            </button>
          ))}
        </div>
        <div className="rv-toolbar">
          <RvDropdown label="Status" options={["Awaiting approval", "Assigned to facility", "Appointment missed", "Rejected", "Shipped", "Awaiting onboarding", "Approved"]} value={status} onChange={setStatus} />
          <RvDropdown label="Provider" options={[...new Set(patient.requests.map((x) => x.to))]} value={prov} onChange={setProv} />
          <div className="input rv-search" data-size="sm">
            <Icon name="search" />
            <input type="search" placeholder="Search requests" aria-label="Search requests" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="list rq-list rq2">
          <div className="list-body" role="list" aria-label="Orders, referrals and procedures">
            {approvals.length > 0 && <h3 className="rq2-sec-h">Approvals</h3>}
            {approvals.map(row)}
            {rest.length > 0 && <h3 className="rq2-sec-h">All requests</h3>}
            {rest.map(row)}
            {!list.length && <p className="rq2-sec-h">No requests match these filters.</p>}
          </div>
        </div>
      </div>

      {r && (
        <Sheet
          title={r.title}
          state={sheet.closing ? "closing" : "open"}
          onClose={() => { setRejecting(false); sheet.close(); }}
          footer={
            r.act === "decide" && !rejecting ? (
              <div className="panel-footer">
                <button type="button" className="btn btn-danger" onClick={() => setRejecting(true)}>Reject</button>
                <button type="button" className="btn btn-primary" onClick={() => { decideRequest(patient.id, patient.treatmentId, r.id, "approve"); onToast(`${r.title} approved. The patient has been notified.`); }}>Approve</button>
              </div>
            ) : r.act === "decide" && rejecting ? (
              <div className="panel-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setRejecting(false)}>Cancel</button>
                <button type="button" className="btn btn-danger" disabled={!reason.trim()} onClick={() => { decideRequest(patient.id, patient.treatmentId, r.id, "reject"); setRejecting(false); setReason(""); onToast(`${r.title} rejected. The reason was sent to the provider.`); }}>Reject request</button>
              </div>
            ) : r.act === "invite" ? (
              <div className="panel-footer">
                <button type="button" className="btn btn-primary" onClick={() => { decideRequest(patient.id, patient.treatmentId, r.id, "resend"); onToast(`Invitation resent to ${r.to}`); }}>Resend invitation</button>
              </div>
            ) : undefined
          }
        >
          <div className="ad-hero">
            {r.by === "Document upload" ? (
              <span className="rq2-ic rq2-ic-lg"><Icon name="file-text" /></span>
            ) : (
              <span className="avatar" data-size="lg" data-tone="brand">{ini(r.by)}</span>
            )}
            <div className="ad-when">
              <b>{r.by}</b>
              <span>
                {r.by === "Document upload" ? `Detected in ${r.byRole.toLowerCase()}` : `Requested ${r.type === "Order" ? "an order" : "a " + r.type.toLowerCase()}`} · {r.on}
                {r.act === "decide" ? ` · ${r.nextSub}` : ""}
              </span>
            </div>
            <span className="tag-status" data-tone={r.tone}>{r.status}</span>
          </div>
          <DetailRows rows={rows} />
          {rejecting && (
            <div className="field">
              <label className="field-label" htmlFor="rq-why">Rejection reason <span className="field-req" aria-hidden="true">*</span></label>
              <textarea className="textarea" id="rq-why" rows={3} placeholder="Tell the provider why this is rejected" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus></textarea>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

/* ---------------- Records (V2-08) ---------------- */

const TAGS: DocTag[] = ["Medical Record", "Bill", "Referral", "Imaging/Results", "Other"];

export function RecordsTab({ patient, onToast, setBoards, onRequestRecords }: TabProps) {
  const { tagRecord } = usePatients();
  const [types, setTypes] = useState<string[]>([]);
  const [group, setGroup] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");
  const [upload, setUpload] = useState(false);

  useEffect(() => {
    setBoards([...(view === "grid" ? (["V2-08b-Records-grid"] as Board[]) : []), ...(upload ? (["V2-08c-Records-upload"] as Board[]) : [])]);
    return () => setBoards([]);
  }, [view, upload]);

  const docs = patient.records.filter((r) => (!types.length || types.includes(r.tag)) && (!q || r.title.toLowerCase().includes(q.toLowerCase())));
  const groupKey = group[0];
  const grouped: [string, typeof docs][] = groupKey
    ? Object.entries(docs.reduce<Record<string, typeof docs>>((acc, d) => {
        const k = groupKey === "Type" ? d.tag : groupKey === "Provider" ? d.by : d.uploaded.split(" ")[0];
        (acc[k] ??= []).push(d);
        return acc;
      }, {}))
    : [["", docs]];

  const tagMenu = (id: string, title: string) => (
    <PopoverMenu
      align="left"
      trigger={(_, toggle) => (
        <button type="button" className="link rv-addtag" data-size="sm" onClick={toggle} aria-label={`Add tag to ${title}`}><Icon name="plus" />Add tag</button>
      )}
      items={TAGS.map((t) => ({ label: t, onClick: () => { tagRecord(patient.id, patient.treatmentId, id, t); onToast(`Tagged as ${t}`); } }))}
    />
  );

  return (
    <>
      <Hd title="Records">
        <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setUpload(true)}><Icon name="upload" />Upload</button>
        <button type="button" className="btn btn-primary" data-size="sm" onClick={onRequestRecords}><Icon name="file-text" />Request records</button>
      </Hd>
      <div className="v2-col">
        <div className="rv-toolbar">
          <RvDropdown label="Type" options={["Untagged", ...TAGS]} value={types} onChange={setTypes} />
          <RvDropdown label="Group by" options={["Type", "Provider", "Date"]} value={group} onChange={(v) => setGroup(v.slice(-1))} />
          <div className="input rv-search" data-size="sm">
            <Icon name="search" />
            <input type="search" placeholder="Search records" aria-label="Search records" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="segmented" data-size="sm" data-icons="" role="radiogroup" aria-label="View">
            <button type="button" role="radio" className="segment" aria-checked={view === "list"} aria-label="List view" onClick={() => setView("list")}><Icon name="list" /></button>
            <button type="button" role="radio" className="segment" aria-checked={view === "grid"} aria-label="Grid view" onClick={() => setView("grid")}><Icon name="layout-grid" /></button>
          </div>
        </div>

        {!docs.length && (
          <div className="fl-empty fl-empty-sm"><span className="fl-badge"><Icon name="file-text" /></span><h2>{patient.records.length ? "No records match" : "No records yet"}</h2><p>{patient.records.length ? "Try another type or search." : "Upload records or request them from a provider."}</p></div>
        )}

        {grouped.map(([g, items]) =>
          !items.length ? null : view === "list" ? (
            <div className="list" key={g}>
              {g && <h3 className="ap-month" style={{ padding: "var(--space-12) var(--space-16) 0" }}>{g}</h3>}
              <div className="list-body">
                {items.map((d) => (
                  <div className="list-row" data-interactive="" tabIndex={0} key={d.id}>
                    {d.isNew ? <span className="nu-dot" role="img" aria-label="New upload" title="New upload"></span> : <span className="nu-sp" aria-hidden="true"></span>}
                    <span className="tk-doc"><Icon name={d.image ? "image" : "file-text"} /></span>
                    <div className="list-row-main">
                      <span className="v2-row" style={{ gap: "var(--space-8)" }}><span className="list-row-title">{d.title}</span></span>
                      <span className="list-row-sub">Uploaded {d.uploaded}</span>
                    </div>
                    <span className="rc-prov">
                      <span className="avatar" data-size="sm" data-tone="brand">{d.byInitials}</span>
                      <span className="rc-prov-t"><b>{d.by}</b><span>{d.byRole}</span></span>
                    </span>
                    <span className="rc-cell" style={{ flex: "none", width: "120px" }}>
                      {d.tag === "Untagged" ? tagMenu(d.id, d.title) : <span className="v2-tag" data-t="slate">{d.tag}</span>}
                    </span>
                    <span className="v2-row" style={{ flex: "none", width: "200px", justifyContent: "flex-end", gap: "var(--space-8)" }}>
                      <span className="tooltip-wrap">
                        <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Share" onClick={() => onToast(`${d.title} shared with ${patient.providers[0]?.name ?? "the provider"}`)}><Icon name="share" /></button>
                        <span className="tooltip" role="tooltip">Share</span>
                      </span>
                      <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Download" onClick={() => onToast(`Downloading ${d.title}`)}><Icon name="download" /></button>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rg-grid" key={g}>
              {items.map((d) => (
                <div className="rg-card" tabIndex={0} key={d.id}>
                  <div className="rg-prev">
                    <Icon name={d.image ? "image" : "file-text"} />
                    <span className="rg-ext">{d.title.split(".").pop()?.toUpperCase()}</span>
                    {d.isNew && <span className="rg-new"><span className="v2-tag" data-t="lilac">New upload</span></span>}
                  </div>
                  <div className="rg-body">
                    <span className="rg-t" title={d.title}>{d.title}</span>
                    <span className="rg-s">{d.by} · {d.uploaded}</span>
                    <div className="rg-tags">
                      <span className="v2-tag" data-t={d.tag === "Untagged" ? "amber" : "slate"}>{d.tag}</span>
                      <span className="rg-acts2">
                        <span className="tooltip-wrap">
                          <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Download" onClick={() => onToast(`Downloading ${d.title}`)}><Icon name="download" /></button>
                          <span className="tooltip" role="tooltip">Download</span>
                        </span>
                        <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => onToast(`${d.title} shared`)}><Icon name="share" />Share</button>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ),
        )}

        {docs.length > 0 && (
          <div className="rv-foot">
            <span>Viewing 1-{docs.length} of {types.length || q ? docs.length : patient.recordsTotal} results</span>
            <div className="rv-pager">
              <button type="button" aria-current="page">1</button>
              {!types.length && !q && patient.recordsTotal > docs.length && <><button type="button">2</button><button type="button">3</button></>}
              <button type="button" aria-label="Next page"><Icon name="chevron-right" /></button>
            </div>
          </div>
        )}
      </div>
      {upload && <UploadDialog patient={patient} onClose={() => setUpload(false)} onDone={(n) => { setUpload(false); onToast(`${n} file${n > 1 ? "s" : ""} uploaded and shared`); }} />}
    </>
  );
}

function UploadDialog({ patient, onClose, onDone }: { patient: PatientView; onClose: () => void; onDone: (n: number) => void }) {
  const { addRecords } = usePatients();
  const [files, setFiles] = useState<{ name: string; pct: number }[]>([]);
  const [share, setShare] = useState("");
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    if (!files.some((f) => f.pct < 100)) return;
    const t = setTimeout(() => setFiles((fs) => fs.map((f) => ({ ...f, pct: Math.min(100, f.pct + 25) }))), 250);
    return () => clearTimeout(t);
  }, [files]);

  const add = (list: FileList | null) => list && setFiles((fs) => [...fs, ...Array.from(list).map((f) => ({ name: f.name, pct: 10 }))]);
  const ready = files.length > 0 && files.every((f) => f.pct === 100);

  return (
    <DialogFrame
      icon="upload"
      title="Upload records"
      desc={`${patient.name} · share records with providers`}
      className="dialog "
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary rm-upbtn" disabled={!ready} onClick={() => { addRecords(patient.id, patient.treatmentId, files.map((f) => f.name)); onDone(files.length); }}>Upload and share</button>
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor="up-share">Share with providers</label>
        <div className="up-combo">
          <div className="input up-search">
            <Icon name="search" />
            <input id="up-share" type="search" placeholder="Search any provider by name, specialty or practice" aria-label="Search providers" value={share} onChange={(e) => setShare(e.target.value)} />
          </div>
        </div>
      </div>
      <label
        className="rm-drop"
        style={{ height: files.length ? "160px" : "249px", ...(drag ? { borderColor: "var(--bg-primary)" } : {}) }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
      >
        <input type="file" className="sr-only" multiple onChange={(e) => add(e.target.files)} />
        <span className="rm-drop-ic"><Icon name="upload" /></span>
        <b>Drop files here or <span className="link">browse</span></b>
        <span>PDF, scans and DICOM images</span>
      </label>
      {files.length > 0 && (
        <div className="up-files">
          {files.map((f, i) => (
            <div className="up-row" key={f.name + i}>
              <span className="up-fi"><Icon name="file-text" /></span>
              <span className="up-name">{f.name}</span>
              <div className="progress up-prog" data-size="sm"><div className="progress-bar" style={{ "--_value": `${f.pct}%` } as React.CSSProperties}></div></div>
              <span className="up-pct">{f.pct}%</span>
              <button type="button" className="icon-btn btn-ghost up-rm" data-size="sm" aria-label={`Remove ${f.name}`} onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}><Icon name="x" /></button>
            </div>
          ))}
        </div>
      )}
    </DialogFrame>
  );
}

export function RequestRecordsDialog({ patient, onClose, onSent }: { patient: PatientView; onClose: () => void; onSent: (to: string) => void }) {
  const [to, setTo] = useState(patient.providers[0]?.name ?? "");
  const [msg, setMsg] = useState(`Please upload ${patient.name}'s records.`);
  return (
    <DialogFrame
      icon="send"
      title="Request records"
      desc={`Ask a provider to upload records for ${patient.name}`}
      className="dialog "
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!to.trim()} onClick={() => onSent(to.trim())}>Send request</button>
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor="rr-to">Provider <span className="field-req" aria-hidden="true">*</span></label>
        <div className="input">
          <Icon name="search" />
          <input id="rr-to" type="search" placeholder="Search any provider" aria-label="Search providers" value={to} onChange={(e) => setTo(e.target.value)} list="rr-providers" />
          <datalist id="rr-providers">{patient.providers.map((p) => <option key={p.name} value={p.name} />)}</datalist>
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="rr-msg">Message</label>
        <textarea id="rr-msg" className="textarea" rows={8} value={msg} onChange={(e) => setMsg(e.target.value)}></textarea>
      </div>
    </DialogFrame>
  );
}

/* ---------------- Billing (AT-08) ---------------- */

const BILL_TONE: Record<BillStatus, [string, string]> = {
  Submitted: ["neutral", "minus"], Reviewed: ["info", "info"], Approved: ["success", "circle-check"], "Pending Settlement": ["warning", "clock"], Paid: ["success", "circle-check"],
};
const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const fmtMoney = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function BillingTab({ patient, onToast, setBoards, openId }: TabProps & { openId?: string }) {
  const [period, setPeriod] = useState<string[]>([]);
  const [from, setFrom] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Bill | null>(() => patient.bills.find((b) => b.id === openId) ?? null);
  const [ceiling, setCeiling] = useState(false);

  useEffect(() => {
    if (edit) (document.activeElement as HTMLElement | null)?.blur();
    setBoards(edit ? ["FL-B01-Add-bill-details"] : []);
    return () => setBoards([]);
  }, [!!edit]);

  const sum = (s: BillStatus) => patient.bills.filter((b) => b.status === s).reduce((n, b) => n + (b.amount ?? 0), 0);
  const paid = sum("Paid"), appr = sum("Approved"), rev = sum("Reviewed"), pend = sum("Pending Settlement");
  const used = paid + appr + rev + pend;
  const left = Math.max(0, patient.settlement - used);
  const pct = (n: number) => `${patient.settlement ? ((n / patient.settlement) * 100).toFixed(2) : 0}%`;
  const noDetails = patient.bills.filter((b) => b.amount == null).length;
  const bills = patient.bills.filter((b) => (!from.length || from.includes(b.from)) && (!status.length || status.includes(b.status)) && (!q || b.title.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <div className="pdw-hd">
        <h2 className="pdw-ttl">Billing</h2>
        <div className="pdw-hacts">
          <PopoverMenu
            className="bl-exp"
            trigger={(_, toggle) => (
              <button type="button" className="btn btn-secondary" data-size="sm" aria-haspopup="menu" onClick={toggle}><Icon name="download" />Export<Icon name="chevron-down" /></button>
            )}
            items={[
              { label: "Export PDF", icon: "file-text", onClick: () => onToast("Billing summary exported as PDF") },
              { label: "Export CSV", icon: "file", onClick: () => onToast("Billing summary exported as CSV") },
            ]}
          />
        </div>
      </div>
      <div className="v2-col bl-body">
        <div className="bv bv-card" role="figure" aria-label="Bills against expected settlement">
          <div className="bv-h">
            <div>
              <div className="bv-lab">Bills against expected settlement</div>
              <div className="bv-val">{money(used)} <small>of {money(patient.settlement)}</small></div>
              <div className="bv-note">{patient.settlement ? Math.round((used / patient.settlement) * 100) : 0}% used · {money(left)} left before bills reach the ceiling</div>
            </div>
            <button type="button" className="btn btn-ghost" data-size="sm" onClick={() => setCeiling(true)}><Icon name="pencil" />Edit expected settlement</button>
          </div>
          <div className="bv-bar">
            <i data-s="paid" style={{ width: pct(paid) }} title={`Paid · ${money(paid)}`}></i>
            <i data-s="appr" style={{ width: pct(appr) }} title={`Approved · ${money(appr)}`}></i>
            <i data-s="rev" style={{ width: pct(rev) }} title={`Reviewed · ${money(rev)}`}></i>
            <i data-s="pend" style={{ width: pct(pend) }} title={`Pending Settlement · ${money(pend)}`}></i>
            <i data-s="left" title={`Remaining · ${money(left)}`}></i>
          </div>
          <ul className="bv-leg" aria-label="Legend">
            <li><span className="bv-sw" data-s="paid"></span>Paid <b>{money(paid)}</b></li>
            <li><span className="bv-sw" data-s="appr"></span>Approved <b>{money(appr)}</b></li>
            <li><span className="bv-sw" data-s="rev"></span>Reviewed <b>{money(rev)}</b></li>
            <li><span className="bv-sw" data-s="pend"></span>Pending Settlement <b>{money(pend)}</b></li>
            <li><span className="bv-sw" data-s="left"></span>Remaining <b>{money(left)}</b></li>
            {noDetails > 0 && <li><span className="bv-sw" data-s="sub"></span>{noDetails} bill{noDetails > 1 ? "s" : ""} without details</li>}
          </ul>
        </div>
        <div className="rv-toolbar">
          <RvDropdown label="All time" options={["Last 30 days", "Last 90 days", "This year"]} value={period} onChange={(v) => setPeriod(v.slice(-1))} />
          <RvDropdown label="Provider / Facility" options={[...new Set(patient.bills.map((b) => b.from))]} value={from} onChange={setFrom} />
          <RvDropdown label="Status" options={["Submitted", "Reviewed", "Approved", "Pending Settlement", "Paid"]} value={status} onChange={setStatus} />
          <div className="input rv-search" data-size="sm">
            <Icon name="search" />
            <input type="search" placeholder="Search bills" aria-label="Search bills" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="list">
          <div className="list-body">
            {!bills.length && <p className="list-row" style={{ color: "var(--fg-secondary)" }}>{patient.bills.length ? "No bills match these filters." : "No bills uploaded yet."}</p>}
            {bills.map((b) => (
              <div className="list-row" data-interactive="" tabIndex={0} key={b.id} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,select,label")) setEdit(b); }}>
                <span className="tk-doc"><Icon name="file-text" /></span>
                <div className="list-row-main">
                  <span className="list-row-title">{b.title}</span>
                  <span className="list-row-sub">{b.from} · {b.dates}</span>
                </div>
                <span className="bl-tagc">
                  <label className="badge bl-tag" title="Change tag">
                    <Icon name="file-text" />Bill<Icon name="chevron-down" />
                    <select aria-label={`Change tag for ${b.title}`} defaultValue="Bill" onChange={(e) => onToast(`${b.title} retagged as ${e.target.value}`)}>
                      <option>Bill</option><option>Medical Record</option><option>Referral</option><option>Imaging/Results</option><option>Other</option><option>Remove tag</option>
                    </select>
                  </label>
                </span>
                <span className="bl-st"><span className="badge" data-tone={BILL_TONE[b.status][0]}><Icon name={BILL_TONE[b.status][1]} />{b.status}</span></span>
                <span className="bl-amt" style={b.amount == null ? { color: "var(--fg-muted)" } : undefined}>{b.amount == null ? "—" : money(b.amount)}</span>
                <span className="bl-act">
                  <span className="tooltip-wrap" data-placement="bottom">
                    <button type="button" className="icon-btn btn-ghost" aria-label={b.amount == null ? "Add bill details" : "Edit bill details"} onClick={() => setEdit(b)}><Icon name="pencil" /></button>
                    <span className="tooltip" role="tooltip">{b.amount == null ? "Add bill details" : "Edit bill details"}</span>
                  </span>
                  <span className="tooltip-wrap" data-placement="bottom">
                    <button type="button" className="icon-btn btn-ghost" aria-label="Download bill" onClick={() => onToast(`Downloading ${b.title}`)}><Icon name="download" /></button>
                    <span className="tooltip" role="tooltip">Download bill</span>
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {edit && <BillDialog patient={patient} bill={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); onToast("Bill details saved. Totals updated."); }} />}
      {ceiling && <SettlementDialog patient={patient} onClose={() => setCeiling(false)} onSaved={() => { setCeiling(false); onToast("Expected settlement updated"); }} />}
    </>
  );
}

function BillDialog({ patient, bill, onClose, onSaved }: { patient: PatientView; bill: Bill; onClose: () => void; onSaved: () => void }) {
  const { saveBill } = usePatients();
  const [service, setService] = useState(bill.service ?? (bill.dates === "No service dates yet" ? `${fmtShort(addDays(TODAY, -5))}, 2026` : bill.dates));
  const [amount, setAmount] = useState(bill.amount != null ? `$ ${bill.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : `$ ${(bill.estimate ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`);
  const [status, setStatus] = useState<BillStatus>(bill.status === "Submitted" ? "Reviewed" : bill.status);
  const value = Number(amount.replace(/[^0-9.]/g, ""));
  const total = bill.amount ?? bill.estimate ?? value;
  const weights = [0.2, 0.35, 0.3, 0.15];
  const codes = billCodesFor(patient.treatmentName);
  const lines = codes.map(([c, d], i) => [c, d, i < codes.length - 1 ? Math.round(total * weights[i]) : 0] as [string, string, number]);
  lines[lines.length - 1][2] = total - lines.slice(0, -1).reduce((n, l) => n + l[2], 0);
  const lineDate = service.split(" – ").pop() ?? service;
  const lastService = bill.dates.split(" – ").pop() ?? "";
  const received = /^[A-Z][a-z]{2} \d+$/.test(lastService) ? fmtShort(addDays(parseApptDate(`Mon, ${lastService}, 2026`), 2)) : fmtShort(addDays(TODAY, -3));
  const initials = bill.from.replace("Dr. ", "").split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <DialogFrame
      icon="credit-card"
      title={bill.amount == null ? "Add bill details" : "Edit bill details"}
      desc="Totals come from the details you enter here."
      size="md"
      className="dialog bd-wide"
      bodyClass="panel-body bd-split"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!service.trim() || !value} onClick={() => { saveBill(patient.id, patient.treatmentId, bill.id, { amount: value, status, service }); onSaved(); }}>Save details</button>
        </>
      }
    >
      <div className="bd-pv" aria-label={`${bill.title} preview`}>
        <div className="bd-page">
          <div className="bd-pt"><b>{bill.from}</b><span>Statement date {received}, 2026</span></div>
          <h3>Itemized bill</h3>
          <dl className="bd-kv">
            <div><dt>Patient</dt><dd>{patient.name}</dd></div>
            <div><dt>Account</dt><dd>{patient.caseCode}</dd></div>
            <div><dt>Date of service</dt><dd>{service}</dd></div>
            <div><dt>Payment</dt><dd>Lien, due at settlement</dd></div>
          </dl>
          <table className="bd-items">
            <thead><tr><th>Code</th><th>Description</th><th>Date</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {lines.map(([code, desc, amt]) => (
                <tr key={code}><td>{code}</td><td>{desc}</td><td>{lineDate}</td><td className="num">{fmtMoney(amt)}</td></tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={3}>Total due</td><td className="num">{fmtMoney(total)}</td></tr></tfoot>
          </table>
        </div>
        <div className="bd-pgbar">
          <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Zoom out"><Icon name="minus" /></button>
          <span>Page 1 of 1</span>
          <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Zoom in"><Icon name="plus" /></button>
        </div>
      </div>
      <div className="bd-form stack">
        <div className="bdv-h">
          <div className="bdv-tr">
            <h3 className="bdv-t">{bill.title}</h3>
            <label className="badge bd-tag" title="Change tag">
              <Icon name="file-text" />Bill<Icon name="chevron-down" />
              <select aria-label={`Change tag for ${bill.title}`} defaultValue="Bill"><option>Bill</option><option>Medical Record</option><option>Referral</option><option>Imaging/Results</option><option>Other</option><option>Remove tag</option></select>
            </label>
          </div>
          <p className="bdv-m">Received on {received}, 2026 · PDF, 1 page</p>
        </div>
        <div className="bdv-sec">
          <span className="bdv-lab">From provider</span>
          <div className="bdv-card">
            <div className="bdv-ch">
              <span className="avatar" data-size="sm" data-tone="brand">{initials}</span>
              <span className="bdv-n"><b>{bill.from}</b><span>{patient.providers.find((p) => p.name === bill.from)?.role ?? "Provider"}</span></span>
              <span className="bdv-d">{received}</span>
            </div>
            <p className="bdv-note">Itemized {patient.treatmentName.toLowerCase()} bill for {bill.dates === "No service dates yet" ? "recent visits" : bill.dates}. On lien, due at settlement.</p>
          </div>
        </div>
        <div className="stack">
          <div className="field">
            <label className="field-label" htmlFor="bd-dos">Date of service <span className="field-req" aria-hidden="true">*</span></label>
            <div className="input"><input id="bd-dos" type="text" placeholder="Select date" value={service} onChange={(e) => setService(e.target.value)} /></div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="bd-amt">Amount billed <span className="field-req" aria-hidden="true">*</span></label>
            <div className="input"><input id="bd-amt" type="text" placeholder="$ 0.00" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="bd-st">Bill status <span className="field-req" aria-hidden="true">*</span></label>
            <div className="select">
              <select id="bd-st" value={status} onChange={(e) => setStatus(e.target.value as BillStatus)}>
                {(["Submitted", "Reviewed", "Approved", "Pending Settlement", "Paid"] as BillStatus[]).map((s) => <option key={s}>{s}</option>)}
              </select>
              <Icon name="chevron-down" />
            </div>
          </div>
        </div>
      </div>
    </DialogFrame>
  );
}

function SettlementDialog({ patient, onClose, onSaved }: { patient: PatientView; onClose: () => void; onSaved: () => void }) {
  const { setSettlement } = usePatients();
  const [v, setV] = useState(patient.settlement.toLocaleString("en-US"));
  const n = Number(v.replace(/[^0-9.]/g, ""));
  return (
    <DialogFrame
      icon="credit-card"
      title="Edit expected settlement"
      desc="Bills are tracked against this ceiling."
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!n} onClick={() => { setSettlement(patient.id, patient.treatmentId, n); onSaved(); }}>Save</button>
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor="st-amt">Expected settlement <span className="field-req" aria-hidden="true">*</span></label>
        <div className="input"><span style={{ color: "var(--fg-muted)" }}>$</span><input id="st-amt" type="text" value={v} onChange={(e) => setV(e.target.value)} autoFocus /></div>
      </div>
    </DialogFrame>
  );
}

