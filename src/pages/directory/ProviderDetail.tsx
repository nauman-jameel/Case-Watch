import { useEffect } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { DirectoryShell } from "../../components/DirectoryShell";
import { TotalsNote, statusTone } from "../../components/directory";
import { PopoverMenu } from "../../components/controls";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import { useDirectory } from "../../lib/directory-context";
import { DIRECTORY_NAME, firmOf, initials, pct, total, type Provider } from "../../lib/directory-data";
import { useProviderActions } from "./Providers";

const C = { c: "#519c6f", s: "#d7a53e", n: "#c65044", x: "#B8B8C2", you: "#7C5CE8", other: "#D4D4DB" };

function Kpis({ p }: { p: Provider }) {
  const t = total(p.outcomes);
  const all = t + p.otherDirRefs;
  const kpi = (i: number, tone: string, icon: string, label: string, value: string, sub: string) => (
    <div className="svC-t ov-kpi" data-t={tone} style={{ "--i": i } as React.CSSProperties}>
      <span className="svC-w"><Icon name={icon} /></span>
      <div className="ov-kb"><span className="ov-kl">{label}</span><b>{value}<small>{sub}</small></b></div>
    </div>
  );
  return (
    <div className="svC ov-stats" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
      {kpi(0, "p", "trending-up", "Referrals", String(t), "last 30 days")}
      {kpi(1, "s", "circle-check", "Treatment completed", t ? `${pct(p.outcomes.completed, t)}%` : "—", t ? `${p.outcomes.completed} of ${t}` : "no appointments yet")}
      {kpi(2, "p", "users", "Through your directory", all ? `${pct(t, all)}%` : "—", all ? `${t} of ${all}` : "of all referrals")}
    </div>
  );
}

function Overview({ p }: { p: Provider }) {
  const o = p.outcomes;
  const t = total(o);
  const all = t + p.otherDirRefs;
  if (!t) {
    return (
      <section className="v2-card">
        <div className="pm-empty" style={{ border: 0, padding: "32px 24px" }}>
          <Icon name="trending-up" />
          <h3>No referrals yet</h3>
          <p>Referrals appear here once attorneys send patients to this provider. Only totals are shown.</p>
        </div>
      </section>
    );
  }
  const seg = [[o.completed, C.c, "Completed"], [o.scheduled, C.s, "Scheduled"], [o.noShow, C.n, "No-show"], [o.cancelled, C.x, "Cancelled"]] as const;
  return (
    <>
      <div className="pm-two">
        <section className="v2-card">
          <div className="v2-between"><h3>Appointment outcomes</h3><span className="ov-count">{t} referrals</span></div>
          <div className="pm-sec" style={{ gap: "var(--space-12)" }}>
            <div className="pm-bar pm-seg" role="img" aria-label={`${o.completed} completed, ${o.scheduled} scheduled, ${o.noShow} no-show, ${o.cancelled} cancelled`}>
              {seg.filter(([n]) => n > 0).map(([n, c]) => <i key={c} style={{ width: `${((n / t) * 100).toFixed(1)}%`, background: c }}></i>)}
            </div>
            <div className="pm-legend">{seg.map(([n, c, l]) => <span key={l}><i style={{ background: c }}></i><b>{n}</b>{l}</span>)}</div>
          </div>
        </section>
        <section className="v2-card">
          <div className="v2-between"><h3>Referrals by directory</h3><span className="ov-count">last 30 days</span></div>
          <div className="pm-sec" style={{ gap: "var(--space-12)" }}>
            <div className="pm-bar" role="img" aria-label={`${pct(t, all)} percent through your directory`}><i style={{ width: `${pct(t, all)}%`, background: C.you }}></i></div>
            <div className="pm-legend">
              <span><i style={{ background: C.you }}></i><b>{t}</b>Through your directory</span>
              <span><i style={{ background: C.other }}></i><b>{p.otherDirRefs}</b>Through other directories</span>
            </div>
            <p style={{ margin: 0, font: "var(--text-body-sm)", color: "var(--fg-secondary)" }}>{t} of {all} referrals to this provider came through your directory.</p>
          </div>
        </section>
      </div>
      <section className="v2-card">
        <div className="v2-between"><h3>Top referring attorneys</h3><span className="ov-count">last 30 days</span></div>
        <ul className="pm-rank">
          {p.byAttorney.slice(0, 3).map((a) => (
            <li key={a.attorney}><span className="avatar" data-size="sm" data-tone="brand">{initials(a.attorney)}</span><span className="pm-rt"><b>{a.attorney}</b><span>{firmOf(a.attorney)}</span></span><span className="pm-rn">{a.referrals}</span></li>
          ))}
        </ul>
      </section>
      {p.treatments.length > 0 && (
        <section className="v2-card">
          <div className="v2-between"><h3>Treatments handled</h3><span className="ov-count">last 30 days</span></div>
          <ul className="pm-rank">
            {p.treatments.map((x) => (
              <li key={x.name}><span className="pm-rt"><b>{x.name}</b><span>{x.completed} completed · {x.scheduled} scheduled · {x.noShow} no-show</span></span><span className="pm-rn">{x.completed + x.scheduled + x.noShow}</span></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Referrals({ p }: { p: Provider }) {
  if (!p.byAttorney.length) {
    return (
      <section className="v2-card">
        <div className="pm-empty" style={{ border: 0, padding: "32px 24px" }}>
          <Icon name="users" />
          <h3>No referrals yet</h3>
          <p>When attorneys refer patients to this provider, totals by attorney appear here.</p>
        </div>
      </section>
    );
  }
  const sum = (k: "referrals" | "completed" | "scheduled" | "noShow" | "cancelled") => p.byAttorney.reduce((n, a) => n + a[k], 0);
  return (
    <>
      <div className="rv-toolbar" style={{ justifyContent: "space-between" }}>
        <span className="pm-foot"><Icon name="info" />Referrals by attorney. Totals only.</span>
        <div className="select" data-size="sm">
          <select aria-label="Date range" defaultValue="Last 30 days"><option>Last 30 days</option><option>Last 7 days</option><option>Last 90 days</option></select>
          <Icon name="chevron-down" />
        </div>
      </div>
      <div className="table-card">
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Referrals by attorney">
          <table className="table">
            <caption className="sr-only">Referrals by attorney</caption>
            <thead>
              <tr><th scope="col">Attorney</th><th scope="col" className="pd-r">Referrals</th><th scope="col" className="pd-r">Completed</th><th scope="col" className="pd-r">Scheduled</th><th scope="col" className="pd-r">No-show</th><th scope="col" className="pd-r">Cancelled</th><th scope="col" className="pd-r">Last referral</th></tr>
            </thead>
            <tbody>
              {p.byAttorney.map((a) => (
                <tr key={a.attorney}>
                  <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{initials(a.attorney)}</span><span className="at-cell2"><span>{a.attorney}</span><span className="cell-secondary">{firmOf(a.attorney)}</span></span></div></td>
                  <td className="pd-r">{a.referrals}</td>
                  <td className="pd-r cell-secondary">{a.completed}</td>
                  <td className="pd-r cell-secondary">{a.scheduled}</td>
                  <td className="pd-r cell-secondary">{a.noShow}</td>
                  <td className="pd-r cell-secondary">{a.cancelled}</td>
                  <td className="pd-r cell-secondary">{a.last}</td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b></td>
                <td className="pd-r"><b>{sum("referrals")}</b></td><td className="pd-r"><b>{sum("completed")}</b></td><td className="pd-r"><b>{sum("scheduled")}</b></td><td className="pd-r"><b>{sum("noShow")}</b></td><td className="pd-r"><b>{sum("cancelled")}</b></td><td className="pd-r"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function ProviderDetail() {
  const { providerId = "" } = useParams();
  const { byId } = useDirectory();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "referrals" ? "referrals" : "overview";
  const act = useProviderActions({ removed: () => navigate("/directory/providers") });
  const p = byId(providerId);

  useEffect(() => {
    if (p && params.get("edit") === "1") {
      act.open({ kind: "edit", id: p.id });
      params.delete("edit");
      setParams(params, { replace: true });
    }
  }, [p?.id]);

  if (!p) return <Navigate to="/directory/providers" replace />;
  const t = total(p.outcomes);
  const listed = p.status !== "Disabled";
  const locLabel = p.locations.length > 1 ? `${p.locations.length} locations` : p.locations[0]?.city ?? "";

  return (
    <>
      <DesignStyles board="DM-13-Provider-overview" />
      <DirectoryShell overlay={act.overlay}>
        <main className="page" style={{ padding: "var(--space-12)" }}>
          <h1 className="sr-only">Provider details</h1>
          <div className="pdw-xl">
            <div className="pdw-l">
              <div className="pdw-id" style={{ alignItems: "stretch" }}>
                <Link className="btn btn-ghost pdw-back" data-size="sm" to="/directory/providers"><Icon name="arrow-left" />Back to providers</Link>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <span className="avatar" data-size="lg" data-tone="brand">{initials(p.name)}</span>
                </div>
                <h2 className="pdw-name">{p.name}</h2>
              </div>
              <div className="stack" style={{ gap: "var(--space-8)" }}>
                <div className="pdw-line"><Icon name="building-2" /><span>{p.clinic}</span></div>
                <div className="pdw-line"><Icon name="mail" /><span>{p.email}</span></div>
                <div className="pdw-line"><Icon name="phone" /><span>{p.phone || <span style={{ color: "var(--fg-danger, #c65044)" }}>No phone number</span>}</span></div>
              </div>
              <div className="stack" style={{ gap: "var(--space-8)" }}>
                <div className="pdw-ac2">
                  <a className="btn btn-primary" data-size="sm" href={p.phone ? `tel:${p.phone.replace(/\D/g, "")}` : undefined} aria-disabled={!p.phone}><Icon name="phone" />Call</a>
                  <a className="btn btn-secondary" data-size="sm" href={`mailto:${p.email}`}><Icon name="mail" />Email</a>
                  <span className="tooltip-wrap">
                    <button type="button" className="icon-btn btn-secondary" data-size="sm" aria-label="Edit provider" onClick={() => act.open({ kind: "edit", id: p.id })}><Icon name="pencil" /></button>
                    <span className="tooltip" role="tooltip">Edit provider</span>
                  </span>
                  <PopoverMenu
                    align="left"
                    items={[
                      ...(p.status === "Invited" ? [{ label: "Resend invite", icon: "send", onClick: () => act.toast({ title: "Invite resent", text: `Sent to ${p.email}` }) }] : []),
                      { label: "Remove from directory", icon: "trash", danger: true, onClick: () => act.open({ kind: "remove", id: p.id }) },
                    ]}
                    trigger={(open, toggle) => (
                      <button type="button" className="icon-btn btn-secondary" data-size="sm" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={toggle}><Icon name="ellipsis" /></button>
                    )}
                  />
                </div>
              </div>
              <div className="pm-sec">
                <h3 className="pdw-h">Listing</h3>
                <div className="pm-switch">
                  <span><b>Listed in {DIRECTORY_NAME}</b><small>{listed ? "Attorneys can find and refer to this provider" : "Hidden from attorneys in your directory"}</small></span>
                  <label className="switch">
                    <input type="checkbox" role="switch" checked={listed} onChange={() => act.open({ kind: listed ? "disable" : "enable", id: p.id })} />
                    <span className="switch-track"><span className="switch-thumb"></span></span>
                    <span className="sr-only">Listing for {p.name}</span>
                  </label>
                </div>
              </div>
              <div className="pm-sec">
                <h3 className="pdw-h">Services offered</h3>
                <div className="pm-tags">{p.services.map((s) => <span key={s} className="badge">{s}</span>)}</div>
              </div>
              <div className="pm-sec">
                <h3 className="pdw-h">Locations</h3>
                <div className="pm-loc" style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-8)" }}>
                  {p.locations.map((l) => (
                    <span key={l.address} className="tooltip-wrap">
                      <span className="badge" tabIndex={0}>{l.city}</span>
                      <span className="tooltip" role="tooltip">{l.address}</span>
                    </span>
                  ))}
                </div>
              </div>
              <div className="pm-sec">
                <h3 className="pdw-h">Directories</h3>
                <div className="pdw-line"><Icon name="users" /><span>{p.otherDirs ? `Also listed in ${p.otherDirs} other director${p.otherDirs > 1 ? "ies" : "y"}` : "Only in your directory"}</span></div>
              </div>
            </div>

            <div className="pdw-r">
              <div className="pdw-head">
                <div className="pdw-top">
                  <div className="pdw-top-tx">
                    <span className="pdw-top-c"><Icon name="stethoscope" />{p.specialty} · {p.clinic}</span>
                    <div className="pdw-top-r">
                      <h1 className="pdw-ttl pdw-top-t">{p.name}</h1>
                      <span className="badge" data-tone={statusTone(p.status)}>{p.status}</span>
                    </div>
                    <span className="pdw-top-s">
                      <span className="pdw-top-i"><Icon name="map-pin" />{locLabel}</span>
                      <span className="pdw-top-i"><Icon name="calendar" />{p.status === "Invited" ? "Added" : "Listed since"} {p.since}</span>
                    </span>
                  </div>
                </div>
                <div className="pdw-tabs">
                  <div className="tabs" data-variant="underline" role="tablist" aria-label="Provider sections">
                    <button type="button" role="tab" className="tab" aria-selected={tab === "overview"} onClick={() => setParams({}, { replace: true })}>Overview</button>
                    <button type="button" role="tab" className="tab" aria-selected={tab === "referrals"} onClick={() => setParams({ tab: "referrals" }, { replace: true })}>
                      Referrals{t > 0 && <span className="badge">{t}</span>}
                    </button>
                  </div>
                </div>
              </div>
              <div className="pdw-scroll">
                <div className="pdw-hd"><h2 className="pdw-ttl">{tab === "overview" ? "Overview" : "Referrals"}</h2></div>
                <div className="ov">
                  {tab === "overview" && p.status === "Disabled" && (
                    <div className="pm-note pm-banner" data-t="warn">
                      <Icon name="info" />
                      <div style={{ flex: 1 }}><b>Provider disabled.</b> {p.name} is hidden from attorneys in your directory. The account and patients already assigned are not affected.</div>
                      <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => act.open({ kind: "enable", id: p.id })}>Enable provider</button>
                    </div>
                  )}
                  {tab === "overview" && p.status === "Invited" && (
                    <div className="pm-note pm-banner" data-t="warn">
                      <Icon name="info" />
                      <div style={{ flex: 1 }}><b>Invitation sent {p.since}.</b> {p.name} hasn’t joined Case Watch yet. Numbers appear after the first referral.</div>
                      <button type="button" className="btn btn-secondary" data-size="sm" onClick={() => act.toast({ title: "Invite resent", text: `Sent to ${p.email}` })}><Icon name="send" />Resend invite</button>
                    </div>
                  )}
                  {tab === "overview" ? (<><Kpis p={p} /><Overview p={p} /></>) : <Referrals p={p} />}
                  <TotalsNote />
                </div>
              </div>
            </div>
          </div>
        </main>
      </DirectoryShell>
    </>
  );
}
