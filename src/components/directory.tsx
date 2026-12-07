import { useState } from "react";
import { Icon } from "../design/DesignStyles";
import { useEscape } from "./AppShell";
import { SPECIALTIES, type Outcomes, type Provider } from "../lib/directory-data";
import type { ProviderInput } from "../lib/directory-context";

export function EmptyArt() {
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
    </svg>
  );
}

const w = (n: number, d: number) => `${((n / d) * 100).toFixed(1)}%`;

/** Completed / scheduled / no-show bar (.an-bar), as on the provider list and analytics. */
export function OutcomeBar({ o, lg, label = true }: { o: Outcomes; lg?: boolean; label?: boolean }) {
  const d = o.completed + o.scheduled + o.noShow + o.cancelled;
  if (!d) return label ? <div className="an-shr"><span>No referrals yet</span></div> : <span className="an-dim">No appointments yet</span>;
  const bar = (
    <div className={`an-bar${lg ? " lg" : ""}`} role="img" aria-label={`${o.completed} completed, ${o.scheduled} scheduled, ${o.noShow} no-show`}>
      {o.completed > 0 && <i className="an-c" style={{ width: w(o.completed, d) }}></i>}
      {o.scheduled > 0 && <i className="an-s" style={{ width: w(o.scheduled, d) }}></i>}
      {o.noShow + o.cancelled > 0 && <i className="an-n" style={{ width: w(o.noShow + o.cancelled, d) }}></i>}
    </div>
  );
  if (!label) return bar;
  return <div className="an-shr">{bar}<span>{o.completed} of {d} completed</span></div>;
}

export function Locations({ p, max = 1 }: { p: Provider; max?: number }) {
  const shown = p.locations.slice(0, max);
  const rest = p.locations.slice(max);
  return (
    <span className="pl-loc">
      {shown.map((l) => <span key={l.city} className="badge">{l.city}</span>)}
      {rest.length > 0 && (
        <span className="tooltip-wrap">
          <span className="badge pl-more" data-tone="brand" tabIndex={0}>+{rest.length}</span>
          <span className="tooltip" role="tooltip">{rest.map((l) => l.city.replace(/, TX$/, "")).join(", ")}</span>
        </span>
      )}
    </span>
  );
}

export const statusTone = (s: string) => (s === "Active" ? "success" : s === "Invited" ? "warning" : undefined);

function Modal({ children, onClose, size = "sm", width = 480, type = "info", labelledBy = "dt" }: { children: React.ReactNode; onClose: () => void; size?: string; width?: number; type?: string; labelledBy?: string }) {
  useEscape(onClose);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" data-type={type} role="dialog" aria-modal="true" aria-labelledby={labelledBy} data-size={size} style={{ "--_w": `${width}px` } as React.CSSProperties}>
        {children}
      </div>
    </div>
  );
}

function Head({ icon, tone, title, desc, onClose }: { icon: string; tone: string; title: string; desc?: string; onClose: () => void }) {
  return (
    <div className="panel-header">
      <span className="panel-icon" data-tone={tone}><Icon name={icon} /></span>
      <div className="panel-heading">
        <h2 className="panel-title" id="dt">{title}</h2>
        {desc && <p className="panel-desc">{desc}</p>}
      </div>
      <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
    </div>
  );
}

type Errors = Partial<Record<keyof ProviderInput, string>>;

/** Add provider (DM-07, DM-08) and Edit provider (DM-10). */
export function ProviderDialog({ initial, existingEmails, onClose, onSave }: { initial?: Provider; existingEmails: string[]; onClose: () => void; onSave: (p: ProviderInput) => void }) {
  const edit = !!initial;
  const [f, setF] = useState<ProviderInput>({
    name: initial?.name ?? "", specialty: initial?.specialty ?? "", clinic: initial?.clinic ?? "", phone: initial?.phone ?? "",
    address: initial?.locations[0]?.address ?? "", email: initial?.email ?? "", services: initial?.services ?? [],
  });
  const [svc, setSvc] = useState("");
  const [err, setErr] = useState<Errors>({});
  const set = <K extends keyof ProviderInput>(k: K, v: ProviderInput[K]) => { setF((x) => ({ ...x, [k]: v })); setErr((e) => ({ ...e, [k]: undefined })); };

  function addService() {
    const v = svc.trim().replace(/,$/, "");
    if (v && !f.services.includes(v)) set("services", [...f.services, v]);
    setSvc("");
  }

  function submit() {
    const services = svc.trim() ? [...f.services, svc.trim()] : f.services;
    const e: Errors = {};
    if (!f.name.trim()) e.name = "Enter the provider’s name";
    if (!f.specialty) e.specialty = "Select a specialty";
    if (!f.clinic.trim()) e.clinic = "Enter the clinic name";
    if (f.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a valid phone number";
    if (!f.address.trim()) e.address = "Enter an address";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = "Enter a valid email address";
    else if (existingEmails.includes(f.email.trim().toLowerCase())) e.email = "This email is already in your directory";
    if (!services.length) e.services = "Add at least one service";
    setErr(e);
    if (Object.keys(e).length) return;
    onSave({ ...f, name: f.name.trim(), email: f.email.trim(), services });
  }

  const field = (k: keyof ProviderInput, label: string, icon: string, type: string, placeholder: string) => (
    <div className={`field${err[k] ? " fl-invalid" : ""}`}>
      <label className="field-label" htmlFor={`pf-${k}`}>{label} <span className="field-req" aria-hidden="true">*</span></label>
      <div className="input">
        <Icon name={icon} />
        <input id={`pf-${k}`} type={type} placeholder={placeholder} value={f[k] as string} aria-invalid={!!err[k]} onChange={(e) => set(k, e.target.value)} />
      </div>
      {err[k] && <span className="fl-err"><Icon name="circle-alert" />{err[k]}</span>}
    </div>
  );

  return (
    <Modal onClose={onClose} size="lg" width={640}>
      <Head icon={edit ? "pencil" : "user-plus"} tone="info" title={edit ? "Edit provider" : "Add provider"} desc="Fields marked * are required." onClose={onClose} />
      <form className="panel-body stack" onSubmit={(e) => { e.preventDefault(); submit(); }} id="pf-form">
        <div className="pm-row2">
          {field("name", "Provider name", "user", "text", "Dr. First Last")}
          <div className={`field${err.specialty ? " fl-invalid" : ""}`}>
            <label className="field-label" htmlFor="pf-sp">Specialty <span className="field-req" aria-hidden="true">*</span></label>
            <div className="select">
              <select id="pf-sp" value={f.specialty} aria-invalid={!!err.specialty} onChange={(e) => set("specialty", e.target.value)}>
                <option value="">Select a specialty</option>
                {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <Icon name="chevron-down" />
            </div>
            {err.specialty && <span className="fl-err"><Icon name="circle-alert" />{err.specialty}</span>}
          </div>
        </div>
        <div className="pm-row2">
          {field("clinic", "Clinic name", "building-2", "text", "Clinic or practice name")}
          {field("phone", "Phone number", "phone", "tel", "(555) 000-0000")}
        </div>
        {field("address", "Address / Location", "map-pin", "text", "Street, city, state, ZIP")}
        {field("email", "Email address", "mail", "email", "name@clinic.com")}
        <div className={`field${err.services ? " fl-invalid" : ""}`}>
          <label className="field-label" htmlFor="pf-svc">Services offered <span className="field-req" aria-hidden="true">*</span></label>
          <div className="input" style={{ height: "auto", minHeight: 40, flexWrap: "wrap", gap: 6, padding: "6px 8px" }}>
            {f.services.map((s) => (
              <span key={s} className="badge">
                {s}
                <button type="button" aria-label={`Remove ${s}`} onClick={() => set("services", f.services.filter((x) => x !== s))} style={{ all: "unset", cursor: "pointer", display: "inline-flex", marginLeft: 2 }}>
                  <Icon name="x" style={{ width: 12, height: 12 }} />
                </button>
              </span>
            ))}
            <input
              id="pf-svc" type="text" style={{ minWidth: 140, flex: 1 }}
              placeholder={f.services.length ? "Add another service" : "e.g. Epidural injections"}
              value={svc}
              onChange={(e) => setSvc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addService(); }
                else if (e.key === "Backspace" && !svc && f.services.length) set("services", f.services.slice(0, -1));
              }}
              onBlur={addService}
            />
          </div>
          {err.services ? <span className="fl-err"><Icon name="circle-alert" />{err.services}</span> : <span className="field-hint">Press Enter to add each service.</span>}
        </div>
        {!edit && (
          <div className="pm-note"><Icon name="info" /><div><b>Listed as B-tier.</b> New providers appear to attorneys as B-tier by default.</div></div>
        )}
      </form>
      <div className="panel-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="pf-form" className="btn btn-primary">{edit ? "Save changes" : "Add provider"}</button>
      </div>
    </Modal>
  );
}

/** Disable / Enable (DM-11) and Remove (DM-12) confirmations. */
export function ConfirmDialog({ kind, p, onClose, onConfirm }: { kind: "disable" | "enable" | "remove"; p: Provider; onClose: () => void; onConfirm: () => void }) {
  const joined = p.status !== "Invited";
  const note = joined && kind !== "enable" ? (
    <div className="pm-note"><Icon name="info" /><div><b>The account stays.</b> {p.name} has joined Case Watch, so the account still works and every patient already assigned stays in treatment.</div></div>
  ) : null;
  if (kind === "remove") {
    return (
      <Modal onClose={onClose} type="danger">
        <Head icon="trash" tone="danger" title={`Remove ${p.name}?`} desc="This removes the provider from your directory" onClose={onClose} />
        <div className="panel-body stack">
          {note}
          <ul className="pm-ck">
            <li><Icon name="x" />The provider is removed from your directory listing.</li>
            {!joined && <li><Icon name="x" />The pending invitation is cancelled.</li>}
            <li><Icon name="x" />To list this provider again, add them as a new provider.</li>
          </ul>
        </div>
        <div className="panel-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>Remove provider</button>
        </div>
      </Modal>
    );
  }
  const off = kind === "disable";
  return (
    <Modal onClose={onClose}>
      <Head icon={off ? "lock" : "check"} tone={off ? "warning" : "success"} title={`${off ? "Disable" : "Enable"} ${p.name}?`} desc="Only your directory listing changes" onClose={onClose} />
      <div className="panel-body stack">
        {note}
        <ul className="pm-ck">
          {off ? (
            <>
              <li><Icon name="check" />The provider no longer appears in your directory listing.</li>
              <li><Icon name="check" />Attorneys can’t choose this provider through your directory.</li>
              <li><Icon name="check" />You can turn the listing back on at any time.</li>
            </>
          ) : (
            <>
              <li><Icon name="check" />The provider appears in your directory listing again.</li>
              <li><Icon name="check" />Attorneys can choose this provider through your directory.</li>
              <li><Icon name="check" />You can turn the listing off at any time.</li>
            </>
          )}
        </ul>
      </div>
      <div className="panel-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="button" className={`btn ${off ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}>{off ? "Disable provider" : "Enable provider"}</button>
      </div>
    </Modal>
  );
}

export function TotalsNote({ children = "Totals only. No patient names, case details or medical records are shown." }: { children?: React.ReactNode }) {
  return <div className="pm-foot"><Icon name="info" />{children}</div>;
}
