import { useState } from "react";
import { NavLink } from "react-router-dom";
import { Icon } from "../design/DesignStyles";
import { useAuth } from "../lib/auth-context";
import { DIRECTORY_NAME, NOTIFICATIONS, OWNER } from "../lib/directory-data";

function NavItem({ to, icon, label, dot }: { to: string; icon: string; label: string; dot?: boolean }) {
  return (
    <NavLink to={to} className={`nav-item${dot ? " cw-has-dot" : ""}`}>
      {dot ? (
        <span className="cw-ic"><Icon name={icon} /><span className="cw-dot"></span></span>
      ) : (
        <Icon name={icon} />
      )}
      <span className="nav-label">{label}</span>
      <span className="cw-tip" role="tooltip">{label}</span>
    </NavLink>
  );
}

const PIN_KEY = "cw-sidebar-open";
function readPin() {
  try {
    const v = localStorage.getItem(PIN_KEY);
    return v == null ? true : v === "1";
  } catch {
    return true;
  }
}

/** The Directory Owner portal frame: Analytics, Providers and Notifications, with Settings in the footer. */
export function DirectoryShell({ children, overlay }: { children: React.ReactNode; overlay?: React.ReactNode }) {
  const { logout } = useAuth();
  const [pinned, setPinned] = useState(readPin);
  const togglePin = (v: boolean) => {
    setPinned(v);
    try { localStorage.setItem(PIN_KEY, v ? "1" : "0"); } catch { /* storage unavailable */ }
  };
  const unread = NOTIFICATIONS.some((n) => n.unread);
  const initials = OWNER.name.split(" ").map((w) => w[0]).join("");

  return (
    <div className="app" style={{ "--size-sidebar": "240px" } as React.CSSProperties}>
      <aside className="sidebar" aria-label="Sidebar">
        <input type="checkbox" id="cw-pin" className="sr-only" checked={pinned} onChange={(e) => togglePin(e.target.checked)} />
        <div className="cw-sb-top">
          <span className="cw-sb-logo"><img src="/assets/logos/case-watch-logo.svg" alt="Case Watch" /></span>
          <label htmlFor="cw-pin" className="icon-btn btn-ghost cw-pin" data-size="sm" aria-label={pinned ? "Collapse sidebar" : "Expand sidebar"} title={pinned ? "Collapse sidebar" : "Expand sidebar"}>
            <Icon name="panel-left" />
            <span className="cw-tip" role="tooltip">{pinned ? "Collapse sidebar" : "Expand sidebar"}</span>
          </label>
        </div>
        <div>
          <div className="sidebar-label">Workspace</div>
          <nav className="sidebar-nav" aria-label="Workspace">
            <NavItem to="/directory/analytics" icon="activity" label="Analytics" />
            <NavItem to="/directory/providers" icon="building-2" label="Providers" />
            <NavItem to="/directory/notifications" icon="bell" label="Notifications" dot={unread} />
          </nav>
        </div>
        <div className="sidebar-footer">
          <NavItem to="/directory/settings" icon="settings" label="Settings" />
          <div className="nav-item cw-me">
            <span className="avatar" data-tone="brand">{initials}</span>
            <span className="nav-label cw-me-text">
              <span className="cw-me-name">{OWNER.name}</span>
              <span className="cw-me-sub">{DIRECTORY_NAME}</span>
            </span>
            <button type="button" className="icon-btn btn-ghost cw-me-logout" data-size="sm" aria-label="Log out" onClick={() => logout("manual")}>
              <Icon name="log-out" />
            </button>
            <span className="cw-tip" role="tooltip">{OWNER.name}</span>
          </div>
        </div>
      </aside>
      <div className="app-main">
        {children}
        {overlay}
      </div>
    </div>
  );
}
