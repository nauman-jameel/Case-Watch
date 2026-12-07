import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AppShell } from "../../components/AppShell";
import { Toast } from "../../components/auth";
import { CaseManager, CaseTree, Compliance, CreateCaseDialog, CreateTreatmentDialog, PatientDialog, Providers, treatmentStatus } from "../../components/patients";
import { DesignStyles, Icon, dialogBoards, type Board } from "../../design/DesignStyles";
import { usePatients } from "../../lib/patients-context";
import { viewOf } from "../../lib/patients-data";
import { AppointmentsTab, ApprovalsTab, BillingTab, CalendarTab, OverviewTab, RecordsTab, RequestRecordsDialog } from "./tabs";

export type Tab = "overview" | "appointments" | "calendar" | "approvals" | "records" | "billing";

const BOARD: Record<Tab, Board> = {
  overview: "V2-05-Overview",
  appointments: "V2-06A-Appointments-combined",
  calendar: "V2-06C-Calendar",
  approvals: "V2-07-Orders-referrals-procedures",
  records: "V2-08-Records",
  billing: "AT-08-Patient-billing-nl",
};

type Dialog = { kind: "edit" } | { kind: "case" } | { kind: "treatment"; caseId: string } | { kind: "request" } | null;

export default function PatientDetail() {
  const { patientId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { get } = usePatients();
  const patient = get(patientId);

  const tab = (params.get("tab") as Tab) || "overview";
  const setTab = (t: Tab, extra: Record<string, string> = {}) => {
    const next = new URLSearchParams(params);
    next.set("tab", t);
    next.delete("req");
    next.delete("bill");
    Object.entries(extra).forEach(([k, v]) => next.set(k, v));
    setParams(next, { replace: true });
  };

  const allTreatments = patient?.cases.flatMap((c) => c.treatments.map((t) => ({ c, t }))) ?? [];
  const firstActive = allTreatments.find((x) => x.t.status === "in-treatment") ?? allTreatments[0];
  const [sel, setSel] = useState<string | undefined>(params.get("t") ?? firstActive?.t.id);
  useEffect(() => { if (!sel && firstActive) setSel(firstActive.t.id); }, [firstActive?.t.id]);
  const current = allTreatments.find((x) => x.t.id === sel) ?? firstActive;

  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [subBoards, setSubBoards] = useState<Board[]>([]);

  if (!patient) return <Navigate to="/patients" replace />;

  const view = current ? viewOf(patient, current.c, current.t) : null;
  const pickTreatment = (tid: string) => {
    setSel(tid);
    const next = new URLSearchParams(params);
    next.set("t", tid);
    next.delete("req");
    next.delete("bill");
    setParams(next, { replace: true });
  };
  const reqCount = view?.requests.filter((r) => r.act === "decide").length ?? 0;
  const tabs: [Tab, string, number?][] = [
    ["overview", "Overview"],
    ["appointments", "Appointments", view?.appointments.length || undefined],
    ["calendar", "Calendar"],
    ["approvals", "Approvals", reqCount || undefined],
    ["records", "Records", view?.recordsTotal || undefined],
    ["billing", "Billing"],
  ];

  const extra: Board[] = [...subBoards, ...(dialog?.kind === "request" ? (["V2-08d-Records-request"] as Board[]) : []), ...(dialog && dialog.kind !== "request" ? dialogBoards(dialog.kind) : [])];
  const tabProps = { patient: view!, onToast: setToast, setBoards: setSubBoards, goTab: setTab, onRequestRecords: () => setDialog({ kind: "request" }) };

  const overlay = (
    <>
      {dialog?.kind === "edit" && <PatientDialog patient={patient} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); setToast("Patient details saved"); }} />}
      {dialog?.kind === "case" && (
        <CreateCaseDialog patient={patient} onClose={() => setDialog(null)} onCreated={(caseId) => { setDialog({ kind: "treatment", caseId }); setToast("Case created"); }} />
      )}
      {dialog?.kind === "treatment" && (
        <CreateTreatmentDialog patient={patient} caseId={dialog.caseId} onClose={() => setDialog(null)} onDone={(tid) => { setDialog(null); pickTreatment(tid); setToast("Treatment started. The provider has been notified."); }} />
      )}
      {dialog?.kind === "request" && view && (
        <RequestRecordsDialog patient={view} onClose={() => setDialog(null)} onSent={(to) => { setDialog(null); setToast(`Records requested from ${to}`); }} />
      )}
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );

  const status = current ? treatmentStatus(current.t.status) : null;

  return (
    <>
      <DesignStyles board={BOARD[tab]} extra={extra} />
      <AppShell overlay={overlay} defaultOpen={false}>
        <main className="page" style={{ padding: "var(--space-12)" }}>
          <h1 className="sr-only">Patient details</h1>
          <div className="pdw-xl">
            <div className="pdw-l">
              <div className="pdw-id" style={{ alignItems: "stretch" }}>
                <button type="button" className="btn btn-ghost pdw-back" data-size="sm" onClick={() => navigate("/patients")}>
                  <Icon name="arrow-left" />Back to patients
                </button>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <span className="avatar" data-size="lg" data-tone="brand">{patient.initials}</span>
                  {patient.status === "Invited" && <span className="badge" data-tone="warning">Invited</span>}
                </div>
                <h2 className="pdw-name">{patient.name}</h2>
              </div>
              <div className="stack" style={{ gap: "var(--space-8)" }}>
                <div className="pdw-line"><Icon name="mail" /><span>{patient.email}</span></div>
                <div className="pdw-line"><Icon name="phone" /><span>{patient.phone}</span></div>
              </div>
              <div className="stack" style={{ gap: "var(--space-8)" }}>
                <div className="pdw-ac2">
                  <span className="tooltip-wrap">
                    <a className="btn btn-primary" aria-label="Call patient" data-size="sm" href={`tel:${patient.phone}`} style={{ textDecoration: "none" }}>
                      <Icon name="phone" />Call
                    </a>
                    <span className="tooltip" role="tooltip">Call patient</span>
                  </span>
                  <a className="btn btn-secondary" data-size="sm" data-icon="show" href={`mailto:${patient.email}`} style={{ textDecoration: "none" }}>
                    <Icon name="mail" />Email
                  </a>
                  <span className="tooltip-wrap">
                    <button type="button" className="icon-btn btn-secondary" data-size="sm" aria-label="Edit patient" onClick={() => setDialog({ kind: "edit" })}>
                      <Icon name="pencil" />
                    </button>
                    <span className="tooltip" role="tooltip">Edit patient</span>
                  </span>
                </div>
              </div>
              <CaseTree patient={patient} current={current?.t.id} onPick={(_, t) => pickTreatment(t)} onNewCase={() => setDialog({ kind: "case" })} />
              <Compliance patient={patient} treatmentId={current?.t.id} />
              <Providers patient={patient} treatmentId={current?.t.id} onAssign={() => (patient.cases[0] ? setDialog({ kind: "treatment", caseId: patient.cases[0].id }) : setDialog({ kind: "case" }))} />
              <CaseManager patient={patient} />
            </div>

            <div className="pdw-r">
              {!current ? (
                <div className="fl-empty" style={{ margin: "var(--space-24)" }}>
                  <span className="fl-badge"><Icon name="briefcase" /></span>
                  <h2>{patient.cases.length ? "No treatment yet" : "No case yet"}</h2>
                  <p>
                    {patient.cases.length
                      ? "Choose a provider to start a treatment. Appointments, approvals, records and billing show here once it starts."
                      : `Add the injury and case details for ${patient.name}. Then assign a provider to start treatment.`}
                  </p>
                  <div className="fl-actions">
                    {patient.cases.length ? (
                      <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "treatment", caseId: patient.cases[0].id })}><Icon name="plus" />Create treatment</button>
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "case" })}><Icon name="plus" />Create case</button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="pdw-head">
                    <div className="pdw-top">
                      <div className="pdw-top-tx">
                        <span className="pdw-top-c"><Icon name="briefcase" />{current.c.name} · {current.c.code}</span>
                        <div className="pdw-top-r">
                          <h1 className="pdw-ttl pdw-top-t">{current.t.name}</h1>
                          <span className="badge" data-tone={status!.tone}>{status!.label}</span>
                        </div>
                        <span className="pdw-top-s">
                          <span className="pdw-top-i"><Icon name="stethoscope" />{current.t.provider || "No provider yet"}</span>
                          <span className="pdw-top-i"><Icon name="calendar" />Since {current.t.since}</span>
                        </span>
                      </div>
                    </div>
                    <div className="pdw-tabs">
                      <div className="tabs" data-variant="underline" role="tablist" aria-label="Patient sections">
                        {tabs.map(([key, label, n]) => (
                          <button key={key} type="button" role="tab" className="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
                            {label}
                            {n ? <span className="badge">{n}</span> : null}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="pdw-scroll" key={current.t.id}>
                    {tab === "overview" && <OverviewTab {...tabProps} />}
                    {tab === "appointments" && <AppointmentsTab {...tabProps} />}
                    {tab === "calendar" && <CalendarTab {...tabProps} />}
                    {tab === "approvals" && <ApprovalsTab {...tabProps} openId={params.get("req") ?? undefined} />}
                    {tab === "records" && <RecordsTab {...tabProps} />}
                    {tab === "billing" && <BillingTab {...tabProps} openId={params.get("bill") ?? undefined} />}
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </AppShell>
    </>
  );
}
