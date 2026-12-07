/* Derived feeds for the Review pages (Notifications, Approvals, Documents to review), built from live patient data. */
import { useSyncExternalStore } from "react";
import { DIRECTORY, TODAY, addDays, fmtShort, treatmentsOf, type CaseItem, type Patient, type RecordDoc, type Request, type Treatment } from "./patients-data";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Nov 17" / "Today" → a date in the prototype's year. */
export function dayOf(s: string | undefined): Date {
  if (!s || /today|just now/i.test(s)) return TODAY;
  const m = s.match(/([A-Z][a-z]{2}) (\d{1,2})/);
  if (!m) return TODAY;
  return new Date(2026, MON.indexOf(m[1]), Number(m[2]));
}
export const daysBefore = (d: Date) => Math.max(0, Math.round((+TODAY - +d) / 864e5));
export const agoText = (d: Date) => {
  const n = daysBefore(d);
  return n === 0 ? "Today" : n === 1 ? "1 day ago" : `${n} days ago`;
};

/** Stable small hash, used for avatar colours and demo times. */
export const hashOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const pcOf = (name: string) => String(hashOf(name) % 6);
const TIMES = ["8:55 AM", "9:20 AM", "10:42 AM", "11:05 AM", "1:15 PM", "2:40 PM", "3:10 PM", "4:32 PM"];
export const timeOf = (id: string) => TIMES[hashOf(id) % TIMES.length];

/* ---------------- Documents to review ---------------- */

export type DocKind = "Referral" | "Order" | "Visit notes" | "Bill" | "Imaging";

export function docKindOf(title: string): DocKind {
  if (/referral/i.test(title)) return "Referral";
  if (/order/i.test(title)) return "Order";
  if (/bill|invoice/i.test(title)) return "Bill";
  if (/mri|x-ray|ct |imaging|scan|report|\.dcm$/i.test(title)) return "Imaging";
  return "Visit notes";
}

export interface ReviewDoc {
  p: Patient;
  c: CaseItem;
  t: Treatment;
  r: RecordDoc;
  kind: DocKind;
  at: Date;
  time: string;
  pending: boolean;
}

export function reviewDocs(patients: Patient[]): ReviewDoc[] {
  return patients
    .flatMap((p) =>
      treatmentsOf(p).flatMap(({ c, t }) =>
        t.data.records
          .filter((r) => r.byRole !== "Attorney" && !/police/i.test(r.title))
          .map((r) => ({ p, c, t, r, kind: docKindOf(r.title), at: dayOf(r.uploaded), time: timeOf(r.id), pending: r.tag === "Untagged" })),
      ),
    )
    .sort((a, b) => +b.at - +a.at || a.time.localeCompare(b.time));
}

/* ---------------- Approvals ---------------- */

export interface ApprovalRow {
  p: Patient;
  t: Treatment;
  r: Request;
  provider: string;
  at: Date;
  waiting: number;
}

const DECIDED = ["Approved", "Rejected", "Completed", "Shipped", "Assigned to facility"];

export function approvalRows(patients: Patient[]) {
  const all = patients.flatMap((p) =>
    treatmentsOf(p).flatMap(({ t }) =>
      t.data.requests.map((r) => {
        const at = dayOf(r.on);
        return { p, t, r, provider: r.byRole === "Provider" ? r.by : r.to, at, waiting: daysBefore(at) };
      }),
    ),
  );
  return {
    waiting: all.filter((x) => x.r.act === "decide"),
    decided: all.filter((x) => !x.r.act && x.r.byRole === "Provider" && DECIDED.includes(x.r.status)),
  };
}

/* ---------------- Notifications ---------------- */

export interface Update {
  id: string;
  who: string;
  initials: string;
  msg: string;
  at: Date;
  time: string;
  go: string;
}

const initials = (n: string) => n.replace(/^Dr\. /, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
const noExt = (s: string) => s.replace(/\.[a-z]+$/i, "");

export function updatesOf(patients: Patient[]): Update[] {
  const out: Update[] = [];
  for (const p of patients) {
    if (p.status === "Invited" && p.invitedOn) {
      out.push({ id: `inv-${p.id}`, who: "Case Watch", initials: "CW", msg: `Invite sent to ${p.name}. They join once they accept it in the app.`, at: dayOf(p.invitedOn), time: "", go: `/patients/${p.id}` });
    }
    for (const { t } of treatmentsOf(p)) {
      const go = `/patients/${p.id}?t=${t.id}`;
      for (const r of t.data.records) {
        if (r.byRole === "Attorney") continue;
        out.push({
          id: `doc-${t.id}-${r.id}`, who: r.by, initials: r.byInitials, at: dayOf(r.uploaded), time: "",
          msg: r.tag === "Untagged" ? `Uploaded ${noExt(r.title)} for ${p.name}. Document waiting for review.` : `Uploaded ${noExt(r.title)} for ${p.name}. Filed under ${r.tag}.`,
          go: r.tag === "Untagged" ? `/documents-to-review/${p.id}/${t.id}/${r.id}` : `${go}&tab=records`,
        });
      }
      for (const r of t.data.requests) {
        if (r.byRole !== "Provider") continue;
        const what = r.title.charAt(0).toLowerCase() + r.title.slice(1);
        if (r.act === "decide")
          out.push({ id: `req-${t.id}-${r.id}`, who: r.by, initials: initials(r.by), at: dayOf(r.on), time: "", msg: `Requested approval for ${what} for ${p.name}. The patient is notified only after you approve.`, go: `${go}&tab=approvals&req=${encodeURIComponent(r.id)}` });
        else if (r.status === "Shipped")
          out.push({ id: `ship-${t.id}-${r.id}`, who: "MedSupply Direct", initials: "MS", at: dayOf(r.toSub || r.on), time: "", msg: `Shipped the ${what} for ${p.name}. ${r.nextSub ? `${r.next} ${r.nextSub.toLowerCase()}.` : ""}`.trim(), go: `${go}&tab=approvals&req=${encodeURIComponent(r.id)}` });
      }
      for (const a of t.data.appointments) {
        const d = dayOf(a.date.replace(/^\w+, /, ""));
        if (a.status === "Attended" && daysBefore(d) <= 14)
          out.push({ id: `chk-${t.id}-${a.date}`, who: p.name, initials: p.initials, at: d, time: "", msg: `Checked in at ${a.provider}. ${a.checkin === "QR code" ? "QR check-in" : a.checkin ?? "Check-in"} for a ${a.type.toLowerCase()} visit.`, go: `${go}&tab=appointments` });
        if (a.status === "Upcoming" && /booked by provider/i.test(a.note ?? ""))
          out.push({ id: `bk-${t.id}-${a.date}`, who: a.provider, initials: initials(a.provider), at: addDays(TODAY, -(hashOf(a.date) % 3)), time: "", msg: `Booked a ${a.type.toLowerCase()}${/visit|consult|mri|x-ray|scan|evaluation/i.test(a.type) ? "" : " visit"} for ${p.name} on ${fmtShort(dayOf(a.date.replace(/^\w+, /, "")))}. Appointment confirmed.`, go: `${go}&tab=appointments` });
      }
    }
  }
  return out
    .filter((u) => daysBefore(u.at) <= 10 && +u.at <= +TODAY)
    .map((u) => {
      const n = daysBefore(u.at);
      const h = hashOf(u.id);
      return { ...u, time: n === 0 ? `${1 + (h % 9)}h ago` : n === 1 ? `${15 + (h % 9)}h ago` : fmtShort(u.at) };
    })
    .sort((a, b) => +b.at - +a.at || hashOf(a.id) % 9 - (hashOf(b.id) % 9));
}

/** Provider names a request form can pick, by specialty. */
export const SPECIALTIES = ["Pain management", "Orthopedics", "Neurology", "Physical therapy", "Chiropractic"];
export const providersFor = (sp: string) => DIRECTORY.filter((d) => d.sp === sp && d.tier !== "none").map((d) => d.name);
export const FACILITIES = ["Houston Imaging Partners", "Austin Imaging Group"];
export const BODY_PARTS = ["Cervical spine", "Lumbar spine", "Thoracic spine", "Left shoulder", "Right shoulder", "Left knee", "Right knee", "Other"];

/* ---------------- Per-session UI memory (read / completed), shared across pages ---------------- */

const store = new Map<string, Set<string>>();
const subs = new Set<() => void>();
let version = 0;
export function useIdSet(key: string): [Set<string>, (ids: string[], on: boolean) => void] {
  useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => version);
  const set = store.get(key) ?? new Set<string>();
  const change = (ids: string[], on: boolean) => {
    const next = new Set(store.get(key) ?? []);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    store.set(key, next);
    version++;
    subs.forEach((f) => f());
  };
  return [set, change];
}
