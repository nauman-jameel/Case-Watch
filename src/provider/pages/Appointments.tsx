/* Appointments across all patients, ported from AP-01-Appointments (range, type, status and patient filters, search)
   and AP-02-Appointments-row-actions (row menu). Rows and menus use the appointment dialogs. */
import { useCallback, useMemo, useRef, useState } from "react";
import { ProviderShell } from "../Shell";
import { DesignStyles, Icon, RvDropdown, useEscape, useOutsideClose } from "../ui";
import { useProvider } from "../store";
import { APPT_STATUSES, APPT_TYPES, TODAY, addDays, fmtDay, parse, sortAppts, type Appointment } from "../data";
import { APPT_DIALOG_BOARDS, CreateAppointmentDialog, useApptDialogs, useApptToast } from "../dialogs/appointments";
import { ApptCard } from "./patients/PatientProfile";

const RANGES = ["Today", "This week", "Next 30 days", "Past"] as const;
type Range = (typeof RANGES)[number];

/** Single-choice version of the board's .rv-dd: the trigger shows the chosen range (AP-01 "This week"). */
function RangeDropdown({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  useEscape(close, open);
  return (
    <div ref={ref} className={`rv-dd${open ? " is-open" : ""}`}>
      <button type="button" className="rv-dd-t" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="rv-dd-l">{value}</span><span className="rv-dd-v"></span><Icon name="chevron-down" />
      </button>
      <div className="rv-dd-m" role="listbox" aria-label="Date range">
        {RANGES.map((r) => (
          <label className="rv-dd-o" key={r}>
            <input type="checkbox" checked={value === r} onChange={() => { onChange(r); setOpen(false); }} />
            <span>{r}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function inRange(a: Appointment, r: Range) {
  if (r === "Today") return a.date === TODAY;
  if (r === "Past") return a.date < TODAY;
  if (r === "Next 30 days") return a.date >= TODAY && a.date <= addDays(TODAY, 30);
  const sunday = addDays(TODAY, (7 - parse(TODAY).getDay()) % 7);
  return a.date >= TODAY && a.date <= sunday;
}

export function Appointments() {
  const ctx = useProvider();
  const [toast, showToast] = useApptToast();
  const [node, openAppt] = useApptDialogs(showToast);
  const [creating, setCreating] = useState(false);
  const [range, setRange] = useState<Range>("This week");
  const [types, setTypes] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [pts, setPts] = useState<string[]>([]);
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const list = ctx.appointments
      .filter((a) => {
        const p = ctx.patient(a.patientId);
        return inRange(a, range) && (!types.length || types.includes(a.type)) && (!statuses.length || statuses.includes(a.status))
          && (!pts.length || (p && pts.includes(p.name))) && (!ql || `${p?.name ?? ""} ${a.type} ${a.time}`.toLowerCase().includes(ql));
      })
      .sort(sortAppts);
    if (range === "Past") list.reverse();
    const out: { day: string; items: Appointment[] }[] = [];
    for (const a of list) {
      const g = out[out.length - 1];
      if (g && g.day === a.date) g.items.push(a);
      else out.push({ day: a.date, items: [a] });
    }
    if (range === "Past") out.forEach((g) => g.items.reverse());
    return out;
  }, [ctx, range, types, statuses, pts, q]);

  return (
    <>
      <DesignStyles board="AP-01-Appointments" extra={[...APPT_DIALOG_BOARDS, "AP-02-Appointments-row-actions"]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: 24 }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Appointments</h1></div>
            <div className="page-actions">
              <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Icon name="calendar-plus" />Create appointment</button>
            </div>
          </div>
          <div className="rv-toolbar">
            <RangeDropdown value={range} onChange={setRange} />
            <RvDropdown label="Type" options={[...APPT_TYPES]} value={types} onChange={setTypes} />
            <RvDropdown label="Status" options={[...APPT_STATUSES]} value={statuses} onChange={setStatuses} />
            <RvDropdown label="Patient" options={ctx.patients.map((p) => p.name)} value={pts} onChange={setPts} />
            <div className="input rv-search" data-size="sm">
              <Icon name="search" />
              <input type="search" placeholder="Search appointments" aria-label="Search appointments" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="ap-list">
            {groups.length === 0 && (
              <div className="ap-empty">
                <span className="ap-empty-i"><Icon name="calendar" /></span>
                <div><b>{range === "Today" ? "No appointments today" : "No appointments"}</b><span>Try a different range or filter.</span></div>
              </div>
            )}
            {groups.map((g) => (
              <div key={g.day} style={{ display: "contents" }}>
                <h3 className="ap-month">{g.day === TODAY ? `Today · ${fmtDay(g.day)}` : fmtDay(g.day)}</h3>
                <ul className="ap-ul">
                  {g.items.map((a) => {
                    const p = ctx.patient(a.patientId);
                    return <ApptCard key={a.id} a={a} onAction={openAppt} patient={p ? { name: p.name, initials: p.initials } : undefined} />;
                  })}
                </ul>
              </div>
            ))}
          </div>
        </main>
      </ProviderShell>
      {creating && <CreateAppointmentDialog onClose={() => setCreating(false)} onDone={(t) => { setCreating(false); showToast(t); }} />}
      {node}
    </>
  );
}
