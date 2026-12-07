/* Prototype data. Every treatment owns its appointments, requests, records and bills; overview, compliance,
   alerts and list summaries are derived from that data so they react to what the attorney does. */

export type TreatmentStatus = "not-started" | "assigned" | "in-treatment" | "completed";
export type PatientStatus = "Active" | "Invited" | "Deactivated";

export interface Appointment {
  date: string;
  time: string;
  provider: string;
  facility?: boolean;
  type: string;
  status: "Upcoming" | "Pending approval" | "Missed" | "Attended" | "Approved" | "Rejected";
  procedure?: string;
  checkin?: string;
  resched?: string;
  note?: string;
}

export interface Request {
  id: string;
  title: string;
  type: "Referral" | "Order" | "Procedure";
  body: string;
  by: string;
  byRole: string;
  on: string;
  status: string;
  tone: "warning" | "neutral" | "danger" | "success";
  to: string;
  toSub: string;
  urgency: "Routine" | "Urgent" | "Equipment";
  age: string;
  ageT: "" | "y" | "r" | "g";
  next: string;
  nextSub: string;
  nextT: "" | "y" | "r" | "g";
  act?: "decide" | "invite";
  records?: string;
  reason?: string;
}

export type DocTag = "Untagged" | "Medical Record" | "Bill" | "Referral" | "Imaging/Results" | "Other";

export interface RecordDoc {
  id: string;
  title: string;
  uploaded: string;
  by: string;
  byInitials: string;
  byRole: string;
  tag: DocTag;
  isNew?: boolean;
  image?: boolean;
}

export type BillStatus = "Submitted" | "Reviewed" | "Approved" | "Pending Settlement" | "Paid";

export interface Bill {
  id: string;
  title: string;
  from: string;
  dates: string;
  status: BillStatus;
  amount: number | null;
  service?: string;
  estimate?: number;
}

export interface TreatmentData {
  appointments: Appointment[];
  requests: Request[];
  records: RecordDoc[];
  bills: Bill[];
  settlement: number;
  doneTodos: string[];
}

export interface Treatment {
  id: string;
  name: string;
  provider: string;
  status: TreatmentStatus;
  since: string;
  data: TreatmentData;
}

export interface CaseItem {
  id: string;
  name: string;
  code: string;
  injury?: string;
  attention: number;
  treatments: Treatment[];
}

export interface Person {
  name: string;
  initials: string;
  role: string;
  tag?: "Assigned" | "Referral";
}

export interface Alert {
  id: string;
  sev: "red" | "amber";
  title: string;
  caseCode: string;
  treatment: string;
  treatmentId: string;
  age: string;
  action: string;
  kind: string;
  rows: [string, string][];
  note: string;
  doc: string;
  foot: [string, "primary" | "secondary"][];
}

export interface Todo {
  id: string;
  sev: "r" | "y" | "n";
  title: string;
  desc: string;
  badge?: { label: string; tone: "danger" | "warning" };
  action: string;
  done?: boolean;
  go?: { tab: "approvals" | "records" | "billing"; req?: string; bill?: string };
  toast?: string;
}

export interface Overview {
  kpis: { label: string; value: string; small: string; icon: string; t: "d" | "w" | "p" | "s" }[];
  milestones: { title: string; desc?: string; state: "done" | "current" | "upcoming" }[];
  milestoneBadge?: { label: string; tone: string };
  todos: Todo[];
}

export interface Compliance {
  label: "Off track" | "On track" | "At risk";
  tone: "danger" | "success" | "warning";
  dots: ("a" | "m" | "s")[];
  note: string;
}

export interface Patient {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  status: PatientStatus;
  cases: CaseItem[];
  providers: Person[];
  caseManager?: Person;
  /** When the app invite was sent (Invited patients). */
  invitedOn?: string;
  /* Derived by hydrate(). */
  list: { cases: string; next?: string; nextWarn?: boolean; alerts?: number; alertTone?: "brand" | "warning" | "danger" };
  compliance: Compliance;
  alerts: Alert[];
}

/** What the detail tabs read: the patient plus the selected treatment's data. */
export type PatientView = Patient &
  TreatmentData & {
    treatmentId: string;
    treatmentName: string;
    treatmentProvider: string;
    caseCode: string;
    caseName: string;
    overview: Overview;
    recordsTotal: number;
  };

/* ---------------- dates ---------------- */

export const TODAY = new Date(2026, 10, 18);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const fmtLong = (d: Date) => `${WD[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
export const fmtShort = (d: Date) => `${MON[d.getMonth()]} ${d.getDate()}`;
export const fmtWd = (d: Date) => `${WD[d.getDay()].slice(0, 3)}, ${MON[d.getMonth()]} ${d.getDate()}`;
export const parseApptDate = (s: string) => {
  const d = new Date(s.replace(/^\w+, /, ""));
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const daysBetween = (a: Date, b: Date) => Math.round((+b - +a) / 864e5);
const backToWeekday = (d: Date) => (d.getDay() === 0 ? addDays(d, -2) : d.getDay() === 6 ? addDays(d, -1) : d);
const fwdToWeekday = (d: Date) => (d.getDay() === 0 ? addDays(d, 1) : d.getDay() === 6 ? addDays(d, 2) : d);
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

function rngFor(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];

export function initialsOf(name: string) {
  return name.replace(/^Dr\.\s*/, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

/* ---------------- specialty catalogue ---------------- */

interface Cat {
  visit: string;
  rate: number;
  procs: [string, number][];
  imaging: string;
  equip: [string, number];
  refs: [string, string][];
  codes: [string, string][];
}

const CAT: Record<string, Cat> = {
  "Pain management": {
    visit: "Follow-up", rate: 350,
    procs: [["Trigger point injections", 1200], ["Medial branch block", 2600], ["Lumbar ESI", 2950], ["Cervical facet injection", 3400]],
    imaging: "MRI", equip: ["TENS unit", 480],
    refs: [["Physical therapy", "Dr. Kevin Tran"], ["Neurology consult", "Dr. Omar Haddad"]],
    codes: [["99214", "Office visit, established patient"], ["64483", "Transforaminal epidural injection"], ["20552", "Trigger point injection, 1–2 muscles"], ["J1030", "Methylprednisolone, 40 mg"]],
  },
  "Physical therapy": {
    visit: "Recurring", rate: 185,
    procs: [["Functional capacity evaluation", 650], ["Dry needling series", 900]],
    imaging: "X-ray", equip: ["Lumbar brace", 260],
    refs: [["Pain management consult", "Dr. Maria Alvarez"], ["Orthopedic consult", "Dr. Laura Chen"]],
    codes: [["97110", "Therapeutic exercise, 15 min"], ["97140", "Manual therapy, 15 min"], ["97014", "Electrical stimulation"], ["97035", "Ultrasound therapy"]],
  },
  Chiropractic: {
    visit: "Recurring", rate: 140,
    procs: [["Spinal decompression series", 1800]],
    imaging: "X-ray", equip: ["Cervical traction unit", 320],
    refs: [["Pain management consult", "Dr. Daniel Ortiz"], ["Physical therapy", "Dr. Kevin Tran"]],
    codes: [["98941", "Spinal manipulation, 3–4 regions"], ["97140", "Manual therapy, 15 min"], ["97012", "Mechanical traction"], ["99213", "Office visit, established patient"]],
  },
  Orthopedics: {
    visit: "Follow-up", rate: 420,
    procs: [["Cortisone injection", 900], ["PRP injection", 1500], ["Arthroscopy", 12500]],
    imaging: "MRI", equip: ["Hinged brace", 540],
    refs: [["Physical therapy", "Dr. Kevin Tran"], ["Pain management consult", "Dr. Maria Alvarez"]],
    codes: [["99204", "New patient visit, moderate"], ["73721", "MRI, joint of lower extremity"], ["20610", "Arthrocentesis, major joint"], ["L1833", "Knee orthosis, adjustable"]],
  },
  Neurology: {
    visit: "Follow-up", rate: 380,
    procs: [["EMG and nerve conduction study", 1650]],
    imaging: "CT scan", equip: ["Cervical collar", 120],
    refs: [["Vestibular therapy", "Dr. Kevin Tran"], ["Pain management consult", "Dr. Daniel Ortiz"]],
    codes: [["99204", "New patient visit, moderate"], ["95886", "Needle EMG, each extremity"], ["95910", "Nerve conduction studies"], ["70450", "CT head without contrast"]],
  },
};
export const catFor = (name: string) => CAT[name] ?? CAT["Physical therapy"];
export const billCodesFor = (name: string) => catFor(name).codes;

const FACILITY = "Houston Imaging Partners";
const NOT_ONBOARDED = ["Dr. Hannah Lee", "Dr. Rafael Soto", "Dr. Nina Okafor", "Westside Spine Center"];
const SUPPLY = "MedSupply Direct";

/* ---------------- treatment generator ---------------- */

interface Spec {
  id: string;
  name: string;
  provider: string;
  status: TreatmentStatus;
  region: string;
  site: string;
  pattern?: string;
  cadence?: number;
  gap?: number;
  start?: Date;
  pending?: ("procedure" | "order" | "referral")[];
  stalled?: boolean;
  untagged?: number;
  billPending?: boolean;
  settlement?: number;
}

let reqSeq = 30;
const nextReq = () => `#REQ-${String(reqSeq++).padStart(3, "0")}`;

function mkReq(p: Partial<Request> & Pick<Request, "title" | "type" | "body" | "by" | "on" | "status" | "tone" | "to">): Request {
  return { id: nextReq(), byRole: p.by === "You" ? "Attorney" : "Provider", toSub: "", urgency: "Routine", age: "", ageT: "", next: "", nextSub: "", nextT: "", ...p };
}

const TIMES = ["8:30 AM", "9:00 AM", "9:15 AM", "10:00 AM", "10:30 AM", "11:00 AM", "1:00 PM", "1:30 PM", "2:30 PM", "3:45 PM"];

export function buildTreatment(s: Spec): Treatment {
  const r = rngFor(s.id);
  const cat = catFor(s.name);
  const pi = initialsOf(s.provider);
  const appts: Appointment[] = [];
  const requests: Request[] = [];
  const records: (RecordDoc & { d: Date })[] = [];
  const bills: Bill[] = [];
  let since = fmtShort(s.start ?? TODAY);
  const docId = (() => { let n = 0; return () => `${s.id}-d${n++}`; })();
  const doc = (title: string, d: Date, tag: DocTag, by = s.provider, extra: Partial<RecordDoc> = {}) =>
    records.push({ id: docId(), title, uploaded: fmtShort(d), d, by, byInitials: by.startsWith("Jordan") ? "JC" : initialsOf(by), byRole: by === FACILITY ? "Facility" : by.startsWith("Jordan") ? "Attorney" : "Provider", tag, ...extra });

  if (s.status === "not-started" || s.status === "assigned") {
    const start = s.start ?? TODAY;
    const assignedOn = s.status === "assigned" ? start : addDays(TODAY, -4);
    since = fmtShort(assignedOn);
    if (s.status === "not-started") {
      appts.push({ date: fmtLong(start), time: pick(r, TIMES), provider: s.provider, type: "Initial/Evaluation", status: "Upcoming", note: "Referral approved" });
    }
    const waited = daysBetween(assignedOn, TODAY);
    requests.push(mkReq({
      title: s.name, type: "Referral", body: s.region, by: "You", on: fmtShort(assignedOn), status: "Approved", tone: "success", to: s.provider,
      toSub: s.status === "not-started" ? `First visit ${fmtShort(start)}` : `Assigned ${fmtShort(assignedOn)}`,
      age: `${waited} days ago`, next: s.status === "not-started" ? "First visit" : "Provider to book",
      nextSub: s.status === "not-started" ? `Booked for ${fmtShort(start)}` : `Waiting ${waited} days`, nextT: s.status === "not-started" ? "g" : waited > 5 ? "r" : "y",
    }));
    doc(`Referral letter, ${s.name}.pdf`, assignedOn, "Referral", "Jordan Cole (you)");
    return { id: s.id, name: s.name, provider: s.provider, status: s.status, since, data: { appointments: appts, requests, records: strip(records), bills, settlement: s.settlement ?? 20000, doneTodos: [] } };
  }

  /* visits */
  const pat = s.pattern ?? "aaaas";
  const past = pat.replace(/s/g, "");
  const futureCount = pat.length - past.length;
  const cad = s.cadence ?? 7;
  const last = backToWeekday(addDays(TODAY, -(s.gap ?? 3)));
  const dates = past.split("").map((_, i) => backToWeekday(addDays(last, -(past.length - 1 - i) * cad)));
  const first = dates[0];
  since = fmtShort(addDays(first, -4));
  const baseTime = pick(r, TIMES);
  const procs = cat.procs.filter(([n]) => !(/cervical/i.test(n) && !/cervical/i.test(s.site)) && !(/lumbar/i.test(n) && !/lumbar/i.test(s.site)));
  const procAt = procs.length > 1 && past.length >= 5 ? Math.floor(past.length / 2) : -1;
  const doneProc = procs[0];

  past.split("").forEach((o, i) => {
    const d = dates[i];
    const type = i === 0 ? "Initial/Evaluation" : i === procAt ? "Procedure" : i % 4 === 0 ? "Follow-up" : cat.visit;
    const time = i === 0 || type === "Procedure" ? pick(r, TIMES) : baseTime;
    if (o === "a") {
      appts.push({ date: fmtLong(d), time, provider: s.provider, type, status: "Attended", checkin: r() < 0.6 ? "QR code" : "Manual, by provider", ...(type === "Procedure" ? { procedure: doneProc[0] } : {}) });
    } else {
      const nxt = past[i + 1] === "a" && r() < 0.6 ? dates[i + 1] : null;
      appts.push({ date: fmtLong(d), time, provider: s.provider, type, status: "Missed", checkin: "Not checked in", resched: nxt ? `Rescheduled to ${fmtShort(nxt)}` : "Not rescheduled", ...(type === "Procedure" ? { procedure: doneProc[0] } : {}) });
    }
  });
  for (let k = 0; k < futureCount; k++) {
    let d = fwdToWeekday(addDays(last, (k + 1) * cad));
    if (d <= TODAY) d = fwdToWeekday(addDays(TODAY, 1 + k * cad));
    appts.push({ date: fmtLong(d), time: baseTime, provider: s.provider, type: cat.visit, status: "Upcoming", note: "Booked by provider" });
  }

  /* imaging order, done early in treatment */
  const imgName = `${cat.imaging}, ${s.site}`;
  const imgDate = past.length > 2 ? backToWeekday(addDays(dates[1], 2)) : backToWeekday(addDays(first, 3));
  if (imgDate < TODAY) {
    appts.push({ date: fmtLong(imgDate), time: pick(r, TIMES), provider: FACILITY, facility: true, type: imgName, status: "Attended", checkin: "QR code" });
    requests.push(mkReq({
      title: imgName, type: "Order", body: s.region, by: s.provider, on: fmtShort(addDays(first, 1)), status: "Completed", tone: "success", to: FACILITY,
      toSub: `Scanned ${fmtShort(imgDate)}`, urgency: "Routine", age: `${daysBetween(imgDate, TODAY)} days ago`, records: "Report uploaded", next: "Results uploaded", nextSub: fmtShort(addDays(imgDate, 2)), nextT: "g",
    }));
    doc(`${imgName} report.pdf`, addDays(imgDate, 2), "Imaging/Results", FACILITY);
    if (r() < 0.5) doc(`${cat.imaging} images, ${s.site}.dcm`, addDays(imgDate, 2), "Imaging/Results", FACILITY, { image: true });
  }

  /* equipment */
  const eqOn = backToWeekday(addDays(first, Math.min(10, cad * 2)));
  if (eqOn < TODAY) {
    const rejected = r() < 0.35;
    requests.push(mkReq(rejected
      ? { title: cat.equip[0], type: "Order", body: s.region, by: s.provider, on: fmtShort(eqOn), status: "Rejected", tone: "danger", to: "Not assigned", urgency: "Equipment", age: `${daysBetween(eqOn, TODAY)} days ago`, reason: pick(r, ["Not related to the injury", "Duplicate of an earlier order", "Not covered by the lien"]), next: "Provider to resubmit", nextSub: `Rejected ${fmtShort(addDays(eqOn, 2))}` }
      : { title: cat.equip[0], type: "Order", body: s.region, by: s.provider, on: fmtShort(eqOn), status: "Shipped", tone: "success", to: SUPPLY, toSub: `Shipped ${fmtShort(addDays(eqOn, 4))}`, urgency: "Equipment", age: `${daysBetween(addDays(eqOn, 4), TODAY)} days ago`, next: "Delivered", nextSub: fmtShort(addDays(eqOn, 7)), nextT: "g" }));
  }

  /* outgoing referral */
  if (past.length >= 3) {
    const [refName, refTo] = cat.refs[0];
    const on = backToWeekday(addDays(dates[2], 1));
    const invite = r() < 0.3;
    /* Invites go to providers not on Case Watch yet (never to one already treating patients). */
    const newcomer = pick(r, NOT_ONBOARDED);
    requests.push(mkReq(invite
      ? { title: refName, type: "Referral", body: s.region, by: s.provider, on: fmtShort(on), status: "Awaiting onboarding", tone: "neutral", to: newcomer, toSub: `Invited ${fmtShort(on)}`, age: `Waiting ${daysBetween(on, TODAY)} days`, ageT: "y", next: "Provider to onboard", nextSub: `Invitation sent ${fmtShort(on)}`, nextT: "y", act: "invite" }
      : { title: refName, type: "Referral", body: s.region, by: s.provider, on: fmtShort(on), status: "Approved", tone: "success", to: refTo, toSub: `Approved ${fmtShort(addDays(on, 1))}`, age: `${daysBetween(on, TODAY)} days ago`, next: "Provider to book", nextSub: "Patient notified", nextT: "g" }));
  }

  /* stalled second scan */
  if (s.stalled) {
    const on = backToWeekday(addDays(TODAY, -(6 + Math.floor(r() * 5))));
    const w = daysBetween(on, TODAY);
    requests.push(mkReq({ title: `${cat.imaging === "MRI" ? "CT scan" : "MRI"}, ${s.site}`, type: "Order", body: s.region, by: s.provider, on: fmtShort(on), status: "Assigned to facility", tone: "neutral", to: FACILITY, toSub: `Assigned ${fmtShort(addDays(on, 1))}`, urgency: "Urgent", records: "2 records attached", age: `Waiting ${w} days`, ageT: "r", next: "Facility to schedule", nextSub: `No date booked in ${w} days`, nextT: "r" }));
  }

  /* pending decisions */
  for (const kind of s.pending ?? []) {
    const on = addDays(TODAY, -(1 + Math.floor(r() * 4)));
    const w = daysBetween(on, TODAY);
    const wait = { age: `Waiting ${w} day${w > 1 ? "s" : ""}`, ageT: (w > 3 ? "r" : "y") as Request["ageT"], next: "Your approval", nextSub: `Waiting ${w} day${w > 1 ? "s" : ""}`, nextT: "y" as const, act: "decide" as const, status: "Pending approval", tone: "warning" as const };
    if (kind === "procedure") {
      const proc = procs[procs.length - 1];
      const pd = fwdToWeekday(addDays(TODAY, 9 + Math.floor(r() * 7)));
      requests.push(mkReq({ ...wait, title: proc[0], type: "Procedure", body: s.region, by: s.provider, on: fmtShort(on), to: s.provider, toSub: `Proposed for ${fmtShort(pd)}`, records: "Procedure request attached" }));
      appts.push({ date: fmtLong(pd), time: pick(r, TIMES), provider: s.provider, type: "Procedure", status: "Pending approval", procedure: proc[0], note: "Waiting for your approval" });
    } else if (kind === "order") {
      requests.push(mkReq({ ...wait, title: `${cat.imaging === "MRI" ? "MRI" : "MRI"}, ${s.site} with contrast`, type: "Order", body: s.region, by: s.provider, on: fmtShort(on), to: FACILITY, toSub: "Proposed facility", urgency: r() < 0.5 ? "Urgent" : "Routine" }));
    } else {
      const [refName, refTo] = cat.refs[1];
      requests.push(mkReq({ ...wait, title: refName, type: "Referral", body: s.region, by: s.provider, on: fmtShort(on), to: refTo, toSub: `Proposed for ${fmtShort(fwdToWeekday(addDays(TODAY, 7)))}` }));
    }
  }

  /* records */
  doc("Initial evaluation.pdf", addDays(first, 1), "Medical Record");
  const attended = appts.filter((a) => a.status === "Attended" && !a.facility).map((a) => parseApptDate(a.date));
  attended.slice(-3, -1).forEach((d) => doc(`Treatment notes, ${fmtShort(d)}.pdf`, addDays(d, 1), "Medical Record"));
  if (procAt >= 0 && past[procAt] === "a") doc(`Procedure note, ${doneProc[0]}.pdf`, addDays(dates[procAt], 1), "Medical Record");
  if (s.status === "completed") doc("Discharge summary.pdf", addDays(last, 2), "Medical Record");
  const newNames = ["Progress note", "Visit summary", "Work status note", "Updated treatment plan"];
  for (let k = 0; k < (s.untagged ?? 0); k++) {
    const d = addDays(TODAY, -(k + 1));
    doc(`${newNames[k % newNames.length]}, ${fmtShort(d)}.pdf`, d, "Untagged", s.provider, { isNew: true });
  }

  /* bills: one per month of visits */
  const byMonth = new Map<number, Date[]>();
  attended.forEach((d) => byMonth.set(d.getMonth(), [...(byMonth.get(d.getMonth()) ?? []), d]));
  const months = [...byMonth.entries()].sort((a, b) => a[0] - b[0]);
  months.forEach(([m, ds], i) => {
    const sorted = ds.sort((a, b) => +a - +b);
    const proc = procAt >= 0 && past[procAt] === "a" && dates[procAt].getMonth() === m ? doneProc[1] : 0;
    const amount = sorted.length * cat.rate + proc;
    const fromEnd = months.length - 1 - i;
    const status: BillStatus =
      s.status === "completed" ? (fromEnd === 0 ? "Pending Settlement" : "Paid") : fromEnd === 0 ? "Submitted" : fromEnd === 1 ? "Reviewed" : fromEnd === 2 ? "Approved" : "Paid";
    const pendingDetails = s.billPending && fromEnd === 0 && s.status !== "completed";
    const span = sorted.length > 1 ? `${fmtShort(sorted[0])} – ${fmtShort(sorted[sorted.length - 1])}` : fmtShort(sorted[0]);
    bills.push({ id: `${s.id}-b${i}`, title: `Bill, ${MONTH[m]}.pdf`, from: s.provider, dates: pendingDetails ? "No service dates yet" : span, status, amount: pendingDetails ? null : amount, estimate: amount });
    if (pendingDetails) doc(`Bill, ${MONTH[m]}.pdf`, addDays(sorted[sorted.length - 1], 2), "Untagged", s.provider, { isNew: true });
  });
  if (imgDate < TODAY) bills.push({ id: `${s.id}-bi`, title: "Imaging bill.pdf", from: FACILITY, dates: fmtShort(imgDate), status: s.status === "completed" ? "Paid" : "Pending Settlement", amount: cat.imaging === "MRI" ? 2850 : cat.imaging === "CT scan" ? 1900 : 420 });
  bills.reverse();

  const total = bills.reduce((n, b) => n + (b.amount ?? b.estimate ?? 0), 0);
  const settlement = s.settlement ?? Math.max(15000, Math.ceil((total * (2.6 + r())) / 5000) * 5000);
  return { id: s.id, name: s.name, provider: s.provider, status: s.status, since, data: { appointments: appts, requests, records: strip(records), bills, settlement, doneTodos: [] } };
}

function strip(rs: (RecordDoc & { d: Date })[]): RecordDoc[] {
  return rs.sort((a, b) => +b.d - +a.d).map(({ d: _d, ...rest }) => rest);
}

export function emptyTreatment(id: string, name: string): Treatment {
  return { id, name, provider: "", status: "not-started", since: fmtShort(TODAY), data: { appointments: [], requests: [], records: [], bills: [], settlement: 0, doneTodos: [] } };
}

export function assignedTreatment(id: string, name: string, provider: string, region: string): Treatment {
  return buildTreatment({ id, name, provider, status: "assigned", region, site: region.toLowerCase(), start: TODAY });
}

/* ---------------- derivations ---------------- */

const isVisit = (a: Appointment) => !a.facility;
function timeline(t: Treatment) {
  const ap = t.data.appointments.map((a, i) => ({ a, i, d: parseApptDate(a.date) }));
  const past = ap.filter((x) => x.d < TODAY && (x.a.status === "Attended" || x.a.status === "Missed") && isVisit(x.a)).sort((x, y) => +x.d - +y.d);
  const booked = ap.filter((x) => x.d >= TODAY && (x.a.status === "Upcoming" || x.a.status === "Approved")).sort((x, y) => +x.d - +y.d);
  const pendingAppt = ap.filter((x) => x.a.status === "Pending approval").sort((x, y) => +x.d - +y.d);
  const attended = past.filter((x) => x.a.status === "Attended");
  return { past, booked, pendingAppt, attended, lastVisit: attended[attended.length - 1], next: booked[0] };
}

export function complianceOf(t: Treatment | undefined): Compliance {
  if (!t) return { label: "On track", tone: "success", dots: [], note: "No appointments yet." };
  const { past, booked, lastVisit } = timeline(t);
  const seq = [...past.map((x) => (x.a.status === "Attended" ? "a" : "m") as "a" | "m"), ...booked.map(() => "s" as const)].slice(-10);
  if (!past.length) return { label: "On track", tone: "success", dots: seq, note: booked.length ? `First visit booked for ${fmtShort(booked[0].d)}.` : "No visits yet." };
  const recent = past.slice(-4);
  const missed = recent.filter((x) => x.a.status === "Missed").length;
  const gap = lastVisit ? daysBetween(lastVisit.d, TODAY) : 99;
  const lastMissedNoBooking = past[past.length - 1].a.status === "Missed" && !booked.length;
  const off = t.status === "in-treatment" && (missed >= 2 || lastMissedNoBooking || gap > 21);
  const watch = !off && t.status === "in-treatment" && (missed === 1 || gap > 14);
  const a = seq.filter((x) => x === "a").length, m = seq.filter((x) => x === "m").length, s = seq.filter((x) => x === "s").length;
  return {
    label: off ? "Off track" : watch ? "At risk" : "On track",
    tone: off ? "danger" : watch ? "warning" : "success",
    dots: seq,
    note: `Last ${seq.length}, oldest to newest. ${a} attended, ${m} missed, ${s} scheduled.`,
  };
}

interface Derived { todos: Todo[]; alerts: Alert[] }

function todosAndAlerts(c: CaseItem, t: Treatment): Derived {
  const { past, booked, lastVisit, next } = timeline(t);
  const todos: Todo[] = [];
  const alerts: Alert[] = [];
  const base = { caseCode: c.code, treatment: t.name, treatmentId: t.id };
  const caseRow: [string, string] = ["Case", `${c.code} · ${c.name}`];

  if (t.status === "in-treatment" && past.length) {
    const lastPast = past[past.length - 1];
    const gap = lastVisit ? daysBetween(lastVisit.d, TODAY) : daysBetween(past[0].d, TODAY);
    const missedSince = past.filter((x) => x.a.status === "Missed" && (!lastVisit || x.d > lastVisit.d)).length;
    if ((lastPast.a.status === "Missed" && !booked.length) || gap > 14) {
      const noBooking = !booked.length;
      todos.push({
        id: "gap", sev: "r", title: noBooking ? "Schedule a follow-up" : `No visit for ${gap} days`,
        desc: noBooking ? `${t.name} visit missed ${fmtShort(lastPast.d)}, nothing booked.` : `Last visit ${lastVisit ? fmtShort(lastVisit.d) : "none"}. ${missedSince} missed since. Next is ${fmtShort(next!.d)}.`,
        badge: { label: "Overdue", tone: "danger" }, action: "Contact provider", toast: `Message sent to ${t.provider}`,
      });
      alerts.push({
        ...base, id: `${t.id}-gap`, sev: "red", title: `No visit for ${gap} days`, age: lastVisit ? `Since ${fmtShort(lastVisit.d)}` : "", action: "Contact provider", kind: "Treatment gap",
        rows: [["Last visit", lastVisit ? `${fmtShort(lastVisit.d)} · Attended` : "None"], ["Missed", lastPast.a.status === "Missed" ? `${fmtShort(lastPast.d)} · ${lastPast.a.type}` : "—"], ["Next appointment", next ? `${fmtWd(next.d)} · ${next.a.time}` : "Not booked"], ["Provider", t.provider]],
        note: `${missedSince ? `${missedSince} missed visit${missedSince > 1 ? "s" : ""} since the last attended one. ` : ""}Gaps over 21 days can weaken the case.`, doc: "", foot: [["Call patient", "secondary"], ["Contact provider", "primary"]],
      });
    }
  }

  for (const r of t.data.requests) {
    if (r.act === "decide") {
      const w = Number(r.age.match(/\d+/)?.[0] ?? 1);
      todos.push({
        id: `req-${r.id}`, sev: w > 3 ? "r" : "y", title: `Approve or decline ${r.title}`,
        desc: r.by === "You" ? `Requested by you, waiting ${w} day${w > 1 ? "s" : ""}.` : `Proposed by ${r.by}, waiting ${w} day${w > 1 ? "s" : ""}.`,
        badge: w <= 1 ? { label: "Due today", tone: "warning" } : { label: `${w} days`, tone: w > 3 ? "danger" : "warning" }, action: "Review", go: { tab: "approvals", req: r.id },
      });
      alerts.push({
        ...base, id: `${t.id}-req-${r.id}`, sev: r.type === "Procedure" || w > 3 ? "red" : "amber", title: `${r.title} is waiting on your approval`, age: `${w} day${w > 1 ? "s" : ""}`, action: "Review", kind: `${r.type} request`,
        rows: [["Requested by", r.by === "You" ? "You" : `${r.by}, ${t.name}`], ["Requested on", `${r.on}, 2026`], [r.type === "Order" ? "Facility" : "Provider", r.to], caseRow],
        note: r.type === "Procedure" ? `${r.by} recommends ${r.title.toLowerCase()} for the ${r.body.toLowerCase()} after ${past.filter((x) => x.a.status === "Attended").length} visits.` : `${r.title} for the ${r.body.toLowerCase()}. ${r.toSub}.`,
        doc: `${r.type} request, ${r.title}.pdf`, foot: [["Decline", "secondary"], ["Approve", "primary"]],
      });
    } else if (r.status === "Assigned to facility" && r.nextT === "r") {
      todos.push({ id: `chase-${r.id}`, sev: "y", title: `${r.title} not scheduled`, desc: `${r.to} hasn't booked it. ${r.age}.`, badge: { label: r.age.replace("Waiting ", ""), tone: "warning" }, action: "Send reminder", toast: `Reminder sent to ${r.to}` });
      alerts.push({
        ...base, id: `${t.id}-chase-${r.id}`, sev: "amber", title: `${r.title} approved but not scheduled`, age: r.age.replace("Waiting ", ""), action: "Remind facility", kind: "Order",
        rows: [["Ordered on", `${r.on}, 2026`], ["Facility", r.to], ["Ordered by", r.by], caseRow], note: "The facility has not booked the scan yet. A reminder asks them to schedule it with the patient.", doc: `${r.title} order.pdf`, foot: [["Change facility", "secondary"], ["Remind facility", "primary"]],
      });
    }
  }

  const untagged = t.data.records.filter((d) => d.tag === "Untagged");
  if (untagged.length) {
    const n = untagged.length;
    todos.push({ id: "tag", sev: "n", title: `Tag ${n} new upload${n > 1 ? "s" : ""}`, desc: `${untagged[0].by} uploaded ${n > 1 ? `${n} files` : "a file"}, latest on ${untagged[0].uploaded}. No type set.`, action: "Review", go: { tab: "records" } });
    alerts.push({
      ...base, id: `${t.id}-tag`, sev: "amber", title: "New records submitted, not reviewed", age: untagged[0].uploaded, action: "Review records", kind: "Records",
      rows: [["Submitted by", `${untagged[0].by}, ${t.name}`], ["Submitted on", `${untagged[0].uploaded}, 2026`], ["Files", `${n} file${n > 1 ? "s" : ""}`], caseRow],
      note: untagged.map((d) => d.title.replace(/\.\w+$/, "")).join(", ") + ".", doc: untagged[0].title, foot: [["Download all", "secondary"], ["Review records", "primary"]],
    });
  }

  for (const b of t.data.bills.filter((x) => x.amount == null)) {
    todos.push({ id: `bill-${b.id}`, sev: "n", title: "Add bill details", desc: `${b.title} from ${b.from} has no amount or status.`, action: "Add details", go: { tab: "billing", bill: b.id } });
  }

  if (t.status === "assigned") {
    const w = Math.max(1, daysBetween(parseApptDate(`Mon, ${t.since}, 2026`), TODAY));
    todos.push({ id: "book", sev: "y", title: "Confirm the first visit", desc: `${t.provider} hasn't booked a first visit. Assigned ${w} day${w > 1 ? "s" : ""} ago.`, badge: { label: `${w} days`, tone: "warning" }, action: "Contact provider", toast: `Message sent to ${t.provider}` });
    if (w > 5) alerts.push({ ...base, id: `${t.id}-book`, sev: "amber", title: "First visit not booked", age: `${w} days`, action: "Contact provider", kind: "Treatment", rows: [["Assigned", t.since], ["Provider", t.provider], caseRow], note: "The provider accepted the referral but hasn't booked a first visit.", doc: "", foot: [["Contact provider", "primary"]] });
  }
  if (t.status === "not-started" && next && t.provider) {
    todos.push({ id: "first", sev: "n", title: "Share records before the first visit", desc: `First visit with ${t.provider} on ${fmtWd(next.d)} at ${next.a.time}.`, action: "Share records", toast: `Records shared with ${t.provider}` });
  }
  if (t.status === "completed") {
    const open = t.data.bills.filter((b) => b.status !== "Paid");
    if (open.length) todos.push({ id: "final", sev: "n", title: "Confirm final bills", desc: `${open.length} bill${open.length > 1 ? "s" : ""} still open after discharge.`, action: "Review", go: { tab: "billing" } });
  }

  const done = new Set(t.data.doneTodos);
  return { todos: todos.map((x) => ({ ...x, done: done.has(x.id) })), alerts: alerts.filter((a) => !done.has(a.id.slice(t.id.length + 1))) };
}

export function overviewOf(c: CaseItem, t: Treatment): Overview {
  const { past, booked, pendingAppt, attended, lastVisit, next } = timeline(t);
  const comp = complianceOf(t);
  const { todos } = todosAndAlerts(c, t);
  const kpis: Overview["kpis"] = [];
  const first = t.data.appointments.map((a) => parseApptDate(a.date)).filter((_, i) => !t.data.appointments[i].facility).sort((a, b) => +a - +b)[0];

  if (t.status === "completed") {
    const billed = t.data.bills.reduce((n, b) => n + (b.amount ?? 0), 0);
    kpis.push(
      { label: "Visits attended", value: String(attended.length), small: `of ${past.length} booked`, icon: "circle-check", t: "s" },
      { label: "Discharged", value: lastVisit ? fmtWd(lastVisit.d) : "—", small: "treatment completed", icon: "calendar", t: "p" },
      { label: "Total billed", value: money(billed), small: `${t.data.bills.length} bills`, icon: "credit-card", t: "w" },
    );
  } else if (t.status === "in-treatment") {
    const lastMissed = [...past].reverse().find((x) => x.a.status === "Missed");
    const recent = past.slice(-4);
    kpis.push({ label: "Compliance", value: comp.label, small: comp.tone !== "success" && lastMissed ? `missed ${fmtShort(lastMissed.d)}` : `${recent.filter((x) => x.a.status === "Attended").length} of last ${recent.length} attended`, icon: comp.tone === "success" ? "circle-check" : "triangle-alert", t: comp.tone === "danger" ? "d" : comp.tone === "warning" ? "w" : "s" });
    const days = lastVisit ? daysBetween(lastVisit.d, TODAY) : null;
    kpis.push({ label: "Since last visit", value: days == null ? "—" : String(days), small: lastVisit ? `days, ${fmtShort(lastVisit.d)}` : "no visits yet", icon: "clock", t: days != null && days > 14 ? "w" : "s" });
    const nx = next ?? pendingAppt[0];
    kpis.push(nx ? { label: "Next appointment", value: fmtWd(nx.d), small: `${nx.a.time} · ${nx.a.status === "Pending approval" ? "needs approval" : "booked"}`, icon: "calendar", t: "p" } : { label: "Next appointment", value: "Not booked", small: "nothing scheduled", icon: "calendar", t: "d" });
  } else {
    const w = Math.max(0, daysBetween(parseApptDate(`Mon, ${t.since}, 2026`), TODAY));
    kpis.push(
      { label: "Status", value: t.status === "assigned" ? "Assigned" : t.provider ? "Booked" : "No provider", small: t.provider || "assign a provider", icon: "stethoscope", t: "p" },
      next ? { label: "First visit", value: fmtWd(next.d), small: `${next.a.time} · booked`, icon: "calendar", t: "s" } : { label: "First visit", value: "Not booked", small: "waiting on the provider", icon: "calendar", t: "w" },
      { label: "Referral sent", value: String(w), small: `days ago, ${t.since}`, icon: "clock", t: w > 5 && !next ? "w" : "p" },
    );
  }

  const milestones: Overview["milestones"] = [
    { title: "Assigned", desc: t.provider ? t.since : undefined, state: t.provider ? "done" : "current" },
    { title: "Booked", desc: first ? `For ${fmtShort(first)}` : undefined, state: first ? "done" : t.provider ? "current" : "upcoming" },
    { title: "First visit", desc: attended[0] ? fmtShort(attended[0].d) : undefined, state: attended.length ? "done" : first ? "current" : "upcoming" },
    {
      title: "Follow-up",
      desc: t.status === "completed" ? `${attended.length} visits` : !attended.length ? undefined : past[past.length - 1].a.status === "Missed" ? `Missed ${fmtShort(past[past.length - 1].d)}` : next ? `Next ${fmtShort(next.d)}` : "Not booked",
      state: t.status === "completed" ? "done" : attended.length ? "current" : "upcoming",
    },
    { title: "Discharged", desc: t.status === "completed" && lastVisit ? fmtShort(lastVisit.d) : undefined, state: t.status === "completed" ? "done" : "upcoming" },
  ];
  const milestoneBadge =
    t.status === "completed" ? { label: "Discharged", tone: "success" }
    : t.status === "in-treatment" ? (comp.tone === "danger" ? { label: "Follow-up overdue", tone: "danger" } : comp.tone === "warning" ? { label: "Missed visit", tone: "warning" } : { label: "On schedule", tone: "success" })
    : next ? { label: "First visit booked", tone: "brand" } : { label: "Waiting on booking", tone: "warning" };

  return { kpis, milestones, milestoneBadge, todos };
}

export function viewOf(p: Patient, c: CaseItem, t: Treatment): PatientView {
  return {
    ...p, ...t.data,
    treatmentId: t.id, treatmentName: t.name, treatmentProvider: t.provider, caseCode: c.code, caseName: c.name,
    overview: overviewOf(c, t), recordsTotal: t.data.records.length,
  };
}

export const treatmentsOf = (p: Pick<Patient, "cases">) => p.cases.flatMap((c) => c.treatments.map((t) => ({ c, t })));

export function primaryOf(p: Pick<Patient, "cases">) {
  const all = treatmentsOf(p);
  return all.find((x) => x.t.status === "in-treatment") ?? all.find((x) => x.t.provider) ?? all[0];
}

const ROLE: Record<string, string> = {
  "Pain management": "Pain management specialist", "Physical therapy": "Physical therapist", Chiropractic: "Chiropractor",
  Orthopedics: "Orthopedic surgeon", Neurology: "Neurologist",
};
const roleOf = (treatment: string) => ROLE[treatment] ?? `${treatment} specialist`;
const RANK: Record<TreatmentStatus, number> = { "in-treatment": 0, assigned: 1, "not-started": 1, completed: 2 };

/** One assigned provider (the main treatment's), the rest are referrals; never more than 3 in total. */
export function providersOf(p: Pick<Patient, "cases">, treatmentId?: string): Person[] {
  const all = treatmentsOf(p);
  const primary = (treatmentId && all.find((x) => x.t.id === treatmentId)) || primaryOf(p);
  if (!primary?.t.provider) return [];
  const out: Person[] = [{ name: primary.t.provider, initials: initialsOf(primary.t.provider), role: roleOf(primary.t.name), tag: "Assigned" }];
  const others = all
    .filter(({ t }) => t.provider && t.provider !== primary.t.provider)
    .sort((a, b) => Number(b.c.id === primary.c.id) - Number(a.c.id === primary.c.id) || RANK[a.t.status] - RANK[b.t.status]);
  for (const { t } of others) {
    if (out.length >= 3) break;
    if (out.some((x) => x.name === t.provider)) continue;
    out.push({ name: t.provider, initials: initialsOf(t.provider), role: `${roleOf(t.name)} · Referred by ${primary.t.provider}`, tag: "Referral" });
  }
  return out;
}

/** Recomputes the derived fields (list summary, compliance, alerts, case attention). */
export function hydrate(p: Patient): Patient {
  const all = treatmentsOf(p);
  const perT = all.map(({ c, t }) => ({ c, t, ...todosAndAlerts(c, t) }));
  const alerts = perT.flatMap((x) => x.alerts).sort((a, b) => (a.sev === b.sev ? 0 : a.sev === "red" ? -1 : 1));
  const cases = p.cases.map((c) => ({ ...c, attention: perT.filter((x) => x.c.id === c.id).reduce((n, x) => n + x.alerts.length, 0) }));
  const primary = primaryOf(p);
  const upcoming = all
    .flatMap(({ t }) => timeline(t).booked.map((b) => ({ t, b })))
    .sort((x, y) => +x.b.d - +y.b.d)[0];
  const open = p.cases.filter((c) => !c.treatments.length || c.treatments.some((t) => t.status !== "completed")).length;
  const list: Patient["list"] = {
    cases: !p.cases.length ? "Case details not added yet" : open ? `${open} open case${open > 1 ? "s" : ""}` : "All cases closed",
    next: upcoming ? `${fmtShort(upcoming.b.d)} · ${upcoming.t.name}` : primary?.t.status === "in-treatment" ? `Not booked · ${primary.t.name}` : undefined,
    nextWarn: !upcoming && primary?.t.status === "in-treatment",
    alerts: alerts.length || undefined,
    alertTone: alerts.length >= 4 ? "danger" : alerts.some((a) => a.sev === "red") ? "warning" : "brand",
  };
  return { ...p, cases, alerts, list, compliance: complianceOf(primary?.t), providers: providersOf(p) };
}

/* ---------------- Ana Morales (the design's reference patient) ---------------- */

const ANA_PAIN_APPTS: Appointment[] = [
  { date: "Thursday, Dec 3, 2026", time: "10:00 AM", provider: "Dr. Maria Alvarez", type: "Procedure", status: "Pending approval", procedure: "Lumbar ESI", note: "Waiting for your approval" },
  { date: "Wednesday, Nov 18, 2026", time: "10:30 AM", provider: "Dr. Maria Alvarez", type: "Follow-up", status: "Upcoming", note: "Booked by provider" },
  { date: "Wednesday, Nov 4, 2026", time: "9:00 AM", provider: "Dr. Maria Alvarez", type: "Recurring", status: "Missed", checkin: "Not checked in", resched: "Not rescheduled" },
  { date: "Friday, Oct 30, 2026", time: "2:30 PM", provider: "Dr. Maria Alvarez", type: "Follow-up", status: "Missed", checkin: "Not checked in", resched: "Not rescheduled" },
  { date: "Wednesday, Oct 28, 2026", time: "9:00 AM", provider: "Dr. Maria Alvarez", type: "Recurring", status: "Attended", checkin: "QR code" },
  { date: "Wednesday, Oct 21, 2026", time: "9:00 AM", provider: "Dr. Maria Alvarez", type: "Recurring", status: "Attended", checkin: "Manual, by provider" },
  { date: "Wednesday, Oct 14, 2026", time: "9:00 AM", provider: "Dr. Maria Alvarez", type: "Recurring", status: "Missed", checkin: "Not checked in", resched: "Rescheduled to Oct 21" },
  { date: "Wednesday, Oct 7, 2026", time: "9:00 AM", provider: "Dr. Maria Alvarez", type: "Initial/Evaluation", status: "Attended", checkin: "QR code" },
  { date: "Friday, Oct 2, 2026", time: "1:00 PM", provider: FACILITY, facility: true, type: "MRI, lumbar spine", status: "Attended", checkin: "QR code" },
];

const ANA_PAIN_REQS: Request[] = [
  { id: "#REQ-016", age: "Waiting 3 days", ageT: "y", title: "Lumbar ESI", type: "Procedure", body: "Lower back", by: "Dr. Maria Alvarez", byRole: "Provider", on: "Nov 15", status: "Pending approval", tone: "warning", to: "Dr. Maria Alvarez", toSub: "Proposed for Dec 3", urgency: "Routine", records: "Procedure request attached", next: "Your approval", nextSub: "Waiting 3 days", nextT: "y", act: "decide" },
  { id: "#REQ-014", age: "Waiting 7 days", ageT: "r", title: "MRI, cervical", type: "Order", body: "Neck", by: "Dr. Maria Alvarez", byRole: "Provider", on: "Nov 11", status: "Assigned to facility", tone: "neutral", to: FACILITY, toSub: "Assigned 5 days ago", urgency: "Urgent", records: "2 records attached", next: "Facility to schedule", nextSub: "Red alert since Nov 16", nextT: "r" },
  { id: "#REQ-012", age: "Waiting 7 days", ageT: "r", title: "Pain management", type: "Referral", body: "Neck", by: "You", byRole: "Attorney", on: "Sep 28", status: "Appointment missed", tone: "danger", to: "Dr. Maria Alvarez", toSub: "Missed Oct 30", urgency: "Routine", next: "Set follow-up", nextSub: "No follow-up set", nextT: "r" },
  { id: "#REQ-011", age: "15 days ago", ageT: "", title: "Cervical collar", type: "Order", body: "Neck", by: "Dr. Maria Alvarez", byRole: "Provider", on: "Nov 1", status: "Rejected", tone: "danger", to: "Not assigned", toSub: "", urgency: "Equipment", reason: "Not related to the injury", next: "Provider to resubmit", nextSub: "Rejected Nov 3", nextT: "" },
  { id: "#REQ-009", age: "6 days ago", ageT: "", title: "TENS unit", type: "Order", body: "Lower back", by: "Dr. Maria Alvarez", byRole: "Provider", on: "Nov 5", status: "Shipped", tone: "success", to: SUPPLY, toSub: "Shipped Nov 12", urgency: "Equipment", next: "Delivery", nextSub: "Expected Nov 20", nextT: "g" },
  { id: "#REQ-017", age: "Waiting 1 day", ageT: "y", title: "Neurology consult", type: "Referral", body: "Head", by: "You", byRole: "Attorney", on: "Nov 17", status: "Pending approval", tone: "warning", to: "Dr. Omar Haddad", toSub: "Proposed for Dec 4", urgency: "Routine", next: "Your approval", nextSub: "Waiting 1 day", nextT: "y", act: "decide" },
  { id: "#REQ-018", age: "Waiting 2 days", ageT: "y", title: "CT scan, lumbar", type: "Order", body: "Lower back", by: "Dr. Maria Alvarez", byRole: "Provider", on: "Nov 16", status: "Pending approval", tone: "warning", to: FACILITY, toSub: "Proposed facility", urgency: "Urgent", next: "Your approval", nextSub: "Waiting 2 days", nextT: "y", act: "decide" },
];

const ANA_PAIN_RECORDS: RecordDoc[] = [
  { id: "d1", title: "Referral letter, Dallas Orthopedics.pdf", uploaded: "Nov 17", by: "Dr. Maria Alvarez", byInitials: "MA", byRole: "Provider", tag: "Untagged", isNew: true },
  { id: "d2", title: "MRI lumbar report.pdf", uploaded: "Nov 16", by: "Dr. Priya Raman", byInitials: "PR", byRole: "Provider", tag: "Untagged", isNew: true },
  { id: "d3", title: "Bill, October visits.pdf", uploaded: "Nov 14", by: "Dr. Maria Alvarez", byInitials: "MA", byRole: "Provider", tag: "Untagged", isNew: true },
  { id: "d4", title: "Treatment notes, Oct 28.pdf", uploaded: "Oct 28", by: "Dr. Maria Alvarez", byInitials: "MA", byRole: "Provider", tag: "Medical Record" },
  { id: "d4b", title: "Treatment notes, Oct 21.pdf", uploaded: "Oct 21", by: "Dr. Maria Alvarez", byInitials: "MA", byRole: "Provider", tag: "Medical Record" },
  { id: "d5", title: "Initial evaluation.pdf", uploaded: "Oct 7", by: "Dr. Maria Alvarez", byInitials: "MA", byRole: "Provider", tag: "Medical Record" },
  { id: "d5b", title: "MRI, lumbar spine images.dcm", uploaded: "Oct 3", by: FACILITY, byInitials: "HI", byRole: "Facility", tag: "Imaging/Results", image: true },
  { id: "d8", title: "Police report.pdf", uploaded: "Sep 2", by: "Jordan Cole (you)", byInitials: "JC", byRole: "Attorney", tag: "Other" },
];

const ANA_PAIN_BILLS: Bill[] = [
  { id: "b1", title: "Bill, November.pdf", from: "Dr. Maria Alvarez", dates: "No service dates yet", status: "Submitted", amount: null, estimate: 3150 },
  { id: "b2", title: "Bill, October.pdf", from: "Dr. Maria Alvarez", dates: "Oct 7 – Oct 28", status: "Reviewed", amount: 4180 },
  { id: "b5", title: "Imaging bill.pdf", from: FACILITY, dates: "Oct 2", status: "Pending Settlement", amount: 4380 },
];

const anaPain: Treatment = {
  id: "t-pain", name: "Pain management", provider: "Dr. Maria Alvarez", status: "in-treatment", since: "Oct 2",
  data: { appointments: ANA_PAIN_APPTS, requests: ANA_PAIN_REQS, records: ANA_PAIN_RECORDS, bills: ANA_PAIN_BILLS, settlement: 75000, doneTodos: [] },
};

type Seed = Omit<Patient, "list" | "compliance" | "alerts">;

export const CMS: Person[] = [
  { name: "Maya Brooks", initials: "MB", role: "Case manager · Cole & Partners Law" },
  { name: "Ethan Reid", initials: "ER", role: "Case manager · Cole & Partners Law" },
];

function person(name: string, first: string, last: string, phone: string, cases: CaseItem[], cm: number, extra: Person[] = []): Seed {
  const seen = new Set<string>();
  const providers: Person[] = [];
  for (const { t } of treatmentsOf({ cases })) {
    if (!t.provider || seen.has(t.provider)) continue;
    seen.add(t.provider);
    providers.push({ name: t.provider, initials: initialsOf(t.provider), role: `${t.name} specialist`, tag: "Assigned" });
  }
  return { id: `${first}-${last}`.toLowerCase(), name, initials: initialsOf(name), email: `${first}.${last}@email.com`.toLowerCase(), phone, status: "Active", cases, providers: [...providers.filter((x) => !extra.some((e) => e.name === x.name)), ...extra], caseManager: CMS[cm % CMS.length] };
}

const INJURY: Record<string, string> = { "CW-1031": "Sep 14", "CW-1058": "Oct 3", "CW-1102": "Aug 14", "CW-1119": "Nov 3", "CW-1050": "Jul 22", "CW-1063": "Oct 30", "CW-1075": "Jun 30", "CW-1081": "Sep 2", "CW-1090": "Aug 9", "CW-1095": "Jul 5", "CW-1101": "Aug 21", "CW-1124": "Nov 6" };
const kase = (code: string, name: string, treatments: Treatment[]): CaseItem => ({ id: code.toLowerCase(), code, name, injury: INJURY[code], attention: 0, treatments });

function invited(name: string, phone: string, invitedOn: string): Seed {
  const [f, l] = name.split(" ");
  return { id: `${f}-${l}`.toLowerCase(), name, initials: initialsOf(name), email: `${f}.${l}@email.com`.toLowerCase(), phone, status: "Invited", cases: [], providers: [], invitedOn };
}

const SEEDS: Seed[] = [
  invited("Sofia Ramirez", "(713) 555-0177", "Nov 11"),
  {
    ...person("Ana Morales", "ana", "morales", "(713) 555-0142", [
      kase("CW-1031", "Neck and lower back", [
        anaPain,
        buildTreatment({ id: "t-pt", name: "Physical therapy", provider: "Dr. Kevin Tran", status: "not-started", region: "Lower back", site: "lumbar spine", start: new Date(2026, 10, 21) }),
        buildTreatment({ id: "t-chiro", name: "Chiropractic", provider: "Dr. Sarah Bennett", status: "completed", region: "Neck", site: "cervical spine", pattern: "aaaaaaaa", cadence: 5, gap: 39, settlement: 25000 }),
      ]),
      kase("CW-1058", "Left knee", [
        buildTreatment({ id: "t-ortho", name: "Orthopedics", provider: "Dr. Laura Chen", status: "in-treatment", region: "Knee", site: "left knee", pattern: "aas", cadence: 3, gap: 3, untagged: 3 }),
      ]),
    ], 0, [{ name: "Dr. Sarah Bennett", initials: "SB", role: "Chiropractor · Referred by Dr. Maria Alvarez", tag: "Referral" }]),
  },
  person("Sofia Patel", "sofia", "patel", "(713) 555-0188", [
    kase("CW-1102", "Whiplash", [buildTreatment({ id: "sp-chiro", name: "Chiropractic", provider: "Dr. James Whitfield", status: "in-treatment", region: "Neck", site: "cervical spine", pattern: "aaaamaaass", cadence: 7, gap: 2, pending: ["order"], untagged: 1 })]),
    kase("CW-1119", "Concussion", [buildTreatment({ id: "sp-neuro", name: "Neurology", provider: "Dr. Omar Haddad", status: "assigned", region: "Head", site: "head", start: new Date(2026, 10, 9) })]),
  ], 1),
  person("Marcus Johnson", "marcus", "johnson", "(713) 555-0199", [
    kase("CW-1050", "Lower back", [
      buildTreatment({ id: "mj-pt", name: "Physical therapy", provider: "Dr. Kevin Tran", status: "in-treatment", region: "Lower back", site: "lumbar spine", pattern: "aammamamm", cadence: 4, gap: 6, stalled: true, pending: ["referral"], untagged: 2, billPending: true }),
      buildTreatment({ id: "mj-pain", name: "Pain management", provider: "Dr. Daniel Ortiz", status: "in-treatment", region: "Lower back", site: "lumbar spine", pattern: "aamam", cadence: 10, gap: 9, pending: ["procedure"] }),
    ]),
    kase("CW-1063", "Right shoulder", [buildTreatment({ id: "mj-ortho", name: "Orthopedics", provider: "Dr. Laura Chen", status: "not-started", region: "Shoulder", site: "right shoulder", start: new Date(2026, 10, 24) })]),
  ], 2),
  person("Lily Nguyen", "lily", "nguyen", "(713) 555-0120", [
    kase("CW-1075", "Neck strain", [
      buildTreatment({ id: "ln-chiro", name: "Chiropractic", provider: "Dr. Sarah Bennett", status: "in-treatment", region: "Neck", site: "cervical spine", pattern: "aaaaas", cadence: 7, gap: 3, untagged: 1 }),
      buildTreatment({ id: "ln-pt", name: "Physical therapy", provider: "Dr. Kevin Tran", status: "not-started", region: "Neck", site: "cervical spine", start: new Date(2026, 10, 25) }),
    ]),
  ], 0),
  person("Carlos Herrera", "carlos", "herrera", "(713) 555-0133", [
    kase("CW-1081", "Rotator cuff", [
      buildTreatment({ id: "ch-pt", name: "Physical therapy", provider: "Dr. Kevin Tran", status: "in-treatment", region: "Shoulder", site: "right shoulder", pattern: "amaamaas", cadence: 5, gap: 2, pending: ["order"], stalled: true }),
      buildTreatment({ id: "ch-ortho", name: "Orthopedics", provider: "Dr. Laura Chen", status: "completed", region: "Shoulder", site: "right shoulder", pattern: "aaa", cadence: 14, gap: 30 }),
    ]),
  ], 1),
  person("Derek Kim", "derek", "kim", "(713) 555-0144", [
    kase("CW-1090", "Ankle fracture", [
      buildTreatment({ id: "dk-ortho", name: "Orthopedics", provider: "Dr. Laura Chen", status: "in-treatment", region: "Ankle", site: "right ankle", pattern: "aaaas", cadence: 14, gap: 5, pending: ["order"] }),
      buildTreatment({ id: "dk-pt", name: "Physical therapy", provider: "Dr. Kevin Tran", status: "not-started", region: "Ankle", site: "right ankle", start: new Date(2026, 10, 23) }),
    ]),
  ], 2),
  person("Robert Brooks", "robert", "brooks", "(713) 555-0155", [
    kase("CW-1095", "Herniated disc", [
      buildTreatment({ id: "rb-pain", name: "Pain management", provider: "Dr. Maria Alvarez", status: "in-treatment", region: "Lower back", site: "lumbar spine", pattern: "mamaas", cadence: 9, gap: 4, pending: ["procedure"], billPending: true }),
      buildTreatment({ id: "rb-chiro", name: "Chiropractic", provider: "Dr. James Whitfield", status: "in-treatment", region: "Lower back", site: "lumbar spine", pattern: "aaaaass", cadence: 6, gap: 1, untagged: 1 }),
    ]),
  ], 0),
  person("Emma Walsh", "emma", "walsh", "(713) 555-0166", [
    kase("CW-1101", "Sciatica", [
      buildTreatment({ id: "ew-pain", name: "Pain management", provider: "Dr. Daniel Ortiz", status: "in-treatment", region: "Lower back", site: "lumbar spine", pattern: "aaaaas", cadence: 12, gap: 6 }),
      buildTreatment({ id: "ew-pt", name: "Physical therapy", provider: "Dr. Kevin Tran", status: "completed", region: "Lower back", site: "lumbar spine", pattern: "aaaaaaaa", cadence: 4, gap: 25 }),
    ]),
  ], 1),
  { ...person("Grace Liu", "grace", "liu", "(713) 555-0183", [kase("CW-1124", "Right wrist", [emptyTreatment("gl-pt", "Physical therapy")])], 0), invitedOn: "Nov 12" },
  invited("Priya Shah", "(713) 555-0121", "Nov 15"),
];

export const seedPatients: Patient[] = SEEDS.map((s) => hydrate({ ...s, list: { cases: "" }, compliance: complianceOf(undefined), alerts: [] }));

export const DIRECTORY = [
  { name: "Dr. Maria Alvarez", initials: "MA", sp: "Pain management", dir: "Lone Star Pain Specialists", mi: "2.4 mi", tier: "A" },
  { name: "Dr. James Whitfield", initials: "JW", sp: "Chiropractic", dir: "Texas Spine Network", mi: "3.1 mi", tier: "A" },
  { name: "Dr. Sarah Bennett", initials: "SB", sp: "Chiropractic", dir: "Coastal Chiropractic Network", mi: "4.0 mi", tier: "A" },
  { name: "Dr. Kevin Tran", initials: "KT", sp: "Physical therapy", dir: "Bayou Physical Therapy", mi: "3.6 mi", tier: "A" },
  { name: "Dr. Laura Chen", initials: "LC", sp: "Orthopedics", dir: "Dallas Orthopedics", mi: "5.2 mi", tier: "A" },
  { name: "Dr. Daniel Ortiz", initials: "DO", sp: "Pain management", dir: "Gulf Coast Pain Care", mi: "9.8 mi", tier: "B" },
  { name: "Dr. Omar Haddad", initials: "OH", sp: "Neurology", dir: "Memorial Neuro Associates", mi: "7.1 mi", tier: "B" },
  { name: "Dr. Priya Raman", initials: "PR", sp: "Imaging", dir: FACILITY, mi: "5.4 mi", tier: "none" },
];

export const TREATMENT_OPTIONS = [
  "Chiropractic adjustments", "Physical therapy", "Soft tissue therapy", "Epidural steroid injections",
  "Nerve block injections", "Trigger point injections", "MRI, cervical spine", "Other",
];

/** Next booked (or awaiting-approval) visit for a treatment, and the last attended one. */
export function visitsOf(t: Treatment) {
  const { booked, pendingAppt, lastVisit } = timeline(t);
  const next = booked[0] ?? pendingAppt[0];
  return {
    next: next ? { date: next.d, label: fmtShort(next.d), time: next.a.time, pending: next.a.status === "Pending approval" } : undefined,
    last: lastVisit ? { date: lastVisit.d, label: fmtShort(lastVisit.d) } : undefined,
  };
}

/** Visit history for tables: past visits oldest→newest (attended/missed) and booked future visits. */
export function historyOf(t: Treatment) {
  const { past, booked } = timeline(t);
  return {
    past: past.map((x) => ({ d: x.d, s: (x.a.status === "Attended" ? "a" : "m") as "a" | "m" })),
    booked: booked.map((x) => ({ d: x.d, s: "s" as const })),
  };
}
