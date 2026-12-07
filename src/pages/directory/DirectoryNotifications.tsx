import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DirectoryShell } from "../../components/DirectoryShell";
import { Toast } from "../../components/auth";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import { NOTIFICATIONS, type DirNotification } from "../../lib/directory-data";

const GROUPS: DirNotification["group"][] = ["Needs your action", "Today", "Yesterday", "Earlier"];
const PAGE = 10;

export default function DirectoryNotifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState(NOTIFICATIONS);
  const [view, setView] = useState<"All" | "Unread" | "Read">("All");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState("");

  const ql = q.trim().toLowerCase();
  const filtered = items
    .filter((n) => view === "All" || (view === "Unread" ? n.unread : !n.unread))
    .filter((n) => !ql || `${n.who} ${n.title ?? ""} ${n.text}`.toLowerCase().includes(ql));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PAGE, cur * PAGE);

  function open(n: DirNotification) {
    // Unread notifications sync with the sidebar dot only within this page in the prototype.
    NOTIFICATIONS.forEach((x) => { if (x.id === n.id) x.unread = false; });
    setItems((list) => list.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    navigate(n.to);
  }

  return (
    <>
      <DesignStyles board="DP-01-Notifications-alerts" />
      <DirectoryShell overlay={toast && <Toast title={toast} onClose={() => setToast("")} />}>
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Notifications</h1></div>
            <div className="page-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-size="sm"
                disabled={!items.some((n) => n.unread)}
                onClick={() => {
                  NOTIFICATIONS.forEach((x) => { x.unread = false; });
                  setItems((list) => list.map((x) => ({ ...x, unread: false })));
                  setToast("All notifications marked as read");
                }}
              >
                Mark all as read
              </button>
            </div>
          </div>
          <div className="nt-tb">
            {(["All", "Unread", "Read"] as const).map((v) => (
              <button key={v} type="button" className="chip" data-size="md" aria-pressed={view === v} onClick={() => { setView(v); setPage(1); }}>{v}</button>
            ))}
            <div className="input rv-search" data-size="sm">
              <Icon name="search" />
              <input type="search" placeholder="Search notifications" aria-label="Search notifications" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </div>
          </div>

          {shown.length === 0 && (
            <div className="pm-empty" style={{ padding: "40px 24px" }}>
              <Icon name="bell" />
              <h3>{ql ? `No notifications match “${q.trim()}”` : view === "Unread" ? "You’re all caught up" : "No notifications"}</h3>
              <p>{ql ? "Try another provider, attorney or word." : "New referrals, imports and listing changes appear here."}</p>
            </div>
          )}

          {GROUPS.map((g) => {
            const rows = shown.filter((n) => n.group === g);
            if (!rows.length) return null;
            return (
              <div key={g} style={{ display: "contents" }}>
                <div className="nt-grp">{g}</div>
                <div className="nt-card">
                  {rows.map((n) => (
                    <a key={n.id} className={`nt-row${n.unread ? " nt-up" : ""}`} href={n.to} onClick={(e) => { e.preventDefault(); open(n); }}>
                      <span className="nt-dot" data-t={n.unread ? n.tone ?? "brand" : undefined}></span>
                      <span className="nt-who"><span className="avatar" data-size="sm" data-tone="brand" data-c={n.c}>{n.initials}</span><span>{n.who}</span></span>
                      <span className="nt-tx">
                        {n.title && (
                          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-8)" }}>
                            <b>{n.title}</b>
                            {n.group === "Needs your action" && <span className="badge" data-tone="warning">Action needed</span>}
                          </div>
                        )}
                        <span>{n.text}</span>
                      </span>
                      <span className="nt-t">{n.time}</span>
                    </a>
                  ))}
                </div>
              </div>
            );
          })}

          {filtered.length > 0 && (
            <div className="pagination nt-pg">
              <span className="pagination-summary">Viewing {(cur - 1) * PAGE + 1}-{Math.min(cur * PAGE, filtered.length)} of {filtered.length} notifications</span>
              <nav className="pagination-nav" aria-label="Pagination">
                <ul className="pagination-pages">
                  {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                    <li key={n}><button type="button" className="page-btn" aria-current={n === cur ? "page" : undefined} onClick={() => setPage(n)}>{n}</button></li>
                  ))}
                </ul>
                <button type="button" className="page-btn" aria-label="Next page" disabled={cur >= pages} onClick={() => setPage(cur + 1)}><Icon name="chevron-right" /></button>
              </nav>
            </div>
          )}
        </main>
      </DirectoryShell>
    </>
  );
}
