/* Provider settings, ported from HP-15-Profile, HP-16-Change-password and HP-16b-Settings-two-step (pages, ?tab=),
   and the change-email flow: HP-17-Change-email-code → HP-18-Change-email → HP-19-Email-verification-sent (dialogs over
   the profile) → HP-20-Verify-email-change (the verification email, ?verify-email=<address>). */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { DoneButton, PasswordInput, PasswordRules, passwordChecks } from "../../components/auth";
import { DesignStyles, Icon, Modal, useToast } from "../ui";
import { ProviderShell } from "../Shell";
import { useProviderAuth, type ProviderProfile } from "../auth";
import { EmailFrame, ServicesField, getServices, maskEmail, maskPhone, setServices } from "./auth/ProviderAuth";

type Tab = "profile" | "password" | "two-step";
const NAV: { tab: Tab; icon: string; label: string }[] = [
  { tab: "profile", icon: "user", label: "Profile" },
  { tab: "password", icon: "lock", label: "Change password" },
  { tab: "two-step", icon: "shield-check", label: "Two-step verification" },
];
const BOARD = { profile: "HP-15-Profile", password: "HP-16-Change-password", "two-step": "HP-16b-Settings-two-step" } as const;

const initialsOf = (name: string) =>
  name.replace(/^Dr\.?\s+/i, "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** A DoneButton that comes back to its idle state after it finishes, for forms that stay on screen. */
function SaveButton(props: React.ComponentProps<typeof DoneButton>) {
  const [n, setN] = useState(0);
  return <DoneButton key={n} {...props} onDone={() => { props.onDone(); setN((x) => x + 1); }} />;
}

/* ---------- HP-15 profile ---------- */

type ProfileKey = "name" | "phone" | "specialty" | "clinic" | "address";
const FIELDS: { key: ProfileKey; label: string; icon: string; type: string }[] = [
  { key: "name", label: "Name", icon: "user", type: "text" },
  { key: "phone", label: "Phone number", icon: "phone", type: "tel" },
  { key: "specialty", label: "Specialty", icon: "stethoscope", type: "text" },
  { key: "clinic", label: "Clinic name", icon: "briefcase", type: "text" },
  { key: "address", label: "Clinic address", icon: "map-pin", type: "text" },
];

function Profile({ onChangeEmail, toast }: { onChangeEmail: () => void; toast: (m: string) => void }) {
  const { profile, saveProfile } = useProviderAuth();
  const pick = (p: ProviderProfile) => ({ name: p.name, phone: p.phone, specialty: p.specialty, clinic: p.clinic, address: p.address });
  const [v, setV] = useState(() => pick(profile));
  const [services, setSvc] = useState(getServices);
  const [errors, setErrors] = useState<Partial<Record<ProfileKey, boolean>>>({});

  const field = (f: (typeof FIELDS)[number]) => (
    <div className={`field${errors[f.key] ? " fl-invalid" : ""}`} key={f.key}>
      <label className="field-label" htmlFor={`st-${f.key}`}>{f.label}</label>
      <div className="input">
        <Icon name={f.icon} />
        <input id={`st-${f.key}`} type={f.type} value={v[f.key]} aria-invalid={errors[f.key] ? true : undefined}
          onChange={(e) => { setV({ ...v, [f.key]: e.target.value }); if (errors[f.key]) setErrors({ ...errors, [f.key]: false }); }} />
      </div>
      {errors[f.key] && <p className="field-error"><Icon name="circle-alert" />Enter your {f.label.toLowerCase()}.</p>}
    </div>
  );

  return (
    <>
      <div className="st-head">
        <h1>Profile</h1>
        <p>Manage your practice details. Attorneys see these when they work with you.</p>
      </div>
      <div className="st-avrow"><span className="st-av" aria-hidden="true">{initialsOf(v.name || profile.name)}</span></div>
      <div className="st-form">
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 16, alignItems: "start" }}>
          {field(FIELDS[0])}
          {field(FIELDS[1])}
        </div>
        {FIELDS.slice(2).map(field)}
        <ServicesField id="st-services" value={services} onChange={setSvc} />
        <div className="field">
          <label className="field-label" htmlFor="st-email">Email address</label>
          <div className="input st-locked">
            <Icon name="mail" />
            <input id="st-email" type="email" value={profile.email} readOnly aria-readonly="true" />
            <Icon name="lock" className="icon st-lock" />
          </div>
          <a className="link" href="#" style={{ alignSelf: "flex-start" }} onClick={(e) => { e.preventDefault(); onChangeEmail(); }}>Change email</a>
        </div>
        <div className="st-acts">
          <button type="button" className="btn btn-ghost st-cancel" onClick={() => { setV(pick(profile)); setSvc(getServices()); setErrors({}); }}>Cancel</button>
          <SaveButton
            className="btn btn-primary"
            done="Saved"
            label="Save"
            canSubmit={() => {
              const e: Partial<Record<ProfileKey, boolean>> = {};
              FIELDS.forEach((f) => { if (!v[f.key].trim()) e[f.key] = true; });
              setErrors(e);
              return !Object.keys(e).length;
            }}
            onDone={() => {
              saveProfile({ name: v.name.trim(), phone: v.phone.trim(), specialty: v.specialty.trim(), clinic: v.clinic.trim(), address: v.address.trim() });
              setServices(services);
              toast("Profile saved");
            }}
          />
        </div>
      </div>
    </>
  );
}

/* ---------- HP-16 change password ---------- */

function ChangePassword({ toast }: { toast: (m: string) => void }) {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const ok = cur.trim() !== "" && passwordChecks(pw).every(Boolean);
  return (
    <>
      <div className="st-head">
        <h1>Change password</h1>
        <p>Your sign-in details</p>
      </div>
      <div className="st-form" data-track="" style={{ marginTop: 28 }}>
        <div className="field">
          <label className="field-label" htmlFor="st-cur">Current password</label>
          <PasswordInput id="st-cur" placeholder="Enter current password" value={cur} onChange={setCur} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="st-new">New password</label>
          <PasswordInput id="st-new" placeholder="Create a new password" value={pw} onChange={setPw} />
        </div>
        <PasswordRules value={pw} />
        <div className="st-acts">
          <button type="button" className="btn btn-ghost st-cancel" onClick={() => { setCur(""); setPw(""); }}>Discard</button>
          {ok ? (
            <SaveButton className="btn btn-primary" done="Password updated" label="Update password" onDone={() => { setCur(""); setPw(""); toast("Password updated"); }} />
          ) : (
            <button type="button" className="btn btn-primary" disabled>Update password</button>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- HP-16b two-step verification ---------- */

function TwoStep({ toast }: { toast: (m: string) => void }) {
  const { profile, codeMethod, setCodeMethod } = useProviderAuth();
  const [m, setM] = useState(codeMethod);
  return (
    <>
      <div className="st-head">
        <h1>Two-step verification</h1>
        <p>We'll use your preferred method for all future sign-in codes</p>
      </div>
      <div className="st-form" style={{ marginTop: 28 }}>
        <div className="field">
          <span className="field-label" id="otp-l">Preferred method for future sign-ins</span>
          <div className="choice-list" role="radiogroup" aria-labelledby="otp-l">
            <label className="radio">
              <input type="radio" name="otp" checked={m === "email"} onChange={() => setM("email")} />
              <span className="radio-box"></span>
              <Icon name="mail" />
              <span className="check-text"><span>Email</span><span className="check-desc">{maskEmail(profile.email)}</span></span>
            </label>
            <label className="radio">
              <input type="radio" name="otp" checked={m === "text"} onChange={() => setM("text")} />
              <span className="radio-box"></span>
              <Icon name="phone" />
              <span className="check-text"><span>Text message</span><span className="check-desc">{maskPhone(profile.phone)}</span></span>
            </label>
          </div>
        </div>
        <div className="st-acts">
          <SaveButton className="btn btn-primary" done="Preference saved" label="Save changes" onDone={() => { setCodeMethod(m); toast("Preference saved"); }} />
        </div>
      </div>
    </>
  );
}

/* ---------- HP-17 / HP-18 / HP-19 change email dialogs ---------- */

/** Six single boxes in one row (HP-17 .au-code). */
function CodeBoxes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");
  const set = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, "").slice(-1);
    const next = digits.slice();
    next[i] = d;
    onChange(next.join(""));
    if (d && i < 5) refs.current[i + 1]?.focus();
  };
  return (
    <div className="au-code">
      {digits.map((d, i) => (
        <div className="input" key={i}>
          <input
            ref={(el) => { refs.current[i] = el; }}
            aria-label={`Digit ${i + 1}`}
            inputMode="numeric"
            maxLength={1}
            value={d}
            autoFocus={i === 0}
            onChange={(e) => set(i, e.target.value)}
            onPaste={(e) => { const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6); if (t) { e.preventDefault(); onChange(t); refs.current[Math.min(5, t.length)]?.focus(); } }}
            onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus(); }}
          />
        </div>
      ))}
    </div>
  );
}

function ChangeEmail({ onClose, toast }: { onClose: () => void; toast: (m: string) => void }) {
  const { profile } = useProviderAuth();
  const [step, setStep] = useState<"code" | "email" | "sent">("code");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState(false);
  const emailOk = /\S+@\S+\.\S+/.test(email.trim()) && email.trim().toLowerCase() !== profile.email.toLowerCase();

  const header = (icon: string, title: string, desc: string) => (
    <div className="panel-header">
      <span className="panel-icon" data-tone="info"><Icon name={icon} /></span>
      <div className="panel-heading">
        <h2 className="panel-title" id="ce-t">{title}</h2>
        <p className="panel-desc">{desc}</p>
      </div>
      <button type="button" className="icon-btn btn-ghost panel-close" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
    </div>
  );
  const emailField = (
    <div className={`field${err ? " fl-invalid" : ""}`}>
      <label className="field-label" htmlFor="ce-email">New email address <span className="field-req" aria-hidden="true">*</span></label>
      <div className="input">
        <Icon name="mail" />
        <input id="ce-email" type="email" placeholder="name@clinic.com" value={email} autoFocus={step === "email"}
          onChange={(e) => { setEmail(e.target.value); setErr(false); if (step === "sent") setStep("email"); }} />
      </div>
      {err && <p className="field-error"><Icon name="circle-alert" />Enter a new, valid email address.</p>}
    </div>
  );

  return (
    <Modal onClose={onClose}>
      <div className="dialog" data-type="info" data-size="md" role="dialog" aria-modal="true" aria-labelledby="ce-t">
        {step === "code" && (
          <>
            {header("shield-check", "Confirm it’s you", `For your security, enter the 6-digit code we sent to ${profile.email} before you change your email.`)}
            <div className="panel-body stack">
              <div className="field">
                <span className="field-label">Verification code <span className="field-req" aria-hidden="true">*</span></span>
                <CodeBoxes value={code} onChange={setCode} />
                <div className="field-hint">
                  Didn’t get it? <a className="link" href="#" onClick={(e) => { e.preventDefault(); setCode(""); toast(`Code sent to ${profile.email}`); }}>Resend code</a>
                </div>
              </div>
            </div>
            <div className="panel-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={code.length < 6} onClick={() => setStep("email")}>Verify code</button>
            </div>
          </>
        )}
        {step !== "code" && (
          <>
            {header("mail", "Change your email", "We will send a verification link to the new address. Your current email stays active until you verify.")}
            <div className="panel-body stack">
              {step === "sent" && (
                <div className="alert" data-tone="success" role="status">
                  <span className="hp-check-ring"><Icon name="circle-check" /></span>
                  <div className="alert-content">
                    <div className="alert-title">Verification email sent</div>
                    <div>
                      Open the <Link className="link" to="/provider/settings?verify-email=1">link</Link> sent to {email.trim()} to confirm.
                    </div>
                  </div>
                </div>
              )}
              {emailField}
            </div>
            <div className="panel-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              {step === "email" ? (
                <button type="button" className="btn btn-primary" onClick={() => { if (!emailOk) { setErr(true); return; } pendingEmail = email.trim(); setStep("sent"); }}>Send verification</button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => toast(`Verification link sent to ${email.trim()}`)}>
                  <Icon name="refresh-cw" />Resend link
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ---------- HP-20 verification email ---------- */

/** The new address waiting for verification (kept out of the URL). */
let pendingEmail = "";

function VerifyEmailChange({ email }: { email: string }) {
  const navigate = useNavigate();
  const { saveProfile } = useProviderAuth();
  return (
    <>
      <DesignStyles board="HP-20-Verify-email-change" />
      <EmailFrame subject="Verify your new Case Watch email" to={email}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: "36px", fontWeight: 600, letterSpacing: "-.01em" }}>Verify your new email</h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: "24px", color: "#3C3C45" }}>
          You asked to change your Case Watch email to <b>{email}</b>. Confirm the new address to finish. Until you do, your current email stays active.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          style={{ height: 48, padding: "0 28px" }}
          onClick={() => { saveProfile({ email }); pendingEmail = ""; navigate("/provider/settings?updated=email", { replace: true }); }}
        >
          Verify email address
        </button>
        <div style={{ borderTop: "1px solid #ECECF0", paddingTop: 16, width: "100%", fontSize: 12, lineHeight: "18px", color: "#8A8A94" }}>
          If you did not ask for this change, ignore this email and your account stays as it is.
        </div>
      </EmailFrame>
    </>
  );
}

/* ---------- page ---------- */

export function Settings() {
  const [params, setParams] = useSearchParams();
  const [toast, showToast] = useToast();
  const [emailOpen, setEmailOpen] = useState(false);
  const raw = params.get("tab");
  const tab: Tab = raw === "password" || raw === "two-step" ? raw : "profile";
  const verify = params.get("verify-email") ? pendingEmail : "";

  /* Coming back from the HP-20 email: confirm the change once. */
  useEffect(() => {
    if (params.get("updated") !== "email") return;
    const next = new URLSearchParams(params);
    next.delete("updated");
    setParams(next, { replace: true });
    showToast("Email address updated");
  }, [params, setParams, showToast]);

  if (verify) return <VerifyEmailChange email={verify} />;

  return (
    <>
      <DesignStyles board={BOARD[tab]} extra={emailOpen ? ["HP-17-Change-email-code", "HP-19-Email-verification-sent"] : []} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="st">
            <nav className="st-nav" aria-label="Settings">
              <span className="st-nav-k">Your account</span>
              {NAV.map((n) => (
                <Link key={n.tab} to={n.tab === "profile" ? "/provider/settings" : `/provider/settings?tab=${n.tab}`} replace className="st-nav-i" aria-current={tab === n.tab ? "page" : undefined}>
                  <Icon name={n.icon} /><span>{n.label}</span>
                </Link>
              ))}
            </nav>
            <div className="st-body">
              <div className="st-in" key={tab}>
                {tab === "profile" && <Profile onChangeEmail={() => setEmailOpen(true)} toast={showToast} />}
                {tab === "password" && <ChangePassword toast={showToast} />}
                {tab === "two-step" && <TwoStep toast={showToast} />}
              </div>
            </div>
          </div>
        </main>
      </ProviderShell>
      {emailOpen && <ChangeEmail onClose={() => setEmailOpen(false)} toast={showToast} />}
    </>
  );
}
