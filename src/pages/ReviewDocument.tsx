/* Review a document and create requests from it, ported from the design boards FL-R02 (referral), FL-R04 (order),
   FL-R05 (procedure) and FL-R07 (mark as reviewed, nothing to action). */
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Toast } from "../components/auth";
import { PopoverMenu } from "../components/controls";
import { DesignStyles, Icon } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import { DIRECTORY, fmtShort, type DocTag } from "../lib/patients-data";
import { BODY_PARTS, FACILITIES, SPECIALTIES, pcOf, providersFor, reviewDocs, type ReviewDoc } from "../lib/review-data";
import { reviewPath } from "./DocumentsToReview";

type Kind = "Referral" | "Order" | "Procedure";
const TAG: Record<ReviewDoc["kind"], DocTag> = { Referral: "Referral", Order: "Medical Record", "Visit notes": "Medical Record", Bill: "Bill", Imaging: "Imaging/Results" };

const partOf = (caseName: string) =>
  /neck|cervical/i.test(caseName) ? "Cervical spine" : /back|lumbar/i.test(caseName) ? "Lumbar spine" : /shoulder/i.test(caseName) ? "Right shoulder" : /knee/i.test(caseName) ? "Right knee" : "Other";

/** A believable page of the document, built from the patient's own case and treatment. */
function Paper({ d, page }: { d: ReviewDoc; page: number }) {
  const part = partOf(d.c.name);
  const area = d.c.name.toLowerCase();
  const by = d.r.by;
  const date = fmtShort(d.at);
  const dir = DIRECTORY.find((x) => x.name === by)?.dir ?? "";
  if (d.kind === "Bill") {
    return (
      <div className="rx-paper">
        <div className="rx-pm"><div><h4>{dir || by}</h4><p>Statement · {date}</p></div><p>{by}</p></div>
        <div className="rx-line"><b>Patient</b><span>{d.p.name}</span></div>
        <div className="rx-line"><b>Case</b><span>{d.c.code} · {d.c.name}</span></div>
        <h4>Services</h4>
        <ul className="rx-list">
          <li>Office visit, established patient · $180</li>
          <li>Therapeutic exercise, 15 min × 2 · $140</li>
          <li>Manual therapy, 15 min · $95</li>
          <li>Re-evaluation · $160</li>
        </ul>
        <p>Total due on settlement: $575. No new care is recommended in this document.</p>
        <div className="rx-sign">{by}</div>
      </div>
    );
  }
  if (page > 1) {
    return (
      <div className="rx-paper">
        <div className="rx-pm"><div><h4>{by}</h4><p>{d.t.name} · {date}</p></div><p>Page {page}</p></div>
        <h4>History</h4>
        <p>{d.p.name} was injured on {d.c.injury ?? "the date on file"} and has been treated for {area} pain since {d.t.since}. Attendance has been reviewed with the patient.</p>
        <h4>Objective</h4>
        <p>Range of motion reduced at the {part.toLowerCase()}. Tenderness on palpation. No new neurological deficit noted today.</p>
        <div className="rx-sign">{by}</div>
      </div>
    );
  }
  const plan =
    d.kind === "Referral"
      ? [`Refer to orthopedic surgery for evaluation of the ${part.toLowerCase()}.`, "Send prior imaging and visit notes with the referral."]
      : d.kind === "Imaging"
        ? [`Findings consistent with disc involvement at the ${part.toLowerCase()}.`, "Refer to pain management for evaluation."]
        : [`MRI ${part.toLowerCase()} without contrast.`, "Refer to pain management for evaluation."];
  return (
    <div className="rx-paper">
      <div className="rx-pm"><div><h4>{by}</h4><p>{d.kind === "Imaging" ? "Imaging report" : d.kind === "Referral" ? "Referral letter" : "Follow-up visit"} · {date}</p></div><p>{dir}</p></div>
      <div className="rx-line"><b>Patient</b><span>{d.p.name}</span></div>
      <div className="rx-line"><b>Complaint</b><span>Persistent {area} pain during {d.t.name.toLowerCase()}</span></div>
      <h4>Assessment</h4>
      <p>Limited improvement with conservative care. Pain is affecting daily activity. Further evaluation is recommended.</p>
      <h4>Plan</h4>
      <ul className="rx-list">
        {plan.map((x) => <li key={x}><span className="rx-hl">{x}</span></li>)}
        <li>Continue {d.t.name.toLowerCase()} as scheduled.</li>
      </ul>
      <p>Follow up in 3 weeks.</p>
      <div className="rx-sign">{by}</div>
    </div>
  );
}

function Field({ label, req = true, children, hint }: { label: string; req?: boolean; children: React.ReactNode; hint?: string }) {
  return (
    <div className="field">
      <label className="field-label">{label} {req && <span className="field-req" aria-hidden="true">*</span>}</label>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}
function Select({ label, value, onChange, options, placeholder }: { label: string; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string }) {
  return (
    <div className="select">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
      <Icon name="chevron-down" />
    </div>
  );
}

function ReviewPanel({ d, onDone, onCancel, onMarkReviewed }: { d: ReviewDoc; onDone: (msg: string) => void; onCancel: () => void; onMarkReviewed: () => void }) {
  const { createRequest } = usePatients();
  const part = partOf(d.c.name);
  const [kind, setKind] = useState<Kind>(d.kind === "Visit notes" ? "Order" : "Referral");
  /* referral */
  const [sp, setSp] = useState(d.kind === "Referral" ? "Orthopedics" : "");
  const [urg, setUrg] = useState<"Routine" | "Urgent">("Routine");
  const [prov, setProv] = useState("");
  const [notes, setNotes] = useState("");
  /* order */
  const [orderType, setOrderType] = useState("Imaging");
  const [desc, setDesc] = useState(d.kind === "Visit notes" ? `MRI ${part.toLowerCase()} without contrast` : "");
  const [body, setBody] = useState(part);
  const [side, setSide] = useState("Not applicable");
  const [fac, setFac] = useState(FACILITIES[0]);
  /* procedure */
  const [proc, setProc] = useState("");
  const [procDesc, setProcDesc] = useState("");
  const [performer, setPerformer] = useState("");
  const [extra, setExtra] = useState<string[]>([]);

  const others = d.t.data.records.filter((r) => r.id !== d.r.id && !extra.includes(r.title));
  const provs = sp ? providersFor(sp) : [];
  const valid = kind === "Referral" ? !!(sp && prov) : kind === "Order" ? !!(desc.trim() && body && fac) : !!(proc.trim() && procDesc.trim() && body && performer);

  const submit = () => {
    if (!valid) return;
    const bodyLabel = body.replace(/ spine$/, "").toLowerCase();
    if (kind === "Referral") {
      createRequest(d.p.id, d.t.id, d.r.id, { type: "Referral", title: `${sp} consult`, body: part.replace(/ spine$/, ""), to: prov, urgency: urg, tag: TAG[d.kind] });
      onDone(`Referral sent to ${prov}`);
    } else if (kind === "Order") {
      createRequest(d.p.id, d.t.id, d.r.id, { type: "Order", title: desc.trim(), body: bodyLabel, to: fac, urgency: urg, tag: TAG[d.kind] });
      onDone(`Order sent to ${fac}`);
    } else {
      createRequest(d.p.id, d.t.id, d.r.id, { type: "Procedure", title: proc.trim(), body: bodyLabel, to: performer, urgency: "Routine", tag: TAG[d.kind] });
      onDone(`Procedure sent to ${performer}`);
    }
  };

  const attach = (
    <div className="rx-sec">
      <span className="rx-lbl">Records to attach</span>
      <div className="rx-att">
        <span className="rx-chipfile"><Icon name="lock" />{d.r.title}<span className="cell-secondary">attached automatically</span></span>
        {extra.map((t) => (
          <span className="rx-chipfile" key={t}><Icon name="paperclip" />{t}
            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Remove ${t}`} onClick={() => setExtra(extra.filter((x) => x !== t))} style={{ marginLeft: 4 }}><Icon name="x" /></button>
          </span>
        ))}
        {others.length > 0 && (
          <PopoverMenu
            align="left"
            trigger={(_, toggle) => <button type="button" className="btn btn-secondary" data-size="sm" onClick={toggle}><Icon name="paperclip" />Attach more records</button>}
            items={others.slice(0, 6).map((r) => ({ label: r.title, icon: "file-text", onClick: () => setExtra([...extra, r.title]) }))}
          />
        )}
      </div>
    </div>
  );

  const dirOf = DIRECTORY.find((x) => x.name === d.r.by)?.dir;
  return (
    <section className="rx-panel" aria-label="Create requests">
      <div className="rx-ph rq-ph"><div className="rq-pt"><h2>Create requests</h2></div></div>
      <div className="rx-body">
        <div className="rq-src" role="group" aria-label="Request source">
          <div className="rq-row"><span className="avatar" data-size="sm" data-tone="brand" data-pc={pcOf(d.p.name)}>{d.p.initials}</span><span className="rq-tx"><span>Patient</span><b>{d.p.name}</b></span></div>
          <div className="rq-row"><span className="avatar" data-size="sm" data-pc={pcOf(d.r.by)}>{d.r.byInitials}</span><span className="rq-tx"><span>Recommended by</span><b title={dirOf ? `${d.r.by}, ${dirOf}` : d.r.by}>{d.r.by}</b></span></div>
        </div>
        <div className="rx-sec">
          <span className="rx-lbl">Request type</span>
          <div className="segmented" data-block="" role="radiogroup" aria-label="Request type">
            {(["Referral", "Order", "Procedure"] as Kind[]).map((k) => (
              <button key={k} type="button" role="radio" className="segment" aria-checked={kind === k} onClick={() => setKind(k)}>{k}</button>
            ))}
          </div>
        </div>

        {kind === "Referral" && (
          <>
            <div className="stack">
              <Field label="Target specialty"><Select label="Target specialty" value={sp} onChange={(v) => { setSp(v); setProv(""); }} options={SPECIALTIES} placeholder="Select specialty" /></Field>
              <Field label="Urgency"><Select label="Urgency" value={urg} onChange={(v) => setUrg(v as "Routine" | "Urgent")} options={["Routine", "Urgent"]} /></Field>
            </div>
            <Field label="Target provider" hint={sp ? "From your providers and directories. Blacklisted providers are hidden." : "Pick a specialty first."}>
              <Select label="Target provider" value={prov} onChange={setProv} options={provs} placeholder="Select provider" />
            </Field>
            <Field label="Referral notes" req={false}><textarea className="textarea" rows={3} placeholder="Add anything the provider should know" value={notes} onChange={(e) => setNotes(e.target.value)}></textarea></Field>
          </>
        )}

        {kind === "Order" && (
          <>
            <div className="rx-sec">
              <span className="rx-lbl">Order type</span>
              <div className="chip-group">
                {["Imaging", "Lab Work", "Medical Equipment", "Other"].map((o) => (
                  <button key={o} type="button" className="chip" aria-pressed={orderType === o} onClick={() => setOrderType(o)}><svg className="icon chip-check" aria-hidden="true"><use href="#i-check"></use></svg>{o}</button>
                ))}
              </div>
            </div>
            <Field label="Description"><div className="input"><input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What should be ordered" /></div></Field>
            <div className="stack">
              <Field label="Body part"><Select label="Body part" value={body} onChange={setBody} options={BODY_PARTS} /></Field>
              <Field label="Side"><Select label="Side" value={side} onChange={setSide} options={["Left", "Right", "Both", "Not applicable"]} /></Field>
            </div>
            <div className="stack">
              <Field label="Fulfilling facility"><Select label="Facility" value={fac} onChange={setFac} options={FACILITIES} placeholder="Select facility" /></Field>
              <Field label="Urgency"><Select label="Urgency" value={urg} onChange={(v) => setUrg(v as "Routine" | "Urgent")} options={["Routine", "Urgent"]} /></Field>
            </div>
            <Field label="Notes" req={false}><textarea className="textarea" rows={2} placeholder="Add notes for the facility" value={notes} onChange={(e) => setNotes(e.target.value)}></textarea></Field>
          </>
        )}

        {kind === "Procedure" && (
          <>
            <Field label="Procedure name"><div className="input"><input type="text" value={proc} onChange={(e) => setProc(e.target.value)} placeholder="For example, cervical epidural steroid injection" /></div></Field>
            <Field label="Description"><textarea className="textarea" rows={2} placeholder="Describe the procedure" value={procDesc} onChange={(e) => setProcDesc(e.target.value)}></textarea></Field>
            <div className="stack">
              <Field label="Body part"><Select label="Body part" value={body} onChange={setBody} options={BODY_PARTS} /></Field>
              <Field label="Side"><Select label="Side" value={side} onChange={setSide} options={["Left", "Right", "Both", "Not applicable"]} /></Field>
            </div>
            <Field label="Provider who will perform it">
              <Select label="Provider" value={performer} onChange={setPerformer} options={DIRECTORY.filter((x) => x.tier !== "none").map((x) => x.name)} placeholder="Select provider" />
            </Field>
            <Field label="Notes" req={false}><textarea className="textarea" rows={2} placeholder="Add notes for the provider" value={notes} onChange={(e) => setNotes(e.target.value)}></textarea></Field>
          </>
        )}

        {attach}
      </div>
      <div className="rx-foot">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <span className="rq-sp"></span>
        {d.pending && <button type="button" className="btn btn-secondary" data-icon="show" onClick={onMarkReviewed}><Icon name="circle-check" />Mark as reviewed</button>}
        <button type="button" className="btn btn-primary" disabled={!valid} onClick={submit}>Submit {kind.toLowerCase()}</button>
      </div>
    </section>
  );
}

function MarkReviewedDialog({ d, onClose, onConfirm }: { d: ReviewDoc; onClose: () => void; onConfirm: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" data-type="info" role="dialog" aria-modal="true" aria-labelledby="dt" data-size="lg">
        <div className="panel-header">
          <span className="panel-icon" data-tone="info"><Icon name="circle-check" /></span>
          <div className="panel-heading">
            <h2 className="panel-title" id="dt">Mark as reviewed?</h2>
            <p className="panel-desc">{d.r.title} for {d.p.name} has no referral, order or procedure to create.</p>
          </div>
          <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="panel-body stack">
          <div className="alert" data-tone="info"><Icon name="info" /><div className="alert-content">It moves to the Reviewed tab. You can still open it later and create a request.</div></div>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>Mark as reviewed</button>
        </div>
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

export default function ReviewDocument() {
  const { patientId, treatmentId, docId } = useParams();
  const navigate = useNavigate();
  const { patients, tagRecord } = usePatients();
  const docs = useMemo(() => reviewDocs(patients), [patients]);
  const d = docs.find((x) => x.p.id === patientId && x.t.id === treatmentId && x.r.id === docId);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [confirm, setConfirm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => { setPage(1); setZoom(100); }, [docId]);
  if (!d) return <Navigate to="/documents-to-review" replace />;

  const pages = d.kind === "Bill" ? 1 : 3;
  /** After a decision, move to the next pending document, or back to the queue. */
  const next = (msg: string) => {
    const rest = docs.filter((x) => x.pending && x !== d && !(x.t.id === d.t.id && x.r.id === d.r.id));
    if (rest.length) {
      setToast(`${msg}. Next document opened.`);
      navigate(reviewPath(rest[0]), { replace: true });
    } else navigate("/documents-to-review", { state: { toast: msg } });
  };

  return (
    <>
      <DesignStyles board="FL-R02-Review-and-create" extra={confirm ? ["FL-R07-Nothing-to-action"] : []} />
      <AppShell
        defaultOpen={false}
        overlay={
          <>
            {confirm && <MarkReviewedDialog d={d} onClose={() => setConfirm(false)} onConfirm={() => { setConfirm(false); tagRecord(d.p.id, d.t.id, d.r.id, TAG[d.kind]); next(`${d.r.title} marked as reviewed`); }} />}
            {toast && <Toast title={toast} onClose={() => setToast(null)} />}
          </>
        }
      >
        <main className="page" style={{ padding: "var(--space-24)" }}>
          <div className="rx-split">
            <section className="rx-viewer" aria-label="Document">
              <div className="rx-bar rq-dh">
                <div className="rq-dl">
                  <span className="tooltip-wrap" data-placement="bottom">
                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Back to documents to review" onClick={() => navigate("/documents-to-review")}><Icon name="arrow-left" /></button>
                    <span className="tooltip" role="tooltip">Back to documents to review</span>
                  </span>
                  <span className="tk-doc"><Icon name={d.r.image ? "image" : "file-text"} /></span>
                  <div className="rq-dt"><h1>{d.r.title}</h1><span>Uploaded {fmtShort(d.at)}, 2026 · {d.time}</span></div>
                  {d.pending ? <span className="badge" data-tone="warning">Pending review</span> : <span className="badge" data-tone="success">Reviewed</span>}
                </div>
                <span className="tooltip-wrap" data-placement="bottom">
                  <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Download" onClick={() => setToast(`${d.r.title} downloaded`)}><Icon name="download" /></button>
                  <span className="tooltip" role="tooltip">Download</span>
                </span>
              </div>
              <div className="rx-well rq-well">
                <div className="rq-float">
                  <div className="rx-tools">
                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icon name="chevron-left" /></button>
                    <span>Page {page} of {pages}</span>
                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}><Icon name="chevron-right" /></button>
                  </div>
                  <span className="rq-sep" aria-hidden="true"></span>
                  <div className="rx-tools">
                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}><Icon name="zoom-out" /></button>
                    <span className="rx-zoom">{zoom}%</span>
                    <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Zoom in" disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)}><Icon name="zoom-in" /></button>
                  </div>
                </div>
                <div style={{ zoom: zoom / 100 }}>
                  <Paper d={d} page={page} />
                </div>
              </div>
            </section>
            <ReviewPanel key={`${d.t.id}${d.r.id}`} d={d} onDone={next} onCancel={() => navigate("/documents-to-review")} onMarkReviewed={() => setConfirm(true)} />
          </div>
        </main>
      </AppShell>
    </>
  );
}
