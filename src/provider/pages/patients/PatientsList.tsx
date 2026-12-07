/* Patients list, ported from PA-01-Patients-list (rows, attorney filter, search, row menu and the patient drawer its
   inline script drives), PA-02-Patients-no-results and PA-03-Patients-empty. */
import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProviderShell } from "../../Shell";
import { DesignStyles, Icon, RvDropdown, useEscape, useOutsideClose } from "../../ui";
import { useProvider } from "../../store";
import { ATTORNEYS, fmtDay, fmtShort, parse, pcOf, type Patient } from "../../data";
import { APPT_DIALOG_BOARDS, CreateAppointmentDialog, useApptToast } from "../../dialogs/appointments";

const fmtYear = (iso: string) => `${fmtShort(iso)}, ${parse(iso).getFullYear()}`;
const ALERT_TONE = { "On track": "brand", "At risk": "warning", "Off track": "danger" } as const;

function NoResultsArt() {
  return (
    <svg className="eg eg-nores" viewBox="0 0 280 220" aria-hidden="true">
      <defs>
        <linearGradient id="egF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#DCD2FB"></stop><stop offset="1" stopColor="#B6A3F5"></stop></linearGradient>
        <linearGradient id="egB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E9E3FC"></stop><stop offset="1" stopColor="#CFC3F8"></stop></linearGradient>
        <linearGradient id="egP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#EDE7FE"></stop><stop offset="1" stopColor="#B9A6F6"></stop></linearGradient>
      </defs>
      <circle className="eg-bg" cx="140" cy="108" r="92" fill="#F4F1FD"></circle>
      <path d="M74 92 h44 l10 12 h78 a8 8 0 0 1 8 8 v74 a8 8 0 0 1 -8 8 h-124 a8 8 0 0 1 -8 -8 v-86 a8 8 0 0 1 8 -8z" fill="url(#egB)"></path>
      <g className="eg-card eg-card2">
        <rect x="100" y="62" width="84" height="96" rx="8" fill="#fff"></rect>
        <rect x="112" y="78" width="44" height="6" rx="3" fill="#E4DCFC"></rect>
        <rect x="112" y="90" width="58" height="5" rx="2.5" fill="#EFEAFD"></rect>
        <rect x="112" y="101" width="40" height="5" rx="2.5" fill="#EFEAFD"></rect>
      </g>
      <path d="M66 118 a8 8 0 0 1 8 -8 h132 a8 8 0 0 1 8 8 l-6 68 a8 8 0 0 1 -8 7 h-120 a8 8 0 0 1 -8 -7z" fill="url(#egF)" opacity=".96"></path>
      <g className="eg-mag">
        <circle cx="176" cy="120" r="26" fill="#fff" fillOpacity=".55" stroke="#8B5CF6" strokeWidth="7"></circle>
        <path d="M195 139 l20 20" stroke="#8B5CF6" strokeWidth="9" strokeLinecap="round"></path>
        <path d="M164 112 a14 14 0 0 1 12 -6" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none"></path>
      </g>
      <g className="eg-dots">
        <circle cx="58" cy="66" r="4" fill="#C9BDF5"></circle>
        <circle cx="226" cy="74" r="3" fill="#D8B4FE"></circle>
        <circle cx="232" cy="190" r="5" fill="#E4DCFC"></circle>
      </g>
      <g className="eg-plane eg-p1" transform="translate(214 24) scale(0.8)">
        <path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path>
        <path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path>
      </g>
    </svg>
  );
}

function EmptyArt() {
  const plane = (cls: string, t: string) => (
    <g className={`eg-plane ${cls}`} transform={t}>
      <path d="M0 14 L34 0 L22 30 L15 19 Z" fill="url(#egP)"></path>
      <path d="M15 19 L34 0 L12 22 Z" fill="#A794F2"></path>
    </g>
  );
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
      {plane("eg-p1", "translate(222 34) scale(1)")}
      {plane("eg-p2", "translate(38 120) scale(0.7)")}
      {plane("eg-p3", "translate(196 206) scale(0.38)")}
    </svg>
  );
}

function RowMenu({ p, onView, onCreate }: { p: Patient; onView: () => void; onCreate: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  useEscape(close, open);
  const item = (icon: string, label: string, fn: () => void) => (
    <button type="button" className="menu-item" role="menuitem" onClick={() => { setOpen(false); fn(); }}><Icon name={icon} />{label}</button>
  );
  return (
    <span className="popover-anchor pl-act" ref={ref}>
      <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${p.name}`} onClick={() => setOpen((o) => !o)}>
        <Icon name="ellipsis" />
      </button>
      {open && (
        <div className="menu" data-floating="" role="menu" aria-label={`Actions for ${p.name}`} style={{ top: "calc(100% + var(--space-4))", right: 0 }}>
          {item("eye", "View patient", onView)}
          {item("calendar-plus", "Create appointment", onCreate)}
        </div>
      )}
    </span>
  );
}

function Drawer({ p, onClose, onCreate, onOpen }: { p: Patient; onClose: () => void; onCreate: () => void; onOpen: () => void }) {
  const ctx = useProvider();
  useEscape(onClose);
  const att = ctx.attorneyOf(p);
  const next = ctx.nextAppt(p.id);
  const last = ctx.lastVisit(p.id);
  const docs = ctx.recordsOf(p.id).length;
  const pending = ctx.requestsOf(p.id).find((r) => r.kind === "Procedure" && r.status === "pending");
  return (
    <>
      <div className="pa-scrim" onClick={onClose}></div>
      <aside className="cw-detail pa-drawer" aria-label="Patient details">
        <div className="rv-pd-in">
          <div className="pdv">
            <button type="button" className="icon-btn btn-ghost pdv-x pa-close" aria-label="Close patient details" onClick={onClose}><Icon name="x" /></button>
            <div className="pdv-hero">
              <div className="pdw-id">
                <span className="avatar" data-size="lg" data-tone="brand" data-pc={pcOf(p.name)}>{p.initials}</span>
                <h2 className="pdw-name">{p.name}</h2>
              </div>
              <div className="pdv-lines">
                <div className="pdw-line"><Icon name="activity" /><span>{p.injury.label}</span></div>
                <div className="pdw-line"><Icon name="briefcase" /><span>Assigned by {att.name} · {att.firm}</span></div>
              </div>
            </div>
            <div className="pd" style={{ padding: "0 24px 24px" }}>
              {pending && (
                <div className="alert" data-tone="warning" role="status">
                  <Icon name="clock" />
                  <div className="alert-content">
                    <div className="alert-title">Procedure awaiting attorney approval</div>
                    <div>{pending.title}{pending.date ? ` · Proposed ${fmtDay(pending.date)}` : ""}</div>
                  </div>
                </div>
              )}
              <section className="pd-sec">
                <h3>Referral</h3>
                <div className="pd-row"><span><Icon name="briefcase" /><span>Attorney</span></span><b>{att.name}</b></div>
                <div className="pd-row"><span><Icon name="briefcase" />Law firm</span><b>{att.firm}</b></div>
                <div className="pd-row"><span><Icon name="calendar" />Assigned on</span><b>{fmtYear(p.assignedOn)}</b></div>
              </section>
              <section className="pd-sec">
                <h3>Injury</h3>
                <div className="pd-row"><span><Icon name="activity" />Body part affected</span><b>{p.injury.label}</b></div>
                <div className="pd-row"><span><Icon name="file-text" />Details</span><b>{p.injury.details}</b></div>
              </section>
              <section className="pd-sec">
                <h3>Appointments</h3>
                <div className="pd-row"><span><Icon name="calendar" />Next appointment</span><b>{next ? `${fmtDay(next.date)} · ${next.time}` : "Not scheduled"}</b></div>
                <div className="pd-row"><span><Icon name="clock" />Last visit</span><b>{last ? fmtShort(last.date) : "No visits yet"}</b></div>
              </section>
              <section className="pd-sec">
                <h3>Records</h3>
                <div className="pd-row"><span><Icon name="file-text" />Shared with you</span><b>{docs} {docs === 1 ? "document" : "documents"}</b></div>
              </section>
            </div>
          </div>
        </div>
        <div className="pd-foot">
          <button type="button" className="btn btn-secondary" onClick={onCreate}><Icon name="calendar-plus" />Create appointment</button>
          <button type="button" className="btn btn-primary" onClick={onOpen}><Icon name="arrow-right" />Open patient</button>
        </div>
      </aside>
    </>
  );
}

export function PatientsList() {
  const ctx = useProvider();
  const navigate = useNavigate();
  const [toast, showToast] = useApptToast();
  const [atts, setAtts] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [drawer, setDrawer] = useState<string | null>(null);
  const [create, setCreate] = useState<string | null>(null);

  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return ctx.patients.filter((p) => (!atts.length || atts.includes(ATTORNEYS[p.attorney].name)) && (!ql || p.name.toLowerCase().includes(ql)));
  }, [ctx.patients, atts, q]);
  const open = drawer ? ctx.patient(drawer) : undefined;
  const view = (id: string) => navigate(`/provider/patients/${id}`);
  const alertsOf = (p: Patient) => ctx.alerts.filter((a) => a.patientId === p.id && !a.read).length + ctx.openRequestsOf(p.id).length;
  const empty = ctx.patients.length === 0;

  return (
    <>
      <DesignStyles board="PA-01-Patients-list" extra={["PA-02-Patients-no-results", "PA-03-Patients-empty", ...APPT_DIALOG_BOARDS]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div>
              <h1 className="page-title">Patients</h1>
              {(empty || rows.length === 0) && <span>Everyone you treat under Case Watch</span>}
            </div>
          </div>
          {empty ? (
            <div className="hx-empty">
              <EmptyArt />
              <h2>No patients assigned yet</h2>
              <p>When an attorney assigns a patient to you, they appear here and you will get a notification.</p>
            </div>
          ) : (
            <>
              <div className="rv-toolbar">
                <RvDropdown label="Attorney" options={Object.values(ATTORNEYS).map((a) => a.name)} value={atts} onChange={setAtts} />
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search patients" aria-label="Search patients" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
              </div>
              {rows.length === 0 ? (
                <div className="md-list rv-plist" style={{ flex: 1 }}>
                  <div className="hx-empty" style={{ border: 0, padding: "72px 24px" }}>
                    <NoResultsArt />
                    <h2>{q.trim() ? `No patients match “${q.trim()}”` : "No patients match these filters"}</h2>
                    <p>{q.trim() ? "Check the spelling or try a different name." : "Try a different attorney."}</p>
                  </div>
                </div>
              ) : (
                <div className="pl-list">
                  <ul className="pl-ul" aria-label="Patients">
                    {rows.map((p) => {
                      const att = ATTORNEYS[p.attorney];
                      const next = ctx.nextAppt(p.id);
                      const last = ctx.lastVisit(p.id);
                      const n = alertsOf(p);
                      return (
                        <li key={p.id} className="pl-item" aria-current={drawer === p.id ? "true" : undefined}>
                          <div className="pl-row" onClick={(e) => { if (!(e.target as HTMLElement).closest(".popover-anchor,.menu,label,button")) setDrawer(p.id); }}>
                            <span className="pl-who"><span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(p.name)}>{p.initials}</span><span className="pl-name">{p.name}</span></span>
                            <span className="pl-att"><span className="avatar" data-size="sm">{att.initials}</span><span className="pl-2"><b>{att.name}</b><span>{att.firm}</span></span></span>
                            <span className="pl-desc"><Icon name="briefcase" />{p.treatments} {p.treatments === 1 ? "treatment" : "treatments"}</span>
                            <span className="pl-nx">
                              <Icon name="calendar" className="icon pl-cal" />
                              <span className="pl-2">{next ? <b>{fmtDay(next.date)} · {next.time}</b> : <b className="pl-warn">Not scheduled</b>}<span>Next appointment</span></span>
                            </span>
                            <span className="pl-lv pl-2"><b>{last ? fmtShort(last.date) : "No visits yet"}</b><span>Last visit</span></span>
                            <span className="pl-al">
                              {n > 0 && <span className="badge" data-tone={ALERT_TONE[ctx.tracker(p.id).compliance]} aria-label={`${n} open alerts`}><Icon name="bell" />{n}</span>}
                            </span>
                            <RowMenu p={p} onView={() => view(p.id)} onCreate={() => setCreate(p.id)} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </main>
      </ProviderShell>
      {open && <Drawer p={open} onClose={() => setDrawer(null)} onCreate={() => setCreate(open.id)} onOpen={() => view(open.id)} />}
      {create && <CreateAppointmentDialog patientId={create} onClose={() => setCreate(null)} onDone={(t) => { setCreate(null); showToast(t); }} />}
    </>
  );
}
