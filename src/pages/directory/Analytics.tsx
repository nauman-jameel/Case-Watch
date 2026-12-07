import { useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { DirectoryShell } from "../../components/DirectoryShell";
import { useEscape, useOutsideClose } from "../../components/AppShell";
import { OutcomeBar, TotalsNote } from "../../components/directory";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import { useDirectory } from "../../lib/directory-context";
import { ATTORNEYS, ATTORNEYS_TOTAL, REFERRALS_OVER_TIME, SPECIALTIES, firmOf, initials, pct, total, type Provider } from "../../lib/directory-data";

type Tab = "overview" | "providers" | "attorneys" | "directories";
const TABS: [Tab, string][] = [["overview", "Overview"], ["providers", "Providers"], ["attorneys", "Attorneys"], ["directories", "Directories"]];
const RANGES = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["365", "This year"], ["custom", "Custom range"]] as const;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Scales the 30-day demo figures to the chosen range so filters visibly change the numbers. */
function scaleProvider(p: Provider, f: number): Provider {
  if (f === 1) return p;
  const s = (n: number) => Math.round(n * f);
  return {
    ...p,
    outcomes: { completed: s(p.outcomes.completed), scheduled: s(p.outcomes.scheduled), noShow: s(p.outcomes.noShow), cancelled: s(p.outcomes.cancelled) },
    otherDirRefs: s(p.otherDirRefs),
    byAttorney: p.byAttorney.map((a) => ({ ...a, referrals: s(a.referrals), completed: s(a.completed), scheduled: s(a.scheduled), noShow: s(a.noShow), cancelled: s(a.cancelled) })).filter((a) => a.referrals > 0),
  };
}

function useAnalytics() {
  const { providers } = useDirectory();
  const [params, setParams] = useSearchParams();
  const range = params.get("range") ?? "30";
  const spec = params.get("sp") ?? "";
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 44 * 864e5)));
  const [to, setTo] = useState(() => iso(new Date()));
  const days = range === "custom" ? Math.max(1, Math.round((+new Date(to) - +new Date(from)) / 864e5) + 1) : Number(range);
  const factor = days / 30;
  const rangeLabel = range === "custom" ? `${new Date(from).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(to).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : RANGES.find(([v]) => v === range)?.[1].toLowerCase() ?? "last 30 days";

  const list = useMemo(() => providers.filter((p) => !spec || p.specialty === spec).map((p) => scaleProvider(p, factor)), [providers, spec, factor]);
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); n.delete("p"); setParams(n, { replace: true }); };

  const attorneys = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of list) for (const a of p.byAttorney) m.set(a.attorney, (m.get(a.attorney) ?? 0) + a.referrals);
    return [...m.entries()].map(([name, referrals]) => {
      const meta = ATTORNEYS.find((a) => a.name === name);
      return { name, referrals, firm: meta?.firm ?? "", last: meta?.last ?? "" };
    }).sort((a, b) => b.referrals - a.referrals);
  }, [list]);

  const filters = (
    <div className="pm-tb">
      <div className="select pm-rng" data-size="sm">
        <select aria-label="Date range" value={range} onChange={(e) => set("range", e.target.value === "30" ? "" : e.target.value)}>
          {RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <Icon name="chevron-down" />
      </div>
      {range === "custom" && (
        <>
          <div className="input" data-size="sm" style={{ width: "auto" }}><Icon name="calendar" /><input type="date" aria-label="From" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="input" data-size="sm" style={{ width: "auto" }}><Icon name="calendar" /><input type="date" aria-label="To" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></div>
        </>
      )}
      <div className="select pm-spec" data-size="sm">
        <select aria-label="Specialty" value={spec} onChange={(e) => set("sp", e.target.value)}>
          <option value="">Specialty</option>
          {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <Icon name="chevron-down" />
      </div>
      {(spec || range !== "30") && <button type="button" className="btn btn-ghost" data-size="sm" onClick={() => setParams({}, { replace: true })}>Reset</button>}
    </div>
  );
  return { list, attorneys, rangeLabel, filters, spec };
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <section className="v2-card">
      <div className="pm-empty" style={{ border: 0, padding: "40px 24px" }}>
        <Icon name="trending-up" />
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </section>
  );
}

function Overview({ list, attorneys, rangeLabel }: ReturnType<typeof useAnalytics>) {
  const navigate = useNavigate();
  const o = list.reduce((a, p) => ({ completed: a.completed + p.outcomes.completed, scheduled: a.scheduled + p.outcomes.scheduled, noShow: a.noShow + p.outcomes.noShow + p.outcomes.cancelled }), { completed: 0, scheduled: 0, noShow: 0 });
  const refs = o.completed + o.scheduled + o.noShow;
  const multi = list.filter((p) => p.otherDirs > 0);
  const mYours = multi.reduce((n, p) => n + total(p.outcomes), 0);
  const mOther = multi.reduce((n, p) => n + p.otherDirRefs, 0);
  const mAll = mYours + mOther;
  const active = attorneys.length;
  const ranked = [...list].sort((a, b) => total(b.outcomes) - total(a.outcomes));
  const none = ranked.filter((p) => !total(p.outcomes)).length;
  const base = REFERRALS_OVER_TIME.reduce((n, b) => n + b.v, 0);
  const series = REFERRALS_OVER_TIME.map((b) => ({ ...b, v: Math.round((b.v / base) * refs) }));
  const max = Math.max(1, ...series.map((b) => b.v));
  const tile = (t: string, label: string, n: number) => (
    <div className="dn-tt" data-t={t}><span><i></i>{label}</span><b>{n}</b><small>{pct(n, refs)}% of referrals</small></div>
  );

  if (!refs) return <Empty title="No referrals in this range" text="Try a longer date range or another specialty. Only totals are shown." />;

  return (
    <div className="ov">
      <div className="dn-kpis">
        <div className="dn-kpi"><span className="dn-kw" data-t="p"><Icon name="trending-up" /></span><div className="dn-kb"><span className="dn-kl">Referrals</span><b>{refs}</b><small>{rangeLabel}</small></div></div>
        <div className="dn-kpi"><span className="dn-kw" data-t="s"><Icon name="circle-check" /></span><div className="dn-kb"><span className="dn-kl">Treatment completed</span><b>{pct(o.completed, refs)}%</b><small>{o.completed} of {refs}</small></div></div>
        <div className="dn-kpi"><span className="dn-kw" data-t="m"><Icon name="briefcase" /></span><div className="dn-kb"><span className="dn-kl">Active attorneys</span><b>{active}</b><small>of {ATTORNEYS_TOTAL}</small></div></div>
        <div className="dn-kpi"><span className="dn-kw" data-t="p"><Icon name="users" /></span><div className="dn-kb"><span className="dn-kl">Through your directory</span><b>{mAll ? `${pct(mYours, mAll)}%` : "—"}</b><small>{mAll ? `${mYours} of ${mAll}` : "no shared providers"}</small></div></div>
      </div>

      <div className="dn-two">
        <section className="v2-card dn-cd">
          <div className="dn-h"><div><h3>Appointment outcomes</h3><p>Where referred patients stand</p></div></div>
          <div className="dn-bigr"><b>{pct(o.completed, refs)}%</b><span>completed</span></div>
          <OutcomeBar o={{ ...o, cancelled: 0 }} lg label={false} />
          <div className="dn-tiles">{tile("s", "Completed", o.completed)}{tile("w", "Scheduled", o.scheduled)}{tile("d", "No-show", o.noShow)}</div>
        </section>
        <section className="v2-card dn-cd">
          <div className="dn-h"><div><h3>Your directory and other directories</h3><p>Where referrals to your providers came from</p></div></div>
          {mAll ? (
            <>
              <div className="dn-ocw">
                <div className="dn-donut" style={{ background: `conic-gradient(#7C5CE8 0 ${((mYours / mAll) * 100).toFixed(1)}%,#D4D4DB ${((mYours / mAll) * 100).toFixed(1)}% 100%)` }} role="img" aria-label={`${pct(mYours, mAll)} percent through your directory`}>
                  <div><b>{mAll}</b><span>referrals</span></div>
                </div>
                <div className="dn-oc" style={{ flex: 1 }}>
                  <ul>
                    <li><i style={{ background: "#7C5CE8" }}></i>Through your directory<b>{mYours}</b></li>
                    <li><i style={{ background: "#D4D4DB" }}></i>Through other directories<b>{mOther}</b></li>
                  </ul>
                </div>
              </div>
              <p className="dn-foot">{multi.length} provider{multi.length === 1 ? " is" : "s are"} also listed in other directories. Other directories are not named.</p>
            </>
          ) : (
            <p className="dn-foot">None of these providers is listed in another directory.</p>
          )}
        </section>
      </div>

      <div className="dn-two">
        <section className="v2-card dn-cd">
          <div className="dn-h"><div><h3>Referrals over time</h3><p>Referrals received, in equal periods</p></div><span className="ov-count">{refs} referrals</span></div>
          <div className="dn-chart" role="img" aria-label={`Referrals received per period, ${refs} in total`}>
            {series.map((b) => (
              <div className="dn-col" key={b.label}>
                <span className="tooltip-wrap"><b>{b.v}</b><i style={{ "--v": (b.v / max) * 9 } as React.CSSProperties}></i><span className="tooltip" role="tooltip">{b.range}: {b.v} referrals</span></span>
              </div>
            ))}
          </div>
          <div className="dn-axis">{series.map((b) => <span key={b.label}>{b.label}</span>)}</div>
        </section>
        <section className="v2-card dn-cd">
          <div className="dn-h"><div><h3>Attorney engagement</h3><p>Sent at least one referral</p></div></div>
          <div className="dn-eng">
            <div className="dn-ring" style={{ "--p": pct(active, ATTORNEYS_TOTAL) } as React.CSSProperties} role="img" aria-label={`${active} of ${ATTORNEYS_TOTAL} attorneys active`}>
              <div><b>{active}</b><span>of {ATTORNEYS_TOTAL}</span></div>
            </div>
            <div className="dn-oc" style={{ flex: 1 }}>
              <ul>
                <li><i style={{ background: "var(--bg-primary)" }}></i>Sent referrals<b>{active}</b></li>
                <li><i style={{ background: "var(--bg-muted)" }}></i>No referrals<b>{ATTORNEYS_TOTAL - active}</b></li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      <section className="dn-sx">
        <div className="dn-sh2">
          <div className="dn-sht"><h3>Provider performance</h3><span className="badge">{list.length}</span></div>
          <div className="an-leg"><span><i className="an-c"></i>Completed</span><span><i className="an-s"></i>Scheduled</span><span><i className="an-n"></i>No-show</span></div>
        </div>
        <p className="dn-ss">Referrals received, who sent them and how appointments ended</p>
        <div className="dn-rl">
          <div className="dn-pp dn-ph" style={{ padding: "0 17px", font: "var(--text-body-sm)", color: "var(--gray-900, #1c1c1e)", whiteSpace: "nowrap" }}>
            <span>Provider</span><span>Top referring attorney</span><span>Referrals</span><span>Appointment outcomes</span>
          </div>
          {ranked.map((p) => {
            const t = total(p.outcomes);
            const top = p.byAttorney[0];
            return (
              <div className="dn-rc dn-pp" key={p.id} role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => navigate(`/directory/analytics/providers?p=${p.id}`)} onKeyDown={(e) => e.key === "Enter" && navigate(`/directory/analytics/providers?p=${p.id}`)}>
                <span className="dn-who"><span className="avatar" data-size="sm" data-tone="brand">{initials(p.name)}</span><span className="dn-rt"><b>{p.name}</b><span>{p.specialty}</span></span></span>
                {top ? <span className="dn-rt"><b>{top.attorney}</b><span>Top attorney · {top.referrals} referral{top.referrals === 1 ? "" : "s"}</span></span> : <span className="dn-rt"><span>No referrals to show</span></span>}
                <span className="badge" data-tone={t ? "brand" : undefined}>{t}</span>
                <OutcomeBar o={p.outcomes} />
              </div>
            );
          })}
        </div>
        {none > 0 && <p className="dn-foot">{none} of {list.length} providers received no referrals in this range.</p>}
      </section>

      <div className="dn-eq" style={{ alignItems: "start" }}>
        <section className="dn-sx">
          <div className="dn-sh2"><div className="dn-sht"><h3>Attorneys sending referrals</h3><span className="badge">{active}</span></div></div>
          <p className="dn-ss">Referrals sent to your providers, most active first</p>
          <div className="dn-rl">
            <div className="dn-aa dn-ah" style={{ padding: "0 17px", font: "var(--text-body-sm)", color: "var(--gray-900,#1c1c1e)", whiteSpace: "nowrap" }}><span>Attorney</span><span>Referrals sent</span><span>Last referral</span></div>
            {attorneys.map((a) => (
              <div className="dn-rc dn-aa" key={a.name}>
                <span className="dn-who"><span className="avatar" data-size="sm" data-tone="brand">{initials(a.name)}</span><span className="dn-rt"><b>{a.name}</b><span>{a.firm}</span></span></span>
                <span className="badge" data-tone="brand">{a.referrals}</span>
                <span className="dn-lr">{a.last}</span>
              </div>
            ))}
          </div>
          <p className="dn-foot">The other {ATTORNEYS_TOTAL - active} of {ATTORNEYS_TOTAL} attorneys sent no referrals in this range.</p>
        </section>
        <section className="dn-sx">
          <div className="dn-sh2"><div className="dn-sht"><h3>Providers in other directories</h3><span className="badge">{multi.length}</span></div></div>
          <p className="dn-ss">Share of each provider's referrals that came through your directory</p>
          <div className="dn-rl">
            {multi.map((p) => {
              const y = total(p.outcomes), all = y + p.otherDirRefs;
              return (
                <div className="dn-rc dn-rs" key={p.id}>
                  <span className="dn-who"><span className="avatar" data-size="sm" data-tone="brand">{initials(p.name)}</span><span className="dn-rt"><b>{p.name}</b><span>{y} of {all} referrals</span></span></span>
                  <div className="an-bar" role="img" aria-label={`${pct(y, all)} percent through your directory`}><i className="an-s" style={{ width: `${((y / (all || 1)) * 100).toFixed(1)}%` }}></i><i className="an-o" style={{ width: `${((p.otherDirRefs / (all || 1)) * 100).toFixed(1)}%` }}></i></div>
                  <span>{pct(y, all)}%</span>
                </div>
              );
            })}
          </div>
          <p className="dn-foot">Other directories are not named.</p>
        </section>
      </div>

      <TotalsNote>Totals only. No patient names, case details or medical records are shown. Through your directory counts referrals to providers also listed in other directories.</TotalsNote>
    </div>
  );
}

function ProviderDrawer({ p, rangeLabel, onClose }: { p: Provider; rangeLabel: string; onClose: () => void }) {
  useEscape(onClose);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, onClose);
  const t = total(p.outcomes);
  const all = t + p.otherDirRefs;
  const o = p.outcomes;
  return (
    <div className="pv" role="dialog" aria-label={p.name} ref={ref}>
      <div className="pv-l">
        <div className="pv-top">
          <span className="avatar" data-size="lg" data-tone="brand">{initials(p.name)}</span>
          <h2>{p.name}</h2>
          <p><Icon name="building-2" />{p.clinic}</p>
          <p><Icon name="stethoscope" />{p.specialty}</p>
          <span className="badge" data-tone="brand">{p.otherDirs ? `Also in ${p.otherDirs} other director${p.otherDirs > 1 ? "ies" : "y"}` : "Only in your directory"}</span>
        </div>
        <section className="pv-s"><h3>Total referrals</h3><span className="an-big">{t}</span><span className="an-sub" style={{ textTransform: "capitalize" }}>{rangeLabel}</span></section>
        <section className="pv-s">
          <h3>Appointment outcomes</h3>
          <div className="an-os">
            <div><b>{o.completed}</b><span><i className="an-c"></i>Completed</span></div>
            <div><b>{o.scheduled}</b><span><i className="an-s"></i>Scheduled</span></div>
            <div><b>{o.noShow + o.cancelled}</b><span><i className="an-n"></i>No-show</span></div>
          </div>
          {t > 0 && <OutcomeBar o={o} lg label={false} />}
        </section>
        <section className="pv-s">
          <h3>Through your directory</h3>
          <span className="an-big">{all ? `${pct(t, all)}%` : "—"}</span>
          <span className="an-sub">{all ? `${t} of ${all} referrals.${p.otherDirRefs ? " The rest came through other directories." : ""}` : "No referrals yet."}</span>
          {all > 0 && <div className="an-bar lg"><i className="an-s" style={{ width: `${pct(t, all)}%` }}></i><i className="an-o" style={{ width: `${100 - pct(t, all)}%` }}></i></div>}
        </section>
      </div>
      <div className="pv-r">
        <div className="pv-rh">
          <div>
            <h2>Referral source <span className="badge">{p.byAttorney.length}</span></h2>
            <p>{t ? `Share of this provider’s ${t} referrals, by attorney` : "No referrals in this range"}</p>
          </div>
          <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="pv-rb">
          {p.byAttorney.length ? (
            <>
              <div className="pv-th"><span>Attorney</span><span>Share of referrals</span><span>Referrals</span></div>
              {p.byAttorney.map((a) => (
                <div className="pv-it" key={a.attorney}>
                  <span className="who"><span className="avatar" data-size="sm" data-tone="brand">{initials(a.attorney)}</span><span><span className="nm">{a.attorney}</span><br /><span className="fm">{firmOf(a.attorney)}</span></span></span>
                  <div className="an-bar"><i className="an-s" style={{ width: `${pct(a.referrals, t)}%` }}></i></div>
                  <span className="pc">{pct(a.referrals, t)}%</span>
                  <span className="n">{a.referrals}</span>
                </div>
              ))}
            </>
          ) : (
            <div className="pm-empty" style={{ border: 0, padding: "32px 24px" }}>
              <Icon name="users" />
              <h3>No referrals yet</h3>
              <p>Referral sources appear once attorneys send patients to this provider.</p>
            </div>
          )}
        </div>
        <div className="pv-rf"><Link className="btn btn-secondary" to={`/directory/providers/${p.id}`}>View provider</Link></div>
      </div>
    </div>
  );
}

function ProvidersTab({ list }: ReturnType<typeof useAnalytics>) {
  const [params, setParams] = useSearchParams();
  const open = (id: string) => { const n = new URLSearchParams(params); n.set("p", id); setParams(n, { replace: true }); };
  const refs = list.reduce((n, p) => n + total(p.outcomes), 0);
  const ranked = [...list].sort((a, b) => total(b.outcomes) - total(a.outcomes));
  if (!list.length) return <Empty title="No providers for this specialty" text="Choose another specialty or reset the filters." />;
  return (
    <>
      <div className="an-top">
        <p className="an-sum"><b>{refs}</b> referrals across <b>{list.length}</b> providers</p>
        <div className="an-leg"><span><i className="an-c"></i>Completed</span><span><i className="an-s"></i>Scheduled</span><span><i className="an-n"></i>No-show</span></div>
      </div>
      <div className="table-card">
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Referrals by provider">
          <table className="table">
            <caption className="sr-only">Referrals by provider</caption>
            <thead>
              <tr><th scope="col"><Icon name="user" /> Provider</th><th scope="col"><Icon name="stethoscope" /> Specialty</th><th scope="col"><Icon name="users" /> Referrals</th><th scope="col"><Icon name="briefcase" /> Top referring attorney</th><th scope="col"><Icon name="activity" /> Appointment outcomes</th><th scope="col" className="col-actions"></th></tr>
            </thead>
            <tbody>
              {ranked.map((p) => {
                const t = total(p.outcomes);
                const top = p.byAttorney[0];
                return (
                  <tr key={p.id} data-interactive="" tabIndex={0} onClick={() => open(p.id)} onKeyDown={(e) => e.key === "Enter" && open(p.id)} style={{ cursor: "pointer" }}>
                    <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{initials(p.name)}</span><span className="at-cell2"><span className="an-lnk">{p.name}</span><span className="cell-secondary">{p.clinic}</span></span></div></td>
                    <td>{p.specialty}</td>
                    <td><span className="badge" data-tone={t ? "brand" : undefined}>{t}</span></td>
                    {top ? (
                      <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{initials(top.attorney)}</span><span className="at-cell2"><span>{top.attorney}</span><span className="cell-secondary">{top.referrals} referral{top.referrals === 1 ? "" : "s"}</span></span></div></td>
                    ) : <td className="cell-secondary">—</td>}
                    <td>{t ? <OutcomeBar o={p.outcomes} label={false} /> : <span className="an-dim">No appointments yet</span>}</td>
                    <td className="hx-act"><button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Open ${p.name}`}><Icon name="chevron-right" /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function AttorneysTab({ attorneys }: ReturnType<typeof useAnalytics>) {
  const active = attorneys.length;
  if (!active) return <Empty title="No attorney referrals in this range" text="Try a longer date range or another specialty." />;
  return (
    <>
      <div className="an-top"><p className="an-sum"><b>{active}</b> of <b>{ATTORNEYS_TOTAL}</b> attorneys sent at least one referral to your directory in this range. <b>{ATTORNEYS_TOTAL - active}</b> did not.</p></div>
      <div className="table-card">
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Attorney engagement">
          <table className="table">
            <caption className="sr-only">Attorney engagement</caption>
            <thead><tr><th scope="col"><Icon name="briefcase" /> Attorney</th><th scope="col"><Icon name="users" /> Referrals sent</th><th scope="col"><Icon name="calendar" /> Last referral</th></tr></thead>
            <tbody>
              {attorneys.map((a) => (
                <tr key={a.name}>
                  <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{initials(a.name)}</span><span className="at-cell2"><span>{a.name}</span><span className="cell-secondary">{a.firm}</span></span></div></td>
                  <td><span className="badge" data-tone="brand">{a.referrals}</span></td>
                  <td className="cell-secondary">{a.last}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <TotalsNote>Active attorney means at least one referral in the date range.</TotalsNote>
    </>
  );
}

function DirectoriesTab({ list }: ReturnType<typeof useAnalytics>) {
  const multi = list.filter((p) => p.otherDirs > 0);
  const y = multi.reduce((n, p) => n + total(p.outcomes), 0);
  const all = y + multi.reduce((n, p) => n + p.otherDirRefs, 0);
  if (!multi.length) return <Empty title="No provider is in another directory" text="When one of your providers is also listed in another directory, you can compare where their referrals came from here." />;
  return (
    <>
      <div className="an-top">
        <p className="an-sum"><b>{multi.length}</b> of your providers are also listed in other directories. <b>{pct(y, all)}%</b> of their referrals ({y} of {all}) came through yours.</p>
        <div className="an-leg"><span><i className="an-s"></i>Through your directory</span><span><i className="an-o"></i>Through other directories</span></div>
      </div>
      <div className="table-card">
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Your directory and other directories">
          <table className="table">
            <caption className="sr-only">Your directory and other directories</caption>
            <thead><tr><th scope="col"><Icon name="user" /> Provider</th><th scope="col"><Icon name="stethoscope" /> Specialty</th><th scope="col"><Icon name="users" /> Your directory</th><th scope="col"><Icon name="layout-grid" /> Other directories</th><th scope="col"><Icon name="trending-up" /> Share</th></tr></thead>
            <tbody>
              {multi.map((p) => {
                const t = total(p.outcomes), a = t + p.otherDirRefs;
                return (
                  <tr key={p.id}>
                    <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{initials(p.name)}</span><span className="at-cell2"><span>{p.name}</span><span className="cell-secondary">{p.clinic}</span></span></div></td>
                    <td>{p.specialty}</td>
                    <td className="an-num"><b style={{ fontWeight: 500 }}>{t}</b></td>
                    <td className="an-num">{p.otherDirRefs}</td>
                    <td><div className="an-shr"><div className="an-bar"><i className="an-s" style={{ width: `${((t / (a || 1)) * 100).toFixed(1)}%` }}></i><i className="an-o" style={{ width: `${((p.otherDirRefs / (a || 1)) * 100).toFixed(1)}%` }}></i></div><span>{pct(t, a)}% through your directory</span></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="pm-foot" style={{ marginTop: "var(--space-16)" }}><Icon name="info" /><span>Only providers listed in more than one directory are shown. Other directories are not named.</span></div>
    </>
  );
}

export default function Analytics() {
  const { tab = "overview" } = useParams();
  const a = useAnalytics();
  const [params, setParams] = useSearchParams();
  if (!TABS.some(([t]) => t === tab)) return <Navigate to="/directory/analytics" replace />;
  const keep = new URLSearchParams(params);
  keep.delete("p");
  const qs = keep.toString() ? `?${keep}` : "";
  const drawer = tab === "providers" ? a.list.find((p) => p.id === params.get("p")) : undefined;

  return (
    <>
      <DesignStyles board="DN-13-Overview" extra={["DN-02-Provider-detail"]} />
      <DirectoryShell
        overlay={drawer && <ProviderDrawer key={drawer.id} p={drawer} rangeLabel={a.rangeLabel} onClose={() => setParams(keep, { replace: true })} />}
      >
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Analytics &amp; Reporting</h1></div>
          </div>
          <div className="an-tabs tab-row">
            <div className="tabs" data-variant="underline" role="tablist" aria-label="Analytics">
              {TABS.map(([t, l]) => (
                <Link key={t} role="tab" className="tab" to={`/directory/analytics${t === "overview" ? "" : `/${t}`}${qs}`} aria-selected={tab === t}>{l}</Link>
              ))}
            </div>
          </div>
          {a.filters}
          {tab === "overview" && <Overview {...a} />}
          {tab === "providers" && <ProvidersTab {...a} />}
          {tab === "attorneys" && <AttorneysTab {...a} />}
          {tab === "directories" && <DirectoriesTab {...a} />}
          {tab === "providers" && <div style={{ marginTop: "var(--space-16)" }}><TotalsNote /></div>}
        </main>
      </DirectoryShell>
    </>
  );
}
