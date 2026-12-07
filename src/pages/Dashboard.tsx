/* Dashboard, ported from the design board "AT-01 Dashboard v3 copy" (AT-01-Dashboard-v3-7jxm), filled with live data. */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Toast } from "../components/auth";
import { CreateCaseDialog, CreateTreatmentDialog } from "../components/patients";
import { DesignStyles, Icon, dialogBoards } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import { TODAY, addDays, complianceOf, historyOf, parseApptDate, treatmentsOf, type Patient } from "../lib/patients-data";

const WEEK_AGO = addDays(TODAY, -7);
const dayDiff = (a: Date, b: Date) => Math.round((+b - +a) / 864e5);
const shortDate = (s: string) => parseApptDate(`Mon, ${s}, 2026`);
const ago = (d: Date) => {
  const n = dayDiff(d, TODAY);
  return n <= 0 ? ["Today", "received"] : [`${n} day${n > 1 ? "s" : ""}`, "ago"];
};

/** Week-over-week trend; every dashboard count is "lower is better". */
function Trend({ now, prev }: { now: number; prev: number }) {
  if (now === prev) return <div className="db-k-f"><span className="db-tr" data-g="n">No change</span><span>from last week ({prev})</span></div>;
  const pct = prev === 0 ? 100 : Math.round((Math.abs(now - prev) / prev) * 100);
  const down = now < prev;
  return (
    <div className="db-k-f">
      <span className="db-tr" data-g={down ? "1" : "0"}><span className="db-tr-i"><Icon name={down ? "chevron-down" : "chevron-up"} /></span>{pct}%</span>
      <span>from last week ({prev})</span>
    </div>
  );
}

type Dialog = { kind: "case"; pid: string } | { kind: "treatment"; pid: string; caseId: string } | null;

export default function Dashboard() {
  const navigate = useNavigate();
  const { patients, get, decideRequest } = usePatients();
  const [tab, setTab] = useState<"gap" | "you" | "docs" | "prov">("gap");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);

  const d = useMemo(() => {
    const all = patients.flatMap((p) => treatmentsOf(p).map(({ c, t }) => ({ p, c, t, h: historyOf(t) })));
    const active = patients.filter((p) => p.status === "Active");

    /* treatment gaps: in treatment, no attended visit in 14+ days, or last visit missed with nothing booked */
    const gapAt = (x: (typeof all)[number], at: Date) => {
      if (x.t.status !== "in-treatment") return false;
      const past = x.h.past.filter((v) => v.d < at);
      if (!past.length) return false;
      const lastA = [...past].reverse().find((v) => v.s === "a");
      const booked = [...x.h.booked, ...x.h.past].some((v) => v.d >= at);
      const last = past[past.length - 1];
      return (lastA ? dayDiff(lastA.d, at) > 14 : true) || (last.s === "m" && !booked);
    };
    const gaps = all.filter((x) => gapAt(x, TODAY)).map((x) => {
      const lastA = [...x.h.past].reverse().find((v) => v.s === "a");
      const last = x.h.past[x.h.past.length - 1];
      const last5 = x.h.past.slice(-5).map((v) => v.s as string);
      if (!x.h.booked.length && last5.length) last5[last5.length - 1] === "a" ? last5.push("n") : null;
      return { ...x, days: lastA ? dayDiff(lastA.d, TODAY) : null, notRebooked: last.s === "m" && !x.h.booked.length, dots: last5.slice(-5) };
    });
    const gapsPrev = all.filter((x) => gapAt(x, WEEK_AGO)).length;

    const reqs = all.flatMap((x) => x.t.data.requests.map((r) => ({ ...x, r })));
    const waiting = reqs.filter((x) => x.r.act === "decide");
    const waitingPrev = waiting.filter((x) => shortDate(x.r.on) <= WEEK_AGO).length;
    const invites = reqs.filter((x) => x.r.act === "invite");

    const stalled = all.filter((x) => (x.t.status === "assigned" || x.t.status === "not-started") && !x.h.booked.length);
    const stalledPrev = stalled.filter((x) => shortDate(x.t.since) <= WEEK_AGO).length;

    const docs = all.flatMap((x) => x.t.data.records.filter((r) => r.tag === "Untagged").map((r) => ({ ...x, r })));
    const docDate = (s: string) => (s === "Today" ? TODAY : shortDate(s));
    docs.sort((a, b) => +docDate(b.r.uploaded) - +docDate(a.r.uploaded));
    const docsPrev = docs.filter((x) => docDate(x.r.uploaded) <= WEEK_AGO).length;

    const comp = { g: 0, y: 0, r: 0 };
    for (const p of active) {
      const primary = treatmentsOf(p).find(({ t }) => t.status === "in-treatment");
      if (!primary || !historyOf(primary.t).past.length) continue;
      const tone = complianceOf(primary.t).tone;
      comp[tone === "danger" ? "r" : tone === "warning" ? "y" : "g"]++;
    }
    const tracked = comp.g + comp.y + comp.r;

    const byStatus = [
      { k: "In treatment", n: all.filter((x) => x.t.status === "in-treatment").length, c: "var(--fg-accent)" },
      { k: "Not started", n: all.filter((x) => x.t.status === "not-started").length, c: "#6D8BFF" },
      { k: "Awaiting booking", n: all.filter((x) => x.t.status === "assigned").length, c: "var(--status-amber)" },
      { k: "Completed", n: all.filter((x) => x.t.status === "completed").length, c: "var(--status-green)" },
    ];

    const noCase = patients.filter((p) => !p.cases.length);
    const noTreatment = patients
      .map((p) => ({ p, c: p.cases.find((c) => !c.treatments.some((t) => t.provider)) }))
      .filter((x): x is { p: Patient; c: NonNullable<typeof x.c> } => !!x.c);

    return { gaps, gapsPrev, waiting, waitingPrev, invites, stalled, stalledPrev, docs, docsPrev, comp, tracked, active, byStatus, total: all.length, noCase, noTreatment };
  }, [patients]);

  const C = 2 * Math.PI * 54;
  let offset = 0;
  const assignedNotBooked = d.byStatus[2].n;
  const pct = d.tracked ? Math.round((d.comp.g / d.tracked) * 100) : 0;
  const openPatient = (p: Patient, q = "") => navigate(`/patients/${p.id}${q}`);
  const typeTone = (t: string) => (t === "Procedure" ? "warning" : "warning");
  const guessType = (title: string) => (/bill|invoice/i.test(title) ? "Bill" : /referral/i.test(title) ? "Referral" : /order|mri|x-ray|ct /i.test(title) ? "Order" : /report|image|dcm/i.test(title) ? "Imaging" : "Record");

  const overlay = (
    <>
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
      <DesignStyles board="AT-01-Dashboard-v3-7jxm" extra={dialogBoards(dialog?.kind)} />
      <AppShell overlay={overlay}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title" style={{ font: "var(--text-display)" }}>Dashboard</h1></div>
            <div className="page-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setToast("CSV import is coming in the next build")}><Icon name="upload" />Import CSV</button>
              <button type="button" className="btn btn-primary" onClick={() => navigate("/patients?add=1")}><Icon name="plus" />Add patient</button>
            </div>
          </div>

          {/* KPIs */}
          <div className="db-kpis">
            {[
              { t: "r", ic: "triangle-alert", l: "In a treatment gap", n: d.gaps.length, prev: d.gapsPrev },
              { t: "y", ic: "clipboard-list", l: "Waiting on you", n: d.waiting.length, prev: d.waitingPrev },
              { t: "p", ic: "clock", l: "Stalled starts", n: d.stalled.length, prev: d.stalledPrev },
              { t: "b", ic: "file-text", l: "Documents to review", n: d.docs.length, prev: d.docsPrev },
            ].map((k) => (
              <div className="db-kpi2" key={k.l}>
                <span className="db-k-ic" data-t={k.t}><Icon name={k.ic} /></span>
                <div className="db-k-body">
                  <span className="db-k-l">{k.l}</span>
                  <strong>{k.n}</strong>
                  <Trend now={k.n} prev={k.prev} />
                </div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="db-charts">
            <section className="card db-card db-chart">
              <div className="card-header"><div><h3 className="card-title">Patient compliance</h3><p className="card-desc">{d.active.length} active patients</p></div></div>
              <div className="card-body">
                <div className="db-big"><strong>{d.tracked ? `${pct}%` : "–"}</strong><span>on track</span></div>
                <div className="db-seg" role="img" aria-label={`Compliance: ${d.comp.g} on track, ${d.comp.y} at risk, ${d.comp.r} off track`}>
                  {d.tracked ? (
                    <>
                      <i data-k="g" style={{ flex: d.comp.g }} title={`On track: ${d.comp.g}`}></i>
                      <i data-k="y" style={{ flex: d.comp.y }} title={`At risk: ${d.comp.y}`}></i>
                      <i data-k="r" style={{ flex: d.comp.r }} title={`Off track: ${d.comp.r}`}></i>
                    </>
                  ) : <i style={{ flex: 1, background: "var(--bg-muted)" }}></i>}
                </div>
                <div className="db-boxes">
                  {([["g", "On track", d.comp.g, "Following the plan"], ["y", "At risk", d.comp.y, "Some missed visits"], ["r", "Off track", d.comp.r, "In a treatment gap"]] as const).map(([k, l, n, s]) => (
                    <a key={k} className="db-box db-click" href="/cases?tab=treatments" data-k={k} aria-label={`View ${n} patients: ${l}`} onClick={(e) => { e.preventDefault(); navigate("/cases?tab=treatments"); }}>
                      <span className="db-box-l"><i data-k={k}></i>{l}<Icon name="chevron-right" className="icon db-box-go" /></span>
                      <strong>{n}</strong>
                      <span className="db-box-s">{s}</span>
                    </a>
                  ))}
                </div>
              </div>
            </section>
            <section className="card db-card db-chart">
              <div className="card-header"><div><h3 className="card-title">Treatments by status</h3><p className="card-desc">Every active and completed treatment across your patients</p></div></div>
              <div className="card-body">
                <div className="db-dn-wrap">
                  <svg className="db-donut" viewBox="0 0 140 140" role="img" aria-label={`Treatments by status: ${d.byStatus.map((s) => `${s.k} ${s.n}`).join(", ")}`}>
                    {d.total === 0 && <circle cx="70" cy="70" r="54" fill="none" stroke="var(--bg-muted)" strokeWidth="16"></circle>}
                    {d.total > 0 && d.byStatus.filter((s) => s.n).map((s) => {
                      const len = (s.n / d.total) * C - 3;
                      const el = (
                        <circle key={s.k} cx="70" cy="70" r="54" fill="none" stroke={s.c} strokeWidth="16" strokeDasharray={`${Math.max(0, len).toFixed(2)} ${(C - Math.max(0, len)).toFixed(2)}`} strokeDashoffset={(-offset).toFixed(2)} transform="rotate(-90 70 70)">
                          <title>{s.k}: {s.n}</title>
                        </circle>
                      );
                      offset += (s.n / d.total) * C;
                      return el;
                    })}
                    <text x="70" y="68" textAnchor="middle" className="db-dn-v">{d.total}</text>
                    <text x="70" y="86" textAnchor="middle" className="db-dn-l">treatments</text>
                  </svg>
                  <ul className="db-leg db-leg2">
                    {d.byStatus.map((s) => <li key={s.k}><i style={{ background: s.c }}></i>{s.k}<b>{s.n}</b></li>)}
                  </ul>
                </div>
                <p className="card-desc" style={{ marginTop: "var(--space-12)" }}>
                  {assignedNotBooked
                    ? `${assignedNotBooked} treatment${assignedNotBooked > 1 ? "s are" : " is"} assigned but not booked yet. These are the ones most likely to turn into gaps.`
                    : "Every assigned treatment has a visit booked."}
                </p>
              </div>
            </section>
          </div>

          {/* Needs attention */}
          <section className="card db-card db-chart db-na">
            <div className="card-header"><h3 className="card-title">Needs attention</h3></div>
            <div className="card-body">
              {(["gap", "you", "docs", "prov"] as const).map((k) => (
                <input key={k} type="radio" name="na" id={`na-${k}`} className="sr-only" checked={tab === k} onChange={() => setTab(k)} />
              ))}
              <div className="db-chips chip-group" role="group" aria-label="Filter by type">
                <label className="chip" htmlFor="na-gap">Treatment gaps<span className="chip-count">{d.gaps.length}</span></label>
                <label className="chip" htmlFor="na-you">Waiting on you<span className="chip-count">{d.waiting.length}</span></label>
                <label className="chip" htmlFor="na-docs">Documents<span className="chip-count">{d.docs.length}</span></label>
                <label className="chip" htmlFor="na-prov">Providers &amp; facilities<span className="chip-count">{d.invites.length}</span></label>
              </div>
              <div className="db-pns">
                <div className="db-pn" data-k="gap">
                  <div className="db-pn-h">
                    <div><h4 className="db-pn-t">In a treatment gap <span className="badge">{d.gaps.length}</span></h4><p className="card-desc">Missed visits with no reschedule, or no visit in 14 days. Reach out to the patient.</p></div>
                    <a className="link" href="/cases?tab=treatments" onClick={(e) => { e.preventDefault(); navigate("/cases?tab=treatments"); }}>View tracker</a>
                  </div>
                  <div className="list">
                    {!d.gaps.length && <div className="list-row"><span className="list-row-sub">No patients in a gap right now.</span></div>}
                    {d.gaps.map((x) => (
                      <div className="list-row db-gap" key={x.t.id}>
                        <span className="db-c-who">
                          <span className="avatar" data-size="sm" data-tone="brand">{x.p.initials}</span>
                          <span className="list-row-main"><span className="list-row-title">{x.p.name}</span><span className="list-row-sub">{x.c.code} · {x.c.name}</span></span>
                        </span>
                        <span className="list-row-main"><span className="list-row-title db-t2">{x.t.name}</span><span className="list-row-sub">{x.t.provider}</span></span>
                        <span className="db-dots" role="img" aria-label={`Last ${x.dots.length} visits: ${x.dots.map((s) => (s === "a" ? "attended" : s === "m" ? "missed" : "nothing booked")).join(", ")}`}>
                          {x.dots.map((s, i) => <i key={i} data-s={s}></i>)}
                        </span>
                        <span className="list-row-main"><span className="list-row-title db-t2">{x.days != null ? `${x.days} days` : "No visit"}</span><span className="list-row-sub">since last visit</span></span>
                        <span><span className="badge" data-tone="danger">{x.notRebooked ? "Not rebooked" : "No recent visit"}</span></span>
                        <button type="button" className="btn btn-primary" data-size="sm" onClick={() => setToast(`Message sent to ${x.p.name}`)}>Contact patient</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="db-pn" data-k="you">
                  <div className="db-pn-h">
                    <div><h4 className="db-pn-t">Waiting on you <span className="badge">{d.waiting.length}</span></h4><p className="card-desc">Requests from providers. The patient isn’t told until you approve.</p></div>
                    <a className="link" href="/approvals" onClick={(e) => { e.preventDefault(); navigate("/approvals"); }}>View all {d.waiting.length}</a>
                  </div>
                  <div className="list">
                    {!d.waiting.length && <div className="list-row"><span className="list-row-sub">Nothing waiting on you.</span></div>}
                    {d.waiting.map((x) => {
                      const w = Math.max(1, dayDiff(shortDate(x.r.on), TODAY));
                      const go = () => openPatient(x.p, `?t=${x.t.id}&tab=approvals&req=${encodeURIComponent(x.r.id)}`);
                      return (
                        <div className="list-row db-click" tabIndex={0} role="link" key={x.t.id + x.r.id} onClick={go} onKeyDown={(e) => e.key === "Enter" && go()}>
                          <span className="avatar" data-size="sm" data-tone="brand">{x.p.initials}</span>
                          <div className="list-row-main"><span className="list-row-title">{x.r.title} · {x.p.name}</span><span className="list-row-sub">{x.r.by === "You" ? "Requested by you" : x.r.by}</span></div>
                          <span className="list-row-meta"><strong>{w} day{w > 1 ? "s" : ""}</strong><br />waiting</span>
                          <span className="badge db-type" data-tone={typeTone(x.r.type)}>{x.r.type}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="db-pn" data-k="docs">
                  <div className="db-pn-h">
                    <div><h4 className="db-pn-t">Documents to review <span className="badge">{d.docs.length}</span></h4><p className="card-desc">Uploaded or AI-detected. Turn them into an order, referral or procedure.</p></div>
                    <a className="link" href="/documents-to-review" onClick={(e) => { e.preventDefault(); navigate("/documents-to-review"); }}>View all {d.docs.length}</a>
                  </div>
                  <div className="list">
                    {!d.docs.length && <div className="list-row"><span className="list-row-sub">No documents waiting for review.</span></div>}
                    {d.docs.map((x) => {
                      const [a, b] = ago(x.r.uploaded === "Today" ? TODAY : shortDate(x.r.uploaded));
                      const go = () => openPatient(x.p, `?t=${x.t.id}&tab=records`);
                      return (
                        <div className="list-row db-click" tabIndex={0} role="link" key={x.t.id + x.r.id} onClick={go} onKeyDown={(e) => e.key === "Enter" && go()}>
                          <span className="avatar" data-size="sm" data-tone="brand">{x.p.initials}</span>
                          <div className="list-row-main"><span className="list-row-title">{x.r.title}</span><span className="list-row-sub">{x.p.name} · {x.r.by}</span></div>
                          <span className="list-row-meta"><strong>{a}</strong><br />{b}</span>
                          <span className="badge db-type" data-tone="info">{guessType(x.r.title)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="db-pn" data-k="prov">
                  <div className="db-pn-h">
                    <div><h4 className="db-pn-t">Waiting on a provider or facility <span className="badge">{d.invites.length}</span></h4><p className="card-desc">Not on Case Watch yet. The request starts once they finish setting up.</p></div>
                    <a className="link" href="/providers" onClick={(e) => { e.preventDefault(); navigate("/providers"); }}>View all</a>
                  </div>
                  <div className="list">
                    {!d.invites.length && <div className="list-row"><span className="list-row-sub">Every provider and facility is set up.</span></div>}
                    {d.invites.map((x) => {
                      const since = x.r.toSub.match(/(\w{3} \d+)/)?.[1] ?? x.r.on;
                      const n = Math.max(0, dayDiff(shortDate(since), TODAY));
                      return (
                        <div className="list-row" key={x.t.id + x.r.id}>
                          <span className="avatar" data-size="sm">{x.r.to.replace(/^Dr\.\s*/, "").split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                          <div className="list-row-main"><span className="list-row-title">{x.r.to}</span><span className="list-row-sub">{x.r.type} · {x.p.name} · awaiting {x.r.type === "Order" ? "facility" : "provider"} onboarding</span></div>
                          <span className="list-row-meta"><strong>{n} day{n === 1 ? "" : "s"}</strong><br />since invite</span>
                          <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => { decideRequest(x.p.id, x.t.id, x.r.id, "resend"); setToast(`Invitation resent to ${x.r.to}`); }}>Resend invite</button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom lists */}
          <div className="db-grid">
            <section className="card db-card db-chart">
              <div className="card-header">
                <div><h3 className="card-title">Patients with no case <span className="badge">{d.noCase.length}</span></h3><p className="card-desc">Added, but no injury or case details yet. Create a case to start.</p></div>
                <a className="link" href="/patients" onClick={(e) => { e.preventDefault(); navigate("/patients"); }}>View all</a>
              </div>
              <div className="card-body">
                <div className="list">
                  {!d.noCase.length && <div className="list-row"><span className="list-row-sub">Every patient has a case.</span></div>}
                  {d.noCase.map((p) => {
                    const n = p.invitedOn ? Math.max(0, dayDiff(shortDate(p.invitedOn), TODAY)) : 0;
                    return (
                      <div className="list-row" key={p.id}>
                        <span className="avatar" data-size="sm">{p.initials}</span>
                        <div className="list-row-main"><span className="list-row-title">{p.name}</span><span className="list-row-sub">Added {p.invitedOn ?? "recently"} · No case yet</span></div>
                        <span className="list-row-meta"><strong>{n} day{n === 1 ? "" : "s"}</strong><br />since added</span>
                        <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setDialog({ kind: "case", pid: p.id })}>Create case</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
            <section className="card db-card db-chart">
              <div className="card-header">
                <div><h3 className="card-title">Patients with no treatment <span className="badge">{d.noTreatment.length}</span></h3><p className="card-desc">Case created, but no provider assigned yet. Assign a provider to start treatment.</p></div>
                <a className="link" href="/cases" onClick={(e) => { e.preventDefault(); navigate("/cases"); }}>View all</a>
              </div>
              <div className="card-body">
                <div className="list">
                  {!d.noTreatment.length && <div className="list-row"><span className="list-row-sub">Every case has a provider assigned.</span></div>}
                  {d.noTreatment.map(({ p, c }) => {
                    const since = c.injury ? Math.max(0, dayDiff(shortDate(c.injury), TODAY)) : null;
                    return (
                      <div className="list-row" key={p.id + c.id}>
                        <span className="avatar" data-size="sm">{p.initials}</span>
                        <div className="list-row-main"><span className="list-row-title">{p.name}</span><span className="list-row-sub">{c.code} · {c.name} · No provider assigned</span></div>
                        {since != null && <span className="list-row-meta"><strong>{since} days</strong><br />since injury</span>}
                        <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => setDialog({ kind: "treatment", pid: p.id, caseId: c.id })}>Assign provider</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </main>
      </AppShell>
    </>
  );
}
