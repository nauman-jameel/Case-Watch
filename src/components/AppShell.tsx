import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Icon } from "../design/DesignStyles";
import { useAuth } from "../lib/auth-context";
import { DIRECTORY, treatmentsOf } from "../lib/patients-data";
import { usePatients } from "../lib/patients-context";

function NavItem({ to, icon, label, badge, dot }: { to: string; icon: string; label: string; badge?: number; dot?: boolean }) {
  return (
    <NavLink to={to} className={`nav-item${dot ? " cw-has-dot" : ""}`} end={to === "/dashboard"}>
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

type Group = "Patients" | "Providers" | "Documents" | "Alerts";
interface Hit { key: string; group: Group; title: string; sub: string; path: string; icon?: string; initials?: string }

function UniversalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { patients } = usePatients();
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
    const hits: Hit[] = [];
    for (const p of patients) {
      hits.push({ key: `p-${p.id}`, group: "Patients", title: p.name, sub: p.cases.map((c) => c.name).join(", ") || p.list.cases, path: `/patients/${p.id}`, initials: p.initials });
    }
    const seen = new Set<string>();
    for (const d of DIRECTORY) {
      seen.add(d.name);
      hits.push({ key: `v-${d.name}`, group: "Providers", title: d.name, sub: `${d.sp} · ${d.dir}`, path: "/providers", icon: "briefcase" });
    }
    for (const p of patients) {
      for (const { c, t } of treatmentsOf(p)) {
        if (t.provider && !seen.has(t.provider)) { seen.add(t.provider); hits.push({ key: `v-${t.provider}`, group: "Providers", title: t.provider, sub: t.name, path: "/providers", icon: "briefcase" }); }
        for (const r of t.data.records) {
          hits.push({ key: `d-${t.id}-${r.id}`, group: "Documents", title: r.title.replace(/\.\w+$/, ""), sub: `${p.name} · ${c.code} · ${r.tag === "Untagged" ? "Awaiting review" : r.tag}`, path: `/patients/${p.id}?t=${t.id}&tab=records`, icon: "file-text" });
        }
      }
      for (const a of p.alerts) {
        hits.push({ key: `a-${a.id}`, group: "Alerts", title: `${a.title}, ${p.name}`, sub: `${a.caseCode} · ${a.treatment}`, path: `/patients/${p.id}?t=${a.treatmentId}`, icon: a.sev === "red" ? "triangle-alert" : "clock" });
      }
    }
    return hits;
  }, [patients]);

  const ql = q.trim().toLowerCase();
  const matched = ql ? all.filter((h) => `${h.title} ${h.sub}`.toLowerCase().includes(ql)) : all;
  const count = (g: Group) => matched.filter((h) => h.group === g).length;
  const groups: Group[] = ["Patients", "Providers", "Documents", "Alerts"];
  const shown = (chip === "All" ? groups : [chip]).flatMap((g) => matched.filter((h) => h.group === g).slice(0, chip === "All" ? 4 : 30));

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
            placeholder="Search patients, providers, documents"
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
function readPin(fallback: boolean) {
  try {
    const v = localStorage.getItem(PIN_KEY);
    return v == null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

export function AppShell({ children, overlay, defaultOpen = true }: { children: React.ReactNode; overlay?: React.ReactNode; defaultOpen?: boolean }) {
  const [pinned, setPinned] = useState(() => readPin(defaultOpen));
  const togglePin = (v: boolean) => {
    setPinned(v);
    try { localStorage.setItem(PIN_KEY, v ? "1" : "0"); } catch { /* storage unavailable */ }
  };
  const { user, logout } = useAuth();
  const { patients } = usePatients();
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const firm = user?.firm?.firmName || "Cole & Partners Law";
  const name = user?.firm?.fullName || "Jordan Cole";
  const data = patients.flatMap((p) => treatmentsOf(p).map((x) => x.t.data));
  const approvals = data.reduce((n, d) => n + d.requests.filter((r) => r.act === "decide").length, 0);
  const toReview = data.reduce((n, d) => n + d.records.filter((r) => r.tag === "Untagged").length, 0);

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
            <NavItem to="/dashboard" icon="layout-dashboard" label="Dashboard" />
            <NavItem to="/cases" icon="briefcase" label="Cases" />
          </nav>
        </div>
        <div>
          <div className="sidebar-label">Review</div>
          <nav className="sidebar-nav" aria-label="Review">
            <NavItem to="/notifications" icon="bell" label="Notifications" dot />
            <NavItem to="/approvals" icon="circle-check" label="Approvals" badge={approvals} />
            <NavItem to="/documents-to-review" icon="file-text" label="Documents to review" badge={toReview} />
          </nav>
        </div>
        <div>
          <div className="sidebar-label">People</div>
          <nav className="sidebar-nav" aria-label="People">
            <NavItem to="/patients" icon="users" label="Patients" />
            <NavItem to="/providers" icon="folder-open" label="Providers" />
            <NavItem to="/case-managers" icon="briefcase" label="Case managers" />
          </nav>
        </div>
        <div className="sidebar-footer">
          <NavItem to="/settings" icon="settings" label="Settings" />
          <div className="nav-item cw-me">
            <span className="avatar" data-tone="brand">{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
            <span className="nav-label cw-me-text">
              <span className="cw-me-name">{name}</span>
              <span className="cw-me-sub">{firm}</span>
            </span>
            <button type="button" className="icon-btn btn-ghost cw-me-logout" data-size="sm" aria-label="Log out" onClick={() => logout("manual")}>
              <Icon name="log-out" />
            </button>
            <span className="cw-tip" role="tooltip">{name}</span>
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

/** Closes a design dialog or sheet on Escape. */
export function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
}

export function ComingSoon({ title }: { title: string }) {
  return (
    <main className="page" style={{ padding: 24 }}>
      <div className="page-header" style={{ alignItems: "center" }}>
        <div><h1 className="page-title">{title}</h1></div>
      </div>
      <div className="fl-empty">
        <span className="fl-badge"><Icon name="info" /></span>
        <h2>{title} is not part of this prototype yet</h2>
        <p>Patients, patient details and the sign-in flows are built. This page comes next.</p>
      </div>
    </main>
  );
}

/** Closes a scrim-less side drawer when the user clicks outside it (ignoring other overlays such as dialogs, menus and toasts). */
export function useOutsideClose(ref: React.RefObject<HTMLElement | null>, onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current || ref.current.contains(t)) return;
      if (t.closest(".od2-scrim, .dialog, .menu, .toast-region, .rv-sx")) return;
      onClose();
    };
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, [ref, onClose, enabled]);
}
