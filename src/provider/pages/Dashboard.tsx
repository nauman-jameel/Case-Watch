/* Provider dashboard, ported from the design board "DB-01 Dashboard copy" (DB-01-Dashboard-b2t9).
   Every number is worked out from the provider store, so actions taken elsewhere show up here. */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProviderShell } from "../Shell";
import { DesignStyles, Icon, useToast } from "../ui";
import { useProvider } from "../store";
import { useProviderAuth } from "../auth";
import { ATTORNEYS, TODAY, addDays, parse, daysBetween, fmtLong, fmtShort, pcOf, sortAppts, timeKey, type Appointment, type Request } from "../data";
import { APPT_DIALOG_BOARDS, CheckInDialog, CreateAppointmentDialog, UpdateStatusDialog } from "../dialogs/appointments";
import { RespondDialog, UploadDialog } from "../dialogs/records";
import { PlaceOrderDialog, ReferralDialog, RequestDetail, ScheduleProcedureDialog } from "../dialogs/requests";

type Dlg =
  | { k: "upload" }
  | { k: "create" }
  | { k: "status"; id: string }
  | { k: "checkin"; id: string }
  | { k: "respond"; patientId: string }
  | { k: "order"; id: string }
  | { k: "referral"; id: string }
  | { k: "schedule"; id: string }
  | { k: "detail"; id: string };

const ST: Record<string, string> = { Scheduled: "scheduled", Completed: "completed", "No-show": "noshow", "Pending approval": "pending", Cancelled: "cancelled" };
const KIND_ICON = { Order: "clipboard-list", Referral: "user-plus", Procedure: "activity" } as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Bar chart: completed (solid) with no-show stacked on top, same geometry as the board. */
function VisitsChart({ weeks }: { weeks: { label: string; c: number; n: number }[] }) {
  const max = Math.max(4, ...weeks.map((w) => w.c + w.n));
  const step = max <= 4 ? 1 : max <= 12 ? 4 : max <= 30 ? 10 : 20;
  const top = Math.ceil(max / step) * step;
  const y = (v: number) => 164 - (v / top) * 154;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const gap = 492 / weeks.length;
  return (
    <svg className="dv-svg" viewBox="0 0 520 190" role="img" aria-label="Visits per week, last 6 weeks: completed and no-show">
      {ticks.map((t) => (
        <g key={t}>
          <line x1="28" x2="520" y1={y(t)} y2={y(t)} className="dv-grid"></line>
          <text x="20" y={y(t) + 4} className="dv-ax" textAnchor="end">{t}</text>
        </g>
      ))}
      {weeks.map((w, i) => {
        const x = 28 + gap * i + (gap - 40) / 2;
        const cTop = y(w.c);
        const nH = (w.n / top) * 154;
        return (
          <g className="dv-bar" key={w.label}>
            <title>{`Week of ${w.label}: ${w.c} completed, ${w.n} no-show`}</title>
            {w.c > 0 && <rect x={x} y={cTop} width="40" height={164 - cTop} rx="0" className="dv-c"></rect>}
            {w.n > 0 && <path d={`M${x},${cTop - 2} v${-Math.max(nH - 4, 1)} q0,-4 4,-4 h32 q4,0 4,4 v${Math.max(nH - 4, 1)} z`} className="dv-n"></path>}
            <text x={x + 20} y="184" className="dv-ax" textAnchor="middle">{w.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Dashboard() {
  const s = useProvider();
  const { profile } = useProviderAuth();
  const navigate = useNavigate();
  const [toast, setToast] = useToast();
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const close = () => setDlg(null);
  const done = (t: string) => { setDlg(null); setToast(t); };

  const name = (id: string) => s.patient(id)?.name ?? "";
  const attyOf = (pid: string) => { const p = s.patient(pid); return p ? ATTORNEYS[p.attorney] : undefined; };

  const today = useMemo(() => s.appointments.filter((a) => a.date === TODAY && a.status !== "Cancelled").sort(sortAppts), [s.appointments]);
  const completedToday = today.filter((a) => a.status === "Completed").length;
  const checkedIn = today.filter((a) => a.checkIn && a.status === "Scheduled").length;

  const waiting = s.requests.filter((r) => r.status === "pending");

  /** Needs your action: derived from the data, in the board's order. */
  const actions = useMemo(() => {
    const out: { key: string; icon: string; t: string; title: string; sub: string; btn: string; at: string; go: () => void }[] = [];
    for (const r of s.requests) {
      const p = name(r.patientId);
      if (r.kind === "Referral" && r.status === "needs-scheduling")
        out.push({ key: r.id, icon: "user-plus", t: "brand", title: "Schedule the first appointment", sub: `New referral · ${p} · from ${attyOf(r.patientId)?.name ?? r.provider}`, btn: "Schedule", at: r.placed, go: () => setDlg({ k: "detail", id: r.id }) });
    }
    for (const r of s.requests) {
      if (r.kind === "Procedure" && r.status === "needs-scheduling")
        out.push({ key: r.id, icon: "activity", t: "brand", title: "Schedule an approved procedure", sub: `${r.title} · ${name(r.patientId)} · ${attyOf(r.patientId)?.name}`, btn: "Schedule", at: r.approvedOn ?? r.placed, go: () => setDlg({ k: "schedule", id: r.id }) });
    }
    const byPatient = new Map<string, string[]>();
    for (const q of s.recordRequests) if (q.status === "open") byPatient.set(q.patientId, [...(byPatient.get(q.patientId) ?? []), q.title]);
    for (const [pid, titles] of byPatient) {
      const at = s.recordRequests.filter((q) => q.patientId === pid && q.status === "open").map((q) => q.requested).sort()[0];
      out.push({ key: `rr-${pid}`, icon: "file-text", t: "brand", title: "Send requested records", sub: `${titles.slice(0, 2).join(", ")}${titles.length > 2 ? ` +${titles.length - 2}` : ""} · ${name(pid)}`, btn: "Respond", at, go: () => setDlg({ k: "respond", patientId: pid }) });
    }
    for (const r of s.requests) {
      if (r.status !== "rejected") continue;
      const why = r.reason ? ` · ${r.reason.split(".")[0].toLowerCase()}` : "";
      out.push({
        key: r.id, icon: "circle-x", t: "red", title: `${r.kind} rejected`, sub: `${r.title} · ${name(r.patientId)}${why}`, btn: "Revise", at: r.placed,
        go: () => setDlg(r.kind === "Order" ? { k: "order", id: r.id } : r.kind === "Referral" ? { k: "referral", id: r.id } : { k: "detail", id: r.id }),
      });
    }
    for (const r of s.requests) {
      if (r.kind === "Procedure" && r.status === "date-passed")
        out.push({ key: r.id, icon: "calendar", t: "amber", title: "Proposed date passed", sub: `${r.title} · ${name(r.patientId)}`, btn: "Propose date", at: r.date ?? r.placed, go: () => setDlg({ k: "schedule", id: r.id }) });
    }
    return out;
  }, [s.requests, s.recordRequests, s.patients]);
  const oldest = actions.length ? Math.max(...actions.map((a) => daysBetween(a.at, TODAY))) : 0;

  const requestedDocs = s.recordRequests.filter((q) => q.status === "open");
  const reqFirms = [...new Set(requestedDocs.map((q) => q.byRole.split(" · ")[1]))];

  // Visits, last 6 weeks (weeks start on Monday).
  const weeks = useMemo(() => {
    const monday = addDays(TODAY, -((parse(TODAY).getDay() + 6) % 7));
    return Array.from({ length: 6 }, (_, i) => {
      const start = addDays(monday, -7 * (5 - i));
      const end = addDays(start, 6);
      const inWeek = s.appointments.filter((a) => a.date >= start && a.date <= end && a.date <= TODAY);
      return { label: fmtShort(start), c: inWeek.filter((a) => a.status === "Completed").length, n: inWeek.filter((a) => a.status === "No-show").length };
    });
  }, [s.appointments]);

  // Attendance, last 30 days vs the 30 days before.
  const att = useMemo(() => {
    const rate = (from: string, to: string) => {
      const list = s.appointments.filter((a) => a.date > from && a.date <= to && (a.status === "Completed" || a.status === "No-show"));
      const c = list.filter((a) => a.status === "Completed").length;
      return { c, n: list.length - c, total: list.length, pct: list.length ? Math.round((c / list.length) * 100) : 0 };
    };
    const now = rate(addDays(TODAY, -30), TODAY);
    const before = rate(addDays(TODAY, -60), addDays(TODAY, -30));
    const off = s.patients.filter((p) => s.tracker(p.id).compliance === "Off track").length;
    return { ...now, before: before.pct, delta: now.pct - before.pct, off };
  }, [s.appointments, s.patients]);

  const byAttorney = useMemo(() => {
    const rows = Object.entries(ATTORNEYS).map(([k, a]) => ({ name: a.name, n: s.patients.filter((p) => p.attorney === k).length })).sort((a, b) => b.n - a.n);
    const max = Math.max(1, ...rows.map((r) => r.n));
    return { rows, max };
  }, [s.patients]);
  const newThisMonth = s.patients.filter((p) => p.assignedOn >= "2026-11-01").length;
  const waitingFirst = s.patients.filter((p) => !s.appointments.some((a) => a.patientId === p.id && a.status === "Completed")).length;

  const chk = (a: Appointment) =>
    a.checkIn ? <span className="db-chk"><Icon name="circle-check" />{a.checkIn.source} · {a.checkIn.time}</span>
      : a.status === "No-show" || a.status === "Completed" ? <span className="db-chk"><Icon name="minus" />Not checked in</span>
      : <span className="db-chk"><Icon name="clock" />Waiting for QR scan</span>;

  const ageOf = (r: Request) => { const d = daysBetween(r.placed, TODAY); return d <= 0 ? "Today" : `${d} day${d > 1 ? "s" : ""}`; };
  const listPath = (r: Request) => `/provider/${r.kind === "Order" ? "orders" : r.kind === "Referral" ? "referrals" : "procedures"}?open=${r.id}`;
  const first = profile.name.replace(/^Dr\.\s*/, "").split(" ").pop();

  return (
    <>
      <DesignStyles board="DB-01-Dashboard-b2t9" extra={[...APPT_DIALOG_BOARDS, "DC-01-Documents-requested", "DC-03-Upload-records"]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div>
              <h1 className="page-title">{greeting()}, Dr. {first}</h1>
              <p className="db-date">{fmtLong(TODAY).replace(/, \d{4}$/, "")}</p>
            </div>
            <div className="page-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setDlg({ k: "upload" })}><Icon name="upload" />Upload records</button>
              <button type="button" className="btn btn-primary" onClick={() => setDlg({ k: "create" })}><Icon name="calendar-plus" />Create appointment</button>
            </div>
          </div>

          <div className="db-stats">
            <div className="db-stat">
              <span className="db-ti" data-t=""><Icon name="calendar" /></span>
              <div><span className="db-l">Today's appointments</span><b>{today.length}</b><span className="db-s">{completedToday} completed · {checkedIn} checked in</span></div>
            </div>
            <div className="db-stat">
              <span className="db-ti" data-t="amber"><Icon name="circle-alert" /></span>
              <div><span className="db-l">Needs your action</span><b>{actions.length}</b><span className="db-s">{actions.length ? `Oldest waiting ${oldest} day${oldest === 1 ? "" : "s"}` : "Nothing waiting"}</span></div>
            </div>
            <div className="db-stat">
              <span className="db-ti" data-t=""><Icon name="clock" /></span>
              <div><span className="db-l">Waiting on attorney</span><b>{waiting.length}</b><span className="db-s">Approvals pending</span></div>
            </div>
            <div className="db-stat">
              <span className="db-ti" data-t=""><Icon name="file-text" /></span>
              <div><span className="db-l">Requested documents</span><b>{requestedDocs.length}</b><span className="db-s">{reqFirms.length === 1 ? `From ${reqFirms[0]}` : reqFirms.length ? `From ${reqFirms.length} law firms` : "None open"}</span></div>
            </div>
          </div>

          <div className="dv-row">
            <section className="table-card db-card dv-card">
              <div className="db-ch">
                <h2>Visits, last 6 weeks</h2>
                <div className="dv-leg"><span><i className="dv-sw dv-c"></i>Completed</span><span><i className="dv-sw dv-n"></i>No-show</span></div>
              </div>
              <div className="dv-body"><VisitsChart weeks={weeks} /></div>
              <table className="sr-only">
                <caption>Visits per week</caption>
                <tbody>
                  <tr><th>Week</th><th>Completed</th><th>No-show</th></tr>
                  {weeks.map((w) => <tr key={w.label}><td>{w.label}</td><td>{w.c}</td><td>{w.n}</td></tr>)}
                </tbody>
              </table>
            </section>
            <section className="table-card db-card dv-card">
              <div className="db-ch"><h2>Attendance, last 30 days</h2></div>
              <div className="dv-body dv-att">
                <div className="dv-big">
                  <b>{att.pct}%</b>
                  <span className="badge" data-tone={att.delta >= 0 ? "success" : "danger"}><Icon name={att.delta >= 0 ? "trending-up" : "trending-down"} />{att.delta >= 0 ? "+" : ""}{att.delta} pts</span>
                </div>
                <p className="dv-sub">{att.c} of {att.total} visits completed. {att.delta >= 0 ? "Up" : "Down"} from {att.before}% the month before.</p>
                <div className="bar-track dv-meter" role="meter" aria-valuenow={att.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Attendance rate"><span className="bar-fill" style={{ width: `${att.pct}%` }}></span></div>
                <ul className="dv-kv">
                  <li><span>Completed</span><b>{att.c}</b></li>
                  <li><span>No-show</span><b>{att.n}</b></li>
                  <li><span>Patients off track</span><b>{att.off}</b></li>
                </ul>
              </div>
            </section>
            <section className="table-card db-card dv-card">
              <div className="db-ch"><h2>Patients by referring attorney</h2><span className="badge">{s.patients.length}</span></div>
              <div className="dv-body">
                <div className="bar-list">
                  {byAttorney.rows.map((r) => (
                    <div className="bar-row" key={r.name}>
                      <span>{r.name}</span>
                      <span className="bar-track"><span className="bar-fill" style={{ width: `${Math.round((r.n / byAttorney.max) * 100)}%` }}></span></span>
                      <b>{r.n}</b>
                    </div>
                  ))}
                </div>
                <p className="dv-sub" style={{ marginTop: "var(--space-16)" }}>{newThisMonth} new patient{newThisMonth === 1 ? "" : "s"} this month, {waitingFirst} waiting for a first appointment.</p>
              </div>
            </section>
          </div>

          <div className="db-grid">
            <div className="db-col">
              <section className="table-card db-card">
                <div className="db-ch">
                  <h2>Today</h2>
                  <a className="link" href="/provider/appointments" onClick={(e) => { e.preventDefault(); navigate("/provider/appointments"); }}>View all appointments</a>
                </div>
                <div className="table-scroll" tabIndex={0} role="region" aria-label="Today's appointments">
                  <table className="table">
                    <caption className="sr-only">Today's appointments</caption>
                    <thead>
                      <tr>
                        <th scope="col">Time</th><th scope="col">Patient</th><th scope="col">Check-in</th><th scope="col">Status</th>
                        <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {!today.length && <tr><td colSpan={5} className="cell-secondary">No appointments today.</td></tr>}
                      {[...today].sort((a, b) => timeKey(a.time) - timeKey(b.time)).map((a) => {
                        const p = s.patient(a.patientId)!;
                        const open = () => navigate(`/provider/patients/${p.id}?tab=appointments`);
                        return (
                          <tr key={a.id} data-interactive="" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === "Enter" && open()}>
                            <td className="cell-secondary db-time">{a.time}</td>
                            <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(p.name)}>{p.initials}</span><span className="db-pt"><b>{p.name}</b><span>{a.type}</span></span></div></td>
                            <td>{chk(a)}</td>
                            <td><span className="hx-st" data-s={ST[a.status]}>{a.status}</span></td>
                            <td className="db-actcell" onClick={(e) => e.stopPropagation()}>
                              {a.status === "Scheduled" && a.checkIn && <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setDlg({ k: "status", id: a.id })}>Update status</button>}
                              {a.status === "Scheduled" && !a.checkIn && <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setDlg({ k: "checkin", id: a.id })}>Check in</button>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="table-card db-card">
                <div className="db-ch"><h2>Waiting on attorney</h2><span className="badge">{waiting.length}</span></div>
                <ul className="db-list">
                  {!waiting.length && <li className="db-row"><div className="db-tx"><span>Nothing is waiting on an attorney.</span></div></li>}
                  {waiting.map((r) => (
                    <li className="db-row" key={r.id} style={{ cursor: "pointer" }} onClick={() => navigate(listPath(r))}>
                      <span className="db-ti"><Icon name={KIND_ICON[r.kind]} /></span>
                      <div className="db-tx"><b>{r.title}</b><span>{r.kind} · {name(r.patientId)} · {attyOf(r.patientId)?.name}</span></div>
                      <span className="hx-st" data-s="pending">{ageOf(r)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <section className="table-card db-card">
              <div className="db-ch"><h2>Needs your action</h2><span className="badge" data-tone="warning">{actions.length}</span></div>
              <ul className="db-list">
                {!actions.length && <li className="db-row"><div className="db-tx"><b>All caught up</b><span>Nothing needs your action.</span></div></li>}
                {actions.map((a) => (
                  <li className="db-row" key={a.key}>
                    <span className="db-ti" data-t={a.t}><Icon name={a.icon} /></span>
                    <div className="db-tx"><b>{a.title}</b><span>{a.sub}</span></div>
                    <button type="button" className="btn btn-secondary" data-size="sm" onClick={a.go}>{a.btn}</button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </main>
      </ProviderShell>

      {dlg?.k === "upload" && <UploadDialog onClose={close} onDone={done} />}
      {dlg?.k === "create" && <CreateAppointmentDialog onClose={close} onDone={done} />}
      {dlg?.k === "status" && <UpdateStatusDialog appointmentId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "checkin" && <CheckInDialog appointmentId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "respond" && <RespondDialog patientId={dlg.patientId} onClose={close} onDone={done} />}
      {dlg?.k === "order" && <PlaceOrderDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "referral" && <ReferralDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "schedule" && <ScheduleProcedureDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "detail" && <RequestDetail requestId={dlg.id} onClose={close} onToast={setToast} />}
    </>
  );
}
