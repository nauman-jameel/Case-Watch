import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { DirectoryShell } from "../../components/DirectoryShell";
import { ConfirmDialog, EmptyArt, Locations, OutcomeBar, ProviderDialog, statusTone } from "../../components/directory";
import { PopoverMenu } from "../../components/controls";
import { Toast } from "../../components/auth";
import { DesignStyles, Icon } from "../../design/DesignStyles";
import { useDirectory } from "../../lib/directory-context";
import { SPECIALTIES, initials, total, type Provider, type ProviderStatus } from "../../lib/directory-data";

type Dlg = { kind: "add" } | { kind: "edit" | "disable" | "enable" | "remove"; id: string } | null;
interface ToastMsg { title: string; text?: string }

/** Add, edit, disable, enable and remove, shared by the list and the provider page. */
export function useProviderActions(after?: { removed?: () => void; added?: (p: Provider) => void }) {
  const dir = useDirectory();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const close = () => setDlg(null);
  const target = dlg && dlg.kind !== "add" ? dir.byId(dlg.id) : undefined;
  const emails = (except?: string) => dir.providers.filter((p) => p.id !== except).map((p) => p.email.toLowerCase());

  let node: React.ReactNode = null;
  if (dlg?.kind === "add") {
    node = (
      <ProviderDialog
        existingEmails={emails()}
        onClose={close}
        onSave={(v) => {
          const np = dir.addProvider(v);
          close();
          setToast({ title: `${np.name} added`, text: "Invitation sent. Attorneys see this provider as B-tier." });
          after?.added?.(np);
        }}
      />
    );
  } else if (dlg?.kind === "edit" && target) {
    node = <ProviderDialog initial={target} existingEmails={emails(target.id)} onClose={close} onSave={(v) => { dir.updateProvider(target.id, v); close(); setToast({ title: "Changes saved" }); }} />;
  } else if (dlg && dlg.kind !== "edit" && target) {
    const kind = dlg.kind;
    node = (
      <ConfirmDialog
        kind={kind}
        p={target}
        onClose={close}
        onConfirm={() => {
          close();
          if (kind === "remove") { dir.removeProvider(target.id); setToast({ title: `${target.name} removed` }); after?.removed?.(); }
          else { dir.setStatus(target.id, kind === "disable" ? "Disabled" : "Active"); setToast({ title: `${target.name} ${kind === "disable" ? "disabled" : "enabled"}` }); }
        }}
      />
    );
  }
  const overlay = (
    <>
      {node}
      {toast && <Toast title={toast.title} text={toast.text} onClose={() => setToast(null)} />}
    </>
  );
  return { open: setDlg, overlay, toast: (t: ToastMsg) => setToast(t) };
}

const TABS: ProviderStatus[] = ["Active", "Invited", "Disabled"];

function Row({ p, act }: { p: Provider; act: ReturnType<typeof useProviderActions>; }) {
  const navigate = useNavigate();
  const items = [
    { label: "View provider", icon: "eye", onClick: () => navigate(`/directory/providers/${p.id}`) },
    { label: "Edit provider", icon: "pencil", onClick: () => act.open({ kind: "edit", id: p.id }) },
    ...(p.status === "Invited" ? [{ label: "Resend invite", icon: "send", onClick: () => act.toast({ title: "Invite resent", text: `Sent to ${p.email}` }) }] : []),
    ...(p.status === "Disabled" ? [{ label: "Enable provider", icon: "check", onClick: () => act.open({ kind: "enable", id: p.id }) }] : []),
    ...(p.status === "Active" ? [{ label: "Disable provider", icon: "lock", onClick: () => act.open({ kind: "disable", id: p.id }) }] : []),
    { label: "Remove from directory", icon: "trash", danger: true, onClick: () => act.open({ kind: "remove", id: p.id }) },
  ];
  const refs = total(p.outcomes);
  return (
    <tr className="pl-item" data-st={p.status} onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button,.menu,label")) navigate(`/directory/providers/${p.id}`); }} style={{ cursor: "pointer" }}>
      <td>
        <div className="cell-primary">
          <span className="avatar" data-size="sm" data-tone="brand">{initials(p.name)}</span>
          <span className="at-cell2"><Link className="pl-name" to={`/directory/providers/${p.id}`}>{p.name}</Link><span className="cell-secondary">{p.clinic}</span></span>
        </div>
      </td>
      <td>{p.specialty}</td>
      <td><Locations p={p} /></td>
      <td><span className="badge" data-tone={refs ? "brand" : undefined}>{refs}</span></td>
      <td><span className="badge" data-tone={statusTone(p.status)}>{p.status}</span></td>
      <td>{p.status === "Invited" ? <span className="cell-secondary">No referrals yet</span> : <OutcomeBar o={p.outcomes} />}</td>
      <td className="hx-act">
        <PopoverMenu
          className="pl-act"
          items={items}
          trigger={(open, toggle) => (
            <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${p.name}`} onClick={toggle}>
              <Icon name="ellipsis" />
            </button>
          )}
        />
      </td>
    </tr>
  );
}

export default function Providers() {
  const { providers } = useDirectory();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get("tab") as ProviderStatus) ? params.get("tab") : "Active") as ProviderStatus;
  const [sp, setSp] = useState("");
  const [loc, setLoc] = useState("");
  const [q, setQ] = useState("");
  const act = useProviderActions();
  const location = useLocation();
  useEffect(() => {
    const t = (location.state as { toast?: ToastMsg } | null)?.toast;
    if (t) {
      act.toast(t);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.state]);

  const cities = useMemo(() => [...new Set(providers.flatMap((p) => p.locations.map((l) => l.city)))].sort(), [providers]);
  const counts = (s: ProviderStatus) => providers.filter((p) => p.status === s).length;
  const ql = q.trim().toLowerCase();
  const rows = providers
    .filter((p) => p.status === tab)
    .filter((p) => !sp || p.specialty === sp)
    .filter((p) => !loc || p.locations.some((l) => l.city === loc))
    .filter((p) => !ql || `${p.name} ${p.clinic} ${p.specialty} ${p.locations.map((l) => l.city).join(" ")}`.toLowerCase().includes(ql))
    .sort((a, b) => total(b.outcomes) - total(a.outcomes));
  const filtered = !!(sp || loc || ql);

  return (
    <>
      <DesignStyles board="DM-01-Providers-list" />
      <DirectoryShell overlay={act.overlay}>
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div className="v2-row"><h1 className="page-title" style={{ font: "var(--text-display)", fontSize: 21 }}>Providers</h1></div>
            {providers.length > 0 && (
              <div className="page-actions">
                <span className="tooltip-wrap" data-placement="bottom">
                  <Link className="icon-btn btn-ghost" to="/directory/providers/import" aria-label="Import providers from CSV"><Icon name="upload" /></Link>
                  <span className="tooltip" role="tooltip">Import providers from CSV</span>
                </span>
                <button type="button" className="btn btn-primary" onClick={() => act.open({ kind: "add" })}><Icon name="plus" /><span>Add provider</span></button>
              </div>
            )}
          </div>

          {providers.length === 0 ? (
            <div className="fl-empty">
              <EmptyArt />
              <h2>No providers yet</h2>
              <p>Add providers one by one or import a CSV file. Providers you add are listed in your directory for attorneys.</p>
              <div className="fl-actions">
                <button type="button" className="btn btn-secondary" onClick={() => navigate("/directory/providers/import")}><Icon name="upload" />Import CSV</button>
                <button type="button" className="btn btn-primary" onClick={() => act.open({ kind: "add" })}><Icon name="plus" />Add provider</button>
              </div>
            </div>
          ) : (
            <>
              <div className="pm-tabs tab-row">
                <div className="tabs" data-variant="underline" role="tablist" aria-label="Provider status">
                  {TABS.map((t) => (
                    <button key={t} type="button" role="tab" className="tab" aria-selected={tab === t} onClick={() => setParams(t === "Active" ? {} : { tab: t }, { replace: true })}>
                      {t}<span className="badge">{counts(t)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="pm-tb">
                <div className="select pm-spec" data-size="sm">
                  <select aria-label="Specialty" value={sp} onChange={(e) => setSp(e.target.value)}>
                    <option value="">Specialty</option>
                    {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <Icon name="chevron-down" />
                </div>
                <div className="select pm-loc" data-size="sm">
                  <select aria-label="Location" value={loc} onChange={(e) => setLoc(e.target.value)}>
                    <option value="">Location</option>
                    {cities.map((c) => <option key={c}>{c}</option>)}
                  </select>
                  <Icon name="chevron-down" />
                </div>
                <div className="input rv-search" data-size="sm">
                  <Icon name="search" />
                  <input type="search" placeholder="Search providers" aria-label="Search providers" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                {filtered && <button type="button" className="btn btn-ghost" data-size="sm" onClick={() => { setSp(""); setLoc(""); setQ(""); }}>Reset</button>}
              </div>

              {rows.length ? (
                <div className="pl-list pm-list">
                  <div className="table-card">
                    <div className="table-scroll" role="region" aria-label="Providers">
                      <table className="table">
                        <caption className="sr-only">Providers</caption>
                        <thead>
                          <tr>
                            <th scope="col"><Icon name="stethoscope" /> Provider</th>
                            <th scope="col"><Icon name="activity" /> Specialty</th>
                            <th scope="col"><Icon name="map-pin" /> Location</th>
                            <th scope="col"><Icon name="users" /> Referrals</th>
                            <th scope="col"><Icon name="circle-check" /> Status</th>
                            <th scope="col"><Icon name="activity" /> Appointment outcomes</th>
                            <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
                          </tr>
                        </thead>
                        <tbody>{rows.map((p) => <Row key={p.id} p={p} act={act} />)}</tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="fl-empty pm-none">
                  <EmptyArt />
                  {filtered ? (
                    <>
                      <h2>No providers match {ql ? `“${q.trim()}”` : "these filters"}</h2>
                      <p>Check the spelling or try another name, clinic or city.</p>
                      <div className="fl-actions"><button type="button" className="btn btn-secondary" onClick={() => { setSp(""); setLoc(""); setQ(""); }}>Clear filters</button></div>
                    </>
                  ) : (
                    <>
                      <h2>No {tab.toLowerCase()} providers</h2>
                      <p>{tab === "Invited" ? "Providers you add appear here until they join Case Watch." : tab === "Disabled" ? "Providers you disable are hidden from attorneys and appear here." : "Add a provider to list them in your directory."}</p>
                    </>
                  )}
                </div>
              )}
              <div className="rv-foot">
                <span className="pm-count">Viewing {rows.length ? `1-${rows.length}` : 0} of {rows.length} results</span>
                <div className="rv-pager"><button type="button" aria-current="page">1</button></div>
              </div>
            </>
          )}
        </main>
      </DirectoryShell>
    </>
  );
}
