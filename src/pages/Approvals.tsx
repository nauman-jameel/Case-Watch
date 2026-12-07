/* Approvals, ported from the design board FL-AP01-Approvals. Rows open the request in the patient's Approvals tab. */
import { useMemo, useRef, useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { RvDropdown } from "../components/controls";
import { DesignStyles, Icon } from "../design/DesignStyles";
import { usePatients } from "../lib/patients-context";
import { fmtShort } from "../lib/patients-data";
import { approvalRows, pcOf, type ApprovalRow } from "../lib/review-data";

const ICON: Record<string, string> = { Referral: "arrow-right", Procedure: "calendar", Order: "inbox" };

/** The design's single-choice sort menu (.rv-dd.dr-sort). */
export function RvSort<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", away);
    return () => window.removeEventListener("mousedown", away);
  }, [open]);
  return (
    <div ref={ref} className={`rv-dd dr-sort${open ? " is-open" : ""}`}>
      <button type="button" className="rv-dd-t" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="rv-dd-l">Sort</span>
        <span className="rv-dd-v">{options.find(([v]) => v === value)?.[1]}</span>
        <Icon name="chevron-down" />
      </button>
      <div className="rv-dd-m" role="listbox" aria-label="Sort">
        {options.map(([v, l]) => (
          <label className="rv-dd-o" key={v}>
            <input type="radio" name="dr-sort" checked={value === v} onChange={() => { onChange(v); setOpen(false); }} />
            <span>{l}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export default function Approvals() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { patients } = usePatients();
  const tab = params.get("tab") === "decided" ? "decided" : "waiting";
  const [who, setWho] = useState<string[]>([]);
  const [prov, setProv] = useState<string[]>([]);
  const [type, setType] = useState<string[]>([]);
  const [sort, setSort] = useState<"old" | "new">("old");
  const [q, setQ] = useState("");

  const rows = useMemo(() => approvalRows(patients), [patients]);
  const base = tab === "waiting" ? rows.waiting : rows.decided;
  const qq = q.trim().toLowerCase();
  const list = base
    .filter((x) => (!who.length || who.includes(x.p.name)) && (!prov.length || prov.includes(x.provider)) && (!type.length || type.includes(x.r.type)))
    .filter((x) => !qq || `${x.r.title} ${x.r.id} ${x.p.name} ${x.provider}`.toLowerCase().includes(qq))
    .sort((a, b) => (sort === "old" ? +a.at - +b.at : +b.at - +a.at));

  const setTab = (t: "waiting" | "decided") => {
    const next = new URLSearchParams(params);
    if (t === "waiting") next.delete("tab");
    else next.set("tab", t);
    setParams(next, { replace: true });
  };
  const open = (x: ApprovalRow) => navigate(`/patients/${x.p.id}?t=${x.t.id}&tab=approvals&req=${encodeURIComponent(x.r.id)}`);
  const uniq = (xs: string[]) => [...new Set(xs)].sort();

  return (
    <>
      <DesignStyles board="FL-AP01-Approvals" />
      <AppShell>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Approvals</h1></div>
          </div>

          <div className="tab-row">
            <div className="tabs" data-variant="underline" role="tablist" aria-label="Approval status">
              <button type="button" role="tab" className="tab" aria-selected={tab === "waiting"} onClick={() => setTab("waiting")}>Waiting on you<span className="badge">{rows.waiting.length}</span></button>
              <button type="button" role="tab" className="tab" aria-selected={tab === "decided"} onClick={() => setTab("decided")}>Decided<span className="badge">{rows.decided.length}</span></button>
            </div>
          </div>

          <div className="rv-toolbar">
            <RvDropdown label="Patient" options={uniq(base.map((x) => x.p.name))} value={who} onChange={setWho} />
            <RvDropdown label="Provider" options={uniq(base.map((x) => x.provider))} value={prov} onChange={setProv} />
            <RvDropdown label="Type" options={["Order", "Referral", "Procedure"]} value={type} onChange={setType} />
            <RvSort value={sort} options={[["new", "Latest first"], ["old", tab === "waiting" ? "Waiting longest" : "Oldest first"]]} onChange={setSort} />
            <div className="input rv-search" data-size="sm">
              <Icon name="search" />
              <input type="search" placeholder="Search requests" aria-label="Search requests" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>

          {list.length ? (
            <div className="list dr-list">
              <div className="list-body">
                {list.map((x) => (
                  <div key={`${x.t.id}${x.r.id}`} className="list-row dr-grid" data-interactive="" tabIndex={0} onClick={() => open(x)} onKeyDown={(e) => e.key === "Enter" && open(x)}>
                    <span className="dr-doc">
                      <span className="ap-ic"><Icon name={ICON[x.r.type]} /></span>
                      <span className="dr-2"><b>{x.r.title}</b><span>{x.r.type} · {x.r.id}</span></span>
                    </span>
                    <span className="dr-p">
                      <span className="avatar" data-size="sm" data-pc={pcOf(x.p.name)}>{x.p.initials}</span>
                      <span className="dr-2"><b>{x.p.name}</b><span>Patient</span></span>
                    </span>
                    <span className="dr-p">
                      <span className="avatar" data-size="sm" data-pc={pcOf(x.provider)}>{x.provider.replace(/^Dr\. /, "").split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                      <span className="dr-2"><b>{x.provider}</b><span>{/Imaging|Supply|Direct/.test(x.provider) ? "Facility" : "Provider"}</span></span>
                    </span>
                    <span><span className="tag-status" data-tone={x.r.tone}>{x.r.status}</span></span>
                    <span className="dr-2 dr-rc">
                      {tab === "waiting" ? (
                        <b className="ap-age" data-t={x.waiting >= 5 ? "r" : x.waiting >= 2 ? "y" : ""}>{x.waiting === 0 ? "Today" : `Waiting ${x.waiting} day${x.waiting > 1 ? "s" : ""}`}</b>
                      ) : (
                        <b className="ap-age" data-t="">{x.r.next || x.r.status}</b>
                      )}
                      <span>Requested {fmtShort(x.at)}</span>
                    </span>
                    <span className="dr-open" aria-hidden="true" style={{ display: "grid", placeItems: "center", color: "var(--fg-muted)" }}><Icon name="chevron-right" /></span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="od-clear" role="status" style={{ padding: "64px 0" }}>
              <span className="od-clear-ic" aria-hidden="true">
                <span className="od-clear-ring"></span>
                <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"></circle><path d="M15 24.5l6 6 12-13"></path></svg>
              </span>
              <h3>{who.length || prov.length || type.length || q ? "Nothing matches these filters" : tab === "waiting" ? "No approvals waiting" : "Nothing decided yet"}</h3>
              <p>{tab === "waiting" ? "Referrals, orders and procedures that need your decision show up here." : "Requests you approve or reject move here."}</p>
            </div>
          )}
        </main>
      </AppShell>
    </>
  );
}
