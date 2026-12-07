/* Provider onboarding and sign-in, ported from the design boards:
   HP-01 invitation email, HP-02/HP-03 create password, HP-04 practice details, FL-L14-Welcome-g1p6 (HP-05),
   HP-08/HP-09 sign in, HP-10/10b/10c/10d verification code, HP-11..HP-14 password reset. */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CodeInput, DoneButton, PasswordInput, PasswordRules, Toast, passwordChecks } from "../../../components/auth";
import { DesignStyles, Icon } from "../../ui";
import { useProviderAuth } from "../../auth";
import { ME } from "../../data";

/* ---------- shared pieces ---------- */

/** "priya.raman@lonestarpain.com" → "p•••@lonestarpain.com" */
export const maskEmail = (e: string) => { const [u, d] = e.split("@"); return d ? `${u.slice(0, 1)}•••@${d}` : e; };
/** "(713) 555-0190" → "(•••) •••-0190" */
export const maskPhone = (p: string) => `(•••) •••-${p.replace(/\D/g, "").slice(-4)}`;
const lastName = (n: string) => n.replace(/^Dr\.?\s+/i, "").split(" ").slice(-1)[0];
const greet = (n: string) => (/^Dr\.?\s/i.test(n) ? `Dr. ${lastName(n)}` : n.split(" ")[0]);

/* Left panel cards (provider version of the auth side panel, from the HP boards). */
const CARDS = [
  <div className="fl-c" key="a">
    <span className="fl-c-k">Today</span>
    <div className="fl-c-v"><b>6</b><em>appointments</em></div>
    <p>Evaluations, follow-ups and recurring sessions for your assigned patients, all in one schedule.</p>
    <div className="fl-c-viz fl-c-bars">
      <i className="fl-c-grid"></i>
      {["30%", "52%", "40%", "64%", "48%"].map((h, i) => <span key={i} style={{ height: h }}></span>)}
      <span style={{ height: "100%" }} className="on"></span>
    </div>
  </div>,
  <div className="fl-c fl-c-msg" key="b">
    <p className="fl-c-q">New case assigned. Appointment ready to schedule.</p>
    <div className="fl-c-who">
      <span style={{ background: "#E4DFF3", color: "#4A3FB5" }}>JC</span>
      <div><b>Cole &amp; Partners Law</b><small>Referring attorney · Case assigned today</small></div>
    </div>
  </div>,
  <div className="fl-c" key="c">
    <span className="fl-c-k">Recurring sessions</span>
    <div className="fl-c-v"><b>50%</b><em>of 24 sessions done</em></div>
    <p>Set the frequency, days and number of sessions once. Update each one as Scheduled, Completed or No-show.</p>
    <div className="fl-c-viz fl-c-tiles">
      <div><span style={{ background: "#fff" }}></span><small>Scheduled</small></div>
      <div><span style={{ background: "#CFEBDD" }}></span><small>Completed</small></div>
      <div><span style={{ background: "#F8C2BC" }}></span><small>No-show</small></div>
    </div>
  </div>,
  <div className="fl-c" key="d">
    <span className="fl-c-k">Records and bills</span>
    <div className="fl-c-v"><b>18</b><i>+4</i><em>this week</em></div>
    <p>Upload records and bills straight to the case instead of sending them by email.</p>
    <div className="fl-c-viz fl-c-line">
      <i className="fl-c-grid"></i>
      <svg viewBox="0 0 300 120" preserveAspectRatio="none">
        <polyline points="0,96 60,80 120,84 180,52 240,40 300,22" fill="none" stroke="#6E5A9E" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"></polyline>
        <circle cx="300" cy="22" r="5" fill="#6E5A9E"></circle>
      </svg>
    </div>
  </div>,
];

/** The side card stack scrolls up one card every 4s; the second card is the highlighted one. */
function CardTrack() {
  const ref = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState(() => [0, 1, 2, 3, 4, 5, 6, 7]);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let done: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      const track = ref.current;
      if (!track || track.matches(":hover")) return;
      const first = track.firstElementChild as HTMLElement | null;
      if (!first) return;
      const gap = parseFloat(getComputedStyle(track).rowGap) || 20;
      track.style.transition = "transform 1.6s cubic-bezier(.65,0,.35,1)";
      track.style.transform = `translateY(${-(first.getBoundingClientRect().height + gap)}px)`;
      setMoving(true);
      done = setTimeout(() => {
        track.style.transition = "none";
        track.style.transform = "translateY(0)";
        setMoving(false);
        setOrder((o) => [...o.slice(1), o[0]]);
      }, 1650);
    }, 4000);
    return () => { clearInterval(id); if (done) clearTimeout(done); };
  }, []);
  const onIndex = moving ? 2 : 1;
  return (
    <div className="fl-track" ref={ref}>
      {order.map((n, i) => {
        const card = CARDS[n % 4];
        return <div key={n} className={`${card.props.className}${i === onIndex ? " is-on" : ""}`}>{card.props.children}</div>;
      })}
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);
  return (
    <div className="fl-auth">
      <div className="fl-frame">
        <div className="fl-side">
          <video ref={videoRef} className="fl-vid" src="/assets/auth-bg-2.mp4" poster="/assets/auth-bg-2.jpg" autoPlay muted loop playsInline preload="auto" aria-hidden="true"></video>
          <div className="fl-stack" aria-hidden="true"><CardTrack /></div>
        </div>
        <div className="fl-pane">
          <div className="fl-logo fl-brand">
            <span className="fl-mark"><Icon name="briefcase" /></span>
            <span>Case Watch</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The email-style board frame (HP-01, HP-20). */
export function EmailFrame({ subject, to, children }: { subject: string; to: string; children: React.ReactNode }) {
  return (
    <div className="fl-auth">
      <div className="fl-frame" style={{ gridTemplateColumns: "minmax(0,1fr)", background: "linear-gradient(135deg,#E9E2F6,#F5ECF1 55%,#E6ECF8)", alignItems: "center", justifyItems: "center", padding: 32 }}>
        <div style={{ width: 680, maxWidth: "100%", background: "#fff", borderRadius: 20, border: "1px solid #E4DFF3", boxShadow: "0 24px 60px -24px rgba(60,40,140,.28)", overflow: "hidden", fontFamily: "Inter,system-ui,sans-serif", color: "#17171A", animation: "flSlide .55s cubic-bezier(.2,.8,.2,1) .1s both" }}>
          <div style={{ padding: "20px 28px", borderBottom: "1px solid #ECECF0", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 18, lineHeight: "26px", fontWeight: 600 }}>{subject}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, lineHeight: "18px", color: "#55555E" }}>
              <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#8B5CF6", color: "#fff", display: "grid", placeItems: "center", fontWeight: 600, fontSize: 12 }}>CW</span>
              <span><b style={{ fontWeight: 500, color: "#17171A" }}>Case Watch</b> &lt;no-reply@casewatch.com&gt;<br />to {to} · Today, 9:14 AM</span>
            </div>
          </div>
          <div style={{ padding: "36px 56px 40px", display: "flex", flexDirection: "column", gap: 20, alignItems: "flex-start" }}>
            <span className="fl-mark" style={{ width: 44, height: 44, borderRadius: 14 }}><Icon name="briefcase" /></span>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

const STEP_TITLES = ["Account created", "Practice details", "Set up account"];

function Onboarding({ current, children }: { current: 1 | 2; children: React.ReactNode }) {
  const navigate = useNavigate();
  const { signOut } = useProviderAuth();
  return (
    <div className="app ob">
      <header className="ob-top">
        <div className="fl-logo fl-brand">
          <span className="fl-mark"><Icon name="briefcase" /></span>
          <span>Case Watch</span>
        </div>
        <ol className="stepper">
          {STEP_TITLES.map((t, i) => {
            const state = i < current ? "done" : i === current ? "current" : "upcoming";
            return (
              <li className="step" data-state={state} key={t}>
                <span className="step-marker">{state === "done" ? <Icon name="check" /> : i + 1}</span>
                <span className="step-text"><span className="step-title">{t}</span></span>
              </li>
            );
          })}
        </ol>
        <button type="button" className="btn btn-ghost ob-out" data-size="sm" data-icon="show" onClick={() => { signOut(); navigate("/provider/sign-in"); }}>
          <Icon name="log-out" />Log out
        </button>
      </header>
      <main className="ob-body">
        <div className="ob-col">{children}</div>
      </main>
    </div>
  );
}

function BackToSignIn() {
  return (
    <Link className="btn btn-ghost fl-wide fl-tert" to="/provider/sign-in" style={{ textDecoration: "none" }}>
      <Icon name="arrow-left" />Back to sign in
    </Link>
  );
}

const lineStyle: React.CSSProperties = { margin: 0, textAlign: "center", font: "var(--text-body-base)", color: "var(--fg-secondary)" };

/** "Didn't get a code?" line: a 1:00 countdown, then a Resend code link (HP-10, HP-10c, HP-12). */
function Resend({ onResend, startAt = 60 }: { onResend: () => void; startAt?: number }) {
  const [left, setLeft] = useState(startAt);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <p style={lineStyle}>
      Didn't get a code?{" "}
      {left > 0 ? (
        <span className="au-rs" role="timer" aria-label={`Resend available in ${text}`} style={{ textDecoration: "none", color: "var(--fg-muted)", fontVariantNumeric: "tabular-nums" }}>
          Resend code in {text}
        </span>
      ) : (
        <a className="link au-rs" href="#" onClick={(e) => { e.preventDefault(); setLeft(60); onResend(); }}>Resend code</a>
      )}
    </p>
  );
}

/* ---------- HP-01 invitation email ---------- */

export function InviteEmail() {
  const navigate = useNavigate();
  const { profile } = useProviderAuth();
  return (
    <>
      <DesignStyles board="HP-01-Invitation-email" />
      <EmailFrame subject="Jordan Cole invited you to join Case Watch" to={profile.email}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: "36px", fontWeight: 600, letterSpacing: "-.01em" }}>You’re invited, {greet(profile.name)}</h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: "24px", color: "#3C3C45" }}>
          <b style={{ fontWeight: 600, color: "#17171A" }}>Jordan Cole</b> at <b style={{ fontWeight: 600, color: "#17171A" }}>Cole &amp; Partners Law</b> invited you to Case Watch, a secure platform for coordinating patient treatment. Set up your account to receive patient assignments and manage appointments.
        </p>
        <button type="button" className="btn btn-primary" style={{ height: 48, padding: "0 28px" }} onClick={() => navigate("/provider/create-password")}>Setup Your Account</button>
        <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, lineHeight: "18px", color: "#6B6B76" }}>
          <Icon name="shield-check" />This invitation was sent only to you. If you weren’t expecting it, you can ignore this email.
        </div>
        <div style={{ borderTop: "1px solid #ECECF0", paddingTop: 16, width: "100%", fontSize: 12, lineHeight: "18px", color: "#8A8A94" }}>
          Button not working? Paste this link into your browser:<br />
          <Link to="/provider/create-password" style={{ color: "#5B4FC9", textDecoration: "none" }}>casewatch.com/invite/9q4m7x2k</Link>
        </div>
      </EmailFrame>
    </>
  );
}

/* ---------- HP-02 / HP-03 create password ---------- */

export function CreatePassword() {
  const navigate = useNavigate();
  const { profile, startSignIn } = useProviderAuth();
  const [pw, setPw] = useState("");
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const pwOk = passwordChecks(pw).every(Boolean);
  return (
    <>
      <DesignStyles board={tried && !pwOk ? "HP-03-Create-password-error" : "HP-02-Create-password"} />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="lock" /></span>
            <h1>Create your password</h1>
            <p>Welcome, {greet(profile.name)}. Set a password for <b>{profile.email}</b></p>
          </div>
          <form className="fl-form" onSubmit={(e) => e.preventDefault()} noValidate>
            <div className={`field${tried && !pwOk ? " fl-invalid" : ""}`}>
              <label className="field-label" htmlFor="hp-pw">Password <span className="field-req" aria-hidden="true">*</span></label>
              <PasswordInput id="hp-pw" placeholder="Create a password" value={pw} onChange={setPw} aria-invalid={tried && !pwOk ? true : undefined} />
              {tried && !pwOk && (
                <span className="fl-err hp-err"><Icon name="circle-alert" />Your password doesn’t meet all the requirements yet.</span>
              )}
            </div>
            <PasswordRules value={pw} />
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span className="check-box"><Icon name="check" className="icon i-check" /></span>
              <span>I agree to the <a href="#terms" className="link">Terms of Service</a> and <a href="#privacy" className="link">Privacy Policy</a></span>
            </label>
            {tried && pwOk && !agree && <span className="fl-err"><Icon name="circle-alert" />Accept the terms to continue.</span>}
            <DoneButton
              done="Password created"
              label="Create password"
              canSubmit={() => { setTried(true); return pwOk && agree; }}
              onDone={() => { startSignIn(profile.email); navigate("/provider/details"); }}
            />
          </form>
        </div>
      </Frame>
    </>
  );
}

/* ---------- HP-04 practice details ---------- */

const SPECIALTIES = ["Pain Management", "Orthopedic Surgery", "Chiropractic Care", "Physical Therapy", "Neurology", "Radiology", "Spine Surgery"];

/** Services input with removable chips (HP-04 field, chips as shown on HP-15). */
export function ServicesField({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const s = draft.trim();
    if (s && !value.some((v) => v.toLowerCase() === s.toLowerCase())) onChange([...value, s]);
    setDraft("");
  };
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>Services offered</label>
      <div className="input">
        <Icon name="list" />
        <input
          id={id}
          type="text"
          placeholder="Add a service, e.g. Epidural injections"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }}
          onBlur={add}
        />
      </div>
      {value.length > 0 && (
        <div className="chip-group" style={{ marginTop: 8 }}>
          {value.map((s) => (
            <button key={s} type="button" className="chip" data-size="md" aria-label={`Remove ${s}`} onClick={() => onChange(value.filter((x) => x !== s))}>
              {s}<Icon name="x" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Services are not part of the shared auth profile, so they live here for the demo session. */
let servicesStore: string[] = ["Epidural injections", "Nerve blocks"];
export const getServices = () => servicesStore;
export const setServices = (v: string[]) => { servicesStore = v; };

type DetailKey = "name" | "phone" | "specialty" | "clinic" | "address";
const DETAIL_FIELDS: { key: DetailKey; label: string; icon: string; type: string; placeholder: string }[] = [
  { key: "name", label: "Full name", icon: "user", type: "text", placeholder: "Full name" },
  { key: "phone", label: "Phone number", icon: "phone", type: "tel", placeholder: "(555) 000-0000" },
  { key: "specialty", label: "Specialty", icon: "stethoscope", type: "text", placeholder: "e.g. Orthopedic Surgery" },
  { key: "clinic", label: "Clinic name", icon: "briefcase", type: "text", placeholder: "Clinic or practice name" },
  { key: "address", label: "Clinic address", icon: "map-pin", type: "text", placeholder: "Street, city, state, ZIP" },
];

export function ProvideDetails() {
  const navigate = useNavigate();
  const { profile, saveProfile } = useProviderAuth();
  const [v, setV] = useState<Record<DetailKey, string>>({ name: profile.name || ME.name, phone: "", specialty: "", clinic: "", address: "" });
  const [services, setSvc] = useState<string[]>([]);
  const [errors, setErrors] = useState<Partial<Record<DetailKey, string>>>({});

  function finish() {
    const e: Partial<Record<DetailKey, string>> = {};
    DETAIL_FIELDS.forEach((f) => { if (!v[f.key].trim()) e[f.key] = `Enter your ${f.label.toLowerCase()}.`; });
    setErrors(e);
    if (Object.keys(e).length) return;
    saveProfile({ name: v.name.trim(), phone: v.phone.trim(), specialty: v.specialty.trim(), clinic: v.clinic.trim(), address: v.address.trim() });
    setServices(services);
    navigate("/provider/welcome");
  }

  return (
    <>
      <DesignStyles board="HP-04-Provide-details" />
      <Onboarding current={1}>
        <div className="ob-h">
          <h1>Tell us about your practice</h1>
          <p>You were invited at <b>{profile.email}</b>. This is your sign-in email. Add your details so attorneys can find and work with you.</p>
        </div>
        <div className="ob-form">
          {DETAIL_FIELDS.map((f) => (
            <div className={`field${errors[f.key] ? " fl-invalid" : ""}`} key={f.key}>
              <label className="field-label" htmlFor={`pd-${f.key}`}>{f.label} <span className="field-req" aria-hidden="true">*</span></label>
              <div className="input">
                <Icon name={f.icon} />
                <input
                  id={`pd-${f.key}`}
                  type={f.type}
                  placeholder={f.placeholder}
                  value={v[f.key]}
                  list={f.key === "specialty" ? "pd-specialties" : undefined}
                  aria-invalid={errors[f.key] ? true : undefined}
                  onChange={(e) => { setV({ ...v, [f.key]: e.target.value }); if (errors[f.key]) setErrors({ ...errors, [f.key]: undefined }); }}
                />
                {f.key === "specialty" && <Icon name="chevron-down" />}
              </div>
              {errors[f.key] && <p className="field-error"><Icon name="circle-alert" />{errors[f.key]}</p>}
            </div>
          ))}
          <datalist id="pd-specialties">{SPECIALTIES.map((s) => <option key={s} value={s} />)}</datalist>
          <ServicesField id="pd-services" value={services} onChange={setSvc} />
        </div>
        <div className="ob-acts">
          <button type="button" className="btn btn-primary" data-icon="show" onClick={finish}>
            Finish setup<Icon name="arrow-right" />
          </button>
        </div>
      </Onboarding>
    </>
  );
}

/* ---------- FL-L14-Welcome-g1p6 (HP-05) ---------- */

const WELCOME_STEPS = ["Securing your account", "Setting up your workspace", "Loading your patients"];

export function Welcome() {
  const navigate = useNavigate();
  const { profile, completeSignIn } = useProviderAuth();
  const [pct, setPct] = useState(12);
  useEffect(() => {
    const id = setInterval(() => setPct((p) => Math.min(100, p + 11)), 320);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (pct < 100) return;
    const t = setTimeout(() => { completeSignIn(); navigate("/provider/dashboard", { replace: true }); }, 400);
    return () => clearTimeout(t);
  }, [pct]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <DesignStyles board="FL-L14-Welcome-g1p6" />
      <Onboarding current={2}>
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
        <div className="ob-h">
          <h1>Welcome, {greet(profile.name)}</h1>
          <p>We're preparing your Case Watch account. This only takes a moment.</p>
        </div>
        <div className="ob-load" role="status" aria-live="polite">
          <div className="progress" data-size="sm" aria-label="Preparing your account">
            <div className="progress-bar" style={{ "--_value": `${pct}%` } as React.CSSProperties}></div>
          </div>
          <span>{WELCOME_STEPS[Math.min(2, Math.floor(pct / 40))]}</span>
        </div>
      </Onboarding>
    </>
  );
}

/* ---------- HP-08 / HP-09 sign in ---------- */

export function SignIn() {
  const navigate = useNavigate();
  const { profile, pendingEmail, startSignIn } = useProviderAuth();
  const [email, setEmail] = useState(pendingEmail || profile.email);
  const [pw, setPw] = useState("");
  const [error, setError] = useState(false);
  return (
    <>
      <DesignStyles board={error ? "HP-09-Sign-in-error" : "HP-08-Sign-in"} />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <h1>Sign in to Case Watch</h1>
            <p>Welcome back. Enter your email and password.</p>
          </div>
          <form className="fl-form" onSubmit={(e) => e.preventDefault()} noValidate>
            {error && (
              <div className="fl-alert" role="alert">
                <Icon name="circle-alert" />
                <div><b>Incorrect email or password</b><span>Check your details and try again, or reset your password.</span></div>
              </div>
            )}
            <div className="field">
              <label className="field-label" htmlFor="si-email">Email address</label>
              <div className="input">
                <Icon name="mail" />
                <input id="si-email" type="email" placeholder="name@clinic.com" value={email} onChange={(e) => { setEmail(e.target.value); setError(false); }} />
              </div>
            </div>
            <div className={`field${error ? " fl-invalid" : ""}`}>
              <div className="fl-row">
                <label className="field-label" htmlFor="si-pw">Password</label>
                <Link className="link" to="/provider/forgot-password">Forgot password?</Link>
              </div>
              <PasswordInput id="si-pw" placeholder="Enter password" value={pw} onChange={(x) => { setPw(x); setError(false); }} />
            </div>
            <DoneButton
              done="Signed in"
              label="Sign in"
              canSubmit={() => {
                const ok = /\S+@\S+\.\S+/.test(email) && pw.trim() !== "";
                setError(!ok);
                return ok;
              }}
              onDone={() => { startSignIn(email.trim()); navigate("/provider/verify"); }}
            />
          </form>
        </div>
      </Frame>
    </>
  );
}

/* ---------- HP-10 verification code (10b text, 10c wrong, 10d expired) ---------- */

const CODE_LIFETIME_MS = 10 * 60 * 1000;

export function VerifyCode() {
  const navigate = useNavigate();
  const { profile, pendingEmail, codeMethod, setCodeMethod, completeSignIn } = useProviderAuth();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<"wrong" | "expired" | null>(null);
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [resendKey, setResendKey] = useState(0);
  /* After a wrong or expired code the line shows the Resend code link right away (HP-10c, HP-10d). */
  const [linkMode, setLinkMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const text = codeMethod === "text";
  const target = text ? maskPhone(profile.phone) : maskEmail(pendingEmail || profile.email);
  const board = err === "wrong" ? "HP-10c-Code-wrong" : err === "expired" ? "HP-10d-Code-expired" : text ? "HP-10b-Code-text" : "HP-10-Verification-code";

  const send = (method: "email" | "text") => {
    setCodeMethod(method);
    setCode("");
    setErr(null);
    setLinkMode(false);
    setSentAt(Date.now());
    setResendKey((k) => k + 1);
    setToast(`Code sent to ${method === "text" ? maskPhone(profile.phone) : maskEmail(pendingEmail || profile.email)}`);
  };

  return (
    <>
      <DesignStyles board={board} />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="shield-check" /></span>
            <h1>Check your {text ? "phone" : "email"}</h1>
            <p>
              We {text ? "texted" : "sent"} a 6-digit code to <span style={{ fontWeight: "var(--font-weight-medium)", color: "var(--fg-default)" }}>{target}</span>. Enter it to finish signing in.
            </p>
          </div>
          <form className="fl-form" onSubmit={(e) => e.preventDefault()}>
            <div className={`field${err ? " fl-invalid" : ""}`}>
              <CodeInput value={code} onChange={(c) => { setCode(c); setErr(null); }} />
              {err === "wrong" && <span className="fl-err"><Icon name="circle-alert" />That code is incorrect. Try again.</span>}
              {err === "expired" && <span className="fl-err"><Icon name="circle-alert" />This code has expired. Select Resend code to get a new one.</span>}
            </div>
            <Resend key={`${resendKey}-${linkMode}`} startAt={linkMode ? 0 : 60} onResend={() => send(codeMethod)} />
            <DoneButton
              key={`v${resendKey}-${err ?? ""}`}
              done="Verified"
              label="Verify and sign in"
              canSubmit={() => {
                if (code.length < 6) return false;
                if (Date.now() - sentAt > CODE_LIFETIME_MS) { setErr("expired"); setLinkMode(true); return false; }
                if (code === "000000") { setErr("wrong"); setLinkMode(true); return false; }
                return true;
              }}
              onDone={() => { completeSignIn(); navigate("/provider/dashboard", { replace: true }); }}
            />
          </form>
          {!err && (
            <p style={lineStyle}>
              <a className="link" href="#" onClick={(e) => { e.preventDefault(); send(text ? "email" : "text"); }}>
                {text ? "Send an email instead" : "Send a text message instead"}
              </a>
            </p>
          )}
          <BackToSignIn />
        </div>
      </Frame>
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );
}

/* ---------- HP-11 .. HP-14 password reset ---------- */

/** The address the reset code went to, kept between the reset steps. */
let resetFor = "";

export function ForgotPassword() {
  const navigate = useNavigate();
  const { profile } = useProviderAuth();
  const [id, setId] = useState(resetFor || profile.email);
  const [err, setErr] = useState(false);
  return (
    <>
      <DesignStyles board="HP-11-Forgot-password" />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="lock" /></span>
            <h1>Reset your password</h1>
            <p>Enter the email or phone number on your account and we will send you a 6-digit code.</p>
          </div>
          <form
            className="fl-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!id.trim()) { setErr(true); return; }
              resetFor = id.trim();
              navigate("/provider/reset-code");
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
          <p className="fl-foot"><Link className="link" to="/provider/sign-in">Back to sign in</Link></p>
        </div>
      </Frame>
    </>
  );
}

export function ResetCode() {
  const navigate = useNavigate();
  const { profile } = useProviderAuth();
  const [code, setCode] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const who = resetFor || profile.email;
  return (
    <>
      <DesignStyles board="HP-12-Reset-link-sent" />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="shield-check" /></span>
            <h1>Check your email or phone</h1>
            <p>
              If an account exists for <span style={{ fontWeight: "var(--font-weight-medium)", color: "var(--fg-default)" }}>{who}</span>, we sent a 6-digit code. Enter it to reset your password.
            </p>
          </div>
          <form className="fl-form" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) navigate("/provider/new-password"); }}>
            <div className="field"><CodeInput value={code} onChange={setCode} /></div>
            <Resend onResend={() => { setCode(""); setToast(`Code sent to ${who}`); }} />
            <button type="submit" className="btn btn-primary fl-wide" disabled={code.length < 6}>Verify code</button>
          </form>
          <BackToSignIn />
        </div>
      </Frame>
      {toast && <Toast title={toast} onClose={() => setToast(null)} />}
    </>
  );
}

export function NewPassword() {
  const navigate = useNavigate();
  const { profile } = useProviderAuth();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(false);
  return (
    <>
      <DesignStyles board="HP-13-Set-new-password" />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge"><Icon name="lock" /></span>
            <h1>Set a new password</h1>
            <p>For <b>{resetFor || profile.email}</b></p>
          </div>
          <form className="fl-form" onSubmit={(e) => e.preventDefault()} noValidate>
            <div className={`field${err ? " fl-invalid" : ""}`}>
              <label className="field-label" htmlFor="np-pw">New password <span className="field-req" aria-hidden="true">*</span></label>
              <PasswordInput id="np-pw" placeholder="Create a new password" value={pw} onChange={(v) => { setPw(v); setErr(false); }} />
            </div>
            <PasswordRules value={pw} />
            <DoneButton
              done="Password updated"
              label="Update password"
              canSubmit={() => { const ok = passwordChecks(pw).every(Boolean); setErr(!ok); return ok; }}
              onDone={() => navigate("/provider/password-updated")}
            />
          </form>
        </div>
      </Frame>
    </>
  );
}

export function PasswordUpdated() {
  const navigate = useNavigate();
  const { completeSignIn } = useProviderAuth();
  return (
    <>
      <DesignStyles board="HP-14-Password-updated" />
      <Frame>
        <div className="fl-card">
          <div className="fl-head">
            <span className="fl-badge" data-tone="success"><Icon name="circle-check" /></span>
            <h1>Password updated</h1>
            <p>You’re signed in with your new password.</p>
          </div>
          <button type="button" className="btn btn-primary fl-wide" onClick={() => { resetFor = ""; completeSignIn(); navigate("/provider/dashboard", { replace: true }); }}>
            Go to dashboard
          </button>
        </div>
      </Frame>
    </>
  );
}
