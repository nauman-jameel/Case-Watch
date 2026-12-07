/* Patient profile, ported from PA-04-Patient-overview (shell, left patient panel, Overview tab) and
   PA-05-Patient-appointments (Appointments tab, with the row states of CK-01, CK-02, AL-03, AL-04, PA-09..PA-13).
   The Requests tab header ("New request") follows OR-01-Requests-tab. Documents, Requests and Billing bodies come
   from their own modules. The tab is read from ?tab=. */
import { useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ProviderShell } from "../../Shell";
import { DesignStyles, Icon, PopoverMenu, RvDropdown } from "../../ui";
import { useProvider } from "../../store";
import {
  APPT_STATUSES, APPT_TYPES, COMPLIANCE_TONE, KIND_ICON, TODAY, fmtDay, fmtLong, fmtMon, fmtShort, dayNum, pcOf, statusOf, timeKey,
  type Appointment, type ApptType, type Compliance, type Request, type ReqKind,
} from "../../data";
import {
  APPT_DIALOG_BOARDS, ApptMenuButton, CheckInSource, CreateAppointmentDialog, apptLook, rowAction, useApptDialogs, useApptToast,
} from "../../dialogs/appointments";
import { RecordViewer, UploadDialog } from "../../dialogs/records";
import { PlaceOrderDialog, ReferralDialog } from "../../dialogs/requests";
import { BillingTab, DocumentsTab } from "./RecordsTabs";
import { RequestsTab } from "./RequestsTab";

type Tab = "overview" | "appointments" | "documents" | "requests" | "billing";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "appointments", label: "Appointments" },
  { id: "documents", label: "Documents" },
  { id: "requests", label: "Requests" },
  { id: "billing", label: "Billing" },
];

type Dlg = { k: "upload" } | { k: "create"; type?: ApptType } | { k: "order" } | { k: "referral" } | { k: "record"; id: string } | null;

export const COMPLIANCE_ICON: Record<Compliance, string> = { "On track": "circle-check", "At risk": "triangle-alert", "Off track": "circle-alert" };

export function ComplianceBadge({ c }: { c: Compliance }) {
  return <span className="badge" data-tone={COMPLIANCE_TONE[c]}><Icon name={COMPLIANCE_ICON[c]} />{c}</span>;
}

export function PatientProfile() {
  const { patientId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const ctx = useProvider();
  const p = ctx.patient(patientId);
  const [toast, showToast] = useApptToast();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [apptNode, openAppt] = useApptDialogs(showToast);
  const tab = (TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "overview") as Tab;

  if (!p) return <Navigate to="/provider/patients" replace />;
  const att = ctx.attorneyOf(p);
  const cm = ctx.caseManagerOf(p);
  const tr = ctx.tracker(p.id);
  const appts = ctx.apptsOf(p.id);
  const docs = ctx.recordsOf(p.id);
  const reqs = ctx.requestsOf(p.id);
  const setTab = (t: Tab) => setParams(t === "overview" ? {} : { tab: t });
  const close = () => setDlg(null);
  const done = (t: string) => { setDlg(null); showToast(t); };
  const count: Partial<Record<Tab, number>> = {
    appointments: appts.filter((a) => a.status !== "Cancelled").length,
    documents: docs.length,
    requests: reqs.length,
  };
  const since = fmtShort(p.since);
  const title = TABS.find((t) => t.id === tab)!.label;

  const boards = [
    ...(tab === "appointments" ? (["PA-05-Patient-appointments"] as const) : []),
    ...(tab === "requests" ? (["OR-01-Requests-tab"] as const) : []),
    ...(tab === "documents" ? (["RU-01-Documents"] as const) : []),
    ...(tab === "billing" ? (["BL-01-Billing-tab"] as const) : []),
    ...APPT_DIALOG_BOARDS,
  ];

  const header = (
    <div className="pdw-hd">
      <h2 className="pdw-ttl">{title}</h2>
      <div className="pdw-hacts">
        <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setDlg({ k: "upload" })}><Icon name="upload" />Upload records</button>
        {tab === "requests" ? (
          <PopoverMenu
            trigger={(open, toggle) => (
              <button type="button" className="btn btn-primary" data-size="sm" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
                <Icon name="plus" />New request<Icon name="chevron-down" />
              </button>
            )}
            items={[
              { label: "Place an order", icon: KIND_ICON.Order, onClick: () => setDlg({ k: "order" }) },
              { label: "Request a referral", icon: KIND_ICON.Referral, onClick: () => setDlg({ k: "referral" }) },
              { label: "Request a procedure", icon: KIND_ICON.Procedure, onClick: () => setDlg({ k: "create", type: "Procedure" }) },
            ]}
          />
        ) : (
          <button type="button" className="btn btn-primary" data-size="sm" onClick={() => setDlg({ k: "create" })}><Icon name="calendar-plus" />Create appointment</button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <DesignStyles board="PA-04-Patient-overview" extra={boards} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: "var(--space-12)" }}>
          <h1 className="sr-only">Patient details</h1>
          <div className="pdw-xl">
            <div className="pdw-l">
              <div className="pdw-id" style={{ alignItems: "stretch" }}>
                <button type="button" className="btn btn-ghost pdw-back" data-size="sm" onClick={() => navigate("/provider/patients")}><Icon name="arrow-left" />Back to patients</button>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <span className="avatar" data-size="lg" data-tone="brand" data-pc={pcOf(p.name)}>{p.initials}</span>
                </div>
                <h2 className="pdw-name">{p.name}</h2>
              </div>
              <div className="stack" style={{ gap: "var(--space-8)" }}>
                <div className="pdw-line"><Icon name="mail" /><span>{p.email}</span></div>
                <div className="pdw-line"><Icon name="phone" /><span>{p.phone}</span></div>
              </div>
              <div className="stack" style={{ gap: "var(--space-8)" }}>
                <div className="pdw-ac2">
                  <span className="tooltip-wrap">
                    <a className="btn btn-primary" aria-label="Call patient" data-size="sm" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />Call</a>
                    <span className="tooltip" role="tooltip">Call patient</span>
                  </span>
                  <a className="btn btn-secondary" data-size="sm" data-icon="show" href={`mailto:${p.email}`}><Icon name="mail" />Email</a>
                </div>
              </div>
              <div className="t1">
                <div className="t1-h"><h3 className="pdw-h" style={{ margin: 0 }}>Treatments</h3></div>
                <ul className="t1-list pv-tx">
                  <li>
                    <button type="button" className="t1-leaf" aria-current="true" onClick={() => setTab("overview")}>
                      <span className="t1-ic"><Icon name="activity" /></span>
                      <span className="tp-tx"><span className="tp-n">{p.treatment}</span><span className="tp-s">Since {since}</span></span>
                      <span className="ct-dot" data-tone="amber" title="In treatment"></span>
                    </button>
                  </li>
                </ul>
              </div>
              <div className="pdw-comp">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 0 var(--space-12)" }}>
                  <h3 className="pdw-h" style={{ margin: 0 }}>Compliance</h3>
                  <ComplianceBadge c={tr.compliance} />
                </div>
                <span className="pdw-dots" role="img" aria-label={`Last 10 appointments, oldest to newest: ${tr.attended} attended, ${tr.missed} missed, ${tr.scheduled} scheduled`}>
                  {tr.cells.map((c) => <i key={c.a.id} data-s={c.s[0]} title={`${fmtShort(c.a.date)} · ${c.a.type}`}></i>)}
                </span>
                <p>{tr.cells.length ? `Last ${tr.cells.length}, oldest to newest. ${tr.attended} attended, ${tr.missed} missed, ${tr.scheduled} scheduled.` : "No appointments yet."}</p>
              </div>
              <div>
                <h3 className="pdw-h">Referring attorney</h3>
                <ul className="tp-list">
                  <li className="tp-row">
                    <span className="avatar" data-size="sm" data-tone="brand">{att.initials}</span>
                    <span className="tp-tx"><span className="tp-n">{att.name}</span><span className="tp-s">Attorney · {att.firm}</span></span>
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="pdw-h">Case manager</h3>
                <ul className="tp-list">
                  <li className="tp-row">
                    <span className="avatar" data-size="sm">{cm.initials}</span>
                    <span className="tp-tx"><span className="tp-n">{cm.name}</span><span className="tp-s">Case manager · {cm.firm}</span></span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pdw-r">
              <div className="pdw-head">
                <div className="pdw-top">
                  <div className="pdw-top-tx">
                    <div className="pdw-top-r">
                      <h1 className="pdw-ttl pdw-top-t">{p.treatment}</h1>
                      <span className="badge" data-tone="warning">In treatment</span>
                    </div>
                    <span className="pdw-top-s">
                      <span className="pdw-top-i"><Icon name="briefcase" />Referred by {p.referredBy ?? att.name}</span>
                      <span className="pdw-top-i"><Icon name="calendar" />Since {since}</span>
                    </span>
                  </div>
                </div>
                <div className="pdw-tabs">
                  <div className="tabs" data-variant="underline" role="tablist" aria-label="Patient">
                    {TABS.map((t) => (
                      <button key={t.id} type="button" role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                        {t.label}{count[t.id] ? <span className="badge">{count[t.id]}</span> : null}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="pdw-scroll">
                {tab === "documents" ? (
                  <DocumentsTab patientId={p.id} onToast={showToast} />
                ) : tab === "billing" ? (
                  <BillingTab patientId={p.id} onToast={showToast} />
                ) : (
                  <>
                    {header}
                    {tab === "overview" && <Overview patientId={p.id} setTab={setTab} openRecord={(id) => setDlg({ k: "record", id })} />}
                    {tab === "appointments" && <AppointmentsTab patientId={p.id} onAction={openAppt} />}
                    {tab === "requests" && <RequestsTab patientId={p.id} onToast={showToast} />}
                  </>
                )}
              </div>
            </div>
          </div>
        </main>
      </ProviderShell>
      {dlg?.k === "upload" && <UploadDialog patientId={p.id} onClose={close} onDone={done} />}
      {dlg?.k === "create" && <CreateAppointmentDialog patientId={p.id} initialType={dlg.type} onClose={close} onDone={done} />}
      {dlg?.k === "order" && <PlaceOrderDialog patientId={p.id} onClose={close} onDone={done} />}
      {dlg?.k === "referral" && <ReferralDialog patientId={p.id} onClose={close} onDone={done} />}
      {dlg?.k === "record" && <RecordViewer recordId={dlg.id} onClose={close} onToast={showToast} />}
      {apptNode}
    </>
  );
}

/* ---------- Overview (PA-04) ---------- */

const DONUT = [
  { s: "Completed", leg: "done", color: "#3F9F6B", d: ".35s" },
  { s: "No-show", leg: "miss", color: "#D64545", d: ".65s" },
  { s: "Scheduled", leg: "sched", color: "#5B4FC9", d: ".8s" },
  { s: "Pending approval", leg: "pend", color: "#E0A83A", d: ".95s" },
] as const;
const CIRC = 2 * Math.PI * 46;

/** Marker positions on the back-view body (viewBox 70 60 870 1540). */
const BODY_SPOTS: Record<string, [number, number]> = {
  Neck: [505, 290], "Upper back": [505, 450], "Lower back": [505, 655], Shoulder: [372, 395], Elbow: [262, 650], Wrist: [178, 840],
  Hip: [440, 830], Knee: [418, 1180], Ankle: [410, 1450], Other: [505, 560],
};

const reqTone = (r: Request) =>
  r.status === "pending" || r.status === "date-passed" ? "pending" : r.status === "rejected" ? "rejected" : r.status === "completed" || r.status === "fulfilled" ? "completed" : "scheduled";

function Overview({ patientId, setTab, openRecord }: { patientId: string; setTab: (t: Tab) => void; openRecord: (id: string) => void }) {
  const ctx = useProvider();
  const p = ctx.patient(patientId)!;
  const att = ctx.attorneyOf(p);
  const tr = ctx.tracker(p.id);
  const next = ctx.nextAppt(p.id);
  const appts = ctx.apptsOf(p.id).filter((a) => a.status !== "Cancelled");
  const reqs = ctx.requestsOf(p.id);
  const docs = ctx.recordsOf(p.id).filter((d) => !d.isBill).slice(0, 4);

  const total = appts.length;
  let cum = 0;
  const arcs = DONUT.map((d) => {
    const n = appts.filter((a) => a.status === d.s).length;
    const full = total ? (CIRC * n) / total : 0;
    const arc = { ...d, n, l: Math.max(full - 4, 0), o: -cum };
    cum += full;
    return arc;
  });

  const groups = (["Procedure", "Order", "Referral"] as ReqKind[])
    .map((k) => ({ k, list: reqs.filter((r) => r.kind === k).sort((a, b) => b.placed.localeCompare(a.placed)) }))
    .filter((g) => g.list.length);
  const kindLabel = (k: ReqKind, n: number) => (k === "Order" ? (n === 1 ? "Order" : "Orders") : k === "Referral" ? (n === 1 ? "Referral" : "Referrals") : n === 1 ? "Procedure" : "Procedures");

  const parts = p.injury.parts;
  const spots = parts.map((x) => BODY_SPOTS[x] ?? BODY_SPOTS.Other);

  return (
    <div className="v2-col">
      <div className="ov">
        <div className="ov-stats">
          <section className="ov-card ov-next ov-lift" data-a="" style={{ "--i": 0 } as React.CSSProperties} aria-label="Next appointment" onClick={() => setTab("appointments")}>
            <span className="ov-orb o1" aria-hidden="true"></span>
            <span className="ov-orb o2" aria-hidden="true"></span>
            {next && (
              <span className="ov-date" aria-hidden="true">
                <i>{fmtMon(next.date).charAt(0) + fmtMon(next.date).slice(1).toLowerCase()}</i>
                <b>{dayNum(next.date)}</b>
                <u>{fmtDay(next.date).slice(0, 3)}</u>
              </span>
            )}
            <div className="ov-next-b">
              <span className="ov-kick"><Icon name="calendar" />Next appointment</span>
              <h2 style={{ fontSize: 18, lineHeight: 1.44, fontWeight: 600, letterSpacing: 0, fontStyle: "normal", fontFamily: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" }}>
                {next ? next.type : "Not scheduled"}
              </h2>
              {next && <p><Icon name="clock" />{fmtDay(next.date)} · {next.time}</p>}
            </div>
            {next && <span className="ov-live"><i></i>{next.status}</span>}
          </section>

          <section className="ov-card ov-lift" data-a="" style={{ "--i": 1 } as React.CSSProperties} aria-label="Appointments" onClick={() => setTab("appointments")}>
            <span className="ov-kick"><Icon name="calendar-check" />Appointments</span>
            <div className="ov-ap">
              <div className="ov-donut">
                <svg viewBox="0 0 120 120" role="img" aria-label={arcs.map((a) => `${a.n} ${a.s.toLowerCase()}`).join(", ")}>
                  <g transform="rotate(-90 60 60)" fill="none" strokeWidth="12">
                    <circle cx="60" cy="60" r="46" stroke="#F0F0F4"></circle>
                    {arcs.filter((a) => a.n > 0).map((a) => (
                      <circle key={a.s} className="ov-arc" cx="60" cy="60" r="46" stroke={a.color} style={{ "--l": a.l.toFixed(1), "--o": a.o.toFixed(1), "--d": a.d } as React.CSSProperties}></circle>
                    ))}
                  </g>
                </svg>
                <div className="ov-donut-c">
                  <span className="ov-n" style={{ "--to": total } as React.CSSProperties} aria-hidden="true"></span>
                  <span className="sr-only">{total}</span>
                  <small>total</small>
                </div>
              </div>
              <ul className="ov-leg">
                {arcs.map((a) => <li key={a.s} data-s={a.leg}><span>{a.s}</span><b>{a.n}</b></li>)}
              </ul>
            </div>
          </section>

          <section className="ov-card ov-lift" data-a="" style={{ "--i": 2 } as React.CSSProperties} aria-label="Treatment details">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span className="ov-kick"><Icon name="briefcase" />Treatment details</span>
              <ComplianceBadge c={tr.compliance} />
            </div>
            <div className="ov-atty">
              <span className="ov-av" aria-hidden="true">{att.initials}</span>
              <div><b>{att.name}</b><span>Attorney · {att.firm}</span></div>
            </div>
            <a className="link" href="?tab=appointments" onClick={(e) => { e.preventDefault(); setTab("appointments"); }}>View details</a>
          </section>
        </div>

        <div className="hx-g hx-2">
          <div className="hx-col">
            <section className="hx-card ov-lift" data-a="" style={{ "--i": 5 } as React.CSSProperties}>
              <h2>Treatment requests</h2>
              <ul className="ov-rq">
                {groups.map((g) => (
                  <li key={g.k} role="link" tabIndex={0} onClick={() => setTab("requests")} onKeyDown={(e) => e.key === "Enter" && setTab("requests")}>
                    <span className="rq-ic" data-k={g.k.toLowerCase()}><Icon name={KIND_ICON[g.k]} /></span>
                    <div>
                      <b>{kindLabel(g.k, g.list.length)} · {g.list.length}</b>
                      <span>{g.list.map((r) => r.title).join(", ")}</span>
                    </div>
                    <span className="hx-st" data-s={reqTone(g.list[0])}>{statusOf(g.list[0]).label}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="hx-card ov-lift" data-a="" style={{ "--i": 4 } as React.CSSProperties}>
            <h2>Injury information</h2>
            <div className="ov-inj">
              <svg className="ov-body" viewBox="70 60 870 1540" role="img" aria-label={`Back view with the ${p.injury.label.toLowerCase()} marked`}>
                <rect x="70" y="60" width="870" height="1540" rx="86" fill="#F9F8FF"></rect>
                <g dangerouslySetInnerHTML={{ __html: BODY_BACK }} />
                {spots.map(([cx, cy], i) => (
                  <g key={i} className="ov-mk" style={{ "--d": `${(i * 1.1).toFixed(1)}s` } as React.CSSProperties}>
                    <circle fill={i === 0 ? "#5B4FC9" : "#fff"} opacity={i === 0 ? ".25" : ".22"} cx={cx} cy={cy} r="52"></circle>
                    <circle className="ov-ring" style={i === 0 ? undefined : { fill: "#fff" }} cx={cx} cy={cy} r="23"></circle>
                    <circle cx={cx} cy={cy} r="21" fill="#fff" stroke="#5B4FC9" strokeWidth="10"></circle>
                  </g>
                ))}
              </svg>
              <div className="ov-inj-b">
                <span className="ov-lab">Body part affected</span>
                <div className="ov-chips">{parts.map((x) => <span key={x}>{x}</span>)}</div>
                <span className="ov-lab">Injury details</span>
                <p>{p.injury.details}</p>
              </div>
            </div>
          </section>

          <section className="hx-card ov-lift" data-a="" style={{ "--i": 6, gridColumn: "1 / -1" } as React.CSSProperties}>
            <h2>Records shared with you<a className="link" href="?tab=documents" onClick={(e) => { e.preventDefault(); setTab("documents"); }}>View all</a></h2>
            <div className="ov-files">
              {docs.map((d) => {
                const img = /\.(jpe?g|png)$/i.test(d.title);
                return (
                  <a key={d.id} className="ov-f" href="#" onClick={(e) => { e.preventDefault(); openRecord(d.id); }}>
                    <span className="ov-fi" data-k={img ? "img" : "pdf"}><Icon name={img ? "image" : "file-text"} /></span>
                    <span className="ov-fb">
                      <b>{d.title}{d.isNew && <em className="ov-new">New</em>}</b>
                      <span>{d.from} · {fmtShort(d.date)} · {d.meta}</span>
                    </span>
                    <Icon name="chevron-right" />
                  </a>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------- Appointments tab (PA-05) ---------- */

const STATUS_LABEL: Record<string, string> = { "Pending approval": "Pending attorney approval" };
const shortType = (t: ApptType) => (t === "Recurring session" ? "Recurring" : t);

export function ApptCard({ a, onAction, patient }: { a: Appointment; onAction: (k: Parameters<ReturnType<typeof useApptDialogs>[1]>[0], id: string) => void; patient?: { name: string; initials: string } }) {
  const { requests } = useProvider();
  const proc = a.procedureId ? requests.find((r) => r.id === a.procedureId) : undefined;
  const look = apptLook(a, proc);
  const label = patient ? `${patient.name}, ${a.time}` : fmtLong(a.date);
  return (
    <li className="ap-card" style={{ cursor: "pointer" }} onClick={(e) => { if (!(e.target as HTMLElement).closest(".ap-act")) onAction(rowAction(a, proc), a.id); }}>
      <span className="ap-date"><span className="calc-tile" data-s={look.s}><span>{fmtMon(a.date)}</span><b>{dayNum(a.date)}</b></span></span>
      <span className="ap-meta">
        <span><Icon name="calendar" />{fmtLong(a.date)}</span>
        <span><Icon name="clock" />{a.time}</span>
        <CheckInSource a={a} />
      </span>
      {patient ? (
        <>
          <span className="ap-pt"><span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(patient.name)}>{patient.initials}</span><span className="ap-pt-t"><b>{patient.name}</b></span></span>
          <span className="ap-type"><span className="tag">{a.type}</span></span>
        </>
      ) : (
        <span className="ap-main"><span className="tag">{shortType(a.type)}</span></span>
      )}
      <span className="v2-tag" data-t={look.t}>{look.label}</span>
      <ApptMenuButton a={a} label={label} onAction={(k) => onAction(k, a.id)} />
    </li>
  );
}

function AppointmentsTab({ patientId, onAction }: { patientId: string; onAction: (k: Parameters<ReturnType<typeof useApptDialogs>[1]>[0], id: string) => void }) {
  const ctx = useProvider();
  const [types, setTypes] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const all = ctx.apptsOf(patientId);
  const shown = useMemo(
    () => all.filter((a) => (!types.length || types.includes(a.type)) && (!statuses.length || statuses.includes(STATUS_LABEL[a.status] ?? a.status))),
    [all, types, statuses],
  );
  const desc = (x: Appointment[]) => [...x].sort((a, b) => b.date.localeCompare(a.date) || timeKey(b.time) - timeKey(a.time));
  const today = shown.filter((a) => a.date === TODAY);
  const upcoming = desc(shown.filter((a) => a.date > TODAY));
  const past = desc(shown.filter((a) => a.date < TODAY));
  const list = (x: Appointment[]) => <ul className="ap-ul">{x.map((a) => <ApptCard key={a.id} a={a} onAction={onAction} />)}</ul>;
  return (
    <div className="v2-col">
      <div className="rv-toolbar">
        <RvDropdown label="Type" options={[...APPT_TYPES]} value={types} onChange={setTypes} />
        <RvDropdown label="Status" options={APPT_STATUSES.map((s) => STATUS_LABEL[s] ?? s)} value={statuses} onChange={setStatuses} />
      </div>
      <div className="ap-list">
        <h3 className="ap-month">Today</h3>
        {today.length ? list(today) : (
          <div className="ap-empty">
            <span className="ap-empty-i"><Icon name="calendar" /></span>
            <div><b>No appointments today</b>{upcoming.length > 0 && <span>Upcoming appointments are listed below.</span>}</div>
          </div>
        )}
        {upcoming.length > 0 && <><h3 className="ap-month">Upcoming</h3>{list(upcoming)}</>}
        {past.length > 0 && <><h3 className="ap-month">Past</h3>{list(past)}</>}
      </div>
    </div>
  );
}

/* Back-view body outline from PA-04's injury card (paths only; the frame and markers are drawn above). */
const BODY_BACK = "<path d=\"M562.458 1486.64C565.324 1495.57 561.487 1496.58 566.679 1503.75C565.2 1518.5 566.608 1539.51 577.786 1550.27C592.393 1555.31 612.827 1554.63 626.704 1548.32C635.537 1544.31 639.192 1533.8 646.671 1529.63C660.273 1522.04 677.558 1522.68 688.264 1509.41C692.817 1504.1 696.008 1495.48 695.402 1488.44L696.681 1488.38C696.746 1504.87 686.2 1519.77 671.199 1524.08C651.891 1529.65 646.264 1529.97 634.29 1546.3C625.794 1555.6 611.812 1555.2 601.682 1556.29C556.079 1561.17 563.004 1523.47 562.458 1486.64Z\" fill=\"#9A8FDA\"></path><path d=\"M364.828 547.092C365.945 543.576 367.75 535.675 371.133 534.206L372.015 534.798C375.062 551.804 374.68 565.98 378.924 584.051C382.432 598.991 387.209 607.194 391.163 620.204C385.947 623.497 382.371 627.965 381.508 634.12C380.145 643.852 369.874 666.237 378.264 672.735C378.597 676.891 372.878 684.707 371.841 689.336C368.206 705.56 362.427 722.696 362.716 739.339C362.968 753.868 370.539 759.569 356.444 768.003C342.351 801.29 348.043 915.449 353.579 954.868C356.54 975.518 359.743 996.138 363.185 1016.71C365.52 1030 369.167 1047.42 370.466 1060.46C372.774 1083.64 363.529 1113.61 372.675 1136.6C373.311 1138.17 373.995 1139.71 374.728 1141.24C366.125 1162.91 355.464 1183.9 350.538 1207.12C346.014 1228.45 346.575 1262.83 352.609 1283.62C361.165 1313.07 371.503 1341.29 377.144 1371.68C379.053 1381.13 381.902 1390.64 382.838 1400.3C384.498 1419.42 379.561 1437.11 379.258 1456.7C362.472 1454.65 343.674 1452.38 329.683 1463.92C314.418 1477.59 311.36 1492.25 323.334 1509.1C334.766 1525.2 355.063 1521.42 365.561 1530.16C379.641 1541.89 379.183 1552.79 403.564 1553.05C412.28 1553.14 425.894 1556.22 434.037 1549.5C439.867 1544.79 444.496 1530.99 444.063 1523.68C442.35 1495.15 448.899 1466.97 447.152 1438.82C446.896 1434.68 444.584 1419.09 443.471 1416.1C434.642 1392.32 436.992 1380.64 442.737 1356.62C446.074 1342.67 447.937 1324.11 452.352 1309.9C460.563 1286.94 468.865 1280.46 467.042 1252.81C465.429 1228.35 456.324 1210.39 451.212 1187.12C450.455 1183.67 460.718 1172.64 463.697 1166.85L464.974 1166.97C461.097 1175.85 456.256 1180.14 451.974 1187.7C460.148 1211.06 468.466 1232.05 468.89 1257.07C470.215 1278 460.909 1293.27 453.933 1311.83C448.792 1325.52 447.104 1347.11 443.478 1361.02C437.83 1382.7 437.515 1394.62 445.046 1415.74C447.029 1421.31 447.816 1432.28 449.277 1438.51C451.184 1455.79 447.346 1473.09 446.101 1490.2C445.203 1502.55 446.873 1516.98 445.038 1528.94C443.709 1537.61 438.29 1552.6 428.957 1555.05C420.043 1557.39 411.249 1557.07 402.226 1556.92C385.96 1554.61 376.252 1553 367.946 1539.04C363.108 1530.91 347.504 1527.21 338.395 1524.12C308.423 1513.95 301.191 1481.18 325.909 1460.68C340.827 1448.4 356.053 1450.21 374.03 1452.09C374.644 1438.48 380.092 1417.27 378.696 1404.95C372.953 1354.33 351.405 1308.45 344.001 1258.37C337.392 1213.68 353.416 1181.27 369.366 1141.6C365.747 1126.84 363.582 1118.1 364.258 1102.88C364.752 1091.74 367.8 1073.23 366.309 1062.67C363.397 1042.05 358.964 1021.3 355.482 1000.59C345.94 943.83 341.435 888.24 343.178 830.654C343.735 812.259 345.588 784.608 351.997 767.218C352.526 765.786 358.727 760.251 360.288 758.82C359.805 753.41 356.965 741.836 357.152 737.669C357.819 722.775 365.805 689.048 372.303 676.555C369.015 662.151 373.386 627.413 385.836 618.014C376.503 598.535 372.194 577.833 368.952 556.64C368.449 553.354 367.933 550.11 367.004 546.912L365.999 546.878L364.828 547.092Z\" fill=\"#CFC9ED\"></path><path d=\"M440.381 248.024L442.12 248.492C445.68 254.87 445.118 274.846 448.872 282.515C452.792 285.67 454.675 287.055 457.616 291.196C456.631 296.715 455.074 307.814 453.568 312.57C449.121 317.6 440.947 321.98 435.208 325.464C426.639 330.665 417.496 335.655 408.058 339.078C396.884 343.297 384.813 344.781 373.583 348.304C345.918 357.045 318.665 373.999 306.75 401.561C303.017 410.197 299.684 422.315 299.262 431.601C298.551 447.212 294.301 454.477 287.581 468.128C281.312 480.865 276.65 497.716 276.593 511.961C276.61 514.7 279.913 517.487 279.467 519.068C278.022 524.18 275.53 530.207 274.004 535.338C270.95 545.609 270.053 553.46 269.142 563.935C258.295 574.49 256.72 578.691 249.4 591.365C233.651 618.634 233.235 640.716 229.883 671.582C216.494 687.019 216.962 699.399 209.866 717.367C202.411 736.245 195.711 759.385 188.051 777.822C163.675 784.708 159.055 801.435 141.499 817.172C134.396 823.54 114.08 825.825 118.588 838.675C120.504 843.84 127.388 849.819 132.561 851.64L129.433 852.843C120.256 849.035 109.828 840.26 113.574 828.925C116.713 818.992 134.03 816.654 139.69 810.423C155.93 792.546 160.268 783.1 183.394 772.36C186.406 767.584 191.391 752.922 193.465 747.162C200.913 726.921 207.804 706.48 214.127 685.861C217.409 675.405 223.697 671.668 225.804 664.327C227.608 658.039 227.017 643.955 228.03 636.407C231.841 608.002 245.812 581.038 264.132 559.384C266.948 541.677 267.004 535.466 273.806 518.306C268.347 503.032 275.777 481.409 281.831 466.953C284.815 459.827 289.591 452.581 291.864 445.195C294.325 437.193 293.909 427.981 295.662 419.745C301.269 380.912 334.69 355.098 369.897 343.354C382.724 339.075 396.243 337.09 408.974 332.56C419.524 328.567 438.196 316.822 447.532 310.214C451.121 302.181 451.083 297.245 451.639 288.615C439.068 277.982 441.268 274.022 439.892 258.032C439.623 254.918 439.783 253.053 438.336 250.236L440.381 248.024Z\" fill=\"#CFC9ED\"></path><path d=\"M432.155 190.04C429.99 168.117 436.762 146.249 450.939 129.384C475.532 99.7059 523.022 94.4805 552.377 120.003C574.856 139.547 580.324 160.911 579.619 189.594C586.009 194.008 593.274 198.644 594.821 207.487C596.653 217.958 587.119 235.581 582.193 244.937C580.206 248.713 573.119 250.961 572.475 252.923C570.103 260.146 571.005 272.478 568.206 279.675C564.998 287.925 556.529 290.461 558.625 301.003C559.888 307.357 563.87 312.734 569.33 316.118C579.296 322.294 591.31 330.116 601.936 334.649C614.058 339.639 629.097 341.298 641.193 345.736C674.336 357.895 705.83 382.764 711.353 419.67C714.307 439.402 715.077 448.582 724.546 466.811C732.854 482.805 736.63 501.981 733.74 520.112C740.257 534.532 741.813 545.084 743.016 560.841C758.869 580.807 776.227 609.528 778.772 635.612C780.129 646.605 779.382 658.999 782.316 669.64C784.274 676.745 791.475 684.82 793.776 691.85C802.759 719.259 811.926 747.056 822.868 773.777C838.184 780.655 847.366 788.767 857.919 801.488C861.371 805.647 864.929 810.057 868.77 813.843C875.948 820.135 889.374 822.588 893.458 831.957C896.902 839.856 886.577 850.985 879.483 853.331C873.143 855.425 865.836 854.603 859.26 854.298L859.557 855.121C864.426 868.298 876.61 880.958 870.964 897.579C869.753 901.151 867.009 901.928 866.72 907.26L865.326 907.161C865.272 901.418 866.712 899.399 869.928 894.433C877.327 883.015 852.951 855.639 855.344 849.469C857.66 848.661 871.345 851.183 877.189 851.297C883.262 848.258 896.315 838.835 891.461 832.216C882.341 819.785 867.794 820.95 857.828 805.396C849.972 793.147 834.625 781.638 821.451 776.184C810.722 746.998 799.277 717.854 789.41 688.224C783.84 675.76 777.5 671.59 777.713 657.012C778.224 621.613 763.19 587.926 740.058 561.937C739.784 548.013 737.508 532.185 730.493 520.02C737.851 493.601 723.422 472.555 713.703 449.894C711.719 445.267 710.503 430.202 709.698 424.339C704.566 386.961 676.998 362.202 642.98 349.539C631.477 345.126 612.159 342.477 601.204 337.566C589.642 332.382 569.435 319.827 559.221 312.376C553.622 295.231 550.658 294.826 562.287 283.217C567.327 278.186 568.243 257.136 568.871 249.186C576.034 246.427 579.333 243.118 583.163 236.433C606.161 196.284 580.103 199.843 577.831 189.999C576.257 183.173 576.935 176.425 576.37 169.513C575.145 154.528 567.646 138.93 557.085 128.225C544.244 115.21 528.013 106.972 509.466 106.838C490.537 106.7 472.667 112.459 458.966 125.901C437.925 146.546 435.753 165.555 435.592 193.374C409.61 201.51 424.148 227.859 433.638 243.338C435.369 246.162 437.436 247.048 440.381 248.024L438.336 250.236C433.954 248.296 430.51 246.027 428.16 241.691C417.225 221.509 408.822 204.085 432.155 190.04Z\" fill=\"#CFC9ED\"></path><path d=\"M510.265 819.328C512.705 821.857 515.555 824.157 515.027 827.927C512.459 846.285 513.248 865.686 511.483 883.891C509.051 908.99 510.349 931.62 511.523 956.719C512.55 978.672 511.393 1001.13 513.581 1023.11C515.961 1052.65 522.93 1079.87 530.174 1108.45C534.763 1126.57 539.073 1145.47 546.821 1162.59C550.957 1171.72 555.693 1176.51 561.474 1184.11C551.033 1220.4 535.149 1260.02 553.574 1296.97C554.402 1298.63 558.983 1305.65 559.223 1306.57C560.612 1311.81 562.457 1319.57 563.466 1324.79C567.067 1343.41 576.05 1378.41 573.1 1396.43C570.124 1414.6 563.722 1430.66 563.409 1450.73C563.109 1469.95 568.542 1484.65 566.679 1503.75C561.487 1496.58 565.324 1495.57 562.458 1486.64C558.994 1464.7 557.391 1445.45 562.327 1423.63C564.651 1413.36 570.552 1394.52 569.59 1384.46C567.372 1361.25 561.222 1335.22 555.695 1312.41C554.489 1307.44 549.343 1297.5 547.337 1292.48C542.317 1279.92 539.479 1265.12 540.488 1251.72C542.236 1228.5 551.101 1207.51 556.893 1185.49C534.488 1161.58 531.145 1126.02 522.138 1095.87C509.997 1055.24 508.283 1019.93 507.456 978.154C506.962 957.93 506.168 937.706 505.073 917.498C505.269 913.08 505.189 909.668 505.012 905.234C505.076 899.864 506.86 882.177 507.278 876.51C508.018 866.478 507.725 837.464 510.527 829.71L506.317 822.413C507.533 821.56 509.062 820.272 510.265 819.328Z\" fill=\"#CFC9ED\"></path><path d=\"M639.804 538.387C652.654 555.608 658.094 576.362 673.754 593.779C672.594 601.677 672.068 607.37 673.935 615.377C676.165 624.939 684.083 634.529 686.932 643.201C699.909 682.7 718.809 718.957 738.01 755.7C744.502 768.125 750.846 781.615 758.772 793.216C760.439 795.669 763.403 797.413 765.827 799.089C763.632 832.955 767.046 848.349 785.12 877.378C792.26 888.85 795.704 899.209 806.669 908.586L816.757 910.155C827.981 927.149 836.873 919.913 855.085 922.099C863.2 918.001 864.267 916.127 865.326 907.161L866.72 907.26C865.813 926.044 846.497 927.134 831.943 925.694C822.982 924.81 818.929 920.971 813.793 914.238C792.93 908.89 790.156 894.951 779.603 877.873C762.344 849.933 758.508 833.518 759.607 801.397C754.114 795.242 751.874 792.317 748.047 784.951C726.69 743.665 702.687 702.782 687.68 658.616C682.462 643.263 674.884 631.744 668.818 617.066C666.614 611.733 667.795 601.346 668.308 595.45C656.836 581.892 649.284 561.251 641.311 551.655L639.971 552.066L638.832 550.936C638.826 545.858 639.065 543.427 639.804 538.387Z\" fill=\"#CFC9ED\"></path><path d=\"M638.832 550.936L639.971 552.066C640.622 573.238 631.937 599.684 623.409 618.915C625.311 620.652 628.039 623.227 628.987 625.603C632.729 634.994 638.56 658.678 638.967 668.137L638.994 668.82C637.844 670.966 636.714 673.132 635.484 675.23C643.206 694.222 648.254 712.242 650.29 732.776C651.272 742.68 650.289 752.666 650.803 762.701C662.84 773.19 661.013 786.513 662.946 801.435C664.302 811.908 664.396 822.816 665.638 833.32C666.812 853.574 665.555 874.187 663.99 894.387C663.058 929.472 659.06 962.957 652.822 997.486C648.839 1019.52 644.881 1041.86 641.074 1063.95C640.153 1069.56 642.586 1081.92 643.177 1088.21C645.244 1110.2 643.512 1122.38 638.77 1143.34C650.96 1169.28 663.156 1200.15 665.601 1228.78C666.639 1240.93 663.359 1271.88 660.003 1283.66C652.148 1311.24 642.837 1338.8 636.883 1367.11C633.488 1383.24 624.78 1407.57 629.776 1423.83C632.127 1434.91 632.344 1440.62 632.388 1452.01C650.722 1450.8 669.199 1450.19 684.17 1463.22C691.694 1469.77 696.109 1478.38 696.681 1488.38L695.402 1488.44C692.03 1467.94 679.981 1457.9 659.342 1455.8C649.359 1454.79 640.181 1456.43 630.339 1455.93C630.435 1438.02 626.44 1419.84 627.408 1402.83C628.878 1389.64 633.635 1376.36 635.957 1363.42C642.184 1328.73 658.524 1296.45 661.755 1261.49C662.588 1252.46 664.855 1242.14 664.261 1233.22C662.177 1201.94 650.301 1171.26 637.031 1143.13C639.709 1125.6 643.315 1116.44 642.234 1097.53C641.813 1090.16 638.72 1069.96 639.467 1064.89C643.046 1043.71 646.68 1022.09 650.782 1001.03C657.541 966.317 660.41 933.57 662.18 898.394C665.411 866.493 665.703 835.194 661.489 803.37C659.468 788.097 661.877 773.624 649.283 762.999C647.653 754.882 649.74 745.071 649.107 737.159C647.417 716.044 641.913 691.94 632.646 672.991C633.734 671.871 635.312 670.111 635.85 668.729C638.453 662.027 630.422 632.322 627.837 626.345L627.626 625.866C626.596 623.479 623.218 621.99 620.801 620.58C621.028 617.334 624.387 611.392 625.8 607.884C633.209 589.487 636.978 570.616 638.832 550.936Z\" fill=\"#CFC9ED\"></path><path d=\"M500.022 820.348C502.011 820.935 502.289 820.98 504.354 821.186L506.317 822.412L510.527 829.71C507.725 837.464 508.018 866.478 507.278 876.51C506.86 882.177 505.076 899.864 505.012 905.234C505.189 909.667 505.269 913.08 505.073 917.498L503.971 917.178C502.144 923.15 502.928 980.134 502.037 991.263C501.014 1004.05 500.548 1031.71 498.058 1043.95C490.745 1079.92 479.979 1134.56 464.974 1166.97L463.697 1166.85C479.382 1128.02 489.621 1080.64 496.745 1039.19C501.251 1012.97 499.899 983.691 501.151 957.115C502.465 929.205 502.764 901.593 500.088 873.722C498.536 859.287 499.019 841.989 496.142 827.942C497.473 824.827 498.299 823.273 500.022 820.348Z\" fill=\"#CFC9ED\"></path><path d=\"M505.012 905.234C503.973 903.848 503.419 902.69 503.262 900.908C502.632 893.732 502.829 886.374 502.286 879.191C501.002 862.212 498.382 845.234 499.572 828.163C499.814 824.698 501.79 823.144 504.354 821.186L506.317 822.412L510.527 829.71C507.725 837.464 508.019 866.478 507.278 876.51C506.86 882.177 505.077 899.864 505.012 905.234Z\" fill=\"#fff\"></path><path d=\"M364.828 547.091L365.999 546.877C357.577 564.496 351.624 575.993 340.162 592.194C340.044 622.398 335.117 618.03 324.62 643.198C312.221 672.926 302.074 703.341 285.945 731.652C273.377 753.712 262.94 779.558 247.739 799.987L247.875 809.014C248.106 833.412 243.359 847.496 231.357 868.748C229.346 872.313 225.612 879.816 222.966 882.512C223.484 879.876 230.51 867.742 232.19 864.665C246.133 839.155 247.258 824.957 245.958 797.641C257.905 787.229 267.984 762.039 275.806 747.759C285.382 730.277 294.603 712.274 302.755 694.072C310.017 677.854 315.981 661.029 322.48 644.502C333.632 620.066 339.09 619.753 337.262 592.084C350.227 577.051 355.587 564.383 364.828 547.091Z\" fill=\"#CFC9ED\"></path><path d=\"M147.835 850.817C150.703 849.895 151.129 849.256 153.8 849.857C157.331 857.673 132.645 883.541 139.45 893.443C143.889 899.902 146.003 919.334 153.212 920.591C158.598 921.527 177.786 922.624 182.432 920.72L181.425 922.48C175.013 925.245 159.703 924.963 152.383 923.066C136.534 918.968 143.871 905.646 135.084 893.968C128.133 884.729 143.801 863.187 147.418 851.853L147.835 850.817Z\" fill=\"#CFC9ED\"></path><path d=\"M182.432 920.72C190.719 914.268 196.551 909.614 206.287 904.808C208.256 903.833 213.934 894.921 216.004 894.288C212.577 902.104 188.71 919.661 181.426 922.48L182.432 920.72Z\" fill=\"#E6E2FA\"></path><path d=\"M505.393 813.142L510.265 819.327C509.062 820.272 507.533 821.559 506.317 822.412L504.354 821.186C502.289 820.98 502.011 820.935 500.022 820.348L505.393 813.142Z\" fill=\"#9A8FDA\"></path><path d=\"M132.561 851.64C136.112 851.975 144.797 852.356 147.835 850.817L147.418 851.853C139.232 852.485 138.862 854.062 129.433 852.843L132.561 851.64Z\" fill=\"#E6E2FA\"></path><path d=\"M936.388 1463.23C936.06 1462.29 936.327 1461.25 937.066 1460.6C937.805 1459.93 938.872 1459.79 939.763 1460.22C940.655 1460.65 941.196 1461.58 941.142 1462.57C941.066 1463.73 940.19 1464.69 939.032 1464.85C937.881 1465.01 936.769 1464.33 936.388 1463.23Z\" fill=\"#fff\"></path><path d=\"M502.66 793.086C511.818 776.42 527.595 762.458 537.144 742.38C540.784 737.336 554.938 699.6 557.2 698.979C590.268 689.902 633.327 730.759 640.309 762.221C640.458 762.899 639.957 765.809 639.884 765.832C597.836 781.463 610.833 828.278 612.961 861.595C601.385 862.045 592.403 859.341 581.322 856.378C551.825 846.49 514.863 828.369 501.814 797.992C496.022 784.509 478.16 788.569 476.299 800.742C475.692 804.642 476.733 808.618 479.172 811.726C483.078 816.768 487.14 817.24 493.022 817.979C472.51 838.858 437.877 856.812 408.868 861.611C405.292 862.205 402.693 862.913 399.719 860.826C399.296 856.758 401.143 843.108 401.63 838.279C402.772 826.899 402.507 815.428 400.843 804.124C396.943 778.141 390.489 777.54 372.185 764.042C375.439 752.356 385.081 736.109 392.766 726.625C407.25 708.75 422.036 699.734 445.041 697.264C446.408 697.111 449.277 696.99 450.392 697.651C455.671 700.782 458.89 714.286 461.182 720.049C466.667 733.838 471.905 745.736 480.022 758.092C486.877 768.529 498.095 781.866 502.66 793.086Z\" fill=\"#CFC9ED\"></path><path d=\"M599.053 742.028C606.253 741.593 612.302 744.843 614.398 751.992C615.423 755.461 614.986 759.197 613.191 762.336C610.735 766.632 608.074 767.569 603.73 768.612C584.13 768.262 581.478 748.935 599.053 742.028Z\" fill=\"#fff\"></path><path d=\"M453.117 274.269C449.163 267.779 447.198 237.265 445.399 236.804C440.026 235.427 438.552 237.683 434.965 231.992C431.209 226.031 423.038 211.472 424.829 204.584C425.485 202.061 427.497 200.439 429.711 199.285C432.666 197.747 436.731 196.874 438.736 194.106C439.905 189.972 439.287 178.452 439.56 173.248C441.639 133.63 481.435 101.151 521.461 113.094C537.634 117.853 551.209 128.921 559.124 143.802C567.075 158.895 568.408 176.672 566.387 193.342C585.453 201.728 584.69 205.496 575.001 223.411C573.488 226.208 571.942 229.195 570.367 231.976C569.831 232.92 569.263 233.845 568.665 234.752C565.61 235.153 562.472 235.192 560.227 237.226C555.052 245.192 561.224 272.398 548.787 274.208C548.618 274.233 547.109 274.786 546.93 274.848C544.327 282.653 548.255 302.201 550.996 310.59C554.294 320.68 580.848 329.805 580.502 334.17C578.622 335.519 572.931 335.191 570.663 335.027C546.734 333.296 523.914 333.124 514.087 359.55C511.495 366.519 507.671 376.32 507.101 383.907C505.77 380.584 505.543 377.325 504.708 373.89C501.408 360.315 494.908 344.829 481.145 338.982C466.489 332.755 445.997 334.852 430.436 336.301C437.423 331.344 444.469 327.141 451.694 322.672C476.684 307.215 457.914 260.729 477.028 240.488L478.337 240.136C482.945 245.261 474.443 286.265 474.163 295.846C479.614 280.742 480.777 266.354 483.288 250.67C485.348 242.533 482.753 233.934 491.003 229.723C500.27 224.994 526.341 223.927 529.356 236.754C532.456 249.944 530.997 260.925 535.875 275.631C535.29 267.108 531.874 248.485 534.308 241.246L535.476 241.229C540.279 246.685 544.01 260.439 547.141 267.576C540.46 239.079 531.581 212.308 493.696 219.127C473.935 222.685 465.536 237.698 462.418 255.831C461.505 260.797 460.685 272.56 457.659 275.943C455.177 276.3 455.889 276.111 453.117 274.269Z\" fill=\"#CFC9ED\"></path><path d=\"M474.646 155.669C479.264 153.95 484.451 154.87 488.197 158.071C491.942 161.273 493.655 166.252 492.673 171.079C491.691 175.907 488.168 179.821 483.468 181.306C476.452 183.523 468.947 179.744 466.554 172.788C464.16 165.832 467.75 158.237 474.646 155.669Z\" fill=\"#fff\"></path><path d=\"M505.878 294.159C512.9 291.785 520.517 295.555 522.885 302.577C525.252 309.6 521.472 317.211 514.445 319.57C507.428 321.925 499.83 318.153 497.466 311.142C495.102 304.131 498.867 296.53 505.878 294.159Z\" fill=\"#fff\"></path><path d=\"M507.101 383.907L507.396 383.352C515.349 368.032 516.531 350.558 536.69 344.49C557.067 338.356 593.764 342.755 613.29 349.768C609.457 353.921 599.24 364.125 597.107 368.17C587.856 385.708 584.082 417.422 574.654 434.222C550.945 476.47 520.338 496.724 503.157 543.308C497.578 529.861 491.004 514.829 482.343 503.006C466.267 481.062 447.767 459.719 433.674 436.294C420.953 415.147 419.85 385.087 405.993 364.557C401.782 358.316 395.983 354.591 390.977 349.61C415.562 344.167 456.825 336.015 479.962 349.21C498.639 359.861 500.999 398.048 502.266 416.783L509.756 416.74C508.229 416.474 507.128 416.148 505.656 415.728C504.621 412.982 506.744 388.832 507.101 383.907Z\" fill=\"#AC9CF0\"></path><path d=\"M509.756 416.74C516.59 417.423 520.88 424.459 519.415 431.223C518.541 435.273 516.076 438.803 512.576 441.022C499.064 449.7 481.549 428.871 502.266 416.783L509.756 416.74Z\" fill=\"#fff\"></path><path d=\"M503.617 578.54C504.089 569.562 507.547 539.59 517.509 537.074C526.537 539.492 564.306 582.824 570.644 593.32C577.157 609.159 582.603 626.773 584.278 643.877C582.982 646.257 573.458 647.311 569.094 651.113C535.745 680.167 539.659 740.219 504.425 767.98C500.757 770.867 495.681 762.998 493.591 759.799C489.714 753.97 487.41 749.458 484.379 743.189C481.484 737.834 479.361 730.545 477.1 724.771C469.467 705.271 464.312 682.8 453.997 664.626C447.741 653.603 442.456 648.46 430.552 645.279C430.895 607.569 444.971 581.565 471.086 555.493C476.428 550.158 482.759 540.884 489.296 537.53C499.582 537.098 501.087 565.406 501.485 573.078C501.61 574.903 501.77 576.727 501.965 578.546L502.977 578.983L503.617 578.54Z\" fill=\"#5D4ED0\"></path><path d=\"M501.485 573.078C501.61 574.903 501.77 576.727 501.965 578.546L502.977 578.983L503.617 578.54C504.056 583.236 503.527 598.856 503.477 604.585L503.207 655.95L502.788 717.574C502.719 726.619 502.999 745.587 501.397 753.558C500.518 749.567 501.565 727.521 501.523 721.847L501.363 622.449C501.383 607.456 500.694 587.599 501.485 573.078Z\" fill=\"#C4B9F5\"></path><path d=\"M530.243 582.978C537.464 581.155 544.793 585.541 546.598 592.764C548.402 599.988 543.995 607.303 536.765 609.088C529.561 610.866 522.276 606.481 520.479 599.285C518.68 592.088 523.048 584.794 530.243 582.978Z\" fill=\"#fff\"></path><path d=\"M638.701 769.458C642.281 769.191 647.438 768.742 648.332 773.365C666.554 867.697 647.265 964.603 632.316 1058.01C630.578 1068.87 637.735 1133.61 628.221 1136.39C624.245 1132.94 615.944 1111.49 613.4 1105.49C601.362 1080.7 591.15 1056.66 590.542 1028.53C590.181 1011.84 587.954 995.17 587.321 978.542C588.72 977.46 590.04 976.28 591.272 975.015C599.553 966.332 593.485 957.899 586.094 951.874C584.545 931.178 579.999 884.249 584.947 863.675C586.044 859.112 607.406 870.325 615.938 867.704C619.766 864.376 618.454 859.577 617.57 854.923C612.522 828.354 605.19 780.815 638.701 769.458Z\" fill=\"#CFC9ED\"></path><path d=\"M481.964 834.767C483.333 834.661 482.87 834.691 484.265 835.148C485.536 837.738 485.305 841.943 485.245 844.845C484.852 863.69 488.571 882.672 488.732 901.425C489.028 946.763 487.819 993.304 482.892 1038.38C480.077 1064.14 472.195 1092.27 466.038 1117.45C463.799 1126.6 450.162 1169.1 444.223 1173.64C442.18 1170.75 442.974 1153.9 443.015 1149.24C443.035 1145.4 443.262 1135.23 442.341 1132C438.951 1117.88 416.32 1097.8 417.254 1082.77C419.386 1048.45 424.141 1013.6 424.503 978.976C434.526 970.353 434.178 964.778 426.872 954.327C428.509 935.787 429.305 917.064 431.686 898.485C433.186 886.785 433.508 869.41 440.487 859.546C445.458 852.516 457.43 848.265 465.003 844.441C470.897 841.463 476.25 838.249 481.964 834.767Z\" fill=\"#CFC9ED\"></path><path d=\"M363.108 769.366C396.161 771.735 395.252 813.173 392.244 837.708C391.514 843.672 385.547 863.233 387.23 867.186C396.232 872.762 415.098 860.293 421.184 864.376C427.526 877.881 420.572 934.972 420.307 952.598C408.789 953.276 399.041 963.155 407.234 974.391C416.031 980.85 417.871 977.582 417.717 990.333C417.218 1031.98 414.865 1059.47 396.679 1097.42C394.021 1103.07 381.281 1135.14 377.886 1136.19C368.849 1129.35 376.857 1073.1 374.61 1060.01C358.834 968.084 342.861 875.215 356.452 781.828C357.186 776.786 358.752 772.208 363.108 769.366Z\" fill=\"#CFC9ED\"></path><path d=\"M522.367 833.503C527.861 835.103 556.871 851.388 562.332 855.151C570.641 860.879 572.403 877.972 573.717 888.575C576.264 909.104 578.391 930.698 580.093 951.653C562.764 957.084 563.556 975.975 581.582 979.692C582.158 993.319 582.552 1007 583.835 1020.58C584.862 1031.45 591.146 1075.52 590.114 1081.76C586.603 1102.99 568.786 1115.4 565.154 1128.56C564.303 1131.65 564.571 1135.65 564.539 1138.86C564.67 1149.94 565.279 1163.91 563.498 1174.57C563.195 1174.25 562.896 1173.93 562.602 1173.6C542.93 1151.79 529.612 1069.78 523.568 1038.77C518.964 1015.15 521.485 986.601 519.68 962.813C516.326 918.64 520.057 877.447 522.367 833.503Z\" fill=\"#CFC9ED\"></path><path d=\"M590.883 399.534C602.697 401.134 617.136 420.103 622.924 430.196C627.024 437.308 629.988 445.016 631.71 453.042C634.203 464.987 633.196 478.485 633.439 490.679C634.128 525.399 614.458 585.18 568.949 571.945C552.482 564.036 530.982 542.245 523.619 525.411C533.204 505.563 549.306 485.004 560.33 465.426C566.52 456.256 572.154 446.977 577.895 437.543C585.092 425.715 585.125 411.293 590.883 399.534Z\" fill=\"#5D4ED0\"></path><path d=\"M373.328 478.52C372.855 448.958 380.431 425.421 403.549 405.973C407.106 402.981 411.331 399.309 416.026 399.798C417.99 401.353 418.048 402.635 418.735 405.095C424.103 434.395 432.563 443.841 448.022 468.249C456.706 481.96 476.768 511.023 482.399 525.396C475.523 541.773 452.865 565.089 436.839 571.757C411.274 582.394 388.888 556.679 380.948 535.056C374.23 516.758 371.918 497.557 373.328 478.52Z\" fill=\"#5D4ED0\"></path><path d=\"M430.291 511.648C437.524 510.757 444.117 515.882 445.033 523.111C445.95 530.339 440.846 536.947 433.618 537.889C426.355 538.835 419.704 533.702 418.783 526.438C417.862 519.173 423.021 512.543 430.291 511.648Z\" fill=\"#fff\"></path><path d=\"M678.644 595.861C684.087 596.941 688.928 605.156 692.765 609.255C712.88 630.749 721.777 654.72 729.808 682.485C733.945 696.791 740.541 711.039 744.914 725.328C746.25 729.663 747.479 735.44 749.876 739.381C751.53 733.975 720.355 648.062 716.484 636.923C714.487 631.173 697.318 613.363 701.504 605.761C703.293 602.51 714.063 599.778 717.695 598.799C726.002 607.403 735.391 612.39 743.745 620.916C774.917 652.731 771.724 668.581 771.724 708.015C772.128 720.654 773.858 736.376 775.084 749.361L775.854 749.8C779.443 743.936 772.448 690.642 779.123 684.723L780.479 685.091C782.849 688.105 784.061 693.863 785.341 697.663C794.492 724.743 803.902 752.211 814.707 778.675C809.815 779.101 805.106 778.934 800.001 779.505C787.497 780.906 777.416 786.04 766.215 791.205C761.703 786.155 758.596 780.145 755.351 774.241C739.725 745.787 723.757 717.481 710.224 687.955C700.078 665.817 694.13 642.712 681.35 621.791C677.248 615.068 676.077 603.213 678.644 595.861Z\" fill=\"#CFC9ED\"></path><path d=\"M749.86 660.799C757.201 660.061 763.792 665.316 764.699 672.635C765.613 679.954 760.512 686.662 753.215 687.746C748.338 688.47 743.452 686.496 740.447 682.588C737.443 678.681 736.792 673.452 738.746 668.928C740.701 664.403 744.954 661.292 749.86 660.799Z\" fill=\"#fff\"></path><path d=\"M327.923 595.448C336.414 602.312 316.03 636.41 312.346 645.182C303.778 665.585 296.208 688.501 285.488 707.794C270.457 734.849 256.868 765.444 240.515 791.411C216.279 782.895 220.932 780.008 191.889 779.155C192.656 775.841 202.715 749.084 203.888 747.122C209.24 738.168 222.122 688.945 226.57 685.179L228.155 685.43C233.655 693.022 229.768 739.614 228.82 750.959C235.174 734.267 234.118 725.712 234.582 708.001C234.727 695.783 233.94 681.795 235.258 669.798C238.694 638.502 265.946 616.934 289.607 598.681C294.091 600.172 303.674 602.666 305.919 607.014C308.334 611.693 297.91 624.754 295.18 628.838C282.052 648.478 273.151 685.491 265.499 708.766C262.026 719.332 257.535 729.638 254.601 740.365C262.749 734.084 283.251 650.633 294.249 636.105C303.212 624.263 314.864 603.391 327.923 595.448Z\" fill=\"#CFC9ED\"></path><path d=\"M253.407 650.807C260.809 649.742 267.668 654.896 268.699 662.301C269.73 669.706 264.542 676.538 257.13 677.534C249.767 678.524 242.987 673.379 241.962 666.023C240.938 658.667 246.053 651.866 253.407 650.807Z\" fill=\"#fff\"></path><path d=\"M584.812 1426.99C589.134 1428.26 589.816 1428.31 594.333 1428.21C612.388 1432.29 610.483 1451.74 619.952 1464.43C626.788 1473.58 644.405 1466.34 656.238 1468.53C665.254 1469.51 672.815 1472.12 678.898 1479.33C686.554 1488.39 685.912 1501.45 677.346 1509.77C667.607 1519.24 652.945 1518.61 641.723 1525.36C633.471 1530.33 628.966 1538.15 621.909 1544.35C614.204 1550.84 591.15 1549.66 581.811 1548.32C566.929 1538.13 573.439 1510.85 572.618 1495.77C571.619 1477.41 564.246 1456.66 571.196 1438.45C573.776 1431.68 578.493 1429.37 584.812 1426.99Z\" fill=\"#CFC9ED\"></path><path d=\"M650.928 1481.19C658.048 1479.44 665.251 1483.71 667.135 1490.8C669.019 1497.87 664.891 1505.16 657.848 1507.19C653.163 1508.54 648.115 1507.25 644.651 1503.82C641.187 1500.39 639.848 1495.36 641.15 1490.66C642.452 1485.96 646.192 1482.34 650.928 1481.19Z\" fill=\"#fff\"></path><path d=\"M382.316 1468.97C390.741 1460.5 398.489 1434.99 404.13 1431.09L405.318 1432.33C406.767 1442.14 418.721 1444.28 426.111 1439.09C427.999 1437.77 430.142 1435.25 431.576 1433.44C436.623 1437.62 437.68 1444.61 437.904 1451.06C438.353 1463.99 436.046 1476.04 434.669 1489.11C432.753 1505.7 439.375 1531.25 428.347 1545.38C422.544 1552.82 396.103 1549.96 388.498 1546.46C378.989 1542.72 373.772 1529.77 365.061 1525.4C350.569 1518.13 321.567 1516.69 321.841 1494.05C321.891 1487.87 324.44 1481.97 328.909 1477.7C342.716 1464.33 364.331 1468.88 382.316 1468.97Z\" fill=\"#CFC9ED\"></path><path d=\"M798.668 783.976C833.307 779.467 841.971 801.145 863.481 821.034C867.36 824.621 881.693 831.058 887.385 833.952C884.101 837.982 883.339 838.66 879.026 841.707C878.858 841.707 878.691 841.714 878.523 841.722C871.238 841.943 863.977 840.915 857.043 838.683C852.235 837.114 844.592 832.886 840.416 833C834.572 839.254 873.86 884.736 862.994 892.673C850.276 892.948 842.481 855.799 832.164 852.051C831.981 852.462 831.791 852.881 831.6 853.3C839.19 870.599 851.282 887.227 857.668 904.716C858.704 907.557 857.348 910.239 855.892 912.516C854.856 912.547 853.82 912.554 852.776 912.547C850.688 912.524 848.333 912.364 846.916 910.65C836.431 897.914 827.798 870.523 816.734 859.272C820.094 871.65 839.51 902.972 838.725 909.949C837.986 911.221 837.795 912.067 836.271 912.547C821.504 917.14 816.734 877.203 806.92 873.242L805.861 873.775C804.626 880.699 814.799 891.637 814.166 899.643C813.709 900.108 813.488 900.626 812.802 900.618C810.112 900.588 807.964 898.874 806.165 897.023C798.569 889.185 774.132 843.253 771.785 832.284C769.293 820.622 770.375 807.353 770.398 795.455C777.294 791.053 790.636 785.324 798.668 783.976Z\" fill=\"#CFC9ED\"></path><path d=\"M195.575 784.121C210.589 782.849 222.777 787.571 235.403 795.333C236.227 804.238 236.481 829.504 233.536 836.832C228.897 848.364 204.564 896.071 195.252 900.412C192.597 900.016 193.504 900.504 191.599 898.782C193.152 891.516 199.74 883.35 200.477 873.783L199.813 873.105C187.253 882.238 186.299 918.153 167.717 912.189C164.873 906.255 185.081 875.421 187.348 864.589L186.738 864.117C182.143 867.666 166.709 899.742 161.846 907.74C160.615 909.431 159.22 911.747 157.114 912.379C155.296 912.92 152.97 912.798 151.297 911.869C149.966 911.13 148.919 909.766 148.538 908.296C146.797 901.547 168.247 867.072 172.537 859.028C173.644 856.949 174.446 855.806 173.712 853.483L172.792 853.597C165.81 860.811 151.765 892.262 144.94 893.938C132.067 884.447 170.73 843.611 165.743 833.061C160.243 832.521 135.04 849.08 125.18 840.534C122.419 838.142 121.161 837.959 120.412 834.113C121.993 831.447 138.307 825.932 142.727 821.963C161.154 805.411 167.858 786.109 195.575 784.121Z\" fill=\"#CFC9ED\"></path><path d=\"M387.31 1454.7C388.083 1446.95 393.509 1421.81 393.227 1416.65C391.088 1382.46 379.156 1348.27 370.675 1315.21C368.581 1307.05 356.119 1277.57 360.721 1272.02L362.693 1272.29C378.405 1282.98 386.112 1340.3 392.259 1359.75C393.967 1365.15 394.115 1372.12 396.483 1377.93L397.23 1378.15C397.73 1374.57 395.749 1365.75 395.004 1361.85C391.918 1345.92 388.426 1330.07 384.532 1314.31C382.59 1306.32 378.773 1293.69 378.146 1285.93C386.183 1288.07 396.028 1289 404.351 1289.98C410.562 1299.08 415.017 1313.48 427.714 1316.38C434.485 1317.93 439.262 1314.12 444.584 1310.57C438.966 1350.18 423.173 1382.32 435.89 1421.69C436.611 1423.92 434.847 1425.63 433.317 1427.21C432.1 1429.95 431.99 1430.46 431.576 1433.44C430.142 1435.25 427.999 1437.77 426.111 1439.09C418.722 1444.28 406.767 1442.14 405.318 1432.33C405.725 1429.86 405.487 1429.65 404.466 1427.25C396.472 1432.44 392.026 1445.96 387.31 1454.7Z\" fill=\"#CFC9ED\"></path><path d=\"M404.466 1427.25C408.561 1409.73 426.345 1411.52 433.317 1427.21C432.1 1429.95 431.99 1430.46 431.576 1433.44C430.142 1435.25 428 1437.77 426.111 1439.09C418.722 1444.28 406.767 1442.14 405.318 1432.33C405.725 1429.86 405.487 1429.65 404.466 1427.25Z\" fill=\"#fff\"></path><path d=\"M624.719 349.754C625.374 349.698 626.031 349.659 626.688 349.637C640.702 349.186 668.768 366.073 679.54 376.115C699.773 394.979 705.149 422.385 705.711 449.089C693.957 450.424 689.776 450.468 677.976 449.346C653.274 448.367 632.201 417.804 615.627 402.626C609.231 396.769 601.135 393.822 596.336 386.441C599.73 370.29 607.083 353.853 624.719 349.754Z\" fill=\"#CFC9ED\"></path><path d=\"M666.381 385.649C673.583 383.889 680.864 388.24 682.722 395.414C684.58 402.59 680.326 409.926 673.174 411.88C668.461 413.167 663.42 411.819 659.979 408.352C656.538 404.885 655.23 399.835 656.556 395.134C657.881 390.433 661.636 386.809 666.381 385.649Z\" fill=\"#fff\"></path><path d=\"M374.35 349.712C389.649 348.999 403.073 363.38 408.285 376.68C414.253 391.907 401.469 394.116 391.795 402.093C373.276 417.363 360.053 441.232 335.875 448C322.161 450.562 315.357 451.519 301.615 448.998C301.438 418.932 309.012 391.076 333.333 371.48C345.684 361.529 359.855 355.746 374.35 349.712Z\" fill=\"#CFC9ED\"></path><path d=\"M349.59 372.797C354.246 371.266 359.366 372.356 362.994 375.65C366.621 378.944 368.196 383.935 367.117 388.714C366.037 393.493 362.469 397.322 357.778 398.739C350.647 400.893 343.109 396.913 340.867 389.81C338.626 382.709 342.514 375.125 349.59 372.797Z\" fill=\"#fff\"></path><path d=\"M434.131 1129.39C441.829 1133.93 435.856 1167.46 436.889 1177.53C438.837 1196.57 444.547 1212.24 449.186 1230.47C455.682 1256 455.047 1291.89 433.151 1309.87C430.787 1311.82 426.819 1310.81 424.13 1309.96C396.546 1294.37 400.232 1236.19 403.824 1209.68C406.771 1187.93 407.696 1161.65 418.037 1142.09C420.116 1138.16 429.968 1131.45 434.131 1129.39Z\" fill=\"#CFC9ED\"></path><path d=\"M629.676 1285.99C628.135 1301.01 610.763 1368.98 613.308 1377.36C616.441 1368.23 617.689 1356.07 619.848 1346.43C622.741 1333.37 625.885 1320.38 628.843 1307.34C630.272 1301.03 631.687 1293.99 633.591 1287.91C635.043 1283.27 641.805 1273.76 646.267 1271.88C650.135 1274.52 640.309 1303.29 638.901 1308.32C634.675 1323.4 630.309 1338.96 627.07 1354.24C622.05 1377.94 614.091 1402.13 617.625 1426.53C619.114 1436.81 620.669 1447.57 621.223 1458.01C614.462 1442.86 615.337 1434.24 602.259 1423.39C599.122 1425.66 597.79 1426.45 594.333 1428.21C589.816 1428.31 589.134 1428.26 584.812 1426.99C573.848 1419.23 580.516 1414.11 581.859 1405.68L581.771 1404.96C580.826 1396.88 581.715 1387.04 580.771 1379.35C578.086 1357.47 573.637 1334.36 568.527 1312.93C572.567 1314.38 577.497 1316.32 581.517 1317.57C598.338 1311.06 598.092 1301.66 606.93 1288.55C616.107 1288.75 620.757 1288.1 629.676 1285.99Z\" fill=\"#CFC9ED\"></path><path d=\"M581.859 1405.68C592.396 1393.21 612.86 1407.21 602.259 1423.39C599.122 1425.66 597.79 1426.45 594.333 1428.21C589.816 1428.31 589.134 1428.26 584.812 1426.99C573.848 1419.23 580.516 1414.11 581.859 1405.68Z\" fill=\"#fff\"></path><path d=\"M570.217 1130.03C599.325 1134.43 602.195 1197.44 602.882 1220.83C581.511 1225.09 582.753 1247.31 605.009 1248.9C605.422 1265.84 601.513 1286.63 592.375 1301.11C577.487 1321.2 564.677 1306.03 558.365 1288.88C554.408 1278 552.71 1266.42 553.376 1254.86C554.631 1230.78 564.858 1209.39 568.306 1184.8C570.025 1172.54 567.195 1136.63 570.217 1130.03Z\" fill=\"#CFC9ED\"></path><path d=\"M597.028 1124.81C597.387 1121.59 598.342 1117.73 600.127 1115L601.305 1115.52C603.738 1115.44 606.589 1115.64 608.284 1117.78C627.746 1142.5 640.04 1171.08 649.338 1201.17C654.02 1216.32 661.281 1250.25 648.758 1263.58C641.907 1270.87 622.097 1281.62 614.123 1271.24C608.694 1265.2 609.807 1254.25 609.692 1246.88C616.972 1236.44 616.982 1229.59 607.019 1221.3C606.211 1206.27 604.957 1193.25 602.699 1178.29C599.637 1158.01 596.347 1146.73 598.432 1126L597.028 1124.81Z\" fill=\"#CFC9ED\"></path><path d=\"M597.028 1124.81C597.387 1121.59 598.342 1117.73 600.127 1115L601.305 1115.52C599.602 1119.98 599.061 1121.33 598.432 1126L597.028 1124.81Z\" fill=\"#fff\"></path><path d=\"M403.753 1115.94L404.131 1115.93C401.104 1126.86 397.737 1129.61 409.432 1138.46C408.72 1150.67 405.365 1164.91 403.692 1177.27C401.441 1193.9 399.626 1210.39 397.621 1227.16C396.092 1239.95 398.39 1256.36 394.566 1268.76C393.303 1272.86 389.205 1274.18 385.536 1275.73C378.082 1274.76 372.927 1272.82 366.105 1270.11C326.624 1250.12 375.725 1144.66 394.752 1121.68C398.323 1117.37 398.196 1116.63 403.753 1115.94Z\" fill=\"#CFC9ED\"></path><path d=\"M687.318 508.705C693.898 511.95 700.475 515.594 707.114 518.538C712.073 520.737 722.852 519.981 725.624 524.033C733.192 535.091 735.326 559.178 734.546 571.86C753.85 596.28 769.987 615.105 770.756 647.68C767.678 644.805 761.728 636.628 758.591 632.835C752.859 625.904 747.845 620.601 741.534 614.139C735.461 608.82 731.226 605.419 726.279 599.002C727.534 595.474 728.428 594.307 727.334 591.259C720.892 588.374 704.874 599.329 689.189 593.664C672.675 587.698 654.632 550.642 647.132 534.933C656.099 540.119 671.005 561.111 681.965 545.669C689.436 535.143 689.389 521.041 687.318 508.705Z\" fill=\"#CFC9ED\"></path><path d=\"M319.905 509.457C320.577 509.971 321.403 510.865 321.336 511.841C320.574 523.192 320.489 549.057 335.292 550.967C342.444 551.89 353.209 540.241 358.732 535.241C353.938 548.096 337.3 580.337 327.464 589.345C314.676 599.437 295.689 594.109 282.158 588.127C277.944 573.092 278.96 547.769 283.032 532.444C284.7 526.166 287.69 522.2 294.461 521.24C303.527 519.953 311.703 513.728 319.905 509.457Z\" fill=\"#CFC9ED\"></path><path d=\"M582.238 653.616C607.188 651.404 627.824 675.46 632.67 697.822C634.417 705.886 642.426 733.651 639.691 740.206L637.94 739.947C634.716 737.703 632.606 734.356 630.29 731.163C606.647 696.036 592.597 701.462 560.154 690.682C560.411 689.359 560.725 688.048 561.092 686.751C565.112 672.465 568.903 661.179 582.238 653.616Z\" fill=\"#CFC9ED\"></path><path d=\"M417.004 653.686C437.499 652.965 441.738 674.811 446.759 690.663C419.132 700.87 401.982 695.579 380.318 724.758C378.292 727.828 371.052 739.695 368.281 740.747L367.288 739.582C365.004 729.158 375.37 686.98 382.702 677.008C392.135 664.18 401.474 657.027 417.004 653.686Z\" fill=\"#CFC9ED\"></path><path d=\"M359.212 443.927C361.355 443.788 361.264 443.806 363.335 444.438C366.357 447.581 366.717 452.531 366.819 456.894C367.55 488.377 368.022 512.14 345.448 536.852C341.368 541.319 337.274 544.167 331.364 544.209C319.249 536.106 323.192 513.303 325.34 500.927C328.311 483.818 345.205 453.633 359.212 443.927Z\" fill=\"#CFC9ED\"></path><path d=\"M643.198 441.993C668.174 453.67 695.4 516.125 678.943 542.137C666.289 552.219 646.437 517.001 643.53 507.618C639.965 496.109 638.398 451.869 643.198 441.993Z\" fill=\"#CFC9ED\"></path><path d=\"M381.069 543.589C385.384 545.973 393.682 569.228 406.124 574.348C420.354 580.205 431.547 578.854 445.64 574.292C435.688 590.441 431.723 606.281 426.928 624.372C425.755 629.971 425.055 642.517 421.613 645.156C418.446 645.184 415.425 642.923 413.391 640.751C394.978 621.09 380.957 568.813 381.069 543.589Z\" fill=\"#AC9CF0\"></path><path d=\"M563.638 574.59C599.728 584.456 607.468 572.243 625.059 543.777C624.569 571.451 612.727 617.912 592.651 639.001C590.639 641.114 587.287 643.569 584.278 643.877C582.603 626.773 577.157 609.16 570.644 593.32C570.773 588.816 565.44 580.082 563.638 574.59Z\" fill=\"#AC9CF0\"></path><path d=\"M339.057 451.964C340.827 451.644 341.148 451.753 342.866 451.986L343.326 453.113C342.889 455.134 323.885 488.575 321.706 491.619C318.695 495.846 315.163 499.675 311.192 503.017C304.533 508.735 294.252 516.494 285.177 515.784C282.698 514.137 280.377 512.645 280 509.492C278.089 493.511 289.195 467.429 297.694 454.715C316.902 456.117 320.199 455.419 339.057 451.964Z\" fill=\"#CFC9ED\"></path><path d=\"M662.119 451.576C669.402 451.296 676.753 453.898 684.209 454.673C691.302 455.411 697.504 455.129 704.623 454.925C711.82 468.43 723.292 496.166 719.55 511.312C714.197 515.603 708.742 514.982 702.95 511.922C685.489 502.696 678.373 484.019 669.93 467.437C667.421 462.511 663.758 456.795 662.119 451.576Z\" fill=\"#CFC9ED\"></path><path d=\"M270.488 573.048C271.067 573.286 271.645 573.523 272.224 573.762C276.043 581.928 276.612 590.183 280.935 598.3C267.202 613.857 256.71 621.614 242.314 639.578C240.939 641.497 240.045 643.319 237.937 644.073C237.348 643.283 236.959 643.083 236.956 642.321C236.892 616.419 255.782 591.524 270.488 573.048Z\" fill=\"#CFC9ED\"></path><path d=\"M592.461 1087.6C595.432 1092.37 604.969 1106.71 604.674 1111.71C603.138 1112.78 601.621 1113.87 600.126 1115C598.342 1117.73 597.387 1121.59 597.028 1124.82C596.447 1127.98 596.138 1131.56 594.297 1134.1C588.036 1138.02 580.015 1127.84 575.474 1123.32C582.913 1108.77 586.663 1103.49 592.461 1087.6Z\" fill=\"#CFC9ED\"></path><path d=\"M390.917 630.396C393.065 631.374 406.62 647.399 409.554 650.573C402.172 654.56 397.981 656.949 391.409 662.04C388.773 664.27 385.026 668.344 381.532 667.675C378.612 662.348 386.991 635.608 390.917 630.396Z\" fill=\"#CFC9ED\"></path><path d=\"M615.662 630.358L617.229 631.489C619.374 635.717 628.606 664.808 624.254 667.866C621.379 666.896 618.371 664.094 615.919 662.098C609.775 657.018 603.977 654.192 597.132 650.157C602.583 643.37 609.513 636.623 615.662 630.358Z\" fill=\"#CFC9ED\"></path><path d=\"M412.688 1088.79C415.572 1089.43 417.726 1097.44 418.908 1100.34C421.799 1107.45 428.854 1116.92 430.324 1124.21L429.52 1124.05L426.496 1118.36C417.509 1108.28 413.576 1114.8 403.791 1112.35C399.203 1108 409.533 1093.34 412.688 1088.79Z\" fill=\"#CFC9ED\"></path>";
