import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppShell } from "../../components/AppShell";
import { Toast } from "../../components/auth";
import { CreateCaseDialog, CreateTreatmentDialog, PatientDialog, PatientOverviewSheet } from "../../components/patients";
import { DesignStyles, Icon, dialogBoards, type Board } from "../../design/DesignStyles";
import { usePatients } from "../../lib/patients-context";
import type { Patient } from "../../lib/patients-data";

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; id: string }
  | { kind: "case"; id: string }
  | { kind: "treatment"; id: string; caseId: string }
  | null;

const PAGE = 10;

function EmptyArt({ small }: { small?: boolean }) {
  return (
    <svg className="eg" viewBox="0 0 280 220" width={small ? 180 : undefined} height={small ? 141 : undefined} aria-hidden="true">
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
    </svg>
  );
}

function Row({
  p,
  menuOpen,
  setMenu,
  onOpen,
  onView,
  onEdit,
  onCase,
  onToast,
  onCancelInvite,
}: {
  p: Patient;
  menuOpen: boolean;
  setMenu: (open: boolean) => void;
  onOpen: () => void;
  onView: () => void;
  onEdit: () => void;
  onCase: () => void;
  onToast: (t: string) => void;
  onCancelInvite: () => void;
}) {
  const invited = p.status === "Invited";
  const item = (icon: string, label: string, fn: () => void, danger?: boolean) => (
    <button type="button" className="menu-item" role="menuitem" data-tone={danger ? "danger" : undefined} onClick={() => { setMenu(false); fn(); }}>
      <Icon name={icon} />{label}
    </button>
  );
  return (
    <li className="pl-item" data-acc={p.status}>
      <div className="pl-row" onClick={(e) => { if (!(e.target as HTMLElement).closest("button,a,input,label,.menu")) onOpen(); }}>
        <span className="pl-who">
          <span className="avatar" data-size="sm" data-tone="brand">{p.initials}</span>
          <span className="pl-name">{p.name}</span>
        </span>
        <span className="pl-desc"><Icon name="briefcase" />{p.list.cases}</span>
        <span className="pl-nx">
          <Icon name="calendar" />
          {p.list.next ? (
            <span className="pl-2"><b className={p.list.nextWarn ? "pl-warn" : undefined}>{p.list.next}</b><span>Next appointment</span></span>
          ) : (
            <span className="pl-none">No appointments yet</span>
          )}
        </span>
        <span className="pl-al">
          {p.list.alerts ? (
            <span className="badge" data-tone={p.list.alertTone} aria-label={`${p.list.alerts} open alerts`}><Icon name="bell" />{p.list.alerts}</span>
          ) : null}
        </span>
        <span className="pl-st">
          <span className="badge" data-tone={invited ? "warning" : p.status === "Active" ? "success" : "neutral"}>{p.status}</span>
        </span>
        <span className="popover-anchor pl-act">
          <input type="checkbox" id={`pl-act-${p.id}`} className="sr-only" checked={menuOpen} onChange={(e) => setMenu(e.target.checked)} />
          <label htmlFor={`pl-act-${p.id}`} className="icon-btn btn-ghost" data-size="sm" role="button" tabIndex={0} aria-haspopup="menu" aria-label={`Actions for ${p.name}`}>
            <Icon name="ellipsis" />
          </label>
          <div className="menu" data-floating="" role="menu" aria-label={`Actions for ${p.name}`} style={{ top: "calc(100% + var(--space-4))", right: 0 }}>
            {invited ? (
              <>
                {item("send", "Resend invite", () => onToast(`Invite resent to ${p.email}`))}
                {item("pencil", "Edit details", onEdit)}
                {item("briefcase", "Add case details", onCase)}
                <div className="menu-sep" role="separator"></div>
                {item("x", "Cancel invite", onCancelInvite, true)}
              </>
            ) : (
              <>
                {item("eye", "View patient", onView)}
                {item("pencil", "Edit patient", onEdit)}
                {item("plus", "Add case", onCase)}
              </>
            )}
          </div>
        </span>
      </div>
    </li>
  );
}

export default function PatientsList() {
  const navigate = useNavigate();
  const { patients, get, removePatient } = usePatients();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [params] = useSearchParams();
  const [dialog, setDialog] = useState<Dialog>(params.get("add") ? { kind: "add" } : null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".pl-act")) setMenu(null); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("click", close); window.removeEventListener("keydown", esc); };
  }, [menu]);

  const filtered = useMemo(
    () => patients.filter((p) => (!status || p.status === status) && (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))),
    [patients, status, q],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const shown = filtered.slice((page - 1) * PAGE, page * PAGE);
  useEffect(() => setPage(1), [status, q]);

  const sheetPatient = sheet ? get(sheet) : undefined;
  const extra: Board[] = [...(sheet ? (["V2-01b-Patient-drawer"] as Board[]) : []), ...dialogBoards(dialog?.kind)];

  const overlay = (
    <>
      {sheetPatient && !dialog && (
        <PatientOverviewSheet
          patient={sheetPatient}
          onClose={() => setSheet(null)}
          onOpenDetail={(t) => navigate(`/patients/${sheetPatient.id}${t ? `?t=${t}` : ""}`)}
          onEdit={() => setDialog({ kind: "edit", id: sheetPatient.id })}
          onNewCase={() => setDialog({ kind: "case", id: sheetPatient.id })}
          onAssign={() => sheetPatient.cases[0] ? setDialog({ kind: "treatment", id: sheetPatient.id, caseId: sheetPatient.cases[0].id }) : setDialog({ kind: "case", id: sheetPatient.id })}
        />
      )}
      {dialog?.kind === "add" && (
        <PatientDialog onClose={() => setDialog(null)} onSaved={(id) => { setDialog(null); setToast(`Invite sent to ${get(id)?.email ?? "the patient"}`); }} />
      )}
      {dialog?.kind === "edit" && get(dialog.id) && (
        <PatientDialog patient={get(dialog.id)} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); setToast("Patient details saved"); }} />
      )}
      {dialog?.kind === "case" && get(dialog.id) && (
        <CreateCaseDialog
          patient={get(dialog.id)!}
          onClose={() => setDialog(null)}
          onCreated={(caseId) => { setDialog({ kind: "treatment", id: dialog.id, caseId }); setToast("Case created"); }}
        />
      )}
      {dialog?.kind === "treatment" && get(dialog.id) && (
        <CreateTreatmentDialog
          patient={get(dialog.id)!}
          caseId={dialog.caseId}
          onClose={() => setDialog(null)}
          onDone={() => { setDialog(null); setToast("Treatment started. The provider has been notified."); }}
        />
      )}
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );

  return (
    <>
      <DesignStyles board="FL-P01-Patients-list" extra={extra} />
      <AppShell overlay={overlay}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div className="v2-row">
              <h1 className="page-title" style={{ font: "var(--text-display)", fontSize: "21px" }}>Patients</h1>
            </div>
            <div className="page-actions">
              <span className="tooltip-wrap" data-placement="bottom">
                <button type="button" className="icon-btn btn-ghost" aria-label="Import patients from CSV" onClick={() => setToast("CSV import is coming in the next build")}>
                  <Icon name="download" />
                </button>
                <span className="tooltip" role="tooltip">Import patients from CSV</span>
              </span>
              <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "add" })}>
                <Icon name="plus" />Add patient
              </button>
            </div>
          </div>

          {patients.length === 0 ? (
            <div className="fl-empty">
              <EmptyArt />
              <h2>No patients yet</h2>
              <p>Add patients one by one or import a CSV file. Each patient gets an email with their login and app download links.</p>
              <div className="fl-actions">
                <button type="button" className="btn btn-secondary"><Icon name="download" />Import CSV</button>
                <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "add" })}><Icon name="plus" />Add patient</button>
              </div>
            </div>
          ) : (
            <>
              <div className="rv-toolbar">
                <div className="chip-group pl-chips" role="group" aria-label="Filter patients by status" data-view="patients">
                  {([["", "All"], ["Active", "Active"], ["Invited", "Invited"]] as const).map(([v, label]) => (
                    <button key={label} type="button" className="chip" aria-pressed={status === v} onClick={() => setStatus(v)}>
                      {label}<span className="chip-count">{v ? patients.filter((p) => p.status === v).length : patients.length}</span>
                    </button>
                  ))}
                </div>
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search patients" aria-label="Search patients" className="mv-q" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="fl-empty fl-empty-sm">
                  <EmptyArt small />
                  <h2>{q.trim() ? `No patients match “${q.trim()}”` : "No patients with this status"}</h2>
                  <p>{q.trim() ? "Check the spelling or try another name." : "Try another status, or reset the filter."}</p>
                </div>
              ) : (
                <div className="pl-list" data-view="patients">
                  <ul className="pl-ul" aria-label="Patients">
                    {shown.map((p) => (
                      <Row
                        key={p.id}
                        p={p}
                        menuOpen={menu === p.id}
                        setMenu={(o) => setMenu(o ? p.id : null)}
                        onOpen={() => setSheet(p.id)}
                        onView={() => navigate(`/patients/${p.id}`)}
                        onEdit={() => setDialog({ kind: "edit", id: p.id })}
                        onCase={() => setDialog({ kind: "case", id: p.id })}
                        onToast={setToast}
                        onCancelInvite={() => { removePatient(p.id); setToast(`Invite to ${p.name} cancelled`); }}
                      />
                    ))}
                  </ul>
                </div>
              )}
              {filtered.length > 0 && (
                <div className="rv-foot">
                  <span>Viewing {(page - 1) * PAGE + 1}-{Math.min(page * PAGE, filtered.length)} of {filtered.length} results</span>
                  <div className="rv-pager">
                    {Array.from({ length: pages }, (_, i) => (
                      <button key={i} type="button" aria-current={page === i + 1 ? "page" : undefined} onClick={() => setPage(i + 1)}>{i + 1}</button>
                    ))}
                    <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => setPage((x) => Math.min(pages, x + 1))}>
                      <Icon name="chevron-right" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </AppShell>
    </>
  );
}
