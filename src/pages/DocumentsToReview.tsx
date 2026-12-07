/* Documents to review, ported from the design boards FL-R01 (list), FL-R01b (grid) and FL-R08 (queue empty). */
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Toast } from "../components/auth";
import { RvDropdown } from "../components/controls";
import { DesignStyles, Icon } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import { fmtShort } from "../lib/patients-data";
import { agoText, daysBefore, pcOf, reviewDocs, type ReviewDoc } from "../lib/review-data";
import { RvSort } from "./Approvals";

const ini = (n: string) => n.replace(/^Dr\. /, "").replace(/\(you\)/, "").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
export const reviewPath = (d: ReviewDoc) => `/documents-to-review/${d.p.id}/${d.t.id}/${d.r.id}`;

/** The design's empty queue illustration (FL-R08). */
export function QueueEmpty({ onPatients }: { onPatients: () => void }) {
  return (
    <div className="fl-empty">
      <svg className="eg" viewBox="0 0 280 220" aria-hidden="true">
        <defs>
          <linearGradient id="egF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#DCD2FB"></stop><stop offset="1" stopColor="#B6A3F5"></stop></linearGradient>
          <linearGradient id="egB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E9E3FC"></stop><stop offset="1" stopColor="#CFC3F8"></stop></linearGradient>
          <linearGradient id="egP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#EDE7FE"></stop><stop offset="1" stopColor="#B9A6F6"></stop></linearGradient>
        </defs>
        <circle className="eg-bg" cx="140" cy="108" r="92" fill="#F4F1FD"></circle>
        <path d="M74 92 h44 l10 12 h78 a8 8 0 0 1 8 8 v74 a8 8 0 0 1 -8 8 h-124 a8 8 0 0 1 -8 -8 v-86 a8 8 0 0 1 8 -8z" fill="url(#egB)"></path>
        <g className="eg-card">
          <rect x="96" y="54" width="92" height="110" rx="8" fill="#fff"></rect>
          <path d="M168 54 h12 a8 8 0 0 1 8 8 v12 z" fill="#E4DCFC"></path>
          <circle cx="118" cy="80" r="11" fill="#EDE7FE"></circle>
          <circle cx="118" cy="77" r="4.5" fill="#B6A3F5"></circle>
          <path d="M110 88 a8 6 0 0 1 16 0" fill="#B6A3F5"></path>
          <rect x="135" y="73" width="38" height="6" rx="3" fill="#E4DCFC"></rect>
          <rect x="135" y="84" width="26" height="5" rx="2.5" fill="#EFEAFD"></rect>
          <rect x="108" y="104" width="68" height="5" rx="2.5" fill="#EFEAFD"></rect>
          <rect x="108" y="115" width="56" height="5" rx="2.5" fill="#EFEAFD"></rect>
        </g>
        <path d="M66 118 a8 8 0 0 1 8 -8 h132 a8 8 0 0 1 8 8 l-6 68 a8 8 0 0 1 -8 7 h-120 a8 8 0 0 1 -8 -7z" fill="url(#egF)" opacity=".96"></path>
        <g className="eg-plus"><circle cx="206" cy="176" r="15" fill="#8B5CF6"></circle><path d="M206 169 v14 M199 176 h14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"></path></g>
        <g className="eg-plane eg-p1" transform="translate(222 34) scale(1)"><path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path><path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path></g>
        <g className="eg-plane eg-p2" transform="translate(38 120) scale(0.7)"><path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path><path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path></g>
        <g className="eg-plane eg-p3" transform="translate(196 206) scale(0.38)"><path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path><path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path></g>
      </svg>
      <h2>All caught up</h2>
      <p>New documents from providers and facilities show up here for you to check.</p>
      <div className="fl-actions">
        <button type="button" className="btn btn-secondary" onClick={onPatients}><Icon name="users" />Go to patients</button>
      </div>
    </div>
  );
}

function DocDialog({ d, onClose, onReview }: { d: ReviewDoc; onClose: () => void; onReview: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="scrim dr-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dr-dt" data-size="md">
        <div className="panel-header">
          <span className="panel-icon" data-tone="info"><Icon name="file-text" /></span>
          <div className="panel-heading">
            <h2 className="panel-title" id="dr-dt">{d.r.title}</h2>
            <p className="panel-desc">Received {agoText(d.at).toLowerCase()}</p>
          </div>
          <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="panel-body">
          <dl className="dr-kv">
            <dt>Type</dt><dd><span className="tag">{d.kind}</span></dd>
            <dt>Patient</dt><dd>{d.p.name} · {d.c.code}</dd>
            <dt>Treatment</dt><dd>{d.t.name}</dd>
            <dt>Sent by</dt><dd>{d.r.by}</dd>
            <dt>Received</dt><dd>{fmtShort(d.at)}, {d.time}</dd>
            <dt>Status</dt><dd>{d.pending ? <span className="tag-status" data-tone="warning">Pending review</span> : <span className="tag-status" data-tone="success">Reviewed</span>}</dd>
          </dl>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={onReview}>{d.pending ? "Review document" : "Open document"}</button>
        </div>
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

export default function DocumentsToReview() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { patients } = usePatients();
  const tab = params.get("tab") === "reviewed" ? "reviewed" : "pending";
  const view = params.get("view") === "grid" ? "grid" : "list";
  const [who, setWho] = useState<string[]>([]);
  const [prov, setProv] = useState<string[]>([]);
  const [kind, setKind] = useState<string[]>([]);
  const [sort, setSort] = useState<"new" | "old">("new");
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<ReviewDoc | null>(null);
  const [toast, setToast] = useState<string | null>((location.state as { toast?: string } | null)?.toast ?? null);

  useEffect(() => {
    if ((location.state as { toast?: string } | null)?.toast) navigate(location.pathname + location.search, { replace: true, state: null });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const docs = useMemo(() => reviewDocs(patients.filter((p) => p.status !== "Deactivated")), [patients]);
  const pending = docs.filter((d) => d.pending);
  const reviewed = docs.filter((d) => !d.pending);
  const base = tab === "pending" ? pending : reviewed;
  const qq = q.trim().toLowerCase();
  const list = base
    .filter((d) => (!who.length || who.includes(d.p.name)) && (!prov.length || prov.includes(d.r.by)) && (!kind.length || kind.includes(d.kind)))
    .filter((d) => !qq || `${d.r.title} ${d.p.name} ${d.r.by}`.toLowerCase().includes(qq))
    .sort((a, b) => (sort === "new" ? 1 : -1) * (+b.at - +a.at || b.time.localeCompare(a.time)));

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  const empty = tab === "pending" && pending.length === 0;
  const overlay = (
    <>
      {detail && <DocDialog d={detail} onClose={() => setDetail(null)} onReview={() => navigate(reviewPath(detail))} />}
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );

  return (
    <>
      <DesignStyles board={empty ? "FL-R08-Queue-empty" : view === "grid" ? "FL-R01b-Documents-grid" : "FL-R01-Documents-to-review"} />
      <AppShell overlay={overlay}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Documents to review</h1></div>
            <div className="page-actions">
              {!empty && (
                <div className="segmented" data-size="sm" data-icons="" role="radiogroup" aria-label="View">
                  <button type="button" role="radio" className="segment" aria-checked={view === "list"} aria-label="List view" onClick={() => setParam("view", null)}><Icon name="list" /></button>
                  <button type="button" role="radio" className="segment" aria-checked={view === "grid"} aria-label="Grid view" onClick={() => setParam("view", "grid")}><Icon name="layout-grid" /></button>
                </div>
              )}
            </div>
          </div>

          <div className="tab-row">
            <div className="tabs" data-variant="underline" role="tablist" aria-label="Review status">
              <button type="button" role="tab" className="tab" aria-selected={tab === "pending"} onClick={() => setParam("tab", null)}>Pending review<span className="badge">{pending.length}</span></button>
              <button type="button" role="tab" className="tab" aria-selected={tab === "reviewed"} onClick={() => setParam("tab", "reviewed")}>Reviewed<span className="badge">{reviewed.length}</span></button>
            </div>
          </div>

          {empty ? (
            <QueueEmpty onPatients={() => navigate("/patients")} />
          ) : (
            <>
              <div className="rv-toolbar">
                <RvDropdown label="Patient" options={uniq(base.map((d) => d.p.name))} value={who} onChange={setWho} />
                <RvDropdown label="Provider" options={uniq(base.map((d) => d.r.by))} value={prov} onChange={setProv} />
                <RvDropdown label="Document type" options={uniq(base.map((d) => d.kind))} value={kind} onChange={setKind} />
                <RvSort value={sort} options={[["new", "Latest first"], ["old", "Oldest first"]]} onChange={setSort} />
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search documents" aria-label="Search documents" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
              </div>

              {!list.length ? (
                <div className="od-clear" role="status" style={{ padding: "64px 0" }}>
                  <h3>Nothing matches these filters</h3>
                  <p>Try another patient, provider or document type.</p>
                </div>
              ) : view === "list" ? (
                <div className="list dr-list">
                  <div className="list-body">
                    {list.map((d) => (
                      <div key={`${d.t.id}${d.r.id}`} className="list-row dr-grid" data-interactive="" tabIndex={0} onClick={() => setDetail(d)} onKeyDown={(e) => e.key === "Enter" && setDetail(d)}>
                        <span className="dr-doc">
                          <span className="tk-doc"><Icon name={d.r.image ? "image" : "file-text"} /></span>
                          <span className="dr-2"><b>{d.r.title}</b></span>
                        </span>
                        <span className="dr-p">
                          <span className="avatar" data-size="sm" data-pc={pcOf(d.p.name)}>{d.p.initials}</span>
                          <span className="dr-2"><b>{d.p.name}</b><span>Patient</span></span>
                        </span>
                        <span className="dr-p">
                          <span className="avatar" data-size="sm" data-pc={pcOf(d.r.by)}>{d.r.byInitials || ini(d.r.by)}</span>
                          <span className="dr-2"><b>{d.r.by}</b><span>{d.r.byRole}</span></span>
                        </span>
                        <span><span className="tag">{d.kind}</span></span>
                        <span className="dr-2 dr-rc">
                          <b className="dr-age" data-tone={tab === "pending" && daysBefore(d.at) >= 7 ? "danger" : undefined}>{agoText(d.at)}</b>
                          <span>{fmtShort(d.at)}, {d.time}</span>
                        </span>
                        <button type="button" className="icon-btn btn-ghost dr-open" data-size="sm" aria-label="Open document details" onClick={(e) => { e.stopPropagation(); setDetail(d); }}><Icon name="chevron-right" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: "var(--space-16)" }}>
                  {list.map((d) => (
                    <div key={`${d.t.id}${d.r.id}`} className="card" data-interactive="" tabIndex={0} onClick={() => setDetail(d)} onKeyDown={(e) => e.key === "Enter" && setDetail(d)}>
                      <div className="card-body stack">
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <span className="tk-doc"><Icon name={d.r.image ? "image" : "file-text"} /></span>
                          <span className="tag">{d.kind}</span>
                        </div>
                        <div className="list-row-main">
                          <span className="list-row-title">{d.r.title}</span>
                          <span className="list-row-sub">{d.p.name}</span>
                        </div>
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <span className="list-row-main"><span className="list-row-sub">{d.r.by}</span><span className="list-row-sub">{fmtShort(d.at)}</span></span>
                          <button type="button" className="btn btn-secondary" data-size="sm" onClick={(e) => { e.stopPropagation(); navigate(reviewPath(d)); }}>{d.pending ? "Review" : "Open"}</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </AppShell>
    </>
  );
}
