import { useMemo, useRef, useState } from "react";
import { Icon } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import { DIRECTORY, TREATMENT_OPTIONS, complianceOf, historyOf, providersOf, type Treatment, type Alert, type Patient, type TreatmentStatus } from "../lib/patients-data";
import { useEscape, useOutsideClose } from "./AppShell";

/** Case tree dot = the treatment's compliance (same source as the Compliance card). */
function complianceDot(t: Treatment): [string, string] {
  if (!historyOf(t).past.length) return ["slate", t.status === "completed" ? "Completed" : "No visits yet"];
  const c = complianceOf(t);
  return c.tone === "danger" ? ["red", "Off track"] : c.tone === "warning" ? ["amber", "At risk"] : ["green", "On track"];
}

export function treatmentStatus(s: TreatmentStatus): { label: string; tone: string } {
  if (s === "in-treatment") return { label: "In treatment", tone: "warning" };
  if (s === "completed") return { label: "Completed", tone: "success" };
  if (s === "assigned") return { label: "Assigned", tone: "brand" };
  return { label: "Not started", tone: "neutral" };
}

export function CaseTree({
  patient,
  current,
  onPick,
  onNewCase,
}: {
  patient: Patient;
  current?: string | null;
  onPick: (caseId: string, treatmentId: string) => void;
  onNewCase: () => void;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(patient.cases.map((c, i) => [c.id, i === 0])));
  return (
    <div className="t1">
      <div className="t1-h">
        <h3 className="pdw-h" style={{ margin: 0 }}>Cases and treatments</h3>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
          <span className="tooltip-wrap">
            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="New case" onClick={onNewCase}>
              <Icon name="plus" />
            </button>
            <span className="tooltip" role="tooltip">New case</span>
          </span>
        </div>
      </div>
      {patient.cases.length === 0 ? (
        <div className="tp-empty">
          <span className="tp-eic"><Icon name="briefcase" /></span>
          <p>No case yet. Add the injury and case details to start.</p>
          <button type="button" className="btn btn-secondary" data-size="sm" onClick={onNewCase}><Icon name="plus" />Create case</button>
        </div>
      ) : (
        <ul className="t1-list">
          {patient.cases.map((c) => {
            const isOpen = open[c.id] ?? true;
            return (
              <li className="t1-case" key={c.id}>
                <button type="button" className="t1-node" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [c.id]: !isOpen }))}>
                  <span className="t1-ic" data-tone={c.attention ? "brand" : "neutral"}><Icon name="briefcase" /></span>
                  <span className="tp-tx"><span className="tp-n">{c.name}</span><span className="tp-s">{c.code}</span></span>
                  {c.attention > 0 && <span className="badge" data-tone="danger" aria-label={`${c.attention} need attention`}>{c.attention}</span>}
                  <span className="t1-chev"><Icon name={isOpen ? "chevron-down" : "chevron-right"} /></span>
                </button>
                <ul className="t1-leaves" hidden={!isOpen}>
                  {c.treatments.map((t) => (
                    <li key={t.id}>
                      <button type="button" className="t1-leaf" aria-current={current === t.id ? "true" : "false"} onClick={() => onPick(c.id, t.id)}>
                        <span className="t1-ic"><Icon name="stethoscope" /></span>
                        <span className="tp-tx"><span className="tp-n">{t.name}</span><span className="tp-s">{t.provider || "No provider yet"}</span></span>
                        {(() => { const [tone, label] = complianceDot(t); return <span className="ct-dot" data-tone={tone} title={`Compliance: ${label}`} aria-label={`Compliance: ${label}`}></span>; })()}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function Compliance({ patient, treatmentId }: { patient: Patient; treatmentId?: string }) {
  const t = treatmentId ? patient.cases.flatMap((x) => x.treatments).find((x) => x.id === treatmentId) : undefined;
  const c = t ? complianceOf(t) : patient.compliance;
  const hasRecord = t ? historyOf(t).past.length > 0 : c.dots.some((d) => d !== "s");
  if (!hasRecord) {
    return (
      <div className="pdw-comp">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 0 var(--space-12)" }}>
          <h3 className="pdw-h" style={{ margin: 0 }}>Compliance</h3>
          <span className="badge" data-tone="neutral">No track record</span>
        </div>
        <p>
          {!patient.cases.length
            ? patient.status === "Invited"
              ? "Nothing to track yet. Resend the invite or create a case to get started."
              : "Nothing to track yet. Create a case to get started."
            : "Compliance starts after the first appointment."}
        </p>
      </div>
    );
  }
  return (
    <div className="pdw-comp">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 0 var(--space-12)" }}>
        <h3 className="pdw-h" style={{ margin: 0 }}>Compliance</h3>
        <span className="badge" data-tone={c.tone}>
          <Icon name={c.tone === "danger" ? "circle-alert" : c.tone === "warning" ? "triangle-alert" : "circle-check"} />
          {c.label}
        </span>
      </div>
      {c.dots.length > 0 && (
        <span className="pdw-dots" role="img" aria-label={c.note}>
          {c.dots.map((d, i) => <i key={i} data-s={d}></i>)}
        </span>
      )}
      <p>{c.note}</p>
    </div>
  );
}

export function Providers({ patient, onAssign, treatmentId }: { patient: Patient; onAssign: () => void; treatmentId?: string }) {
  const providers = treatmentId ? providersOf(patient, treatmentId) : patient.providers;
  return (
    <div>
      <h3 className="pdw-h">Treating providers {providers.length > 0 && <span className="badge">{providers.length}</span>}</h3>
      {providers.length === 0 ? (
        <div className="tp-empty">
          <span className="tp-eic"><Icon name="stethoscope" /></span>
          <p>{patient.cases.length ? "No provider assigned yet. Assign one to start treatment." : "Create a case first. A provider is assigned to a case."}</p>
          <button type="button" className="btn btn-secondary" data-size="sm" onClick={onAssign} disabled={!patient.cases.length} title={patient.cases.length ? undefined : "Create a case first"}><Icon name="plus" />Assign provider</button>
        </div>
      ) : (
        <ul className="tp-list">
          {providers.map((p) => (
            <li className="tp-row" key={p.name}>
              <span className="avatar" data-size="sm" data-tone="brand">{p.initials}</span>
              <span className="tp-tx"><span className="tp-n">{p.name}</span><span className="tp-s">{p.role}</span></span>
              <span className="badge" data-tone={p.tag === "Referral" ? "brand" : "neutral"}>{p.tag}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CaseManager({ patient }: { patient: Patient }) {
  return (
    <div>
      <h3 className="pdw-h">Case manager</h3>
      {patient.caseManager ? (
        <ul className="tp-list">
          <li className="tp-row">
            <span className="avatar" data-size="sm">{patient.caseManager.initials}</span>
            <span className="tp-tx"><span className="tp-n">{patient.caseManager.name}</span><span className="tp-s">{patient.caseManager.role}</span></span>
          </li>
        </ul>
      ) : (
        <div className="tp-empty">
          <span className="tp-eic"><Icon name="user-plus" /></span>
          <p>{patient.cases.length ? "No case manager yet. They follow the patient day to day." : "Create a case first. A case manager is assigned to a case."}</p>
          <button type="button" className="btn btn-secondary" data-size="sm" disabled={!patient.cases.length} title={patient.cases.length ? undefined : "Create a case first"}><Icon name="plus" />Assign case manager</button>
        </div>
      )}
    </div>
  );
}

/** FL-P01 / V2-01b: quick patient overview, opened from a list row. */
export function PatientOverviewSheet({
  patient,
  onClose,
  onOpenDetail,
  onEdit,
  onNewCase,
  onAssign,
  initialTreatment,
}: {
  patient: Patient;
  onClose: () => void;
  onOpenDetail: (treatmentId?: string) => void;
  onEdit: () => void;
  onNewCase: () => void;
  onAssign: () => void;
  initialTreatment?: string;
}) {
  const [leaf, setLeaf] = useState<string | null>(initialTreatment ?? null);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [resent, setResent] = useState(false);
  useEscape(() => (alert ? setAlert(null) : onClose()));
  const sheetRef = useRef<HTMLDivElement>(null);
  useOutsideClose(sheetRef, onClose, !alert);
  const leafName = leaf ? patient.cases.flatMap((c) => c.treatments).find((t) => t.id === leaf)?.name : null;
  const shown = patient.alerts.filter((a) => !leaf || a.treatmentId === leaf);
  const red = shown.filter((a) => a.sev === "red");
  const amber = shown.filter((a) => a.sev === "amber");

  return (
    <>
      <div className="scrim od-scrim" data-align="end">
        <div className="sheet od-sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label="Patient overview">
          <div className="od-wrap">
            <aside className="od-l">
              <div className="od-id">
                <span className="avatar" data-size="lg" data-tone="brand">{patient.initials}</span>
                <div>
                  <h2 className="od-name">{patient.name}{patient.status === "Invited" && <span className="badge" data-tone="warning"><Icon name="send" />Invited</span>}</h2>
                  <p><Icon name="mail" /><span>{patient.email}</span></p>
                  <p><Icon name="phone" /><span>{patient.phone}</span></p>
                </div>
              </div>
              <div className="od-acts pdw-ac2">
                <span className="tooltip-wrap">
                  <a className="btn btn-primary" aria-label="Call patient" data-size="sm" data-icon="show" href={`tel:${patient.phone}`} style={{ textDecoration: "none" }}><Icon name="phone" />Call</a>
                  <span className="tooltip" role="tooltip">Call patient</span>
                </span>
                <a className="btn btn-secondary" data-size="sm" data-icon="show" href={`mailto:${patient.email}`} style={{ textDecoration: "none" }}><Icon name="mail" />Email</a>
                <span className="tooltip-wrap">
                  <button type="button" className="icon-btn btn-secondary" data-size="sm" aria-label="Edit patient" onClick={onEdit}><Icon name="pencil" /></button>
                  <span className="tooltip" role="tooltip">Edit patient</span>
                </span>
              </div>
              <CaseTree patient={patient} current={leaf} onPick={(_, t) => setLeaf(leaf === t ? null : t)} onNewCase={onNewCase} />
              <Compliance patient={patient} treatmentId={leaf ?? undefined} />
              <Providers patient={patient} onAssign={onAssign} treatmentId={leaf ?? undefined} />
              <CaseManager patient={patient} />
            </aside>
            <section className="od-r">
              <div className="od-rh">
                <div>
                  <h2>Needs attention <span className="badge">{shown.length}</span></h2>
                  {!leafName && patient.cases.length > 0 && <p>All cases and treatments</p>}
                </div>
                <div className="od-rh-a">
                  <button type="button" className="btn btn-ghost od-all" data-size="sm" hidden={!leaf} onClick={() => setLeaf(null)}>Show all</button>
                  <button type="button" className="icon-btn btn-ghost od-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
                </div>
              </div>
              {shown.length > 0 && (
                <div className="od-grp">
                  <ul className="od-list">
                    {[...red, ...amber].map((a) => (
                      <li className="od-al" data-sev={a.sev} key={a.id} tabIndex={0} role="button" onClick={() => setAlert(a)} onKeyDown={(e) => e.key === "Enter" && setAlert(a)}>
                        <span className="od-sev" data-sev={a.sev}><Icon name={a.sev === "red" ? "circle-alert" : "clock"} /></span>
                        <span className="od-tx"><b>{a.title}</b><span>{a.caseCode} · {a.treatment}</span></span>
                        <span className="od-age">{a.age}</span>
                        <button type="button" className="btn btn-secondary od-act" data-size="sm" onClick={(e) => { e.stopPropagation(); setAlert(a); }}>{a.action}</button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {shown.length === 0 && !patient.cases.length && (
                <div className="od-clear od-start" role="status">
                  <span className="od-clear-ic" aria-hidden="true">
                    <span className="od-clear-ring"></span>
                    <Icon name={patient.status === "Invited" ? "send" : "briefcase"} />
                  </span>
                  <h3>{patient.status === "Invited" ? (resent ? "Invite resent" : "Invite pending") : "No case yet"}</h3>
                  <p>
                    {patient.status === "Invited"
                      ? resent
                        ? `We sent ${patient.email} a new invite just now. You can create a case while you wait.`
                        : `Invited ${patient.invitedOn ?? "recently"}. ${patient.name.split(" ")[0]} hasn't set up the Case Watch app yet. Resend the invite or create a case to get started.`
                      : `Add the injury and case details for ${patient.name.split(" ")[0]} to start tracking treatment.`}
                  </p>
                  <div className="od-start-acts">
                    {patient.status === "Invited" && (
                      <button type="button" className="btn btn-secondary" data-size="sm" disabled={resent} onClick={() => setResent(true)}><Icon name={resent ? "check" : "send"} />{resent ? "Invite sent" : "Resend invite"}</button>
                    )}
                    <button type="button" className="btn btn-primary" data-size="sm" onClick={onNewCase}><Icon name="plus" />Create case</button>
                  </div>
                </div>
              )}
              {shown.length === 0 && patient.cases.length > 0 && (
                <div className="od-clear" role="status">
                  <span className="od-clear-ic" aria-hidden="true">
                    <span className="od-clear-ring"></span>
                    <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"></circle><path d="M15 24.5l6 6 12-13"></path></svg>
                  </span>
                  <h3>All caught up</h3>
                  <p>{leafName ? `Nothing needs attention for ${leafName.toLowerCase()} right now.` : "Nothing needs attention right now."}</p>
                </div>
              )}
              <div className="od-foot">
                <button type="button" className="btn btn-secondary" onClick={() => onOpenDetail(leaf ?? undefined)}>Open patient detail</button>
              </div>
            </section>
          </div>
        </div>
      </div>
      {alert && (
        <div className="scrim od2-scrim" data-align="end" onClick={(e) => e.target === e.currentTarget && setAlert(null)}>
          <div className="sheet od2" role="dialog" aria-modal="true" aria-labelledby="od2-t">
            <div className="panel-header">
              <div className="panel-heading">
                <p className="panel-desc">{alert.kind} · {alert.caseCode} · {alert.treatment}</p>
                <h2 className="panel-title" id="od2-t">{alert.title}</h2>
              </div>
              <button type="button" className="icon-btn btn-ghost panel-close od2-close" data-size="sm" aria-label="Close" onClick={() => setAlert(null)}><Icon name="x" /></button>
            </div>
            <div className="panel-body od2-body">
              <div className="alert" data-tone={alert.sev === "red" ? "danger" : "warning"} role="status">
                <Icon name="circle-alert" />
                <div className="alert-content">
                  <div className="alert-title">{alert.kind} · {alert.age}</div>
                  <div>{alert.note}</div>
                </div>
              </div>
              <dl className="od2-dl">
                {alert.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              {alert.doc && (
                <div className="od2-doc">
                  <Icon name="file-text" />
                  <span>{alert.doc}</span>
                  <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Preview"><Icon name="eye" /></button>
                  <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Download"><Icon name="download" /></button>
                </div>
              )}
            </div>
            <div className="panel-footer od2-foot">
              {alert.foot.map(([label, kind]) => (
                <button key={label} type="button" className={`btn btn-${kind}`} onClick={() => setAlert(null)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function DialogFrame({
  icon,
  title,
  desc,
  size = "lg",
  onClose,
  footer,
  children,
  bodyClass = "panel-body stack",
  className = "dialog",
}: {
  icon: string;
  title: string;
  desc?: string;
  size?: string;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
  bodyClass?: string;
  className?: string;
}) {
  useEscape(onClose);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={className} data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size={size}>
        <div className="panel-header">
          <span className="panel-icon" data-tone="info"><Icon name={icon} /></span>
          <div className="panel-heading">
            <h2 className="panel-title" id="dt">{title}</h2>
            {desc && <p className="panel-desc">{desc}</p>}
          </div>
          <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className={bodyClass}>{children}</div>
        <div className="panel-footer">{footer}</div>
      </div>
    </div>
  );
}
export { DialogFrame };

export function PatientDialog({
  patient,
  onClose,
  onSaved,
}: {
  patient?: Patient;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { addPatient, editPatient } = usePatients();
  const [name, setName] = useState(patient?.name ?? "");
  const [phone, setPhone] = useState(patient?.phone ?? "");
  const [email, setEmail] = useState(patient?.email ?? "");
  const [tried, setTried] = useState(false);
  const nameErr = tried && !name.trim();
  const phoneErr = tried && phone.replace(/\D/g, "").length < 10;
  const emailErr = tried && !/\S+@\S+\.\S+/.test(email);

  function save() {
    setTried(true);
    if (!name.trim() || phone.replace(/\D/g, "").length < 10 || !/\S+@\S+\.\S+/.test(email)) return;
    if (patient) {
      editPatient(patient.id, { name: name.trim(), phone, email });
      onSaved(patient.id);
    } else {
      onSaved(addPatient({ name: name.trim(), phone, email }).id);
    }
  }

  return (
    <DialogFrame
      icon={patient ? "pencil" : "user"}
      title={patient ? "Edit patient" : "Add patient"}
      desc={patient ? `Update ${patient.name}’s details.` : "Add one patient now. To add many at once, import a CSV file."}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save}>{patient ? "Save changes" : "Add and send invite"}</button>
        </>
      }
    >
      <div className={`field${nameErr ? " fl-invalid" : ""}`}>
        <label className="field-label" htmlFor="ap-n">Patient name <span className="field-req" aria-hidden="true">*</span></label>
        <div className="input"><input id="ap-n" type="text" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></div>
        {nameErr && <span className="fl-err"><Icon name="circle-alert" />Enter the patient’s name</span>}
      </div>
      <div className={`field${phoneErr ? " fl-invalid" : ""}`}>
        <label className="field-label" htmlFor="ap-p">Phone <span className="field-req" aria-hidden="true">*</span></label>
        <div className="input"><input id="ap-p" type="tel" placeholder="(555) 000-0000" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        {phoneErr && <span className="fl-err"><Icon name="circle-alert" />Enter a 10-digit phone number</span>}
      </div>
      <div className={`field${emailErr ? " fl-invalid" : ""}`}>
        <label className="field-label" htmlFor="ap-e">Email <span className="field-req" aria-hidden="true">*</span></label>
        <div className="input"><input id="ap-e" type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {emailErr && <span className="fl-err"><Icon name="circle-alert" />Enter a valid email address</span>}
      </div>
    </DialogFrame>
  );
}

const FRONT: [string, string, Record<string, number>][] = [
  ["ellipse", "Head", { cx: 100, cy: 34, rx: 21, ry: 26 }], ["rect", "Neck", { x: 90, y: 62, width: 20, height: 17, rx: 6 }],
  ["ellipse", "Right shoulder", { cx: 64, cy: 93, rx: 15, ry: 12 }], ["ellipse", "Left shoulder", { cx: 136, cy: 93, rx: 15, ry: 12 }],
  ["rect", "Chest", { x: 77, y: 81, width: 46, height: 56, rx: 14 }], ["rect", "Abdomen", { x: 79, y: 139, width: 42, height: 46, rx: 12 }],
  ["rect", "Pelvis", { x: 77, y: 187, width: 46, height: 36, rx: 14 }], ["rect", "Right arm", { x: 48, y: 107, width: 17, height: 62, rx: 8.5 }],
  ["rect", "Left arm", { x: 135, y: 107, width: 17, height: 62, rx: 8.5 }], ["rect", "Right forearm", { x: 46, y: 171, width: 15, height: 55, rx: 7.5 }],
  ["rect", "Left forearm", { x: 139, y: 171, width: 15, height: 55, rx: 7.5 }], ["ellipse", "Right wrist", { cx: 53, cy: 239, rx: 9, ry: 11 }],
  ["ellipse", "Left wrist", { cx: 147, cy: 239, rx: 9, ry: 11 }], ["rect", "Right thigh", { x: 78, y: 225, width: 21, height: 84, rx: 10 }],
  ["rect", "Left thigh", { x: 101, y: 225, width: 21, height: 84, rx: 10 }], ["ellipse", "Right knee", { cx: 88.5, cy: 321, rx: 10.5, ry: 10 }],
  ["ellipse", "Left knee", { cx: 111.5, cy: 321, rx: 10.5, ry: 10 }], ["rect", "Right lower leg", { x: 80, y: 333, width: 17, height: 71, rx: 8.5 }],
  ["rect", "Left lower leg", { x: 103, y: 333, width: 17, height: 71, rx: 8.5 }], ["ellipse", "Right ankle", { cx: 88.5, cy: 413, rx: 10, ry: 7 }],
  ["ellipse", "Left ankle", { cx: 111.5, cy: 413, rx: 10, ry: 7 }],
];
const BACK_NAMES: Record<string, string> = {
  "Right shoulder": "Left shoulder", "Left shoulder": "Right shoulder", Chest: "Upper back", Abdomen: "Lower back", Pelvis: "Hips",
  "Right arm": "Left arm", "Left arm": "Right arm", "Right forearm": "Left forearm", "Left forearm": "Right forearm",
  "Right wrist": "Left wrist", "Left wrist": "Right wrist", "Right thigh": "Left thigh", "Left thigh": "Right thigh",
  "Right knee": "Left knee", "Left knee": "Right knee", "Right lower leg": "Left lower leg", "Left lower leg": "Right lower leg",
  "Right ankle": "Left ankle", "Left ankle": "Right ankle",
};

/** FL-P05b: create case with the body map. */
export function CreateCaseDialog({ patient: fixed, onClose, onCreated }: { patient?: Patient; onClose: () => void; onCreated: (caseId: string, patientId: string) => void }) {
  const { addCase, patients } = usePatients();
  const [pid, setPid] = useState(fixed?.id ?? "");
  const patient = fixed ?? patients.find((p) => p.id === pid);
  const [view, setView] = useState<"front" | "back">("front");
  const [parts, setParts] = useState<string[]>([]);
  const [doi, setDoi] = useState("");
  const [treatment, setTreatment] = useState("");
  const [injury, setInjury] = useState("");
  const [details, setDetails] = useState("");
  const [tried, setTried] = useState(false);
  const toggle = (p: string) => setParts((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]));
  const errs = { patient: !patient, parts: !parts.length, doi: !doi, injury: !injury.trim(), details: !details.trim() };

  function create() {
    setTried(true);
    if (Object.values(errs).some(Boolean)) return;
    onCreated(addCase(patient!.id, { bodyParts: parts, dateOfInjury: doi, treatment, injury, details }), patient!.id);
  }

  return (
    <DialogFrame
      icon="user"
      title="Create case"
      desc={fixed ? `Add the injury and case details for ${fixed.name}.` : "Choose the patient, then add the injury and case details."}
      size="xl"
      bodyClass="panel-body bm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={create}>Create case</button>
        </>
      }
    >
      <div className="bm-figure">
        <div className="segmented" data-size="sm" role="radiogroup" aria-label="Body view">
          {(["front", "back"] as const).map((v) => (
            <button key={v} type="button" className="segment" role="radio" aria-checked={view === v} onClick={() => setView(v)}>
              {v === "front" ? "Front" : "Back"}
            </button>
          ))}
        </div>
        <svg className="bm-svg" data-view={view} viewBox="30 0 140 424" aria-label={`Body map, ${view}`}>
          {FRONT.map(([shape, frontName, attrs]) => {
            const name = view === "front" ? frontName : BACK_NAMES[frontName] ?? frontName;
            const props = {
              ...attrs,
              className: "bm-part",
              "data-part": name,
              role: "button",
              tabIndex: 0,
              "aria-pressed": parts.includes(name),
              "aria-label": name,
              onClick: () => toggle(name),
              onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && toggle(name),
            };
            return shape === "rect" ? <rect key={frontName} {...props}><title>{name}</title></rect> : <ellipse key={frontName} {...props}><title>{name}</title></ellipse>;
          })}
        </svg>
      </div>
      <div className="stack">
        {!fixed && (
          <div className={`field${tried && errs.patient ? " fl-invalid" : ""}`}>
            <label className="field-label" htmlFor="ap-pt">Patient <span className="field-req" aria-hidden="true">*</span></label>
            <div className="select">
              <select id="ap-pt" value={pid} onChange={(e) => setPid(e.target.value)}>
                <option value="">Choose a patient</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Icon name="chevron-down" />
            </div>
            {tried && errs.patient ? <span className="fl-err"><Icon name="circle-alert" />Choose the patient for this case</span> : <div className="field-hint">A patient can have more than one case, one for each accident.</div>}
          </div>
        )}
        <div className={`field${tried && errs.parts ? " fl-invalid" : ""}`}>
          <span className="field-label">Body parts affected <span className="field-req" aria-hidden="true">*</span></span>
          <div className="tags bm-picked">
            {parts.map((p) => (
              <button key={p} type="button" className="chip" aria-pressed="true" data-part={p} onClick={() => toggle(p)}>{p}</button>
            ))}
            {!parts.length && <span className="field-hint">Select on the body map</span>}
          </div>
          {tried && errs.parts && <span className="fl-err"><Icon name="circle-alert" />Pick at least one body part</span>}
        </div>
        <div className={`field${tried && errs.doi ? " fl-invalid" : ""}`}>
          <label className="field-label" htmlFor="ap-doi">Date of injury <span className="field-req" aria-hidden="true">*</span></label>
          <div className="input"><Icon name="calendar" /><input type="date" id="ap-doi" value={doi} onChange={(e) => setDoi(e.target.value)} /></div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="ap-t">Treatment <span className="field-opt">(optional)</span></label>
          <div className="select">
            <select id="ap-t" aria-describedby="ap-t-h" value={treatment} onChange={(e) => setTreatment(e.target.value)}>
              <option value="">Choose a treatment</option>
              {TREATMENT_OPTIONS.map((t) => <option key={t}>{t}</option>)}
            </select>
            <Icon name="chevron-down" />
          </div>
          <div className="field-hint" id="ap-t-h">The provider can change this once the case is assigned.</div>
        </div>
        <div className={`field${tried && errs.injury ? " fl-invalid" : ""}`}>
          <label className="field-label" htmlFor="ap-i">Injury details <span className="field-req" aria-hidden="true">*</span></label>
          <textarea id="ap-i" className="textarea" rows={3} placeholder="Short description of the injury" value={injury} onChange={(e) => setInjury(e.target.value)}></textarea>
        </div>
        <div className={`field${tried && errs.details ? " fl-invalid" : ""}`}>
          <label className="field-label" htmlFor="ap-c">Case details <span className="field-req" aria-hidden="true">*</span></label>
          <textarea id="ap-c" className="textarea" rows={3} placeholder="Add case notes" value={details} onChange={(e) => setDetails(e.target.value)}></textarea>
        </div>
      </div>
    </DialogFrame>
  );
}

/** FL-P05c: create a treatment by picking a provider. */
export function CreateTreatmentDialog({ patient, caseId, onClose, onDone }: { patient: Patient; caseId: string; onClose: () => void; onDone: (treatmentId: string) => void }) {
  const { startTreatment } = usePatients();
  const [q, setQ] = useState("");
  const [sp, setSp] = useState("");
  const [dir, setDir] = useState("");
  const [tier, setTier] = useState("");
  const [pick, setPick] = useState(DIRECTORY[0].name);
  const rows = useMemo(
    () => DIRECTORY.filter((d) => (!q || `${d.name} ${d.sp} ${d.dir}`.toLowerCase().includes(q.toLowerCase())) && (!sp || d.sp === sp) && (!dir || d.dir === dir) && (!tier || d.tier === tier)),
    [q, sp, dir, tier],
  );
  const filtered = !!(sp || dir || tier);

  return (
    <DialogFrame
      icon="user"
      title="Create treatment"
      desc="Choose a provider to start a treatment for this case."
      onClose={onClose}
      footer={
        <>
          <span className="ap-gap"></span>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!pick || !rows.some((r) => r.name === pick)} onClick={() => onDone(startTreatment(patient.id, caseId, pick))}>
            Start treatment
          </button>
        </>
      }
    >
      <div className="toolbar pc-bar">
        <div className="input toolbar-grow" data-size="sm">
          <Icon name="search" />
          <input type="search" className="pc-q" placeholder="Search providers" aria-label="Search providers" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {[
          ["Specialty", sp, setSp, ["Pain management", "Chiropractic", "Orthopedics", "Imaging"].map((x) => [x, x])],
          ["Directory", dir, setDir, ["My directory", "Lone Star Pain Specialists", "Texas Spine Network", "Coastal Chiropractic Network", "Gulf Coast Pain Care", "Houston Imaging Partners"].map((x) => [x, x])],
          ["Tier", tier, setTier, [["A", "A-tier"], ["B", "B-tier"], ["none", "No tier"]]],
        ].map(([label, val, set, opts]) => (
          <div className="select" data-size="sm" key={label as string}>
            <select aria-label={label as string} className="pc-f" value={val as string} onChange={(e) => (set as (v: string) => void)(e.target.value)}>
              <option value="">{label as string}</option>
              {(opts as string[][]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <Icon name="chevron-down" />
          </div>
        ))}
        <button type="button" className="link pc-reset" hidden={!filtered} onClick={() => { setSp(""); setDir(""); setTier(""); }}>Reset</button>
      </div>
      <div className="pv-picklist" role="radiogroup" aria-label="Providers">
        {rows.map((d) => (
          <label className="pv-pick" key={d.name} data-tier={d.tier}>
            <input type="radio" name="pc-p" checked={pick === d.name} onChange={() => setPick(d.name)} />
            <span className="avatar" data-size="sm">{d.initials}</span>
            <span className="pv-pick-t"><b>{d.name}</b><span>{d.sp} · {d.dir} · {d.mi}</span></span>
            <span className="badge pc-tier" data-tone={d.tier === "A" ? "brand" : d.tier === "none" ? "neutral" : undefined}>
              {d.tier === "A" ? "A-tier" : d.tier === "B" ? "B-tier" : "No tier"}
            </span>
          </label>
        ))}
        {!rows.length && <p className="field-hint" style={{ padding: "var(--space-16)", textAlign: "center" }}>No providers match these filters.</p>}
      </div>
    </DialogFrame>
  );
}
