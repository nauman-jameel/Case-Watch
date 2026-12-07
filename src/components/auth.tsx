import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../design/DesignStyles";

const CARDS = [
  <div className="fl-c" key="a">
    <span className="fl-c-k">Attendance</span>
    <div className="fl-c-v"><b>92%</b><em>this month</em></div>
    <p>Of 128 appointments scheduled across 42 active patients, 9 were missed.</p>
    <div className="fl-c-viz fl-c-bars">
      <i className="fl-c-grid"></i>
      {["22%", "44%", "34%", "56%", "44%"].map((h, i) => <span key={i} style={{ height: h }}></span>)}
      <span style={{ height: "100%" }} className="on"></span>
    </div>
  </div>,
  <div className="fl-c" key="b">
    <span className="fl-c-k">Patient compliance</span>
    <div className="fl-c-v"><b>36 of 42</b><i>86%</i><em>on track</em></div>
    <p>Patients attending on schedule. 4 need attention and 2 have a treatment gap.</p>
    <div className="fl-c-viz fl-c-tiles">
      <div><span style={{ background: "#fff" }}></span><small>On track</small></div>
      <div><span style={{ background: "#FCE7A1" }}></span><small>Attention</small></div>
      <div><span style={{ background: "#F8C2BC" }}></span><small>Gap</small></div>
    </div>
  </div>,
  <div className="fl-c fl-c-msg" key="c">
    <p className="fl-c-q">Every missed appointment, flagged the same day.</p>
    <div className="fl-c-who"><span>MJ</span><div><b>Marcus Johnson</b><small>Red · Referral approved, no visit booked</small></div></div>
  </div>,
  <div className="fl-c" key="d">
    <span className="fl-c-k">Treatment gaps</span>
    <div className="fl-c-v"><b>5</b><i>−1</i><em>vs last week</em></div>
    <p>Patients more than 21 days without a visit. Each one has an open alert.</p>
    <div className="fl-c-viz fl-c-line">
      <i className="fl-c-grid"></i>
      <svg viewBox="0 0 300 120" preserveAspectRatio="none">
        <polyline points="0,40 60,22 120,58 180,44 240,80 300,96" fill="none" stroke="#6E5A9E" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"></polyline>
        <circle cx="300" cy="96" r="5" fill="#6E5A9E"></circle>
      </svg>
    </div>
  </div>,
];

/** The left panel's card stack scrolls up one card every 4s; the second card is the highlighted one. */
function CardTrack() {
  const ref = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState(() => [0, 1, 2, 3, 4, 5, 6, 7]);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      const track = ref.current;
      if (!track || track.matches(":hover")) return;
      const first = track.firstElementChild as HTMLElement | null;
      if (!first) return;
      const gap = parseFloat(getComputedStyle(track).rowGap) || 20;
      track.style.transition = "transform 1.6s cubic-bezier(.65,0,.35,1)";
      track.style.transform = `translateY(${-(first.getBoundingClientRect().height + gap)}px)`;
      setMoving(true);
      setTimeout(() => {
        track.style.transition = "none";
        track.style.transform = "translateY(0)";
        setMoving(false);
        setOrder((o) => [...o.slice(1), o[0]]);
      }, 1650);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const onIndex = moving ? 2 : 1;
  return (
    <div className="fl-track" ref={ref}>
      {order.map((n, i) => {
        const card = CARDS[n % 4];
        return (
          <div key={n} className={`${card.props.className}${i === onIndex ? " is-on" : ""}`}>
            {card.props.children}
          </div>
        );
      })}
    </div>
  );
}

export function AuthFrame({ children }: { children: React.ReactNode }) {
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
          <div className="fl-stack" aria-hidden="true">
            <CardTrack />
          </div>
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

export type StepState = "done" | "current" | "upcoming" | "error";
const STEP_TITLES = ["Account created", "Send request", "Under review", "Account approved"];

export function OnboardingShell({ steps, onLogout, children }: { steps: StepState[]; onLogout: () => void; children: React.ReactNode }) {
  return (
    <div className="app ob">
      <header className="ob-top">
        <div className="fl-logo fl-brand">
          <span className="fl-mark"><Icon name="briefcase" /></span>
          <span>Case Watch</span>
        </div>
        <ol className="stepper">
          {STEP_TITLES.map((t, i) => (
            <li className="step" data-state={steps[i]} key={t}>
              <span className="step-marker">
                {steps[i] === "done" ? <Icon name="check" /> : steps[i] === "error" ? <Icon name="circle-alert" /> : i + 1}
              </span>
              <span className="step-text"><span className="step-title">{t}</span></span>
            </li>
          ))}
        </ol>
        <button type="button" className="btn btn-ghost ob-out" data-size="sm" data-icon="show" onClick={onLogout}>
          <Icon name="log-out" />Log out
        </button>
      </header>
      <main className="ob-body">
        <div className="ob-col">{children}</div>
      </main>
    </div>
  );
}

const DONE_CHECK = (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

/**
 * Primary action that spins (1.5s), shows a "done" tick, then runs onDone,
 * matching the design's data-done buttons. Pass canSubmit=false to block it.
 */
export function DoneButton({
  label,
  done,
  onDone,
  className = "btn btn-primary fl-wide",
  canSubmit = () => true,
  children,
}: {
  label?: string;
  done: string;
  onDone: () => void;
  className?: string;
  canSubmit?: () => boolean;
  children?: React.ReactNode;
}) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const ref = useRef<HTMLButtonElement>(null);
  const [width, setWidth] = useState<number | undefined>();

  function start(e: React.MouseEvent) {
    e.preventDefault();
    if (state !== "idle" || !canSubmit()) return;
    setWidth(ref.current?.getBoundingClientRect().width);
    setState("busy");
    setTimeout(() => setState("done"), 1500);
    setTimeout(onDone, 2200);
  }

  return (
    <button
      ref={ref}
      type="submit"
      className={`${className}${state === "busy" ? " is-busy" : ""}`}
      data-done={done}
      data-state={state === "idle" ? undefined : state}
      aria-busy={state === "busy" || undefined}
      style={width ? { width } : undefined}
      onClick={start}
    >
      {state === "busy" ? (
        <span className="bp-dots" aria-label="Processing"><i></i><i></i><i></i></span>
      ) : (
        children ?? label
      )}
      {state === "done" && (
        <span className="bp-layer"><span className="bp-done">{DONE_CHECK}{done}</span></span>
      )}
    </button>
  );
}

export function PasswordInput({
  value,
  onChange,
  placeholder,
  ...rest
}: { value: string; onChange: (v: string) => void; placeholder: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const [show, setShow] = useState(false);
  return (
    <div className="input">
      <Icon name="lock" />
      <input type={show ? "text" : "password"} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
      <button type="button" className="fl-eye" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)}>
        <Icon name="eye" />
      </button>
    </div>
  );
}

export function passwordChecks(v: string) {
  return [v.length >= 12, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v)];
}

export function PasswordRules({ value }: { value: string }) {
  const ok = passwordChecks(value);
  const labels = ["12 or more characters", "Upper and lower case letters", "At least one number"];
  return (
    <ul className="fl-rules">
      {labels.map((l, i) => (
        <li key={l} data-ok={ok[i] ? "true" : "false"}>
          <Icon name={ok[i] ? "check" : "minus"} />
          {l}
        </li>
      ))}
    </ul>
  );
}

/** Six one-digit boxes in two groups of three, focus moves on as you type. */
export function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");
  function set(i: number, raw: string) {
    const d = raw.replace(/\D/g, "").slice(-1);
    const next = digits.slice();
    next[i] = d;
    onChange(next.join(""));
    if (d && i < 5) refs.current[i + 1]?.focus();
  }
  const box = (i: number) => (
    <div className="input" key={i}>
      <input
        ref={(el) => { refs.current[i] = el; }}
        inputMode="numeric"
        maxLength={1}
        aria-label={`Digit ${i + 1}`}
        value={digits[i]}
        onChange={(e) => set(i, e.target.value)}
        onKeyDown={(e) => { if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus(); }}
      />
    </div>
  );
  return (
    <div className="au-code3" role="group" aria-label="Verification code">
      <div className="au-grp">{[0, 1, 2].map(box)}</div>
      <span className="au-dash" aria-hidden="true"><Icon name="minus" /></span>
      <div className="au-grp">{[3, 4, 5].map(box)}</div>
    </div>
  );
}

export function ResendLine() {
  const [left, setLeft] = useState(60);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <p style={{ margin: 0, textAlign: "center", font: "var(--text-body-base)", color: "var(--fg-secondary)" }}>
      Didn't get a code?{" "}
      {left > 0 ? (
        <span className="au-rs" role="timer" style={{ textDecoration: "none", color: "var(--fg-muted)", fontVariantNumeric: "tabular-nums" }}>
          Resend code in {text}
        </span>
      ) : (
        <a className="link au-rs" href="#" onClick={(e) => { e.preventDefault(); setLeft(60); }}>Resend code</a>
      )}
    </p>
  );
}

/** Toasts render into document.body, so they always sit in the viewport corner. */
export function Toast({ title, text, tone = "success", icon = "circle-check", onClose, duration = 3200 }: { title: string; text?: string; tone?: string; icon?: string; onClose: () => void; duration?: number }) {
  useLayoutEffect(() => {
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [onClose, duration]);
  return createPortal(
    <div className="toast-region cw-toast-region">
      <div className="toast" role="status" data-tone={tone}>
        <Icon name={icon} />
        <div className="toast-content"><p className="toast-title">{title}</p>{text && <p className="toast-text">{text}</p>}</div>
      </div>
    </div>,
    document.body,
  );
}
