/* Notifications, ported from the design boards V2-02-Alerts (Alerts tab) and V2-02b-Alerts-reviewed (Updates tab). */
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Toast } from "../components/auth";
import { DesignStyles, Icon } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import { TODAY, fmtShort, treatmentsOf } from "../lib/patients-data";
import { dayOf, daysBefore, pcOf, updatesOf, useIdSet } from "../lib/review-data";

const PAGE = 8;

/** Turn an alert's age ("3 days", "Since Oct 28", "Nov 17") into a date. */
function alertDate(age: string) {
  const n = age.match(/^(\d+) days?$/);
  if (n) return new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - Number(n[1]));
  return dayOf(age.replace(/^Since /, ""));
}
const agoLabel = (d: Date) => {
  const n = daysBefore(d);
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`;
};

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="tooltip-wrap">
      {children}
      <span className="tooltip" role="tooltip">{label}</span>
    </span>
  );
}

function Pager({ page, pages, total, noun, onPage }: { page: number; pages: number; total: number; noun: string; onPage: (n: number) => void }) {
  const from = total ? page * PAGE + 1 : 0;
  const to = Math.min(total, (page + 1) * PAGE);
  return (
    <div className="rv-foot">
      <span>Viewing {from}-{to} of {total} {noun}</span>
      {pages > 1 && (
        <div className="rv-pager">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} type="button" aria-current={i === page ? "page" : undefined} onClick={() => onPage(i)}>{i + 1}</button>
          ))}
          <button type="button" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(Math.min(pages - 1, page + 1))}><Icon name="chevron-right" /></button>
        </div>
      )}
    </div>
  );
}

export default function Notifications() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { patients } = usePatients();
  const tab = params.get("tab") === "updates" ? "updates" : "alerts";
  const [who, setWho] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "unread" | "read">("all");
  const [page, setPage] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [readA, setReadA] = useIdSet("alerts-read");
  const [unreadA, setUnreadA] = useIdSet("alerts-unread");
  const [doneA, setDoneA] = useIdSet("alerts-done");
  const [readU, setReadU] = useIdSet("updates-read");
  const [unreadU, setUnreadU] = useIdSet("updates-unread");

  const alerts = useMemo(
    () =>
      patients
        .filter((p) => p.status !== "Deactivated")
        .flatMap((p) =>
          p.alerts.map((a) => {
            const t = treatmentsOf(p).find((x) => x.t.id === a.treatmentId)?.t;
            const at = alertDate(a.age);
            const row = (re: RegExp) => a.rows.find(([k]) => re.test(k))?.[1]?.replace(/, 2026$/, "");
            const parts =
              a.kind === "Treatment gap" ? [`Last visit ${row(/last visit/i)?.replace(" · Attended", "") ?? "not recorded"}`, t?.provider]
              : /request$/.test(a.kind) ? [`${a.kind} · requested ${row(/requested on/i) ?? ""}`, row(/requested by/i)?.split(",")[0]]
              : a.kind === "Records" ? [`${row(/files/i)} uploaded ${row(/submitted on/i) ?? ""}`, row(/submitted by/i)?.split(",")[0]]
              : a.kind === "Order" ? [`Ordered ${row(/ordered on/i) ?? ""}`, row(/facility/i)]
              : [a.note.replace(/\. .*$/, ""), t?.provider];
            return {
              a, p, at,
              line: parts.filter(Boolean).join(" · "),
              go: `/patients/${p.id}?t=${a.treatmentId}`,
            };
          }),
        )
        .filter((x) => !doneA.has(x.a.id))
        .sort((x, y) => +y.at - +x.at || (x.a.sev === y.a.sev ? 0 : x.a.sev === "red" ? -1 : 1)),
    [patients, doneA],
  );
  const updates = useMemo(() => updatesOf(patients), [patients]);

  const isUnreadA = (id: string, at: Date) => unreadA.has(id) || (!readA.has(id) && daysBefore(at) <= 6);
  const isUnreadU = (id: string, at: Date) => unreadU.has(id) || (!readU.has(id) && daysBefore(at) === 0);

  const qq = q.trim().toLowerCase();
  const alertList = alerts.filter((x) => (!who || x.p.name === who) && (!qq || `${x.p.name} ${x.a.title} ${x.line}`.toLowerCase().includes(qq)));
  const updateList = updates.filter((u) => {
    const un = isUnreadU(u.id, u.at);
    return (show === "all" || (show === "unread") === un) && (!qq || `${u.who} ${u.msg}`.toLowerCase().includes(qq));
  });

  const list = tab === "alerts" ? alertList : updateList;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const pg = Math.min(page, pages - 1);
  const slice = <T,>(xs: T[]) => xs.slice(pg * PAGE, (pg + 1) * PAGE);

  const setTab = (t: "alerts" | "updates") => {
    const next = new URLSearchParams(params);
    if (t === "alerts") next.delete("tab");
    else next.set("tab", t);
    setParams(next, { replace: true });
    setPage(0);
    setQ("");
  };

  const alertUnreadCount = alerts.filter((x) => isUnreadA(x.a.id, x.at)).length;
  const updateUnreadCount = updates.filter((u) => isUnreadU(u.id, u.at)).length;

  /* Group by recency, as the design does. */
  const groups = <T extends { at: Date }>(xs: T[], buckets: [string, (n: number) => boolean][]) =>
    buckets.map(([cap, test]) => [cap, xs.filter((x) => test(daysBefore(x.at)))] as const).filter(([, xs]) => xs.length);

  const openAlert = (id: string, go: string) => { setReadA([id], true); setUnreadA([id], false); navigate(go); };
  const openUpdate = (id: string, go: string) => { setReadU([id], true); setUnreadU([id], false); navigate(go); };

  const patientNames = [...new Set(alerts.map((x) => x.p.name))].sort();

  return (
    <>
      <DesignStyles board={tab === "alerts" ? "V2-02-Alerts" : "V2-02b-Alerts-reviewed"} />
      <AppShell overlay={toast && <Toast title={toast} onClose={() => setToast(null)} />}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div className="v2-row"><h1 className="page-title" style={{ font: "var(--text-display)", fontSize: "21px" }}>Notifications</h1></div>
            {tab === "updates" && (
              <div className="page-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!updateUnreadCount}
                  onClick={() => { const ids = updates.map((u) => u.id); setReadU(ids, true); setUnreadU(ids, false); setToast("All notifications marked as read"); }}
                >
                  Mark all as read
                </button>
              </div>
            )}
          </div>

          <div className="tab-row">
            <div className="tabs" data-variant="underline" role="tablist" aria-label="Notification type">
              <button type="button" role="tab" className="tab" aria-selected={tab === "alerts"} onClick={() => setTab("alerts")}>
                Alerts<span className="badge">{alerts.length}</span>
              </button>
              <button type="button" role="tab" className="tab" aria-selected={tab === "updates"} onClick={() => setTab("updates")}>
                Updates<span className="badge">{updates.length}</span>
              </button>
            </div>
          </div>

          <div className="rv-toolbar">
            {tab === "alerts" ? (
              <div className="select" data-size="sm">
                <select aria-label="Patient" value={who} onChange={(e) => { setWho(e.target.value); setPage(0); }}>
                  <option value="">Patient</option>
                  {patientNames.map((n) => <option key={n}>{n}</option>)}
                </select>
                <Icon name="chevron-down" />
              </div>
            ) : (
              <div className="chip-group" role="group" aria-label="Show">
                {(["all", "unread", "read"] as const).map((s) => (
                  <button key={s} type="button" className="chip" data-size="md" aria-pressed={show === s} onClick={() => { setShow(s); setPage(0); }}>
                    {s === "all" ? "All" : s === "unread" ? `Unread${updateUnreadCount ? ` (${updateUnreadCount})` : ""}` : "Read"}
                  </button>
                ))}
              </div>
            )}
            <div className="input rv-search" data-size="sm">
              <Icon name="search" />
              <input type="search" placeholder={tab === "alerts" ? "Search alerts" : "Search notifications"} aria-label={tab === "alerts" ? "Search alerts" : "Search notifications"} value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
            </div>
          </div>

          <div className="nt-stack" role="region" aria-label={tab === "alerts" ? "Alerts" : "Other notifications"} tabIndex={0}>
            {!list.length && (
              <div className="od-clear" role="status" style={{ padding: "64px 0" }}>
                <span className="od-clear-ic" aria-hidden="true">
                  <span className="od-clear-ring"></span>
                  <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"></circle><path d="M15 24.5l6 6 12-13"></path></svg>
                </span>
                <h3>{q || who || show !== "all" ? "Nothing matches these filters" : tab === "alerts" ? "All caught up" : "No notifications yet"}</h3>
                <p>{tab === "alerts" ? "Alerts show up here when a patient's care needs your attention." : "Provider and patient activity shows up here."}</p>
              </div>
            )}

            {tab === "alerts" &&
              groups(slice(alertList), [["This week", (n) => n <= 6], ["Earlier", (n) => n > 6]]).map(([cap, xs]) => (
                <section className="nt-sec" key={cap}>
                  <h3 className="nt-cap">{cap}</h3>
                  <div className="table-card">
                    <ul className="nt-list">
                      {xs.map(({ a, p, at, line, go }) => {
                        const unread = isUnreadA(a.id, at);
                        return (
                          <li key={a.id} className="nt-row" data-interactive="" tabIndex={0} data-unread={unread ? "" : undefined} onClick={() => openAlert(a.id, go)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget === e.target && openAlert(a.id, go)}>
                            <span className="nt-dot" data-s={a.sev === "red" ? "r" : "y"} role="img" aria-label={unread ? "Unread" : "Read"}></span>
                            <span className="nt-who"><span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(p.name)}>{p.initials}</span><span className="nt-name">{p.name}</span></span>
                            <span className="nt-msg"><b>{a.title}</b><span>{line}</span></span>
                            <span className="nt-end" onClick={(e) => e.stopPropagation()}>
                              <span className="nt-time">{agoLabel(at)}</span>
                              <span className="nt-acts">
                                {!unread && (
                                  <Tip label="Mark as unread">
                                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Mark as unread" onClick={() => { setUnreadA([a.id], true); setReadA([a.id], false); }}><Icon name="eye" /></button>
                                  </Tip>
                                )}
                                <Tip label="Open">
                                  <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Open" onClick={() => openAlert(a.id, go)}><Icon name="arrow-right" /></button>
                                </Tip>
                                <Tip label="Mark completed">
                                  <button type="button" className="icon-btn btn-secondary" data-size="sm" aria-label="Mark completed" onClick={() => { setDoneA([a.id], true); setToast(`Alert completed for ${p.name}`); }}><Icon name="check" /></button>
                                </Tip>
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </section>
              ))}

            {tab === "updates" &&
              groups(slice(updateList), [["Today", (n) => n === 0], ["Yesterday", (n) => n === 1], ["Earlier", (n) => n > 1]]).map(([cap, xs]) => (
                <section className="nt-sec" key={cap}>
                  <h3 className="nt-cap">{cap}</h3>
                  <div className="table-card">
                    <ul className="nt-list">
                      {xs.map((u) => {
                        const unread = isUnreadU(u.id, u.at);
                        return (
                          <li key={u.id} className="nt-row" data-interactive="" tabIndex={0} data-unread={unread ? "" : undefined} onClick={() => openUpdate(u.id, u.go)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget === e.target && openUpdate(u.id, u.go)}>
                            <span className="nt-dot" role="img" aria-label={unread ? "Unread" : "Read"}></span>
                            <span className="nt-who"><span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(u.who)}>{u.initials}</span><span className="nt-name">{u.who}</span></span>
                            <span className="nt-msg"><span>{u.msg}</span></span>
                            <span className="nt-end" onClick={(e) => e.stopPropagation()}>
                              <span className="nt-time">{u.time || fmtShort(u.at)}</span>
                              <span className="nt-acts">
                                {!unread && (
                                  <Tip label="Mark as unread">
                                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Mark as unread" onClick={() => { setUnreadU([u.id], true); setReadU([u.id], false); }}><Icon name="eye" /></button>
                                  </Tip>
                                )}
                                <Tip label="Open">
                                  <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Open" onClick={() => openUpdate(u.id, u.go)}><Icon name="arrow-right" /></button>
                                </Tip>
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </section>
              ))}
          </div>

          {list.length > 0 && <Pager page={pg} pages={pages} total={list.length} noun={tab === "alerts" ? "alerts" : "notifications"} onPage={setPage} />}
        </main>
      </AppShell>
    </>
  );
}
