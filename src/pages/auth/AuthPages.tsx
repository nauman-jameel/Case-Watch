import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import {
  AuthFrame,
  CodeInput,
  DoneButton,
  OnboardingShell,
  PasswordInput,
  PasswordRules,
  ResendLine,
  Toast,
  passwordChecks,
} from "../../components/auth";
import { homeFor, signInFor, useAuth, type FirmDetails as Firm, type Role } from "../../lib/auth-context";

function SignInCard({ note, role = "attorney" }: { note?: boolean; role?: Role }) {
  const navigate = useNavigate();
  const { signIn, user, role: lastRole } = useAuth();
  const owner = role === "owner";
  const [email, setEmail] = useState((lastRole === role && user?.email) || (owner ? "marcus.hale@texasspine.com" : "jordan@colelaw.com"));
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);

  function finish() {
    signIn(email, password, role);
    navigate("/two-factor");
  }

  return (
    <div className="fl-card">
      <div className="fl-head">
        <h1>Sign in to Case Watch</h1>
        <p>Welcome back. Enter your email and password.</p>
      </div>
      {note && (
        <div className="fl-note">
          <Icon name="clock" />
          <div>
            <b>You were signed out</b>
            <span>For your security, Case Watch signs you out after a period of inactivity. Sign in again to continue.</span>
          </div>
        </div>
      )}
      <form className="fl-form" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label className="field-label" htmlFor="si-email">Email address</label>
          <div className="input">
            <Icon name="mail" />
            <input id="si-email" type="email" placeholder={owner ? "name@company.com" : "name@lawfirm.com"} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div className={`field${error ? " fl-invalid" : ""}`}>
          <div className="fl-row">
            <label className="field-label" htmlFor="si-pw">Password</label>
            <Link className="link" to="/forgot-password">Forgot password?</Link>
          </div>
          <PasswordInput id="si-pw" placeholder="Enter password" value={password} onChange={(v) => { setPassword(v); setError(false); }} />
          {error && (
            <p className="field-error"><Icon name="circle-alert" />Enter your password.</p>
          )}
        </div>
        <DoneButton
          done="Signed in"
          label="Sign in"
          canSubmit={() => {
            const ok = email.trim() !== "" && password.trim() !== "";
            setError(!ok);
            return ok;
          }}
          onDone={finish}
        />
      </form>
      {!note && !owner && (
        <p className="fl-foot">
          Are you an attorney? <Link className="link" to="/create-account">Request access</Link>
          <br />
          Manage a provider directory? <Link className="link" to="/directory/sign-in">Directory owner sign in</Link>
        </p>
      )}
      {!note && owner && (
        <p className="fl-foot">
          Directory owner accounts are set up by Case Watch. <Link className="link" to="/sign-in">Attorney sign in</Link>
        </p>
      )}
    </div>
  );
}

export function SignIn({ role = "attorney" }: { role?: Role }) {
  return (
    <>
      <DesignStyles board="FL-L01-Sign-in" />
      <AuthFrame>
        <SignInCard key={role} role={role} />
      </AuthFrame>
    </>
  );
}

export function SignedOut() {
  const { role } = useAuth();
  return (
    <>
      <DesignStyles board="FL-L18-Signed-out" />
      <AuthFrame>
        <SignInCard key={role} note role={role} />
      </AuthFrame>
    </>
  );
}

export function CreateAccount() {
  const navigate = useNavigate();
  const { beginSignUp } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const pwOk = passwordChecks(password).every(Boolean);
  const emailOk = /\S+@\S+\.\S+/.test(email);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!emailOk || !pwOk || !agree) return;
    beginSignUp(email, password);
    navigate("/firm-details");
  }

  return (
    <>
      <DesignStyles board="FL-L02a-Create-account" />
      <AuthFrame>
        <div className="fl-card">
          <div className="fl-head">
            <h1>Create your account</h1>
            <p>Step 1 of 2. For attorneys only. Start with your work email and a password.</p>
          </div>
          <form className="fl-form" onSubmit={submit} noValidate>
            <div className={`field${tried && !emailOk ? " fl-invalid" : ""}`}>
              <label className="field-label" htmlFor="ca-email">Email address <span className="field-req" aria-hidden="true">*</span></label>
              <div className="input">
                <Icon name="mail" />
                <input id="ca-email" type="email" placeholder="name@lawfirm.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {tried && !emailOk && <p className="field-error"><Icon name="circle-alert" />Enter a valid work email.</p>}
            </div>
            <div className={`field${tried && !pwOk ? " fl-invalid" : ""}`}>
              <label className="field-label" htmlFor="ca-pw">Password <span className="field-req" aria-hidden="true">*</span></label>
              <PasswordInput id="ca-pw" placeholder="Create a password" value={password} onChange={setPassword} />
            </div>
            <PasswordRules value={password} />
            <label className="fl-check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                I agree to the <a className="link" href="#terms">Terms of Service</a> and <a className="link" href="#privacy">Privacy Policy</a>
              </span>
            </label>
            {tried && !agree && <p className="fl-err"><Icon name="circle-alert" />Accept the terms to continue.</p>}
            <button type="submit" className="btn btn-primary fl-wide">Create account</button>
          </form>
          <p className="fl-foot">
            Already have an account? <Link className="link" to="/sign-in">Sign in</Link>
          </p>
        </div>
      </AuthFrame>
    </>
  );
}

const FIRM_FIELDS: { key: keyof Firm; label: string; icon: string; type: string; placeholder: string }[] = [
  { key: "fullName", label: "Full name", icon: "user", type: "text", placeholder: "Full name" },
  { key: "firmName", label: "Law firm name", icon: "briefcase", type: "text", placeholder: "Firm name" },
  { key: "phone", label: "Phone number", icon: "phone", type: "tel", placeholder: "(555) 000-0000" },
  { key: "address", label: "Office address", icon: "map-pin", type: "text", placeholder: "Street, city, state, ZIP" },
];

function FirmForm({ value, onChange, invalid = {} }: { value: Firm; onChange: (f: Firm) => void; invalid?: Partial<Record<keyof Firm, string>> }) {
  return (
    <div className="ob-form">
      {FIRM_FIELDS.map((f) => (
        <div className={`field${invalid[f.key] ? " fl-invalid" : ""}`} key={f.key}>
          <label className="field-label" htmlFor={`firm-${f.key}`}>
            {f.label} <span className="field-req" aria-hidden="true">*</span>
          </label>
          <div className="input">
            <Icon name={f.icon} />
            <input
              id={`firm-${f.key}`}
              type={f.type}
              placeholder={f.placeholder}
              value={value[f.key]}
              aria-invalid={invalid[f.key] ? true : undefined}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
            />
          </div>
          {invalid[f.key] && <p className="field-error"><Icon name="circle-alert" />{invalid[f.key]}</p>}
        </div>
      ))}
    </div>
  );
}

function useOnboardingLogout() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  return () => {
    logout("manual");
    navigate("/sign-in");
  };
}

function requiredErrors(f: Firm) {
  const out: Partial<Record<keyof Firm, string>> = {};
  FIRM_FIELDS.forEach((x) => { if (!f[x.key].trim()) out[x.key] = `Enter your ${x.label.toLowerCase()}.`; });
  return out;
}

export function FirmDetails() {
  const navigate = useNavigate();
  const { submitFirmDetails, user } = useAuth();
  const onLogout = useOnboardingLogout();
  const [firm, setFirm] = useState<Firm>(user?.firm ?? { fullName: "", firmName: "", phone: "", address: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Firm, string>>>({});

  return (
    <>
      <DesignStyles board="FL-L02b-Firm-details" />
      <OnboardingShell steps={["done", "current", "upcoming", "upcoming"]} onLogout={onLogout}>
        <div className="ob-h">
          <h1>Tell us about your firm</h1>
          <p>Your account is created. Send these details so an admin can review and approve your access.</p>
        </div>
        <FirmForm value={firm} onChange={(f) => { setFirm(f); setErrors({}); }} invalid={errors} />
        <div className="ob-acts">
          <button
            type="button"
            className="btn btn-primary"
            data-icon="show"
            onClick={() => {
              const e = requiredErrors(firm);
              setErrors(e);
              if (Object.keys(e).length) return;
              submitFirmDetails(firm);
              navigate("/application-status");
            }}
          >
            Submit request<Icon name="arrow-right" />
          </button>
        </div>
      </OnboardingShell>
    </>
  );
}

function ReviewHero() {
  return (
    <div className="ob-hero" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="96" height="96">
        <rect className="ob-doc" x="18" y="12" width="48" height="62" rx="8" fill="#EDE9FE"></rect>
        <rect className="ob-ln ob-l1" x="27" y="25" width="30" height="5" rx="2.5" fill="#C4B5FD"></rect>
        <rect className="ob-ln ob-l2" x="27" y="36" width="24" height="5" rx="2.5" fill="#C4B5FD"></rect>
        <rect className="ob-ln ob-l3" x="27" y="47" width="28" height="5" rx="2.5" fill="#C4B5FD"></rect>
        <g className="ob-lens">
          <circle cx="54" cy="46" r="12" fill="rgba(255,255,255,.55)" stroke="#8B5CF6" strokeWidth="4"></circle>
          <path d="M63 55l9 9" stroke="#8B5CF6" strokeWidth="5" strokeLinecap="round"></path>
        </g>
        <g className="ob-badge">
          <circle cx="72" cy="22" r="11" fill="#8B5CF6" stroke="#fff" strokeWidth="3"></circle>
          <path d="M72 22l4 2.5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"></path>
          <path className="ob-hand" d="M72 22v-6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"></path>
        </g>
        <circle className="ob-spark ob-s1" cx="12" cy="30" r="2.5" fill="#C4B5FD"></circle>
        <circle className="ob-spark ob-s2" cx="84" cy="62" r="2" fill="#A78BFA"></circle>
        <circle className="ob-spark ob-s3" cx="22" cy="84" r="2" fill="#C4B5FD"></circle>
      </svg>
    </div>
  );
}

function RejectedHero() {
  return (
    <div className="ob-hero" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="96" height="96">
        <g className="ob-rdoc">
          <rect x="18" y="12" width="48" height="62" rx="8" fill="#EDE9FE"></rect>
          <rect x="27" y="25" width="30" height="5" rx="2.5" fill="#C4B5FD"></rect>
          <rect x="27" y="36" width="24" height="5" rx="2.5" fill="#C4B5FD"></rect>
          <rect className="ob-rline" x="27" y="47" width="28" height="5" rx="2.5"></rect>
        </g>
        <g className="ob-rbadge">
          <circle cx="66" cy="66" r="15" stroke="#fff" strokeWidth="3" style={{ fill: "var(--bg-danger)" }}></circle>
          <path className="ob-rx" d="M60 60l12 12M72 60l-12 12" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"></path>
        </g>
      </svg>
    </div>
  );
}

function ApprovedHero() {
  return (
    <div className="ob-hero" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="96" height="96">
        <rect x="18" y="12" width="48" height="62" rx="8" fill="#EDE9FE"></rect>
        <rect className="ob-ln" x="27" y="25" width="30" height="5" rx="2.5" fill="#C4B5FD"></rect>
        <rect className="ob-ln ob-l2" x="27" y="36" width="24" height="5" rx="2.5" fill="#C4B5FD"></rect>
        <rect className="ob-ln ob-l3" x="27" y="47" width="28" height="5" rx="2.5" fill="#C4B5FD"></rect>
        <g className="ob-rbadge">
          <circle cx="66" cy="66" r="15" stroke="#fff" strokeWidth="3" style={{ fill: "var(--bg-success)" }}></circle>
          <path className="ob-rx" d="M59 66l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"></path>
        </g>
        <circle className="ob-spark ob-s1" cx="12" cy="30" r="2.5" fill="#C4B5FD"></circle>
        <circle className="ob-spark ob-s2" cx="84" cy="34" r="2" fill="#A78BFA"></circle>
        <circle className="ob-spark ob-s3" cx="30" cy="86" r="2" fill="#C4B5FD"></circle>
      </svg>
    </div>
  );
}

/** Stand-in for the Super Admin's decision, which happens in another app. Kept small and out of the design's way. */
function DemoDecision({ onApprove, onReject }: { onApprove: () => void; onReject: () => void }) {
  return (
    <div style={{ position: "fixed", right: 16, bottom: 16, display: "flex", gap: 8, alignItems: "center", padding: "8px 8px 8px 12px", borderRadius: 12, background: "var(--bg-surface)", boxShadow: "var(--shadow-popup)", font: "var(--text-body-sm)", color: "var(--fg-secondary)", zIndex: 40 }}>
      Prototype: admin decision
      <button type="button" className="btn btn-secondary" data-size="sm" onClick={onReject}>Reject</button>
      <button type="button" className="btn btn-primary" data-size="sm" onClick={onApprove}>Approve</button>
    </div>
  );
}

export function ApplicationStatus() {
  const navigate = useNavigate();
  const { accountStatus, user, rejectionReason, simulateApprove, simulateReject } = useAuth();
  const onLogout = useOnboardingLogout();
  const status = accountStatus === "none" ? "pending" : accountStatus;
  const email = user?.email || "jordan@colelaw.com";
  const submitted = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  if (status === "rejected") {
    return (
      <>
        <DesignStyles board="FL-L04b-Request-not-approved" />
        <OnboardingShell steps={["done", "error", "upcoming", "upcoming"]} onLogout={onLogout}>
          <RejectedHero />
          <div className="ob-h">
            <h1>Your request was not approved</h1>
            <p>Read the admin's reason, update your details and send your request again.</p>
          </div>
          <div className="alert" data-tone="danger" role="alert">
            <Icon name="circle-alert" />
            <div className="alert-content">
              <div className="alert-title">Reason from the admin</div>
              <div>{rejectionReason}</div>
            </div>
          </div>
          <div className="ob-acts">
            <button type="button" className="btn btn-primary" data-icon="show" onClick={() => navigate("/resubmit-details")}>
              <Icon name="pencil" />Edit details and resubmit
            </button>
            <a className="btn btn-secondary" data-icon="show" href="mailto:admin@casewatch.com" style={{ textDecoration: "none" }}>
              <Icon name="mail" />Contact admin
            </a>
          </div>
        </OnboardingShell>
      </>
    );
  }

  if (status === "approved") {
    const first = user?.firm?.fullName?.split(" ")[0] || "Jordan";
    return (
      <>
        <DesignStyles board="FL-L04d-Account-approved" />
        <OnboardingShell steps={["done", "done", "done", "done"]} onLogout={onLogout}>
          <ApprovedHero />
          <div className="ob-h">
            <h1>Your account is approved</h1>
            <p>
              Welcome to Case Watch, {first}. <b>{user?.firm?.firmName || "Cole & Partners Law"}</b> is set up and ready to use.
            </p>
          </div>
          <div className="ob-acts">
            <button type="button" className="btn btn-primary" data-icon="show" onClick={() => navigate("/welcome")}>
              Go to dashboard<Icon name="arrow-right" />
            </button>
          </div>
        </OnboardingShell>
      </>
    );
  }

  return (
    <>
      <DesignStyles board="FL-L04a-Application-status" />
      <OnboardingShell steps={["done", "done", "current", "upcoming"]} onLogout={onLogout}>
        <ReviewHero />
        <div className="ob-h">
          <h1>Your request is under review</h1>
          <p>
            An admin is reviewing your firm details. Our team will contact you to set up a short onboarding call, and we will email <b>{email}</b> once your account is approved.
          </p>
        </div>
        <div className="alert" role="status">
          <Icon name="clock" />
          <div className="alert-content">
            <div className="alert-title">Submitted {submitted}</div>
            <div>Most requests are reviewed within 1 to 2 business days.</div>
          </div>
        </div>
        <div className="ob-acts">
          <a className="btn btn-secondary" data-icon="show" href="mailto:admin@casewatch.com" style={{ textDecoration: "none" }}>
            <Icon name="mail" />Contact admin
          </a>
        </div>
      </OnboardingShell>
      <DemoDecision
        onApprove={simulateApprove}
        onReject={() => simulateReject("We could not verify your office address. Please add the suite number and ZIP code, then resubmit.")}
      />
    </>
  );
}

export function ResubmitDetails() {
  const navigate = useNavigate();
  const { user, rejectionReason, resubmitFirmDetails } = useAuth();
  const onLogout = useOnboardingLogout();
  const [firm, setFirm] = useState<Firm>(user?.firm ?? { fullName: "Jordan Cole", firmName: "Cole & Partners Law", phone: "(512) 555-0142", address: "600 Congress Ave, Austin, TX" });
  const addressOk = /\d{5}/.test(firm.address) && /(suite|ste\.?|#|unit|floor)/i.test(firm.address);
  const [errors, setErrors] = useState<Partial<Record<keyof Firm, string>>>(addressOk ? {} : { address: "Add the suite number and ZIP code." });

  return (
    <>
      <DesignStyles board="FL-L04c-Edit-and-resubmit" />
      <OnboardingShell steps={["done", "current", "upcoming", "upcoming"]} onLogout={onLogout}>
        <div className="ob-h">
          <h1>Update your details</h1>
          <p>Fix what the admin asked for, then send your request again.</p>
        </div>
        <div className="alert" data-tone="danger" role="alert">
          <Icon name="circle-alert" />
          <div className="alert-content">
            <div className="alert-title">Reason from the admin</div>
            <div>{rejectionReason}</div>
          </div>
        </div>
        <FirmForm
          value={firm}
          invalid={errors}
          onChange={(f) => {
            setFirm(f);
            const next = { ...errors };
            delete next.fullName; delete next.firmName; delete next.phone;
            if (errors.address && /\d{5}/.test(f.address) && /(suite|ste\.?|#|unit|floor)/i.test(f.address)) delete next.address;
            setErrors(next);
          }}
        />
        <div className="ob-acts">
          <button
            type="button"
            className="btn btn-primary"
            data-icon="show"
            onClick={() => {
              const e = requiredErrors(firm);
              if (!e.address && !(/\d{5}/.test(firm.address) && /(suite|ste\.?|#|unit|floor)/i.test(firm.address))) e.address = "Add the suite number and ZIP code.";
              setErrors(e);
              if (Object.keys(e).length) return;
              resubmitFirmDetails(firm);
              navigate("/application-status");
            }}
          >
            Resubmit request<Icon name="arrow-right" />
          </button>
        </div>
      </OnboardingShell>
    </>
  );
}

const WELCOME_STEPS = ["Securing your account", "Setting up your workspace", "Loading your patients"];

export function Welcome() {
  const navigate = useNavigate();
  const { user, completeOnboarding } = useAuth();
  const onLogout = useOnboardingLogout();
  const [pct, setPct] = useState(12);

  useEffect(() => {
    const id = setInterval(() => setPct((p) => Math.min(100, p + 11)), 320);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (pct < 100) return;
    const t = setTimeout(() => {
      completeOnboarding();
      navigate("/dashboard");
    }, 400);
    return () => clearTimeout(t);
  }, [pct]);

  return (
    <>
      <DesignStyles board="FL-L14-Welcome" />
      <OnboardingShell steps={["done", "done", "done", "done"]} onLogout={onLogout}>
        <ApprovedHero />
        <div className="ob-h">
          <h1>Welcome, {user?.firm?.fullName?.split(" ")[0] || "Jordan"}</h1>
          <p>We're preparing your Case Watch account. This only takes a moment.</p>
        </div>
        <div className="ob-load" role="status" aria-live="polite">
          <div className="progress" data-size="sm" aria-label="Preparing your account">
            <div className="progress-bar" style={{ "--_value": `${pct}%` } as React.CSSProperties}></div>
          </div>
          <span>{WELCOME_STEPS[Math.min(2, Math.floor(pct / 40))]}</span>
        </div>
      </OnboardingShell>
    </>
  );
}

export function ForgotPassword() {
  const navigate = useNavigate();
  const { resetPasswordFor } = useAuth();
  const [id, setId] = useState("");
  const [err, setErr] = useState(false);
  return (
    <>
      <DesignStyles board="FL-L06-Forgot-password" />
      <AuthFrame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="lock" /></span>
            <h1>Reset your password</h1>
            <p>Enter the email or phone number on your account and we will send you a 6-digit code.</p>
          </div>
          <form
            className="fl-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!id.trim()) { setErr(true); return; }
              resetPasswordFor(id.trim());
              navigate("/reset-code");
            }}
          >
            <div className={`field${err ? " fl-invalid" : ""}`}>
              <label className="field-label" htmlFor="fp-id">Email or phone number</label>
              <div className="input">
                <Icon name="mail" />
                <input id="fp-id" type="text" placeholder="Email or phone number" value={id} onChange={(e) => { setId(e.target.value); setErr(false); }} />
              </div>
              {err && <p className="field-error"><Icon name="circle-alert" />Enter your email or phone number.</p>}
            </div>
            <button type="submit" className="btn btn-primary fl-wide">Send code</button>
          </form>
          <p className="fl-foot"><Link className="link" to="/sign-in">Back to sign in</Link></p>
        </div>
      </AuthFrame>
    </>
  );
}

function maskedEmail(role: Role) {
  return role === "owner" ? "m•••@texasspine.com" : "j•••@colelaw.com";
}

function BackToSignIn() {
  const { role } = useAuth();
  return (
    <Link className="btn btn-ghost fl-wide fl-tert" to={signInFor(role)} style={{ textDecoration: "none" }}>
      <Icon name="arrow-left" />Back to sign in
    </Link>
  );
}

export function ResetCode() {
  const navigate = useNavigate();
  const { pendingIdentifier } = useAuth();
  const [code, setCode] = useState("");
  return (
    <>
      <DesignStyles board="FL-L07-Reset-link-sent" />
      <AuthFrame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="shield-check" /></span>
            <h1>Check your email or phone</h1>
            <p>
              If an account exists for <span style={{ fontWeight: "var(--font-weight-medium)", color: "var(--fg-default)" }}>{pendingIdentifier || "jordan@colelaw.com"}</span>, we sent a 6-digit code. Enter it to reset your password.
            </p>
          </div>
          <form className="fl-form" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) navigate("/new-password"); }}>
            <div className="field"><CodeInput value={code} onChange={setCode} /></div>
            <ResendLine />
            <button type="submit" className="btn btn-primary fl-wide" disabled={code.length < 6}>Verify code</button>
          </form>
          <BackToSignIn />
        </div>
      </AuthFrame>
    </>
  );
}

export function NewPassword() {
  const navigate = useNavigate();
  const { setNewPassword, pendingIdentifier } = useAuth();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(false);
  return (
    <>
      <DesignStyles board="FL-L08-Set-new-password" />
      <AuthFrame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="lock" /></span>
            <h1>Set a new password</h1>
            <p>For <b>{pendingIdentifier || "jordan@colelaw.com"}</b></p>
          </div>
          <form className="fl-form" onSubmit={(e) => e.preventDefault()}>
            <div className={`field${err ? " fl-invalid" : ""}`}>
              <label className="field-label" htmlFor="np-pw">New password <span className="field-req" aria-hidden="true">*</span></label>
              <PasswordInput id="np-pw" placeholder="Create a new password" value={pw} onChange={(v) => { setPw(v); setErr(false); }} />
            </div>
            <PasswordRules value={pw} />
            <DoneButton
              done="Password updated"
              label="Update password"
              canSubmit={() => {
                const ok = passwordChecks(pw).every(Boolean);
                setErr(!ok);
                return ok;
              }}
              onDone={() => {
                setNewPassword(pw);
                navigate("/password-updated");
              }}
            />
          </form>
        </div>
      </AuthFrame>
    </>
  );
}

const BURST = [
  ["-120px", "-90px", "200deg", "0.05s", "#8B5CF6"], ["110px", "-100px", "-160deg", "0.1s", "#F472B6"],
  ["-150px", "10px", "240deg", "0.15s", "#FBBF24"], ["150px", "0px", "-220deg", "0.08s", "#34D399"],
  ["-90px", "-140px", "120deg", "0.12s", "#60A5FA"], ["80px", "-150px", "-140deg", "0.18s", "#A78BFA"],
  ["-60px", "90px", "300deg", "0.2s", "#F9A8D4"], ["60px", "100px", "-280deg", "0.14s", "#FCD34D"],
  ["170px", "-60px", "180deg", "0.22s", "#C4B5FD"], ["-170px", "-50px", "-200deg", "0.1s", "#6EE7B7"],
  ["20px", "-170px", "90deg", "0.16s", "#F472B6"], ["-20px", "140px", "-90deg", "0.24s", "#8B5CF6"],
];

export function OkBurst() {
  return (
    <div className="fl-ok">
      <div className="fl-ok-burst" aria-hidden="true">
        {BURST.map(([x, y, r, d, c], i) => (
          <i key={i} style={{ "--x": x, "--y": y, "--r": r, "--d": d, "--c": c } as React.CSSProperties}></i>
        ))}
      </div>
      <span className="fl-ok-ring"></span>
      <span className="fl-ok-ring fl-ok-ring2"></span>
      <span className="fl-ok-bg"></span>
      <svg className="fl-ok-check" viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r="44"></circle>
        <path d="M30 49 l12 12 l24 -26"></path>
      </svg>
    </div>
  );
}

export function PasswordUpdated() {
  const navigate = useNavigate();
  const { completeOnboarding, role } = useAuth();
  return (
    <>
      <DesignStyles board="FL-L09-Password-updated" />
      <AuthFrame>
        <div className="fl-card">
          <OkBurst />
          <div className="fl-head fl-center">
            <h1>Password updated</h1>
            <p>You’re signed in with your new password.</p>
          </div>
          <button type="button" className="btn btn-primary fl-wide" onClick={() => { completeOnboarding(); navigate(homeFor(role)); }}>
            {role === "owner" ? "Go to analytics" : "Go to dashboard"}
          </button>
        </div>
      </AuthFrame>
    </>
  );
}

export function TwoFactorChoose() {
  const navigate = useNavigate();
  const { twoFactorMethod, setTwoFactorMethod, role } = useAuth();
  return (
    <>
      <DesignStyles board="FL-L16-A1-Choose-method" />
      <AuthFrame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="shield-check" /></span>
            <h1>Verify it's you</h1>
            <p>Choose where we send your 6-digit sign-in code.</p>
          </div>
          <form className="fl-form" onSubmit={(e) => { e.preventDefault(); navigate(`/two-factor/verify?method=${twoFactorMethod}&sent=1`); }}>
            <div className="field">
              <div className="choice-list" role="radiogroup" aria-label="Where to send your code">
                <label className="radio">
                  <input type="radio" name="otp" checked={twoFactorMethod === "email"} onChange={() => setTwoFactorMethod("email")} />
                  <span className="radio-box"></span>
                  <Icon name="mail" />
                  <span className="check-text"><span>Email</span><span className="check-desc">Send a code to {maskedEmail(role)}</span></span>
                </label>
                <label className="radio">
                  <input type="radio" name="otp" checked={twoFactorMethod === "text"} onChange={() => setTwoFactorMethod("text")} />
                  <span className="radio-box"></span>
                  <Icon name="phone" />
                  <span className="check-text"><span>Text message</span><span className="check-desc">Send a code to (•••) •••-0142</span></span>
                </label>
              </div>
            </div>
            <button type="submit" className="btn btn-primary fl-wide">Send code</button>
          </form>
          <BackToSignIn />
        </div>
      </AuthFrame>
    </>
  );
}

export function TwoFactorVerify() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { setTwoFactorMethod, completeTwoFactor, role } = useAuth();
  const method = params.get("method") === "text" ? "text" : "email";
  const [code, setCode] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const target = method === "email" ? maskedEmail(role) : "(•••) •••-0142";

  useEffect(() => {
    setTwoFactorMethod(method);
    setCode("");
    if (params.get("sent")) setToast(`Code sent to ${target}`);
  }, [method]);

  return (
    <>
      <DesignStyles board={method === "text" ? "FL-L16-B2-Code-switched" : "FL-L16-B1-Code-default"} />
      <AuthFrame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="shield-check" /></span>
            <h1>Check your {method === "email" ? "email" : "phone"}</h1>
            <p>
              We {method === "email" ? "sent" : "texted"} a 6-digit code to <span style={{ fontWeight: "var(--font-weight-medium)", color: "var(--fg-default)" }}>{target}</span>. Enter it to finish signing in.
            </p>
          </div>
          <form
            className="fl-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length < 6) return;
              completeTwoFactor();
              navigate(homeFor(role));
            }}
          >
            <div className="field"><CodeInput value={code} onChange={setCode} /></div>
            <ResendLine key={method} />
            <button type="submit" className="btn btn-primary fl-wide" disabled={code.length < 6}>Verify and sign in</button>
          </form>
          <p style={{ margin: 0, textAlign: "center", font: "var(--text-body-base)", color: "var(--fg-secondary)" }}>
            <Link className="link" to={`/two-factor/verify?method=${method === "email" ? "text" : "email"}&sent=1`}>
              {method === "email" ? "Send a text message instead" : "Send an email instead"}
            </Link>
          </p>
          <BackToSignIn />
        </div>
      </AuthFrame>
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );
}
