/* Patient profile tab bodies, ported from the design boards:
   DocumentsTab  RU-01 (All, Uploaded-by filter), RU-07 (request banner on All), RU-07b (Requested), RU-07c (several requests),
                 RU-07d (no open requests), RU-05 (new uploads at the top).
   BillingTab    BL-01 (bills you uploaded), BL-03 (after upload), BL-04 (empty).
   Each renders only what sits inside the profile's .pdw-scroll: the .pdw-hd title row and the .v2-col body. */
import { useMemo, useState } from "react";
import { TODAY, fmtRel, fmtShort, type RecordDoc, type RecordRequest } from "../../data";
import { useProvider } from "../../store";
import { Icon, RvDropdown } from "../../ui";
import { RecordViewer, RespondDialog, UploadDialog, UPLOADER_TONE, docKind, possessive } from "../../dialogs/records";
import "../../css/records.css";

export interface TabProps { patientId: string; onToast: (t: string) => void }

const UPLOADERS = ["Attorney", "Other provider", "Facility", "You"];

/** Open requests grouped the way the design shows them: one banner per requester and day (RU-07c). */
export function groupRequests(reqs: RecordRequest[]) {
  const groups: { key: string; by: string; byRole: string; requested: string; items: RecordRequest[] }[] = [];
  for (const r of reqs) {
    const key = `${r.patientId}|${r.by}|${r.requested}`;
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(r);
    else groups.push({ key, by: r.by, byRole: r.byRole, requested: r.requested, items: [r] });
  }
  return groups;
}

/** A document counts as new when it is flagged so, or when you uploaded it today (RU-05). */
export const isNewDoc = (r: RecordDoc) => !!r.isNew || (r.by === "You" && r.date === TODAY);

function RequestBanner({ g, onUpload }: { g: ReturnType<typeof groupRequests>[number]; onUpload: () => void }) {
  const role = /^attorney/i.test(g.byRole) ? "" : `${g.byRole} · `;
  return (
    <div className="hx-rq" style={{ borderColor: "#ECECF0", background: "#fff" }}>
      <span className="hx-f-i" style={{ background: "#F4F1FE" }}><Icon name="clipboard-list" /></span>
      <div className="b">
        <b>{g.by} requested records · {fmtShort(g.requested)}</b>
        <span>{role}{g.items.map((r) => r.title).join(" · ")}</span>
      </div>
      <button type="button" className="btn btn-secondary" onClick={onUpload}><Icon name="upload" />Upload</button>
    </div>
  );
}

export function DocumentsTab({ patientId, onToast }: TabProps) {
  const s = useProvider();
  const docs = s.recordsOf(patientId);
  const open = s.openRequestsOf(patientId);
  const [view, setView] = useState<"all" | "requested">("all");
  const [by, setBy] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [upload, setUpload] = useState(false);
  const [respond, setRespond] = useState<string[] | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  const needle = q.trim().toLowerCase();
  const list = useMemo(
    () => docs.filter((d) => (!by.length || by.includes(d.by)) && (!needle || `${d.title} ${d.from} ${d.fromSub}`.toLowerCase().includes(needle))),
    [docs, by, needle],
  );
  const groups = groupRequests(open.filter((r) => !needle || `${r.title} ${r.by}`.toLowerCase().includes(needle)));

  const banners = (
    <div className="stack" style={{ gap: 12 }}>
      {groups.map((g) => <RequestBanner key={g.key} g={g} onUpload={() => setRespond(g.items.map((r) => r.id))} />)}
    </div>
  );

  return (
    <>
      <div className="pdw-hd">
        <h2 className="pdw-ttl">Documents</h2>
        <div className="pdw-hacts">
          <button type="button" className="btn btn-primary" data-size="sm" onClick={() => setUpload(true)}><Icon name="upload" />Upload records</button>
        </div>
      </div>
      <div className="v2-col">
        <div className="rv-toolbar">
          <div className="chip-group ru-chips">
            <button type="button" className="chip" aria-pressed={view === "all"} onClick={() => setView("all")}>
              <Icon name="check" className="icon chip-check" />All<span className="chip-count">{docs.length}</span>
            </button>
            <button type="button" className="chip" aria-pressed={view === "requested"} onClick={() => setView("requested")}>
              <Icon name="check" className="icon chip-check" />Requested<span className="chip-count">{open.length}</span>
            </button>
          </div>
          <RvDropdown label="Uploaded by" options={UPLOADERS} value={by} onChange={setBy} />
          <div className="input rv-search" data-size="sm">
            <Icon name="search" />
            <input type="search" placeholder="Search documents" aria-label="Search documents" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {view === "requested" ? (
          <>
            <p className="hx-lab" style={groups.length ? { marginBottom: 8 } : undefined}>Requested</p>
            {groups.length ? banners : (
              <div className="hx-empty">
                <span className="fl-badge"><Icon name={open.length ? "search" : "circle-check"} /></span>
                <h2>{open.length ? "No matching requests" : "No open requests"}</h2>
                <p>{open.length ? "Try a different search." : "When an attorney or case manager asks you for records, they’ll show up here."}</p>
              </div>
            )}
          </>
        ) : (
          <>
            {groups.length > 0 && (
              <>
                <p className="hx-lab">Requested</p>
                {banners}
              </>
            )}
            <p className="hx-lab">{groups.length ? "Documents" : "All documents"}</p>
            {list.length ? (
              <div className="table-card" data-list="doc" style={{ ["--ls-cols" as string]: "2.7fr 1.8fr .8fr .6fr 88px" }}>
                <div className="table-scroll" tabIndex={0} role="region" aria-label="Documents">
                  <table className="table">
                    <caption className="sr-only">Documents</caption>
                    <thead>
                      <tr>
                        <th scope="col"><Icon name="file-text" />Document</th>
                        <th scope="col"><Icon name="briefcase" />From</th>
                        <th scope="col"><Icon name="user" />Uploaded by</th>
                        <th scope="col"><Icon name="calendar" />Date</th>
                        <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((d) => {
                        const k = docKind(d);
                        const tone = UPLOADER_TONE[d.by];
                        return (
                          <tr key={d.id} data-interactive="" tabIndex={0} onClick={() => setViewing(d.id)} onKeyDown={(e) => e.key === "Enter" && setViewing(d.id)}>
                            <td>
                              <div className="dl-doc">
                                <span className="dl-ic" data-k={k.k}><Icon name={k.icon} /></span>
                                <div className="dl-t">
                                  <span className="dl-n">{d.title}{isNewDoc(d) && <span className="dl-new">New</span>}</span>
                                  <span className="cell-secondary">{d.meta}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div className="dl-from">
                                <span className="dl-av" data-tone={tone}>{d.fromInitials}</span>
                                <div className="dl-t"><span className="dl-n">{d.from}</span><span className="cell-secondary">{d.fromSub}</span></div>
                              </div>
                            </td>
                            <td><span className="rv-tag" data-tone={tone}>{d.by}</span></td>
                            <td className="cell-secondary">{fmtRel(d.date)}</td>
                            <td className="hx-act" onClick={(e) => e.stopPropagation()}>
                              <div className="dl-acts">
                                <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`View ${d.title}`} onClick={() => setViewing(d.id)}><Icon name="eye" /></button>
                                <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Download ${d.title}`} onClick={() => onToast(`Downloading ${d.title}`)}><Icon name="download" /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="hx-empty">
                <span className="fl-badge"><Icon name="search" /></span>
                <h2>No matching documents</h2>
                <p>Try a different search or filter.</p>
              </div>
            )}
          </>
        )}
      </div>

      {upload && <UploadDialog patientId={patientId} onClose={() => setUpload(false)} onDone={onToast} />}
      {respond && <RespondDialog patientId={patientId} requestIds={respond} onClose={() => setRespond(null)} onDone={onToast} />}
      {viewing && <RecordViewer recordId={viewing} onClose={() => setViewing(null)} onToast={onToast} />}
    </>
  );
}

/** The design's empty-folder illustration (BL-04). */
function EmptyArt() {
  return (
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
      <g className="eg-plus">
        <circle cx="206" cy="176" r="15" fill="#8B5CF6"></circle>
        <path d="M206 169 v14 M199 176 h14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"></path>
      </g>
      <g className="eg-plane eg-p1" transform="translate(222 34) scale(1)"><path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path><path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path></g>
      <g className="eg-plane eg-p2" transform="translate(38 120) scale(0.7)"><path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path><path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path></g>
      <g className="eg-plane eg-p3" transform="translate(196 206) scale(0.38)"><path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path><path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path></g>
    </svg>
  );
}

/** "Sent to" cell: the patient's attorney (BL-01, LS-04). */
export function SentTo({ name, initials, firm }: { name: string; initials: string; firm: string }) {
  return (
    <div className="cell-primary bl-to">
      <span className="avatar" data-size="sm" data-tone="brand">{initials}</span>
      <span className="bl-2"><b>{name}</b><span>{firm}</span></span>
    </div>
  );
}

export function BillingTab({ patientId, onToast }: TabProps) {
  const s = useProvider();
  const p = s.patient(patientId);
  const bills = s.billsOf(patientId);
  const [upload, setUpload] = useState(false);
  if (!p) return null;
  const att = s.attorneyOf(p);
  const first = p.name.split(" ")[0];

  return (
    <>
      <div className="pdw-hd">
        <h2 className="pdw-ttl">Billing</h2>
        <div className="pdw-hacts">
          {bills.length > 0 && <button type="button" className="btn btn-primary" data-size="sm" onClick={() => setUpload(true)}><Icon name="upload" />Upload bill</button>}
        </div>
      </div>
      <div className="v2-col">
        {bills.length ? (
          <div className="table-card" data-list="bill">
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Bills">
              <table className="table">
                <caption className="sr-only">Bills you uploaded</caption>
                <thead>
                  <tr>
                    <th scope="col"><Icon name="receipt" />Bill</th>
                    <th scope="col"><Icon name="calendar" />Uploaded</th>
                    <th scope="col"><Icon name="send" />Sent to</th>
                    <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((b) => (
                    <tr key={b.id} data-interactive="" tabIndex={0}>
                      <td><div className="cell-primary"><span className="tk-doc"><Icon name="receipt" /></span><span>{b.title}</span></div></td>
                      <td className="cell-secondary">{fmtRel(b.uploaded)}</td>
                      <td><SentTo {...att} /></td>
                      <td className="hx-act">
                        <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Download ${b.title}`} onClick={() => onToast(`Downloading ${b.title}`)}><Icon name="download" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="hx-empty">
            <EmptyArt />
            <h2>No bills uploaded yet</h2>
            <p>Upload your bills for {p.name} as files. They go to {att.name} and are also filed in {possessive(first)} records.</p>
            <button type="button" className="btn btn-primary" onClick={() => setUpload(true)}><Icon name="upload" />Upload bill</button>
          </div>
        )}
      </div>
      {upload && <UploadDialog patientId={patientId} mode="bill" onClose={() => setUpload(false)} onDone={onToast} />}
    </>
  );
}
