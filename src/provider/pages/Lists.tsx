/* Sidebar lists of orders, referrals and procedures across every patient.
   Ported from LS-01-Orders-list, LS-02-Referrals-list (All / Sent by you / Received), LS-07-Referrals-received and
   LS-03-Procedures-list. Rows and ?open=<id> open the request detail panel (OR-06.., RF-04.., LS-07b, PR-08..). */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ProviderShell } from "../Shell";
import { DesignStyles, Icon, PopoverMenu, RvDropdown, useToast } from "../ui";
import { useProvider } from "../store";
import { ORDER_TYPES, fmtDay, fmtShort, type Request } from "../data";
import type { Board } from "../../design/DesignStyles";
import {
  HxSt, MarkTreatmentCompletedDialog, PatientCell, PlaceOrderDialog, ReferralDialog, RequestDetail, ScheduleInitialDialog,
  ScheduleProcedureDialog, listStatus,
} from "../dialogs/requests";
import { APPT_DIALOG_BOARDS, CreateAppointmentDialog } from "../dialogs/appointments";

type Dlg =
  | { k: "new" }
  | { k: "order" | "referral" | "schedule" | "procedure" | "initial" | "complete"; id: string }
  | null;

/** ?open=<id> drives the detail panel so search results and notifications can deep-link to a request. */
function useOpen() {
  const [params, setParams] = useSearchParams();
  const open = params.get("open");
  const set = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("open", id); else next.delete("open");
    setParams(next, { replace: true });
  };
  return [open, set] as const;
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="input rv-search" data-size="sm">
      <Icon name="search" />
      <input type="search" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Th({ icon, children }: { icon: string; children: React.ReactNode }) {
  return <th scope="col"><Icon name={icon} />{children}</th>;
}

function Empty({ any, noun }: { any: boolean; noun: string }) {
  return (
    <div className="hx-empty">
      <span className="fl-badge"><Icon name={any ? "search" : "inbox"} /></span>
      <h2>{any ? `No ${noun} match` : `No ${noun} yet`}</h2>
      <p>{any ? "Try another filter or search." : `${noun[0].toUpperCase()}${noun.slice(1)} for all your patients show up here with their status.`}</p>
    </div>
  );
}

/** Row menu: the detail plus whatever the request needs next. */
function RowMenu({ r, onOpen, onAct }: { r: Request; onOpen: () => void; onAct: (d: Dlg) => void }) {
  const items: { label: string; icon?: string; onClick: () => void }[] = [{ label: "View details", icon: "eye", onClick: onOpen }];
  if (r.status === "rejected" && r.kind === "Order") items.push({ label: "Revise and resubmit", icon: "pencil", onClick: () => onAct({ k: "order", id: r.id }) });
  if (r.status === "rejected" && r.kind === "Procedure") items.push({ label: "Revise and resubmit", icon: "pencil", onClick: () => onAct({ k: "procedure", id: r.id }) });
  if (r.status === "rejected" && r.kind === "Referral" && r.direction !== "received") items.push({ label: "Start a new referral", icon: "user-plus", onClick: () => onAct({ k: "referral", id: r.id }) });
  if (r.kind === "Procedure" && r.status === "needs-scheduling") items.push({ label: "Schedule procedure", icon: "calendar-plus", onClick: () => onAct({ k: "schedule", id: r.id }) });
  if (r.kind === "Procedure" && r.status === "date-passed") items.push({ label: "Propose a new date", icon: "send", onClick: () => onAct({ k: "schedule", id: r.id }) });
  if (r.kind === "Referral" && r.direction === "received" && r.status === "needs-scheduling") items.push({ label: "Schedule initial appointment", icon: "calendar-plus", onClick: () => onAct({ k: "initial", id: r.id }) });
  if (r.kind === "Referral" && r.direction === "received" && ["scheduled", "fulfilled", "follow-up", "no-show"].includes(r.status)) items.push({ label: "Mark treatment completed", icon: "circle-check", onClick: () => onAct({ k: "complete", id: r.id }) });
  return (
    <td className="hx-act" onClick={(e) => e.stopPropagation()}>
      <PopoverMenu
        items={items}
        trigger={(open, toggle) => (
          <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Actions" aria-haspopup="menu" aria-expanded={open} onClick={toggle}><Icon name="ellipsis" /></button>
        )}
      />
    </td>
  );
}

/** Shell, detail panel and dialogs shared by the three lists. */
function ListFrame({ board, title, cta, noun, children, dlg, setDlg, toast, show }: {
  board: Board; title: string; cta: string; noun: "order" | "referral" | "procedure"; children: React.ReactNode;
  dlg: Dlg; setDlg: (d: Dlg) => void; toast: React.ReactNode; show: (t: string) => void;
}) {
  const [open, setOpen] = useOpen();
  const { requests } = useProvider();
  const close = () => setDlg(null);
  const done = (t: string) => { setDlg(null); show(t); };
  const target = dlg && dlg.k !== "new" ? requests.find((r) => r.id === dlg.id) : undefined;
  return (
    <>
      <DesignStyles board={board} extra={[...APPT_DIALOG_BOARDS]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">{title}</h1></div>
            <div className="page-actions">
              <button type="button" className="btn btn-primary" onClick={() => setDlg({ k: "new" })}><Icon name="plus" />{cta}</button>
            </div>
          </div>
          {children}
        </main>
      </ProviderShell>
      {open && requests.some((r) => r.id === open) && <RequestDetail requestId={open} onClose={() => setOpen(null)} onToast={show} />}
      {dlg?.k === "new" && noun === "order" && <PlaceOrderDialog onClose={close} onDone={done} />}
      {dlg?.k === "new" && noun === "referral" && <ReferralDialog onClose={close} onDone={done} />}
      {dlg?.k === "new" && noun === "procedure" && <CreateAppointmentDialog initialType="Procedure" onClose={close} onDone={done} />}
      {dlg?.k === "order" && <PlaceOrderDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "referral" && <ReferralDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "schedule" && <ScheduleProcedureDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "initial" && <ScheduleInitialDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "complete" && target && <MarkTreatmentCompletedDialog patientId={target.patientId} requestId={target.id} onClose={close} onDone={done} />}
      {dlg?.k === "procedure" && target && <CreateAppointmentDialog patientId={target.patientId} initialType="Procedure" procedureId={target.id} onClose={close} onDone={done} />}
    </>
  );
}

function useRows(kind: Request["kind"]) {
  const { requests, patient } = useProvider();
  return requests
    .filter((r) => r.kind === kind)
    .map((r) => ({ r, p: patient(r.patientId) }))
    .filter((x): x is { r: Request; p: NonNullable<typeof x.p> } => !!x.p);
}

/* ------------------------------------------------------------------ LS-01 */

const ORDER_FILTER: Record<string, string[]> = {
  "Pending attorney approval": ["pending"], Rejected: ["rejected"], "Assigned to facility": ["assigned"],
  "Awaiting facility onboarding": ["awaiting-facility"], "Scheduled or shipped": ["scheduled", "shipped"], Missed: ["missed"], Completed: ["completed"],
};

export function OrdersList() {
  const [toast, show] = useToast();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [, setOpen] = useOpen();
  const [types, setTypes] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const all = useRows("Order");
  const ql = q.trim().toLowerCase();
  const rows = all
    .filter(({ r, p }) =>
      (!types.length || types.includes(r.orderType ?? "Other")) &&
      (!status.length || status.some((s) => ORDER_FILTER[s].includes(r.status))) &&
      (!ql || `${r.title} ${p.name} ${r.facility ?? ""} ${r.orderType ?? ""} ${r.bodyPart ?? ""}`.toLowerCase().includes(ql)))
    .sort((a, b) => b.r.placed.localeCompare(a.r.placed));
  return (
    <ListFrame board="LS-01-Orders-list" title="Orders" cta="Place an order" noun="order" dlg={dlg} setDlg={setDlg} toast={toast} show={show}>
      <div className="rv-toolbar">
        <RvDropdown label="Type" options={[...ORDER_TYPES]} value={types} onChange={setTypes} />
        <RvDropdown label="Status" options={Object.keys(ORDER_FILTER)} value={status} onChange={setStatus} />
        <Search value={q} onChange={setQ} placeholder="Search orders" />
      </div>
      {rows.length ? (
        <div className="table-card" data-list="ord">
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Orders">
            <table className="table">
              <caption className="sr-only">Orders</caption>
              <thead><tr>
                <Th icon="clipboard-list">Order</Th><Th icon="user">Patient</Th><Th icon="building-2">Facility</Th><Th icon="activity">Status</Th><Th icon="calendar">Placed</Th>
                <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {rows.map(({ r, p }) => (
                  <tr key={r.id} data-interactive="" tabIndex={0} onClick={() => setOpen(r.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(r.id)}>
                    <td><div className="dl-doc"><span className="rq-ic" data-k="order"><Icon name="clipboard-list" /></span><div className="dl-t"><span className="dl-n">{r.title}</span><span className="cell-secondary">{[r.orderType, r.bodyPart].filter(Boolean).join(" · ")}</span></div></div></td>
                    <td><PatientCell name={p.name} initials={p.initials} /></td>
                    <td>{r.facility && !["pending", "rejected"].includes(r.status) ? r.facility : <span className="cell-secondary">Not assigned yet</span>}</td>
                    <td><HxSt st={listStatus(r)} /></td>
                    <td><span className="cell-secondary">{fmtShort(r.placed)}</span></td>
                    <RowMenu r={r} onOpen={() => setOpen(r.id)} onAct={setDlg} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <Empty any={all.length > 0} noun="orders" />}
    </ListFrame>
  );
}

/* ------------------------------------------------------------------ LS-02 / LS-07 */

const REF_FILTER: Record<string, string[]> = {
  "Pending attorney approval": ["pending"], Rejected: ["rejected"], "Awaiting provider onboarding": ["awaiting-provider"],
  Scheduled: ["needs-scheduling", "scheduled"], Fulfilled: ["fulfilled"], "No-show": ["no-show"], "Follow-up scheduled": ["follow-up"], "Treatment completed": ["completed"],
};
const SEG = ["All", "Sent by you", "Received"] as const;
/** Referral number shown on received referrals (LS-07). */
const refCode = (id: string) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `REF-${1000 + (h % 90)}`; };

export function ReferralsList() {
  const [toast, show] = useToast();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [, setOpen] = useOpen();
  const [seg, setSeg] = useState<(typeof SEG)[number]>("All");
  const [status, setStatus] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const all = useRows("Referral");
  const ql = q.trim().toLowerCase();
  const inSeg = all.filter(({ r }) => seg === "All" || (seg === "Received" ? r.direction === "received" : r.direction !== "received"));
  const rows = inSeg
    .filter(({ r, p }) =>
      (!status.length || status.some((s) => REF_FILTER[s].includes(r.status))) &&
      (!ql || `${r.title} ${p.name} ${r.provider ?? ""} ${r.receivedFrom ?? ""}`.toLowerCase().includes(ql)))
    .sort((a, b) => b.r.placed.localeCompare(a.r.placed));
  const received = seg === "Received";
  return (
    <ListFrame board={received ? "LS-07-Referrals-received" : "LS-02-Referrals-list"} title="Referrals" cta="Request a referral" noun="referral" dlg={dlg} setDlg={setDlg} toast={toast} show={show}>
      <div className="rv-toolbar">
        <div className="hx-seg" style={{ alignSelf: "center" }}>
          {SEG.map((s) => <button key={s} type="button" aria-pressed={seg === s} onClick={() => setSeg(s)}>{s}</button>)}
        </div>
        <RvDropdown label="Status" options={Object.keys(REF_FILTER)} value={status} onChange={setStatus} />
        <Search value={q} onChange={setQ} placeholder="Search referrals" />
      </div>
      {rows.length ? (
        <div className="table-card" data-list="ref">
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Referrals">
            <table className="table">
              <caption className="sr-only">Referrals</caption>
              <thead><tr>
                <Th icon="user-plus">Referral</Th>
                <Th icon="user">Patient</Th>
                <Th icon="stethoscope">{received ? "Referred by" : "Provider"}</Th>
                <Th icon="activity">Status</Th><Th icon="calendar">Requested</Th>
                <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {rows.map(({ r, p }) => (
                  <tr key={r.id} data-interactive="" tabIndex={0} onClick={() => setOpen(r.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(r.id)}>
                    {received ? (
                      <>
                        <td><span className="tag">{refCode(r.id)}</span></td>
                        <td><PatientCell name={p.name} initials={p.initials} /></td>
                        <td><span>{r.provider}</span></td>
                      </>
                    ) : (
                      <>
                        <td>
                          <div className="dl-doc">
                            <span className="rq-ic" data-k="referral"><Icon name="user-plus" /></span>
                            <div className="dl-t">
                              {r.urgency === "Urgent"
                                ? <span className="dl-n">{r.title}<span className="rv-tag" data-tone="amber">Urgent</span></span>
                                : <><span className="dl-n">{r.title}</span><span className="cell-secondary">{r.urgency ?? "Routine"}</span></>}
                            </div>
                          </div>
                        </td>
                        <td><PatientCell name={p.name} initials={p.initials} /></td>
                        <td>
                          <span className="at-cell2">
                            <span>{r.provider}</span>
                            <span className="cell-secondary">{r.direction === "received" ? `Received from ${r.receivedFrom ?? "another provider"}` : "Sent by you"}</span>
                          </span>
                        </td>
                      </>
                    )}
                    <td><HxSt st={listStatus(r)} /></td>
                    <td><span className="cell-secondary">{fmtShort(r.placed)}</span></td>
                    <RowMenu r={r} onOpen={() => setOpen(r.id)} onAct={setDlg} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <Empty any={inSeg.length > 0 || all.length > 0} noun="referrals" />}
    </ListFrame>
  );
}

/* ------------------------------------------------------------------ LS-03 */

const PROC_FILTER: Record<string, string[]> = {
  "Pending attorney approval": ["pending", "date-passed"], "Needs scheduling": ["needs-scheduling"], Rejected: ["rejected"], Scheduled: ["scheduled"], Completed: ["completed"],
};

export function ProceduresList() {
  const [toast, show] = useToast();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [, setOpen] = useOpen();
  const { attorneyOf } = useProvider();
  const [status, setStatus] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const all = useRows("Procedure");
  const ql = q.trim().toLowerCase();
  const rows = all
    .filter(({ r, p }) => (!status.length || status.some((s) => PROC_FILTER[s].includes(r.status))) && (!ql || `${r.title} ${p.name}`.toLowerCase().includes(ql)))
    .sort((a, b) => (b.r.date ?? b.r.placed).localeCompare(a.r.date ?? a.r.placed));
  return (
    <ListFrame board="LS-03-Procedures-list" title="Procedures" cta="Request a procedure" noun="procedure" dlg={dlg} setDlg={setDlg} toast={toast} show={show}>
      <div className="rv-toolbar">
        <RvDropdown label="Status" options={Object.keys(PROC_FILTER)} value={status} onChange={setStatus} />
        <Search value={q} onChange={setQ} placeholder="Search procedures" />
      </div>
      {rows.length ? (
        <div className="table-card" data-list="proc">
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Procedures">
            <table className="table">
              <caption className="sr-only">Procedures</caption>
              <thead><tr>
                <Th icon="activity">Procedure</Th><Th icon="user">Patient</Th><Th icon="calendar">Date and time</Th><Th icon="clock">Status</Th>
                <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {rows.map(({ r, p }) => (
                  <tr key={r.id} data-interactive="" tabIndex={0} onClick={() => setOpen(r.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(r.id)}>
                    <td><div className="dl-doc"><span className="rq-ic" data-k="procedure"><Icon name="activity" /></span><div className="dl-t"><span className="dl-n">{r.title}</span><span className="cell-secondary">Requested by {r.requestedBy === "attorney" ? attorneyOf(p).name : "you"}</span></div></div></td>
                    <td><PatientCell name={p.name} initials={p.initials} /></td>
                    <td>{r.date && r.status !== "needs-scheduling" ? `${fmtDay(r.date)}${r.time ? ` · ${r.time}` : ""}` : <span className="cell-secondary">Not scheduled</span>}</td>
                    <td><HxSt st={listStatus(r)} /></td>
                    <RowMenu r={r} onOpen={() => setOpen(r.id)} onAct={setDlg} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <Empty any={all.length > 0} noun="procedures" />}
    </ListFrame>
  );
}
