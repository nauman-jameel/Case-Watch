import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DirectoryShell } from "../../components/DirectoryShell";
import { PasswordInput, PasswordRules, Toast, passwordChecks } from "../../components/auth";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import { useAuth } from "../../lib/auth-context";
import { useDirectory } from "../../lib/directory-context";
import { DIRECTORY_NAME, OWNER } from "../../lib/directory-data";

type Section = "profile" | "password" | "two-step";
const NAV: [Section, string, string][] = [["profile", "user", "Profile"], ["password", "lock", "Change password"], ["two-step", "shield-check", "Two-step verification"]];

function Profile({ saved }: { saved: (t: string) => void }) {
  const init = { name: OWNER.name, dir: DIRECTORY_NAME, desc: OWNER.description, phone: OWNER.phone };
  const [base, setBase] = useState(init);
  const [f, setF] = useState(init);
  const dirty = JSON.stringify(f) !== JSON.stringify(base);
  const input = (k: keyof typeof f, label: string, icon: string, type = "text") => (
    <div className="field">
      <label className="field-label" htmlFor={`st-${k}`}>{label}</label>
      <div className="input"><Icon name={icon} /><input id={`st-${k}`} type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
    </div>
  );
  return (
    <>
      <div className="st-head"><h1>Profile</h1><p>Manage your directory and contact details</p></div>
      <div className="st-avrow">
        <span className="st-av" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="7" y="2.5" width="10" height="5" rx="2.5"></rect><rect x="5" y="9.5" width="14" height="5" rx="2.5"></rect><rect x="7" y="16.5" width="10" height="5" rx="2.5"></rect></svg></span>
        <button type="button" className="btn btn-secondary st-up" onClick={() => saved("Logo upload isn’t part of this prototype")}><Icon name="upload" />Upload logo</button>
      </div>
      <form className="st-form" onSubmit={(e) => { e.preventDefault(); setBase(f); saved("Saved"); }}>
        {input("name", "Name", "user")}
        {input("dir", "Directory name", "briefcase")}
        <div className="field">
          <label className="field-label" htmlFor="st-desc">Description</label>
          <textarea id="st-desc" className="textarea" rows={3} placeholder="What this network covers" value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })}></textarea>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="st-email">Email address</label>
          <div className="input st-locked"><Icon name="mail" /><input id="st-email" type="email" value={OWNER.email} readOnly aria-readonly="true" /><Icon name="lock" className="icon st-lock" /></div>
          <span className="field-hint">You need to verify your new email before it can be changed.</span>
        </div>
        {input("phone", "Phone number", "phone", "tel")}
        <div className="st-acts">
          <button type="button" className="btn btn-ghost st-cancel" disabled={!dirty} onClick={() => setF(base)}>Discard</button>
          <button type="submit" className="btn btn-primary" disabled={!dirty}>Save</button>
        </div>
      </form>
    </>
  );
}

function Password({ saved }: { saved: (t: string) => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const ok = cur.length > 0 && passwordChecks(next).every(Boolean);
  return (
    <>
      <div className="st-head"><h1>Change password</h1><p>Your sign-in details</p></div>
      <form className="st-form" style={{ marginTop: 28 }} onSubmit={(e) => { e.preventDefault(); if (!ok) return; setCur(""); setNext(""); saved("Password updated"); }}>
        <div className="field"><label className="field-label" htmlFor="st-cur">Current password</label><PasswordInput id="st-cur" placeholder="Enter current password" value={cur} onChange={setCur} /></div>
        <div className="field"><label className="field-label" htmlFor="st-new">New password</label><PasswordInput id="st-new" placeholder="Create a new password" value={next} onChange={setNext} /></div>
        <PasswordRules value={next} />
        <div className="st-acts">
          <button type="button" className="btn btn-ghost st-cancel" disabled={!cur && !next} onClick={() => { setCur(""); setNext(""); }}>Discard</button>
          <button type="submit" className="btn btn-primary" disabled={!ok}>Update password</button>
        </div>
      </form>
    </>
  );
}

function TwoStep({ saved }: { saved: (t: string) => void }) {
  const { twoFactorMethod, setTwoFactorMethod } = useAuth();
  const [m, setM] = useState(twoFactorMethod);
  return (
    <>
      <div className="st-head"><h1>Two-step verification</h1><p>We'll use your preferred method for all future sign-in codes</p></div>
      <form className="st-form" style={{ marginTop: 28 }} onSubmit={(e) => { e.preventDefault(); setTwoFactorMethod(m); saved("Preference saved"); }}>
        <div className="field">
          <span className="field-label" id="otp-l">Preferred method for future sign-ins</span>
          <div className="choice-list" role="radiogroup" aria-labelledby="otp-l">
            <label className="radio"><input type="radio" name="otp" checked={m === "email"} onChange={() => setM("email")} /><span className="radio-box"></span><Icon name="mail" /><span className="check-text"><span>Email</span><span className="check-desc">m•••@texasspine.com</span></span></label>
            <label className="radio"><input type="radio" name="otp" checked={m === "text"} onChange={() => setM("text")} /><span className="radio-box"></span><Icon name="phone" /><span className="check-text"><span>Text message</span><span className="check-desc">(•••) •••-0142</span></span></label>
          </div>
        </div>
        <div className="st-acts"><button type="submit" className="btn btn-primary">Save changes</button></div>
      </form>
    </>
  );
}

export default function DirectorySettings() {
  const [params] = useSearchParams();
  const section = (NAV.some(([s]) => s === params.get("s")) ? params.get("s") : "profile") as Section;
  const [toast, setToast] = useState("");
  const { reset } = useDirectory();

  return (
    <>
      <DesignStyles board="DO-19-Settings-profile-lj1z" />
      <DirectoryShell overlay={toast && <Toast title={toast} onClose={() => setToast("")} />}>
        <main className="page" style={{ padding: 24 }}>
          <div className="st">
            <nav className="st-nav" aria-label="Settings">
              <span className="st-nav-k">Your account</span>
              {NAV.map(([s, icon, label]) => (
                <Link key={s} to={s === "profile" ? "/directory/settings" : `/directory/settings?s=${s}`} className="st-nav-i" aria-current={section === s ? "page" : undefined}><Icon name={icon} /><span>{label}</span></Link>
              ))}
              <span className="st-nav-k" style={{ marginTop: 16 }}>Prototype</span>
              <button type="button" className="st-nav-i" style={{ all: "unset", cursor: "pointer" }} onClick={() => { reset(); setToast("Demo providers restored"); }}>
                <span className="st-nav-i" style={{ pointerEvents: "none" }}><Icon name="refresh-cw" /><span>Reset demo data</span></span>
              </button>
            </nav>
            <div className="st-body">
              <div className="st-in">
                {section === "profile" && <Profile saved={setToast} />}
                {section === "password" && <Password saved={setToast} />}
                {section === "two-step" && <TwoStep saved={setToast} />}
              </div>
            </div>
          </div>
        </main>
      </DirectoryShell>
    </>
  );
}
