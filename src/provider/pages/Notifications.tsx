/* Provider notifications, ported from NT-01-Notifications-alerts (Alerts tab), NT-01b-Notification-withdrawn and
   NT-01c-Notification-reminder (alert row variants) and NT-02-Notifications-updates (Updates tab, ?tab=updates). */
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { DesignStyles, Icon, useToast } from "../ui";
import { ProviderShell } from "../Shell";
import { useProvider } from "../store";
import { pcOf, type Alert, type Update } from "../data";
import { RespondDialog, UploadDialog } from "../dialogs/records";

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="tooltip-wrap">
      {children}
      <span className="tooltip" role="tooltip">{label}</span>
    </span>
  );
}

/** Enter or Space on a focused row acts like a click, unless the key came from a button inside it. */
const rowKey = (go: () => void) => (e: React.KeyboardEvent) => {
  if (e.target !== e.currentTarget) return;
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); }
};

function Empty({ filtered, tab }: { filtered: boolean; tab: "alerts" | "updates" }) {
  return (
    <div className="table-card">
      <div className="empty" role="status" style={{ padding: "48px 24px" }}>
        <div className="empty-icon"><Icon name={filtered ? "search" : "bell"} /></div>
        <h3 className="empty-title">{filtered ? "No notifications match" : tab === "alerts" ? "No alerts" : "No updates"}</h3>
        <p className="empty-desc">{filtered ? "Try another patient, filter or search." : "You're all caught up."}</p>
      </div>
    </div>
  );
}

export function Notifications() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { alerts, updates, patient, setAlertRead, setUpdateRead, markAllUpdatesRead, openRequestsOf } = useProvider();
  const [toast, showToast] = useToast();
  const tab = params.get("tab") === "updates" ? "updates" : "alerts";
  const [who, setWho] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "unread" | "read">("all");
  const [upload, setUpload] = useState<{ patientId: string; respond: boolean } | null>(null);

  const setTab = (t: "alerts" | "updates") => {
    const next = new URLSearchParams(params);
    if (t === "alerts") next.delete("tab");
    else next.set("tab", t);
    setParams(next, { replace: true });
    setQ("");
  };

  const qq = q.trim().toLowerCase();
  const nameOf = (a: Alert) => patient(a.patientId)?.name ?? "";
  const alertList = alerts.filter((a) => (!who || a.patientId === who) && (!qq || `${nameOf(a)} ${a.title} ${a.sub}`.toLowerCase().includes(qq)));
  const updateList = updates.filter((u) => (show === "all" || (show === "unread") === !u.read) && (!qq || `${u.actor} ${u.text}`.toLowerCase().includes(qq)));
  const patientIds = [...new Set(alerts.map((a) => a.patientId))];
  const unreadUpdates = updates.filter((u) => !u.read).length;

  const openAlert = (a: Alert) => {
    if (a.variant === "withdrawn") { if (!a.read) setAlertRead(a.id, true); return; }
    setAlertRead(a.id, true);
    navigate(a.to);
  };
  const uploadFor = (a: Alert) => {
    setAlertRead(a.id, true);
    setUpload({ patientId: a.patientId, respond: openRequestsOf(a.patientId).length > 0 });
  };
  const openUpdate = (u: Update) => { setUpdateRead(u.id, true); navigate(u.to); };

  const alertRow = (a: Alert) => {
    const p = patient(a.patientId);
    const withdrawn = a.variant === "withdrawn";
    const sev = a.read ? undefined : a.tone === "red" ? "r" : a.tone === "amber" ? "y" : undefined;
    return (
      <li
        key={a.id}
        className="nt-row"
        data-interactive=""
        tabIndex={0}
        data-unread={a.read ? undefined : ""}
        style={withdrawn ? { opacity: 0.6 } : undefined}
        onClick={() => (a.action === "Upload records" ? uploadFor(a) : openAlert(a))}
        onKeyDown={rowKey(() => (a.action === "Upload records" ? uploadFor(a) : openAlert(a)))}
      >
        <span className="nt-dot" data-s={sev} role="img" aria-label={a.read ? "Read" : "Unread"}></span>
        <span className="nt-who">
          <span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(p?.name ?? a.patientId)}>{p?.initials}</span>
          <span className="nt-name">{p?.name}</span>
        </span>
        <span className="nt-msg"><b>{a.title}</b><span>{a.sub}</span></span>
        <span className="nt-end">
          <span className="nt-time">{a.when}</span>
          <span className="nt-acts" onClick={(e) => e.stopPropagation()}>
            <Tip label={a.read ? "Mark as unread" : "Mark as read"}>
              <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={a.read ? "Mark as unread" : "Mark as read"} onClick={() => setAlertRead(a.id, !a.read)}>
                <Icon name="eye" />
              </button>
            </Tip>
            {!withdrawn && (a.action === "Upload records" ? (
              <Tip label="Upload records">
                <button type="button" className="icon-btn btn-primary" data-size="sm" aria-label="Upload records" onClick={() => uploadFor(a)}>
                  <Icon name="upload" />
                </button>
              </Tip>
            ) : (
              <Tip label="Open">
                <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Open" onClick={() => openAlert(a)}>
                  <Icon name="arrow-right" />
                </button>
              </Tip>
            ))}
          </span>
        </span>
      </li>
    );
  };

  const updateRow = (u: Update) => (
    <li key={u.id} className="nt-row" data-interactive="" tabIndex={0} data-unread={u.read ? undefined : ""} onClick={() => openUpdate(u)} onKeyDown={rowKey(() => openUpdate(u))}>
      <span className="nt-dot" role="img" aria-label={u.read ? "Read" : "Unread"}></span>
      <span className="nt-who">
        <span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(u.actor)}>{u.initials}</span>
        <span className="nt-name">{u.actor}</span>
      </span>
      <span className="nt-msg"><span>{u.text}</span></span>
      <span className="nt-end">
        <span className="nt-time">{u.when}</span>
        <span className="nt-acts" onClick={(e) => e.stopPropagation()}>
          <Tip label={u.read ? "Mark as unread" : "Mark as read"}>
            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={u.read ? "Mark as unread" : "Mark as read"} onClick={() => setUpdateRead(u.id, !u.read)}>
              <Icon name="eye" />
            </button>
          </Tip>
          <Tip label="Open">
            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Open" onClick={() => openUpdate(u)}>
              <Icon name="arrow-right" />
            </button>
          </Tip>
        </span>
      </span>
    </li>
  );

  const alertGroups = (["Today", "Earlier"] as const).map((g) => [g, alertList.filter((a) => a.group === g)] as const).filter(([, xs]) => xs.length);
  const updateGroups = (["Today", "Yesterday", "Earlier"] as const).map((g) => [g, updateList.filter((u) => u.group === g)] as const).filter(([, xs]) => xs.length);

  return (
    <>
      <DesignStyles board={tab === "alerts" ? "NT-01-Notifications-alerts" : "NT-02-Notifications-updates"} extra={["DC-01-Documents-requested", "DC-03-Upload-records"]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Notifications</h1></div>
            {tab === "updates" && (
              <div className="page-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!unreadUpdates}
                  onClick={() => { markAllUpdatesRead(); showToast("All updates marked as read"); }}
                >
                  <Icon name="check" />Mark all as read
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
                <select aria-label="Patient" value={who} onChange={(e) => setWho(e.target.value)}>
                  <option value="">Patient</option>
                  {patientIds.map((id) => <option key={id} value={id}>{patient(id)?.name ?? id}</option>)}
                </select>
                <Icon name="chevron-down" />
              </div>
            ) : (
              <div className="chip-group" role="group" aria-label="Show">
                {(["all", "unread", "read"] as const).map((s) => (
                  <button key={s} type="button" className="chip" data-size="md" aria-pressed={show === s} onClick={() => setShow(s)}>
                    {s === "all" ? "All" : s === "unread" ? "Unread" : "Read"}
                  </button>
                ))}
              </div>
            )}
            <div className="input rv-search" data-size="sm">
              <Icon name="search" />
              <input
                type="search"
                placeholder={tab === "alerts" ? "Search alerts" : "Search notifications"}
                aria-label={tab === "alerts" ? "Search alerts" : "Search notifications"}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>

          <div className="nt-stack" role="region" aria-label={tab === "alerts" ? "Alerts" : "Updates"} tabIndex={0}>
            {tab === "alerts" && (alertGroups.length ? alertGroups.map(([cap, xs]) => (
              <section className="nt-sec" key={cap}>
                <h3 className="nt-cap">{cap}</h3>
                <div className="table-card"><ul className="nt-list">{xs.map(alertRow)}</ul></div>
              </section>
            )) : <Empty tab="alerts" filtered={!!(who || qq)} />)}
            {tab === "updates" && (updateGroups.length ? updateGroups.map(([cap, xs]) => (
              <section className="nt-sec" key={cap}>
                <h3 className="nt-cap">{cap}</h3>
                <div className="table-card"><ul className="nt-list">{xs.map(updateRow)}</ul></div>
              </section>
            )) : <Empty tab="updates" filtered={show !== "all" || !!qq} />)}
          </div>
        </main>
      </ProviderShell>
      {upload && (upload.respond ? (
        <RespondDialog patientId={upload.patientId} onClose={() => setUpload(null)} onDone={(t) => { setUpload(null); showToast(t); }} />
      ) : (
        <UploadDialog patientId={upload.patientId} mode="records" onClose={() => setUpload(null)} onDone={(t) => { setUpload(null); showToast(t); }} />
      ))}
    </>
  );
}
