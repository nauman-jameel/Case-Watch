/* Provider portal shell, ported from the DB-01 Dashboard board: collapsible sidebar and universal search (⌘K). */
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Icon } from "../design/DesignStyles";
import { useProviderAuth } from "./auth";
import { initialsOf, statusOf } from "./data";
import { useProvider } from "./store";

function NavItem({ to, icon, label, badge, dot }: { to: string; icon: string; label: string; badge?: number; dot?: boolean }) {
  return (
    <NavLink to={to} className={`nav-item${dot ? " cw-has-dot" : ""}`} end={to === "/provider/dashboard"}>
      {dot ? (
        <span className="cw-ic">
          <Icon name={icon} />
          <span className="cw-dot"></span>
        </span>
      ) : (
        <Icon name={icon} />
      )}
      <span className="nav-label">{label}</span>
      {badge ? <span className="badge" data-tone="brand">{badge}</span> : null}
      <span className="cw-tip" role="tooltip">{label}{badge ? ` · ${badge}` : ""}</span>
    </NavLink>
  );
}

type Group = "Patients" | "Orders" | "Referrals" | "Procedures";
interface Hit { key: string; group: Group; title: string; sub: string; path: string; icon?: string; initials?: string }
const ICONS: Record<Group, string> = { Patients: "users", Orders: "clipboard-list", Referrals: "user-plus", Procedures: "activity" };

function UniversalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { patients, requests, patient } = useProvider();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<"All" | Group>("All");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
    else { setQ(""); setChip("All"); }
  }, [open]);

  const all = useMemo<Hit[]>(() => {
    const hits: Hit[] = patients.map((p) => ({ key: `p-${p.id}`, group: "Patients", title: p.name, sub: p.injury.label, path: `/provider/patients/${p.id}`, initials: p.initials }));
    for (const r of requests) {
      const g: Group = r.kind === "Order" ? "Orders" : r.kind === "Referral" ? "Referrals" : "Procedures";
      const who = patient(r.patientId)?.name ?? "";
      const extra = r.kind === "Referral" ? r.provider : statusOf(r).label;
      hits.push({ key: r.id, group: g, title: r.title, sub: `${who} · ${extra}`, path: `/provider/${g.toLowerCase()}?open=${r.id}`, icon: ICONS[g] });
    }
    return hits;
  }, [patients, requests, patient]);

  const ql = q.trim().toLowerCase();
  const matched = ql ? all.filter((h) => `${h.title} ${h.sub}`.toLowerCase().includes(ql)) : all;
  const count = (g: Group) => matched.filter((h) => h.group === g).length;
  const groups: Group[] = ["Patients", "Orders", "Referrals", "Procedures"];
  const shown = (chip === "All" ? groups : [chip]).flatMap((g) => matched.filter((h) => h.group === g).slice(0, chip === "All" ? 3 : 30));

  useEffect(() => setActive(0), [q, chip]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(h?: Hit) {
    if (!h) return;
    onClose();
    navigate(h.path);
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); go(shown[active]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  }

  let lastGroup = "";
  return (
    <div className="rv-sx" role="dialog" aria-label="Universal search" onKeyDown={onKey}>
      <label htmlFor="rv-sx" className="rv-sx-scrim" aria-label="Close search"></label>
      <div className="rv-sx-panel">
        <div className="rv-sx-head">
          <Icon name="search" />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search patients, orders, referrals"
            aria-label="Universal search"
            role="combobox"
            aria-expanded="true"
            aria-controls="rv-sx-list"
            aria-activedescendant={shown[active] ? `sx-${active}` : undefined}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <kbd>esc</kbd>
        </div>
        <div className="rv-sx-chips">
          {(["All", ...groups] as const).map((label) => (
            <button key={label} type="button" className="rv-sx-chip" aria-pressed={chip === label} onClick={() => { setChip(label); inputRef.current?.focus(); }}>
              {label}<b>{label === "All" ? matched.length : count(label)}</b>
            </button>
          ))}
        </div>
        <div className="rv-sx-list" id="rv-sx-list" role="listbox" ref={listRef}>
          {!shown.length && <div className="rv-sx-group">No results for “{q.trim()}”</div>}
          {shown.map((h, i) => {
            const head = h.group !== lastGroup;
            lastGroup = h.group;
            return (
              <div key={h.key} style={{ display: "contents" }}>
                {head && <div className="rv-sx-group">{h.group}</div>}
                <a
                  id={`sx-${i}`}
                  data-idx={i}
                  role="option"
                  aria-selected={i === active}
                  className="rv-sx-row"
                  href={h.path}
                  data-active={i === active ? "" : undefined}
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={(e) => { e.preventDefault(); go(h); }}
                >
                  {h.initials ? <span className="avatar" data-size="sm" data-tone="brand">{h.initials}</span> : <span className="rv-sx-ic"><Icon name={h.icon ?? "file-text"} /></span>}
                  <span className="rv-sx-t"><b>{h.title}</b><span>{h.sub}</span></span>
                  {i === active && <span className="rv-sx-go" aria-hidden="true"><Icon name="chevron-right" /></span>}
                </a>
              </div>
            );
          })}
        </div>
        <div className="rv-sx-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd>Navigate</span>
          <span><kbd>↵</kbd>Open</span>
          <span><kbd>esc</kbd>Close</span>
        </div>
      </div>
    </div>
  );
}

const PIN_KEY = "cw-sidebar-open";
function readPin() {
  try { const v = localStorage.getItem(PIN_KEY); return v == null ? true : v === "1"; } catch { return true; }
}

export function ProviderShell({ children, overlay }: { children: React.ReactNode; overlay?: React.ReactNode }) {
  const [pinned, setPinned] = useState(readPin);
  const togglePin = (v: boolean) => {
    setPinned(v);
    try { localStorage.setItem(PIN_KEY, v ? "1" : "0"); } catch { /* storage unavailable */ }
  };
  const { profile, signOut } = useProviderAuth();
  const { alerts, updates, recordRequests } = useProvider();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const unread = alerts.some((a) => !a.read) || updates.some((u) => !u.read);
  const requested = recordRequests.filter((r) => r.status === "open").length;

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
        <nav className="sidebar-nav" aria-label="Quick actions">
          <label htmlFor="rv-sx" className="nav-item" role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setSearchOpen(true)}>
            <Icon name="search" />
            <span className="nav-label">Search</span>
            <span className="cw-tip" role="tooltip">Search · ⌘K</span>
          </label>
        </nav>
        <div>
          <div className="sidebar-label">Workspace</div>
          <nav className="sidebar-nav" aria-label="Workspace">
            <NavItem to="/provider/dashboard" icon="layout-dashboard" label="Dashboard" />
            <NavItem to="/provider/notifications" icon="bell" label="Notifications" dot={unread} />
            <NavItem to="/provider/appointments" icon="calendar" label="Appointments" />
          </nav>
        </div>
        <div>
          <div className="sidebar-label">People</div>
          <nav className="sidebar-nav" aria-label="People">
            <NavItem to="/provider/patients" icon="users" label="Patients" />
          </nav>
        </div>
        <div>
          <div className="sidebar-label">Requests</div>
          <nav className="sidebar-nav" aria-label="Requests">
            <NavItem to="/provider/orders" icon="clipboard-list" label="Orders" />
            <NavItem to="/provider/referrals" icon="user-plus" label="Referrals" />
            <NavItem to="/provider/procedures" icon="activity" label="Procedures" />
          </nav>
        </div>
        <div>
          <div className="sidebar-label">Records</div>
          <nav className="sidebar-nav" aria-label="Records">
            <NavItem to="/provider/documents" icon="file-text" label="Documents" badge={requested} />
            <NavItem to="/provider/billing" icon="receipt" label="Billing" />
          </nav>
        </div>
        <div className="sidebar-footer">
          <NavItem to="/provider/settings" icon="settings" label="Settings" />
          <div className="nav-item cw-me">
            <span className="avatar" data-tone="brand">{initialsOf(profile.name)}</span>
            <span className="nav-label cw-me-text">
              <span className="cw-me-name">{profile.name}</span>
              <span className="cw-me-sub">{profile.clinic}</span>
            </span>
            <button type="button" className="icon-btn btn-ghost cw-me-logout" data-size="sm" aria-label="Log out" onClick={() => { signOut(); navigate("/provider/sign-in"); }}>
              <Icon name="log-out" />
            </button>
            <span className="cw-tip" role="tooltip">{profile.name}</span>
          </div>
        </div>
      </aside>
      <input type="checkbox" id="rv-sx" className="sr-only" checked={searchOpen} onChange={(e) => setSearchOpen(e.target.checked)} />
      <UniversalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="app-main">
        {children}
        {overlay}
      </div>
    </div>
  );
}
