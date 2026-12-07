/* Requests tab body of the patient profile, ported from OR-01-Requests-tab (with the row states of OR-05, OR-11,
   RF-03, RF-06, RF-09, RF-13, PR-02, PR-03 and PR-05). The profile shell and its "New request" header belong to the
   profile page; this renders what sits under that header. Rows open the request detail panel. */
import { useState } from "react";
import type { ReqKind, Request } from "../../data";
import { useProvider } from "../../store";
import { Icon, RvDropdown } from "../../ui";
import {
  PlaceOrderDialog, ReferralDialog, RequestDetail, RequestStyles, RequestSteps, ScheduleProcedureDialog, rowBadge,
} from "../../dialogs/requests";
import { CreateAppointmentDialog } from "../../dialogs/appointments";

const KINDS: { kind: ReqKind; label: string; k: string; icon: string }[] = [
  { kind: "Procedure", label: "Procedures", k: "procedure", icon: "activity" },
  { kind: "Order", label: "Orders", k: "order", icon: "clipboard-list" },
  { kind: "Referral", label: "Referrals", k: "referral", icon: "user-plus" },
];
const STATUS = ["Pending attorney approval", "Rejected", "In progress", "Completed"];
const bucket = (r: Request) =>
  r.status === "pending" || r.status === "date-passed" ? STATUS[0] : r.status === "rejected" ? STATUS[1] : r.status === "completed" ? STATUS[3] : STATUS[2];

type Dlg = { k: "detail" | "order" | "referral" | "schedule" | "procedure"; id: string } | null;

export function RequestsTab({ patientId, onToast, kind: initialKind }: { patientId: string; onToast: (t: string) => void; kind?: ReqKind }) {
  const { requestsOf } = useProvider();
  const all = requestsOf(patientId);
  const [kind, setKind] = useState<ReqKind>(initialKind ?? (KINDS.find((k) => all.some((r) => r.kind === k.kind))?.kind ?? "Procedure"));
  const [status, setStatus] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [dlg, setDlg] = useState<Dlg>(null);
  const close = () => setDlg(null);
  const done = (t: string) => { setDlg(null); onToast(t); };

  const ql = q.trim().toLowerCase();
  const ofKind = all.filter((r) => r.kind === kind);
  const rows = ofKind
    .filter((r) => (!status.length || status.includes(bucket(r))) && (!ql || `${r.title} ${r.provider ?? ""} ${r.facility ?? ""} ${r.orderType ?? ""}`.toLowerCase().includes(ql)))
    .sort((a, b) => b.placed.localeCompare(a.placed));
  const meta = KINDS.find((k) => k.kind === kind)!;

  const action = (r: Request) => {
    if (r.status === "rejected" && r.kind === "Order") return { label: "Revise and resubmit", icon: "pencil", k: "order" as const };
    if (r.status === "rejected" && r.kind === "Procedure") return { label: "Revise and resubmit", icon: "pencil", k: "procedure" as const };
    if (r.status === "rejected" && r.kind === "Referral" && r.direction !== "received") return { label: "Start a new referral", icon: "user-plus", k: "referral" as const };
    if (r.kind === "Procedure" && r.status === "needs-scheduling") return { label: "Schedule procedure", icon: "calendar-plus", k: "schedule" as const };
    if (r.kind === "Procedure" && r.status === "date-passed") return { label: "Propose a new date", icon: "send", k: "schedule" as const };
    return null;
  };

  return (
    <div className="v2-col">
      <RequestStyles boards={["OR-01-Requests-tab", "OR-05-Order-submitted"]} />
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div className="chip-group">
          {KINDS.map((k) => (
            <button key={k.kind} type="button" className="chip" aria-pressed={kind === k.kind} onClick={() => setKind(k.kind)}>
              <Icon name="check" className="icon chip-check" />{k.label}<span className="chip-count">{all.filter((r) => r.kind === k.kind).length}</span>
            </button>
          ))}
        </div>
        <div className="rv-toolbar" style={{ marginInlineStart: "auto" }}>
          <RvDropdown label="Status" options={STATUS} value={status} onChange={setStatus} />
          <div className="input rv-search" data-size="sm">
            <Icon name="search" />
            <input type="search" placeholder="Search requests" aria-label="Search requests" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {rows.map((r) => {
          const b = rowBadge(r);
          const a = action(r);
          return (
            <div className="at-panel" data-rq={meta.k} key={r.id}>
              <div className="at-panel-head" style={{ cursor: "pointer" }} onClick={() => setDlg({ k: "detail", id: r.id })}>
                <div className="at-it" style={{ alignItems: "center", flex: "0 1 340px", minWidth: 0 }}>
                  <span className="rq-ic" data-k={meta.k}><Icon name={meta.icon} /></span>
                  <span className="sr-only">{r.kind}</span>
                  <h3>{r.title}</h3>
                </div>
                <RequestSteps r={r} />
                <div className="row" style={{ gap: "var(--space-8)", flex: "1 0 auto", justifyContent: "flex-end" }}>
                  <span className="badge" data-tone={b.tone}>{b.icon && <Icon name={b.icon} />}{b.label}</span>
                  {a && (
                    <button type="button" className="btn btn-primary" data-size="sm" onClick={(e) => { e.stopPropagation(); setDlg({ k: a.k, id: r.id }); }}>
                      <Icon name={a.icon} />{a.label}
                    </button>
                  )}
                  <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="View details" onClick={(e) => { e.stopPropagation(); setDlg({ k: "detail", id: r.id }); }}>
                    <Icon name="chevron-right" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="hx-empty">
            <span className="fl-badge"><Icon name={ofKind.length ? "search" : meta.icon} /></span>
            <h2>{ofKind.length ? "No requests match" : `No ${meta.label.toLowerCase()} yet`}</h2>
            <p>{ofKind.length ? "Try another status or search." : `${meta.label} you request for this patient show up here with their status.`}</p>
          </div>
        )}
      </div>

      {dlg?.k === "detail" && <RequestDetail requestId={dlg.id} onClose={close} onToast={onToast} />}
      {dlg?.k === "order" && <PlaceOrderDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "referral" && <ReferralDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "schedule" && <ScheduleProcedureDialog requestId={dlg.id} onClose={close} onDone={done} />}
      {dlg?.k === "procedure" && <CreateAppointmentDialog patientId={patientId} initialType="Procedure" procedureId={dlg.id} onClose={close} onDone={done} />}
    </div>
  );
}
