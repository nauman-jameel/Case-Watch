/* Cases & Treatments, ported from the design boards FL-P00a-Cases-tab and FL-P00b-Treatments-tab. */
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Toast } from "../components/auth";
import { PopoverMenu } from "../components/controls";
import { CreateCaseDialog, CreateTreatmentDialog, PatientDialog, PatientOverviewSheet } from "../components/patients";
import { DesignStyles, Icon, dialogBoards, type Board } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import {
  TODAY, complianceOf, fmtShort, historyOf, initialsOf, parseApptDate, visitsOf,
  type Alert, type CaseItem, type Patient, type Treatment,
} from "../lib/patients-data";

const PAGE = 10;
const WDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fmtLongDate = (d: Date) => `${WDAY[d.getDay()]}, ${fmtShort(d)}, ${d.getFullYear()}`;
type TabKey = "cases" | "treatments";
type Dialog = { kind: "edit"; pid: string } | { kind: "case"; pid: string } | { kind: "start" } | { kind: "treatment"; pid: string; caseId: string } | null;

const ROLE: Record<string, string> = {
  "Pain management": "Pain specialist", "Physical therapy": "Physical therapist", Chiropractic: "Chiropractor",
  Orthopedics: "Orthopedic surgeon", Neurology: "Neurologist",
};
const STATUS: Record<Treatment["status"], [string, string]> = {
  "in-treatment": ["In treatment", "success"], completed: ["Completed", "brand"], assigned: ["Assigned", "info"], "not-started": ["Not started", "neutral"],
};
const COMP_LABEL: Record<string, string> = { danger: "Off track", warning: "At risk", success: "On track" };

/* ---------- derived per-treatment facts ---------- */

interface TRow {
  id: string;
  p: Patient;
  c: CaseItem;
  t: Treatment;
  alerts: Alert[];
  sig: { tone: string; text: string };
  last5: ("a" | "m")[];
  lastVisit?: string;
  next?: string;
  attendedOfLast: string;
  comp?: { tone: string; label: string };
  strip: { d: Date; s: "a" | "m" | "s" }[];
}

function treatmentFacts(p: Patient, c: CaseItem, t: Treatment, id: string): TRow {
  const h = historyOf(t);
  const v = visitsOf(t);
  const alerts = p.alerts.filter((a) => a.treatmentId === t.id);
  const last5 = h.past.slice(-5).map((x) => x.s);
  const missedRow = h.past.length >= 2 && h.past.slice(-2).every((x) => x.s === "m");
  const lastAttended = [...h.past].reverse().find((x) => x.s === "a");
  const gap = alerts.find((a) => a.id.endsWith("-gap"));
  const decide = alerts.find((a) => a.kind.endsWith("request"));
  const tag = alerts.find((a) => a.id.endsWith("-tag"));
  const chase = alerts.find((a) => a.id.includes("-chase-"));
  let sig: TRow["sig"];
  if (t.status === "in-treatment" && missedRow) sig = { tone: "danger", text: `${h.past.slice(-3).every((x) => x.s === "m") ? 3 : 2} missed in a row` };
  else if (gap) sig = { tone: "danger", text: `No visit ${lastAttended ? Math.round((+TODAY - +lastAttended.d) / 864e5) : "in"} days` };
  else if (decide) sig = { tone: "warning", text: `Approval waiting ${decide.age.replace(/ days?/, "d")}` };
  else if (tag) sig = { tone: "warning", text: "Records not reviewed" };
  else if (chase) sig = { tone: "warning", text: "Order not scheduled" };
  else if (t.status === "completed") sig = { tone: "muted", text: "Completed" };
  else if (t.status === "in-treatment") sig = { tone: "ok", text: "In treatment" };
  else if (v.next) sig = { tone: "info", text: "Scheduled" };
  else sig = { tone: "warning", text: "Not booked" };
  const comp = t.status === "in-treatment" && h.past.length ? complianceOf(t) : undefined;
  const ofLast = h.past.slice(-5);
  return {
    id, p, c, t, alerts, sig, last5,
    lastVisit: v.last?.label,
    next: v.next?.label,
    attendedOfLast: ofLast.length ? `${ofLast.filter((x) => x.s === "a").length} of last ${ofLast.length} visits attended` : "No visits yet",
    comp: comp ? { tone: comp.tone, label: COMP_LABEL[comp.tone] } : undefined,
    strip: [...[...h.booked].reverse(), ...[...h.past].reverse()],
  };
}

const countTone = (alerts: Alert[]) => (alerts.some((a) => a.sev === "red") ? "danger" : alerts.length ? "warning" : "brand");

function Dots({ s, label }: { s: ("a" | "m" | "s")[]; label: string }) {
  return <span className="cx-dots" role="img" aria-label={label}>{s.map((x, i) => <i key={i} data-s={x}></i>)}</span>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="select" data-size="sm">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
      <Icon name="chevron-down" />
    </div>
  );
}
function Pager({ page, total, setPage }: { page: number; total: number; setPage: (n: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <div className="rv-foot">
      <span>{total ? `Viewing ${(page - 1) * PAGE + 1}-${Math.min(page * PAGE, total)} of ${total} results` : "No results"}</span>
      <div className="rv-pager">
        {Array.from({ length: pages }, (_, i) => (
          <button key={i} type="button" aria-current={page === i + 1 ? "page" : undefined} onClick={() => setPage(i + 1)}>{i + 1}</button>
        ))}
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(Math.min(pages, page + 1))}><Icon name="chevron-right" /></button>
      </div>
    </div>
  );
}
function Search({ placeholder, value, onChange }: { placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="input rv-search" data-size="sm">
      <Icon name="search" />
      <input type="search" placeholder={placeholder} aria-label="Search" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
const NoMatch = ({ what }: { what: string }) => (
  <div className="fl-empty fl-empty-sm"><span className="fl-badge"><Icon name="search" /></span><h2>No {what} match</h2><p>Try another search, or clear the filters.</p></div>
);

/* ---------- page ---------- */

export default function CasesTreatments() {
  const navigate = useNavigate();
  const { patients, get } = usePatients();
  const [params, setParams] = useSearchParams();
  const tab: TabKey = params.get("tab") === "treatments" ? "treatments" : "cases";
  const setTab = (t: TabKey) => setParams(t === "cases" ? {} : { tab: t }, { replace: true });
  const [sheet, setSheet] = useState<{ pid: string; tid?: string } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);

  const rows = useMemo(() => {
    const all = patients.flatMap((p) => p.cases.flatMap((c) => c.treatments.map((t) => ({ p, c, t }))));
    const order = [...all].sort((a, b) => a.t.id.localeCompare(b.t.id));
    const ids = new Map(order.map((x, i) => [x.t.id, `TR-${2041 + i}`]));
    return all.map(({ p, c, t }) => treatmentFacts(p, c, t, ids.get(t.id)!));
  }, [patients]);
  const caseCount = patients.reduce((n, p) => n + (p.cases.length || (p.status === "Invited" ? 1 : 0)), 0);

  const sheetPatient = sheet ? get(sheet.pid) : undefined;
  const extra: Board[] = ["FL-P00a-Cases-tab", ...(sheet ? (["V2-01b-Patient-drawer"] as Board[]) : []), ...dialogBoards(dialog?.kind)];
  const openTreatment = (pid: string, tid: string) => setSheet({ pid, tid });

  const overlay = (
    <>
      {sheetPatient && !dialog && (
        <PatientOverviewSheet
          key={`${sheetPatient.id}-${sheet?.tid ?? ""}`}
          patient={sheetPatient}
          initialTreatment={sheet?.tid}
          onClose={() => setSheet(null)}
          onOpenDetail={(t) => navigate(`/patients/${sheetPatient.id}${t ? `?t=${t}` : ""}`)}
          onEdit={() => setDialog({ kind: "edit", pid: sheetPatient.id })}
          onNewCase={() => setDialog({ kind: "case", pid: sheetPatient.id })}
          onAssign={() => (sheetPatient.cases[0] ? setDialog({ kind: "treatment", pid: sheetPatient.id, caseId: sheetPatient.cases[0].id }) : setDialog({ kind: "case", pid: sheetPatient.id }))}
        />
      )}
      {dialog?.kind === "edit" && get(dialog.pid) && <PatientDialog patient={get(dialog.pid)} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); setToast("Patient details saved"); }} />}
      {dialog?.kind === "start" && (
        <CreateCaseDialog onClose={() => setDialog(null)} onCreated={(caseId, pid) => { setDialog({ kind: "treatment", pid, caseId }); setToast("Case created"); }} />
      )}
      {dialog?.kind === "case" && get(dialog.pid) && (
        <CreateCaseDialog patient={get(dialog.pid)!} onClose={() => setDialog(null)} onCreated={(caseId) => { setDialog({ kind: "treatment", pid: dialog.pid, caseId }); setToast("Case created"); }} />
      )}
      {dialog?.kind === "treatment" && get(dialog.pid) && (
        <CreateTreatmentDialog patient={get(dialog.pid)!} caseId={dialog.caseId} onClose={() => setDialog(null)} onDone={() => { setDialog(null); setToast("Treatment started. The provider has been notified."); }} />
      )}
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );

  return (
    <>
      <DesignStyles board="FL-P00b-Treatments-tab" extra={extra} />
      <AppShell overlay={overlay}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div className="v2-row"><h1 className="page-title" style={{ font: "var(--text-display)", fontSize: "21px" }}>Cases & Treatments</h1></div>
            <div className="page-actions">
              <span className="tooltip-wrap" data-placement="bottom">
                <button type="button" className="icon-btn btn-ghost" aria-label="Import patients from CSV" onClick={() => setToast("CSV import is coming in the next build")}><Icon name="download" /></button>
                <span className="tooltip" role="tooltip">Import patients from CSV</span>
              </span>
              <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "start" })}><Icon name="plus" />Start case</button>
            </div>
          </div>
          <div className="tabs" data-variant="underline" role="tablist" aria-label="Cases and treatments" style={{ marginBottom: "var(--space-16)", display: "flex", width: "100%" }}>
            <button type="button" role="tab" className="tab" aria-selected={tab === "cases"} onClick={() => setTab("cases")}>Cases<span className="badge">{caseCount}</span></button>
            <button type="button" role="tab" className="tab" aria-selected={tab === "treatments"} onClick={() => setTab("treatments")}>Treatments<span className="badge">{rows.length}</span></button>
          </div>
          {tab === "cases" ? (
            <CasesPane patients={patients} rows={rows} onTreatment={openTreatment} onDialog={setDialog} onView={(pid) => navigate(`/patients/${pid}`)} />
          ) : (
            <TreatmentsPane rows={rows} onTreatment={openTreatment} />
          )}
        </main>
      </AppShell>
    </>
  );
}

/* ---------- Cases tab (FL-P00a) ---------- */

function CasesPane({ patients, rows, onTreatment, onDialog, onView }: {
  patients: Patient[]; rows: TRow[]; onTreatment: (pid: string, tid: string) => void; onDialog: (d: Dialog) => void; onView: (pid: string) => void;
}) {
  const [cm, setCm] = useState("");
  const [alert, setAlert] = useState("");
  const [injury, setInjury] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => setPage(1), [cm, alert, injury, q]);

  type CRow = { key: string; p: Patient; c?: CaseItem; trs: TRow[]; status?: { tone: string; label: string }; injuryDate?: Date };
  const cases: CRow[] = patients.flatMap((p): CRow[] => {
    if (!p.cases.length) return p.status === "Invited" ? [{ key: `${p.id}-none`, p, trs: [] }] : [];
    return p.cases.map((c) => {
      const trs = rows.filter((r) => r.c.id === c.id && r.p.id === p.id);
      const active = trs.find((r) => r.comp);
      return { key: `${p.id}-${c.id}`, p, c, trs, status: active?.comp, injuryDate: c.injury ? parseApptDate(`Mon, ${c.injury}, 2026`) : undefined };
    });
  }).sort((a, b) => Number(!a.c) - Number(!b.c));
  const managers = [...new Set(patients.map((p) => p.caseManager?.name).filter(Boolean) as string[])];
  const ql = q.trim().toLowerCase();
  const filtered = cases.filter((r) => {
    if (cm && r.p.caseManager?.name !== cm) return false;
    if (alert && r.status?.label !== alert) return false;
    if (injury) {
      if (!r.injuryDate) return false;
      const days = (+TODAY - +r.injuryDate) / 864e5;
      if (injury === "Last 30 days" && days > 30) return false;
      if (injury === "Last 90 days" && days > 90) return false;
      if (injury === "Older than 90 days" && days <= 90) return false;
    }
    if (ql && !`${r.c?.code ?? ""} ${r.c?.name ?? ""} ${r.p.name} ${r.trs.map((x) => x.t.provider).join(" ")}`.toLowerCase().includes(ql)) return false;
    return true;
  });
  const shown = filtered.slice((page - 1) * PAGE, page * PAGE);
  const allOpen = shown.length > 0 && shown.every((r) => open[r.key]);

  return (
    <div data-pane="cases">
      <div className="cx-tb">
        <Sel label="Case manager" value={cm} onChange={setCm} options={managers} />
        <Sel label="Alert" value={alert} onChange={setAlert} options={["Off track", "At risk", "On track"]} />
        <Sel label="Injury date" value={injury} onChange={setInjury} options={["Last 30 days", "Last 90 days", "Older than 90 days"]} />
        <span className="tooltip-wrap cl-xa">
          <button type="button" className="icon-btn btn-ghost cl-all" data-size="sm" aria-label={allOpen ? "Collapse all cases" : "Expand all cases"} onClick={() => setOpen(Object.fromEntries(shown.map((r) => [r.key, !allOpen])))}>
            <Icon name="chevrons-up-down" />
          </button>
          <span className="tooltip" role="tooltip">{allOpen ? "Collapse all cases" : "Expand all cases"}</span>
        </span>
        <Search placeholder="Search by case ID, patient or provider" value={q} onChange={setQ} />
      </div>
      {!filtered.length ? <NoMatch what="cases" /> : (
        <ul className="cl-list" aria-label="Cases">
          {shown.map((r) => {
            const isOpen = !!open[r.key];
            const toggle = () => setOpen((o) => ({ ...o, [r.key]: !o[r.key] }));
            return (
              <li className={`cl-item${isOpen ? " is-open" : ""}`} key={r.key}>
                <div className="cl-row" role="button" tabIndex={0} aria-expanded={isOpen} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,.menu,a")) toggle(); }} onKeyDown={(e) => e.key === "Enter" && toggle()}>
                  <span className="cl-chev"><Icon name={isOpen ? "chevron-down" : "chevron-right"} /></span>
                  <span className="cl-case">
                    <span className="cx-tic cl-bic"><Icon name="briefcase" /></span>
                    <span className="at-cell2"><span>{r.c?.name ?? "No case details yet"}</span><span className="cell-secondary">{r.c?.code ?? "Invited"}</span></span>
                  </span>
                  <span className="cell-primary">
                    <span className="avatar" data-size="sm" data-tone="brand">{r.p.initials}</span>
                    <span className="at-cell2"><span>{r.p.name}</span><span className="cell-secondary">Patient</span></span>
                  </span>
                  {r.p.caseManager ? (
                    <span className="cell-primary">
                      <span className="avatar" data-size="sm" data-tone="brand">{r.p.caseManager.initials}</span>
                      <span className="at-cell2"><span>{r.p.caseManager.name}</span><span className="cell-secondary">Case manager</span></span>
                    </span>
                  ) : (
                    <span className="at-cell2"><span><button type="button" className="link" onClick={() => onView(r.p.id)}>Assign case manager</button></span><span className="cell-secondary">Case manager</span></span>
                  )}
                  <span className="at-cell2"><span>{r.c?.injury ?? "—"}</span><span className="cell-secondary">Injury date</span></span>
                  <span className="at-cell2"><span>{r.trs.length ? `${r.trs.length} treatment${r.trs.length > 1 ? "s" : ""}` : "No treatment yet"}</span><span className="cell-secondary">Treatments</span></span>
                  <span className="cl-al">{r.status ? <span className="badge" data-tone={r.status.tone}>{r.status.label}</span> : <span className="cell-secondary">—</span>}</span>
                  <PopoverMenu
                    trigger={(_, t) => <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Actions for ${r.c?.code ?? r.p.name}`} onClick={t}><Icon name="ellipsis" /></button>}
                    items={[
                      { label: "View patient", icon: "eye", onClick: () => onView(r.p.id) },
                      r.c
                        ? { label: "Assign provider", icon: "plus", onClick: () => onDialog({ kind: "treatment", pid: r.p.id, caseId: r.c!.id }) }
                        : { label: "Add case details", icon: "briefcase", onClick: () => onDialog({ kind: "case", pid: r.p.id }) },
                      { label: "Edit patient", icon: "pencil", onClick: () => onDialog({ kind: "edit", pid: r.p.id }) },
                    ]}
                  />
                </div>
                <div className="cl-body" hidden={!isOpen}>
                  {!r.c ? (
                    <div className="cl-empty"><span className="cell-secondary">No case details yet. Add the injury and case details to start.</span><button type="button" className="btn btn-secondary" data-size="sm" onClick={() => onDialog({ kind: "case", pid: r.p.id })}>Add case details</button></div>
                  ) : !r.trs.length ? (
                    <div className="cl-empty"><span className="cell-secondary">No treatment yet. The first provider is assigned here; later treatments come from referrals.</span><button type="button" className="btn btn-secondary" data-size="sm" onClick={() => onDialog({ kind: "treatment", pid: r.p.id, caseId: r.c!.id })}>Assign provider</button></div>
                  ) : (
                    <ul className="tl-list">
                      {r.trs.map((x) => (
                        <li className="tl-item" role="button" tabIndex={0} key={x.t.id} onClick={() => onTreatment(x.p.id, x.t.id)} onKeyDown={(e) => e.key === "Enter" && onTreatment(x.p.id, x.t.id)}>
                          <span className="cx-tic"><Icon name="stethoscope" /></span>
                          <span className="tl-main"><b className="tl-tn">{x.t.name}</b><span className="tl-prov">{x.t.provider || "No provider yet"}</span></span>
                          <span className="tl-cmp">
                            <span className="tl-cmp1">
                              {x.last5.length > 0 && <Dots s={x.last5} label={`Last ${x.last5.length} appointments: ${x.last5.map((d) => (d === "a" ? "attended" : "missed")).join(", ")}`} />}
                              {x.comp && <span className="badge" data-tone={x.comp.tone}>{x.comp.label}</span>}
                            </span>
                            <span>{x.attendedOfLast}</span>
                          </span>
                          <span className="tl-ap">
                            {x.next ? (
                              <><span className="tl-apic"><Icon name="calendar" /></span><span className="tl-ap2"><b>{x.next}</b><span>Next appointment</span></span></>
                            ) : x.t.status === "completed" ? (
                              <><span className="tl-apic"><Icon name="calendar" /></span><span className="tl-ap2"><b className="tl-mut">None</b><span>Treatment completed</span></span></>
                            ) : (
                              <><span className="tl-apic is-warn"><Icon name="calendar-x" /></span><span className="tl-ap2"><b className="cx-warn">Not booked</b><span>Next appointment</span></span></>
                            )}
                          </span>
                          <span className="tl-hs"><span className="badge" data-tone={STATUS[x.t.status][1]}>{STATUS[x.t.status][0]}</span></span>
                          <span className="tl-noti">
                            {x.alerts.length ? <span className="badge tl-cnt" data-tone={countTone(x.alerts)} aria-label={`${x.alerts.length} open notifications`}>{x.alerts.length}</span> : <span className="tl-cnt0"></span>}
                          </span>
                          <span className="cx-go"><Icon name="chevron-right" /></span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} total={filtered.length} setPage={setPage} />
    </div>
  );
}

/* ---------- Treatments tab (FL-P00b) ---------- */

function TreatmentsPane({ rows, onTreatment }: { rows: TRow[]; onTreatment: (pid: string, tid: string) => void }) {
  const [prov, setProv] = useState("");
  const [tr, setTr] = useState("");
  const [comp, setComp] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"table" | "tracker">("table");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [prov, tr, comp, status, q]);

  const rank = (r: TRow) => (r.alerts.some((a) => a.sev === "red") ? 0 : r.alerts.length ? 1 : r.t.status === "completed" ? 3 : 2);
  const sorted = [...rows].sort((a, b) => rank(a) - rank(b) || b.alerts.length - a.alerts.length || a.id.localeCompare(b.id));
  const ql = q.trim().toLowerCase();
  const filtered = sorted.filter((r) =>
    (!prov || r.t.provider === prov) &&
    (!tr || r.t.name === tr) &&
    (!status || STATUS[r.t.status][0] === status) &&
    (!comp || r.comp?.label === comp) &&
    (!ql || `${r.id} ${r.t.name} ${r.p.name} ${r.t.provider} ${r.c.code}`.toLowerCase().includes(ql)),
  );
  const shown = filtered.slice((page - 1) * PAGE, page * PAGE);
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();
  const go = (r: TRow) => onTreatment(r.p.id, r.t.id);
  const rowProps = (r: TRow) => ({ "data-interactive": "", tabIndex: 0, className: "cx-tr-row", onClick: () => go(r), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") go(r); } });

  return (
    <div data-pane="treatments">
      <div className="cx-tb">
        <Sel label="Provider" value={prov} onChange={setProv} options={uniq(rows.map((r) => r.t.provider))} />
        <Sel label="Treatment" value={tr} onChange={setTr} options={uniq(rows.map((r) => r.t.name))} />
        <Sel label="Compliance" value={comp} onChange={setComp} options={["On track", "At risk", "Off track"]} />
        <Sel label="Status" value={status} onChange={setStatus} options={["In treatment", "Assigned", "Not started", "Completed"]} />
        <div className="segmented" data-size="sm" data-icons="" role="radiogroup" aria-label="Treatments view" style={{ marginLeft: "auto" }}>
          <button type="button" className="segment" role="radio" aria-checked={view === "table"} aria-label="Table view" title="Table view" onClick={() => setView("table")}><Icon name="list" /></button>
          <button type="button" className="segment" role="radio" aria-checked={view === "tracker"} aria-label="Tracker view" title="Tracker view" onClick={() => setView("tracker")}><Icon name="activity" /></button>
        </div>
        <span style={{ width: "var(--space-8)" }}></span>
        <Search placeholder="Search by treatment, treatment ID, patient or provider" value={q} onChange={setQ} />
      </div>
      {!filtered.length ? <NoMatch what="treatments" /> : view === "table" ? (
        <div data-tvp="table">
          <div className="table-card">
            <div className="table-scroll" tabIndex={0} role="region" aria-label="All treatments">
              <table className="table cx-main">
                <thead>
                  <tr>
                    <th scope="col" className="pd-l">Treatment ID</th><th scope="col">Treatment</th><th scope="col">Provider</th><th scope="col">Patient</th>
                    <th scope="col">Last 5 visits</th><th scope="col">Next visit</th><th scope="col">Status</th><th scope="col" className="pd-r"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.t.id} {...rowProps(r)}>
                      <td className="pd-l"><span className="tag">{r.id}</span></td>
                      <td className="tt-c"><span className="at-cell2"><span className="tt-n">{r.t.name}</span><span className="cell-secondary">{r.c.code} · {r.c.name}</span></span></td>
                      <td>
                        {r.t.provider ? (
                          <div className="cell-primary"><span className="avatar" data-size="sm">{initialsOf(r.t.provider)}</span><span className="at-cell2"><span>{r.t.provider}</span><span className="cell-secondary">{ROLE[r.t.name] ?? r.t.name}</span></span></div>
                        ) : <span className="cell-secondary">No provider yet</span>}
                      </td>
                      <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{r.p.initials}</span><span>{r.p.name}</span></div></td>
                      <td><div className="tt-v">{r.last5.length > 0 && <Dots s={r.last5} label="Last 5 visits" />}<span className="cell-secondary">Last visit {r.lastVisit ?? "—"}</span></div></td>
                      <td>{r.next ? <span className="cell-secondary">{r.next}</span> : <span className="cx-sig" data-tone="warning"><i></i>Not booked</span>}</td>
                      <td><span className="badge" data-tone={STATUS[r.t.status][1]}>{STATUS[r.t.status][0]}</span></td>
                      <td className="pd-r cx-go">
                        <span className="tt-go">
                          {r.alerts.length > 0 && <span className="badge tt-cnt" data-tone={countTone(r.alerts)} aria-label={`${r.alerts.length} open notifications`}>{r.alerts.length}</span>}
                          <Icon name="chevron-right" />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div data-tvp="tracker">
          <div className="table-card">
            <div className="table-scroll tk-scroll" tabIndex={0} role="region" aria-label="Treatment tracker">
              <table className="table tk-t">
                <thead>
                  <tr>
                    <th scope="col" className="tk-stick">Treatment and patient</th>
                    <th scope="col">Appointments <span className="cell-secondary">· latest first</span></th>
                    <th scope="col">Compliance</th><th scope="col">Gap check</th><th scope="col"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.t.id} {...rowProps(r)}>
                      <td className="tk-stick">
                        <div className="tk-who"><b>{r.t.name}</b><span className="cell-primary"><span className="avatar" data-size="xs" data-tone="brand">{r.p.initials}</span><span>{r.p.name}</span></span></div>
                      </td>
                      <td className="tk-apc">
                        <div className="tk-strip">
                          {r.strip.length ? r.strip.map((v, i) => {
                            const word = v.s === "a" ? "Attended" : v.s === "m" ? "Missed" : "Scheduled";
                            return (
                              <span key={i} className="tk-sq cw-sq" data-s={v.s} tabIndex={0} aria-label={`${word}, ${fmtLongDate(v.d)}`}>
                                <span className="cw-sq-tip" role="tooltip"><i data-s={v.s}></i><b>{word}</b><span>{fmtLongDate(v.d)}</span></span>
                              </span>
                            );
                          }) : <span className="cell-secondary">No appointments yet</span>}
                        </div>
                      </td>
                      <td>
                        {r.comp ? <span className="badge" data-tone={r.comp.tone}>{r.comp.label}</span>
                          : <span className="badge" data-tone={r.t.status === "completed" ? "brand" : "info"}>{r.t.status === "completed" ? "Completed" : r.next ? "Scheduled" : "Assigned"}</span>}
                      </td>
                      <td>{r.sig.tone === "danger" || r.sig.tone === "warning" ? <span className="cx-sig" data-tone={r.sig.tone}><i></i>{r.sig.text}</span> : <span className="cell-secondary">{r.t.status === "in-treatment" ? "On track" : r.t.status === "completed" ? "Completed" : "Not started"}</span>}</td>
                      <td className="cx-go"><Icon name="chevron-right" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="tk-leg">
            <span><i className="tk-sq" data-s="a"></i>Attended</span>
            <span><i className="tk-sq" data-s="m"></i>Missed</span>
            <span><i className="tk-sq" data-s="s"></i>Scheduled</span>
            <span className="cell-secondary">Hover a square for its date. Scroll the row for older visits.</span>
          </div>
        </div>
      )}
      <Pager page={page} total={filtered.length} setPage={setPage} />
    </div>
  );
}
