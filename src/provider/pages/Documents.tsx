/* Documents (sidebar), ported from the design boards:
   DC-01 Requested tab (default, grid of requested items), DC-02 All documents (?tab=all, list with Patient, Uploaded by and Sort),
   DC-03 Upload records (upload dialog with the patient picker). */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ProviderShell } from "../Shell";
import { fmtRel, fmtShort, pcOf, timeKey, type RecordRequest } from "../data";
import { useProvider } from "../store";
import { DesignStyles, Icon, RvDropdown, useToast } from "../ui";
import { RvSort } from "../../pages/Approvals";
import { RecordViewer, RespondDialog, UploadDialog, docKind } from "../dialogs/records";
import { groupRequests, isNewDoc } from "./patients/RecordsTabs";
import "../css/records.css";

const UPLOADERS = ["Attorney", "Other provider", "Facility", "You"];
const uniq = (xs: string[]) => [...new Set(xs)];

function NoResults({ what }: { what: string }) {
  return (
    <div className="hx-empty">
      <span className="fl-badge"><Icon name="search" /></span>
      <h2>No matching {what}</h2>
      <p>Try a different search or filter.</p>
    </div>
  );
}

export function Documents() {
  const s = useProvider();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "all" ? "all" : "requested";
  const [views, setViews] = useState<{ requested: "list" | "grid"; all: "list" | "grid" }>({ requested: "grid", all: "list" });
  const view = views[tab];
  const [toast, showToast] = useToast();
  const [upload, setUpload] = useState(false);
  const [respond, setRespond] = useState<{ patientId: string; ids: string[] } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  const [rqPatients, setRqPatients] = useState<string[]>([]);
  const [rqBy, setRqBy] = useState<string[]>([]);
  const [rqQ, setRqQ] = useState("");
  const [dPatients, setDPatients] = useState<string[]>([]);
  const [dBy, setDBy] = useState<string[]>([]);
  const [sort, setSort] = useState<"new" | "old">("new");
  const [dQ, setDQ] = useState("");

  const name = (pid: string) => s.patient(pid)?.name ?? "";
  const open = s.recordRequests.filter((r) => r.status === "open");
  const docs = s.records;

  const rqList = (() => {
    const n = rqQ.trim().toLowerCase();
    return open.filter((r) => (!rqPatients.length || rqPatients.includes(name(r.patientId))) && (!rqBy.length || rqBy.includes(r.by)) && (!n || `${r.title} ${r.by} ${name(r.patientId)}`.toLowerCase().includes(n)));
  })();

  const docList = (() => {
    const n = dQ.trim().toLowerCase();
    const out = docs.filter((d) => (!dPatients.length || dPatients.includes(name(d.patientId))) && (!dBy.length || dBy.includes(d.by)) && (!n || `${d.title} ${d.from} ${name(d.patientId)}`.toLowerCase().includes(n)));
    out.sort((a, b) => b.date.localeCompare(a.date) || timeKey(b.time) - timeKey(a.time));
    return sort === "new" ? out : out.reverse();
  })();

  const setTab = (t: "requested" | "all") => {
    const next = new URLSearchParams(params);
    if (t === "all") next.set("tab", "all");
    else next.delete("tab");
    setParams(next, { replace: true });
  };

  /** Upload on a requested item answers that requester's request for the patient (RU-08). */
  const answer = (r: RecordRequest) => {
    const g = groupRequests(open.filter((x) => x.patientId === r.patientId)).find((x) => x.items.some((i) => i.id === r.id));
    setRespond({ patientId: r.patientId, ids: g ? g.items.map((i) => i.id) : [r.id] });
  };

  const download = (title: string) => showToast(`Downloading ${title}`);
  const uploaderName = (by: string, from: string) => (by === "You" ? "You" : from);

  return (
    <>
      <DesignStyles board={tab === "all" ? "DC-02-Documents-all" : "DC-01-Documents-requested"} extra={[tab === "all" ? "DC-01-Documents-requested" : "DC-02-Documents-all", "DC-03-Upload-records"]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Documents</h1></div>
            <div className="page-actions">
              <div className="segmented" data-size="sm" data-icons="" role="radiogroup" aria-label="View">
                <button type="button" role="radio" className="segment" aria-checked={view === "list"} aria-label="List view" onClick={() => setViews((v) => ({ ...v, [tab]: "list" }))}><Icon name="list" /></button>
                <button type="button" role="radio" className="segment" aria-checked={view === "grid"} aria-label="Grid view" onClick={() => setViews((v) => ({ ...v, [tab]: "grid" }))}><Icon name="layout-grid" /></button>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setUpload(true)}><Icon name="upload" />Upload records</button>
            </div>
          </div>

          <div className="tab-row dc-tabs">
            <div className="tabs" data-variant="underline" role="tablist" aria-label="Documents">
              <button type="button" role="tab" className="tab" aria-selected={tab === "requested"} onClick={() => setTab("requested")}>Requested<span className="badge">{open.length}</span></button>
              <button type="button" role="tab" className="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>All documents<span className="badge">{docs.length}</span></button>
            </div>
          </div>

          {tab === "requested" ? (
            <>
              <div className="rv-toolbar">
                <RvDropdown label="Patient" options={uniq(open.map((r) => name(r.patientId)))} value={rqPatients} onChange={setRqPatients} />
                <RvDropdown label="Requested by" options={uniq(open.map((r) => r.by))} value={rqBy} onChange={setRqBy} />
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search requests" aria-label="Search requests" value={rqQ} onChange={(e) => setRqQ(e.target.value)} />
                </div>
              </div>
              {!open.length ? (
                <div className="hx-empty">
                  <span className="fl-badge"><Icon name="circle-check" /></span>
                  <h2>No open requests</h2>
                  <p>When an attorney or case manager asks you for records, they’ll show up here.</p>
                </div>
              ) : !rqList.length ? (
                <NoResults what="requests" />
              ) : view === "grid" ? (
                <div className="dc-grid">
                  {rqList.map((r) => (
                    <div key={r.id} className="card" data-interactive="" tabIndex={0} onClick={() => answer(r)} onKeyDown={(e) => e.key === "Enter" && answer(r)}>
                      <div className="card-body stack">
                        <div className="row" style={{ justifyContent: "space-between" }}><span className="tk-doc"><Icon name="file-text" /></span></div>
                        <div className="list-row-main">
                          <span className="list-row-title">{r.title}</span>
                          <span className="list-row-sub">Requested {fmtShort(r.requested)}</span>
                        </div>
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <span className="list-row-main">
                            <span className="list-row-sub" style={{ color: "var(--fg-default)" }}>{r.by}</span>
                            <span className="list-row-sub">Requested by</span>
                          </span>
                          <button type="button" className="btn btn-secondary" data-size="sm" onClick={(e) => { e.stopPropagation(); answer(r); }}>Upload</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="list dr-list">
                  <div className="list-body">
                    {rqList.map((r) => {
                      const p = s.patient(r.patientId);
                      return (
                        <div key={r.id} className="list-row dr-grid" data-interactive="" tabIndex={0} onClick={() => answer(r)} onKeyDown={(e) => e.key === "Enter" && answer(r)}>
                          <span className="dr-doc">
                            <span className="tk-doc"><Icon name="file-text" /></span>
                            <span className="dr-2"><b>{r.title}</b><span>Requested {fmtShort(r.requested)}</span></span>
                          </span>
                          <span className="dr-p dc-by">
                            <span className="avatar" data-size="sm" data-pc={pcOf(p?.name ?? "")}>{p?.initials}</span>
                            <span className="dr-2"><b>{p?.name}</b><span>Patient</span></span>
                          </span>
                          <span className="dr-p dc-by">
                            <span className="avatar" data-size="sm" data-pc={pcOf(r.by)}>{r.byInitials}</span>
                            <span className="dr-2"><b>{r.by}</b><span>Requested by</span></span>
                          </span>
                          <span className="dr-2 dr-rc"><b className="dr-age">{fmtRel(r.requested)}</b><span>Requested</span></span>
                          <span className="dc-acts">
                            <button type="button" className="btn btn-secondary" data-size="sm" onClick={(e) => { e.stopPropagation(); answer(r); }}>Upload</button>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="rv-toolbar">
                <RvDropdown label="Patient" options={uniq(docs.map((d) => name(d.patientId)))} value={dPatients} onChange={setDPatients} />
                <RvDropdown label="Uploaded by" options={UPLOADERS} value={dBy} onChange={setDBy} />
                <RvSort value={sort} options={[["new", "Latest first"], ["old", "Oldest first"]]} onChange={setSort} />
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search documents" aria-label="Search documents" value={dQ} onChange={(e) => setDQ(e.target.value)} />
                </div>
              </div>
              {!docList.length ? (
                <NoResults what="documents" />
              ) : view === "list" ? (
                <div className="list dr-list">
                  <div className="list-body">
                    {docList.map((d) => {
                      const p = s.patient(d.patientId);
                      const who = uploaderName(d.by, d.from);
                      return (
                        <div key={d.id} className="list-row dr-grid" data-interactive="" tabIndex={0} onClick={() => setViewing(d.id)} onKeyDown={(e) => e.key === "Enter" && setViewing(d.id)}>
                          <span className="dr-doc">
                            {isNewDoc(d) && <span className="nu-dot" role="img" aria-label="New upload" title="New upload"></span>}
                            <span className="tk-doc"><Icon name={docKind(d).icon} /></span>
                            <span className="dr-2"><b>{d.title}</b><span>{d.meta}</span></span>
                          </span>
                          <span className="dr-p dc-by">
                            <span className="avatar" data-size="sm" data-pc={pcOf(p?.name ?? "")}>{p?.initials}</span>
                            <span className="dr-2"><b>{p?.name}</b><span>Patient</span></span>
                          </span>
                          <span className="dr-p dc-by">
                            <span className="avatar" data-size="sm" data-pc={pcOf(d.from)}>{d.fromInitials}</span>
                            <span className="dr-2"><b>{who}</b><span>Uploaded by</span></span>
                          </span>
                          <span className="dr-2 dr-rc"><b className="dr-age">{fmtRel(d.date)}</b><span>{d.time}</span></span>
                          <span className="dc-acts" onClick={(e) => e.stopPropagation()}>
                            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Download ${d.title}`} onClick={() => download(d.title)}><Icon name="download" /></button>
                            <button type="button" className="icon-btn btn-ghost dr-open" data-size="sm" aria-label={`Open ${d.title}`} onClick={() => setViewing(d.id)}><Icon name="chevron-right" /></button>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="dc-grid">
                  {docList.map((d) => {
                    const p = s.patient(d.patientId);
                    return (
                      <div key={d.id} className="card" data-interactive="" tabIndex={0} onClick={() => setViewing(d.id)} onKeyDown={(e) => e.key === "Enter" && setViewing(d.id)}>
                        <div className="card-body stack">
                          <div className="row" style={{ justifyContent: "space-between" }}>
                            <span className="tk-doc"><Icon name={docKind(d).icon} /></span>
                            {isNewDoc(d) && <span className="nu-dot" role="img" aria-label="New upload" title="New upload"></span>}
                          </div>
                          <div className="list-row-main">
                            <span className="list-row-title">{d.title}</span>
                            <span className="list-row-sub">{p?.name} · {fmtRel(d.date)}</span>
                          </div>
                          <div className="row" style={{ justifyContent: "space-between" }}>
                            <span className="list-row-main">
                              <span className="list-row-sub" style={{ color: "var(--fg-default)" }}>{uploaderName(d.by, d.from)}</span>
                              <span className="list-row-sub">Uploaded by</span>
                            </span>
                            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Download ${d.title}`} onClick={(e) => { e.stopPropagation(); download(d.title); }}><Icon name="download" /></button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>
      </ProviderShell>

      {upload && <UploadDialog onClose={() => setUpload(false)} onDone={showToast} />}
      {respond && <RespondDialog patientId={respond.patientId} requestIds={respond.ids} onClose={() => setRespond(null)} onDone={showToast} />}
      {viewing && <RecordViewer recordId={viewing} onClose={() => setViewing(null)} onToast={showToast} />}
    </>
  );
}
