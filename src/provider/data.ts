/* Provider portal demo data. Seeded from the "[HMD] Providers Side Portal" design page.
   The signed-in provider is Dr. Priya Raman at Lone Star Pain Specialists. Today is Wed, Nov 18 2026. */

export const TODAY = "2026-11-18";
export const ME = { name: "Dr. Priya Raman", short: "Dr. Raman", initials: "PR", clinic: "Lone Star Pain Specialists", clinicInitials: "LS", email: "priya.raman@lonestarpain.com", phone: "(713) 555-0190" };

/* ---------- people ---------- */

export interface Attorney { name: string; initials: string; firm: string }
export const ATTORNEYS: Record<string, Attorney> = {
  cole: { name: "Jordan Cole", initials: "JC", firm: "Cole & Partners Law" },
  reyes: { name: "Alicia Reyes", initials: "AR", firm: "Reyes Injury Law" },
  webb: { name: "Daniel Webb", initials: "DW", firm: "Webb Trial Group" },
};
export const CASE_MANAGERS: Record<string, { name: string; initials: string; firm: string }> = {
  cole: { name: "Maya Brooks", initials: "MB", firm: "Cole & Partners Law" },
  reyes: { name: "Carlos Diaz", initials: "CD", firm: "Reyes Injury Law" },
  webb: { name: "Hannah Lee", initials: "HL", firm: "Webb Trial Group" },
};

/** Providers a referral can go to (the attorney's providers; blocked ones are hidden, RF-01). */
export const REFERRAL_PROVIDERS = [
  { name: "San Antonio Spine Center", initials: "SA", specialty: "Spine surgery", city: "San Antonio, TX" },
  { name: "North Texas Orthopedics", initials: "NT", specialty: "Orthopedics", city: "Dallas, TX" },
  { name: "Dallas Physical Therapy Alliance", initials: "DP", specialty: "Physical therapy", city: "Dallas, TX" },
  { name: "Texas Spine Network", initials: "TS", specialty: "Chiropractic", city: "Austin, TX" },
  { name: "Gulf Coast Pain Care", initials: "GC", specialty: "Pain management", city: "Houston, TX" },
  { name: "Houston Neurology Group", initials: "HN", specialty: "Neurology", city: "Houston, TX" },
];

/* ---------- patients ---------- */

export type Compliance = "On track" | "At risk" | "Off track";
export interface Patient {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  attorney: string; // key of ATTORNEYS
  treatment: string;
  treatments: number;
  since: string; // ISO
  assignedOn: string; // ISO
  injury: { parts: string[]; label: string; details: string };
  /** A referral received from another provider (Maya Ortiz). */
  referredBy?: string;
  isNew?: boolean;
}

export const seedPatients: Patient[] = [
  { id: "ana-morales", name: "Ana Morales", initials: "AM", email: "ana.morales@email.com", phone: "(713) 555-0142", attorney: "cole", treatment: "Pain management", treatments: 2, since: "2026-10-02", assignedOn: "2026-10-02",
    injury: { parts: ["Neck", "Lower back"], label: "Neck and lower back", details: "Neck and lower back pain after a rear-end collision. Reports stiffness in the morning and pain when sitting for more than 30 minutes." } },
  { id: "derek-kim", name: "Derek Kim", initials: "DK", email: "derek.kim@email.com", phone: "(512) 555-0178", attorney: "reyes", treatment: "Pain management", treatments: 1, since: "2026-10-09", assignedOn: "2026-10-08",
    injury: { parts: ["Knee"], label: "Right knee", details: "Right knee pain and swelling after a fall at a grocery store. Pain when climbing stairs." } },
  { id: "sofia-patel", name: "Sofia Patel", initials: "SP", email: "sofia.patel@email.com", phone: "(713) 555-0116", attorney: "cole", treatment: "Pain management", treatments: 1, since: "2026-10-16", assignedOn: "2026-10-15",
    injury: { parts: ["Shoulder", "Upper back"], label: "Left shoulder", details: "Left shoulder and upper back pain after a side-impact collision. Limited range of motion overhead." } },
  { id: "marcus-johnson", name: "Marcus Johnson", initials: "MJ", email: "marcus.johnson@email.com", phone: "(281) 555-0133", attorney: "webb", treatment: "Pain management", treatments: 2, since: "2026-09-22", assignedOn: "2026-09-20",
    injury: { parts: ["Lower back", "Knee"], label: "Lower back and knee", details: "Lower back strain and left knee pain after a workplace fall from a ladder." } },
  { id: "elena-torres", name: "Elena Torres", initials: "ET", email: "elena.torres@email.com", phone: "(512) 555-0161", attorney: "reyes", treatment: "Pain management", treatments: 1, since: "2026-10-20", assignedOn: "2026-10-18",
    injury: { parts: ["Wrist", "Neck"], label: "Wrist and neck", details: "Numbness in the right hand and neck pain after a motorcycle accident." } },
  { id: "tom-nguyen", name: "Tom Nguyen", initials: "TN", email: "tom.nguyen@email.com", phone: "(713) 555-0187", attorney: "cole", treatment: "Pain management", treatments: 1, since: "2026-11-12", assignedOn: "2026-11-12", isNew: true,
    injury: { parts: ["Neck"], label: "Neck", details: "Whiplash after a rear-end collision on I-45. Headaches in the afternoon." } },
  { id: "rachel-brooks", name: "Rachel Brooks", initials: "RB", email: "rachel.brooks@email.com", phone: "(281) 555-0109", attorney: "webb", treatment: "Pain management", treatments: 1, since: "2026-09-08", assignedOn: "2026-09-05",
    injury: { parts: ["Shoulder"], label: "Right shoulder", details: "Right shoulder pain after a slip and fall at work. Pain when lifting." } },
  { id: "luis-herrera", name: "Luis Herrera", initials: "LH", email: "luis.herrera@email.com", phone: "(713) 555-0124", attorney: "reyes", treatment: "Pain management", treatments: 1, since: "2026-10-01", assignedOn: "2026-09-30",
    injury: { parts: ["Lower back"], label: "Lower back", details: "Lower back pain radiating into the left leg after a T-bone collision." } },
  { id: "maya-ortiz", name: "Maya Ortiz", initials: "MO", email: "maya.ortiz@email.com", phone: "(361) 555-0152", attorney: "reyes", treatment: "Chiropractic care", treatments: 1, since: "2026-11-18", assignedOn: "2026-11-18", isNew: true, referredBy: "Dr. Marcus Allen",
    injury: { parts: ["Neck", "Upper back"], label: "Neck and upper back", details: "Neck and upper back pain after a rear-end collision. Referred by Coastal Chiropractic Network for pain management." } },
];

/* ---------- appointments ---------- */

export const APPT_TYPES = ["Initial / Evaluation", "Follow-up", "Recurring session", "Examination", "Procedure"] as const;
export type ApptType = (typeof APPT_TYPES)[number];
export const APPT_STATUSES = ["Scheduled", "Completed", "No-show", "Pending approval", "Cancelled"] as const;
export type ApptStatus = (typeof APPT_STATUSES)[number];

export interface Appointment {
  id: string;
  patientId: string;
  date: string; // ISO
  time: string; // "10:30 AM"
  type: ApptType;
  status: ApptStatus;
  checkIn?: { source: "QR" | "Manual"; time: string };
  notes?: string;
  /** Recurring series label, e.g. "Every Tuesday · 6 sessions". */
  series?: string;
  procedureId?: string;
  cancelReason?: string;
}

let apptSeq = 0;
const ap = (patientId: string, date: string, time: string, type: ApptType, status: ApptStatus, extra: Partial<Appointment> = {}): Appointment => ({ id: `ap-${++apptSeq}`, patientId, date, time, type, status, ...extra });

export const seedAppointments: Appointment[] = [
  // Ana Morales (PA-05)
  ap("ana-morales", "2026-10-14", "1:15 PM", "Initial / Evaluation", "Completed", { checkIn: { source: "QR", time: "1:09 PM" } }),
  ap("ana-morales", "2026-10-21", "10:30 AM", "Recurring session", "No-show"),
  ap("ana-morales", "2026-10-28", "9:00 AM", "Examination", "Completed", { checkIn: { source: "Manual", time: "8:57 AM" } }),
  ap("ana-morales", "2026-11-04", "10:30 AM", "Recurring session", "Completed", { checkIn: { source: "QR", time: "10:26 AM" }, series: "Every Wednesday" }),
  ap("ana-morales", "2026-11-11", "10:30 AM", "Recurring session", "No-show", { series: "Every Wednesday" }),
  ap("ana-morales", "2026-11-18", "10:30 AM", "Follow-up", "Scheduled", { checkIn: { source: "Manual", time: "10:24 AM" } }),
  ap("ana-morales", "2026-11-21", "2:00 PM", "Procedure", "Pending approval", { procedureId: "pr-lesi" }),
  // Today (AP-01, DB-01)
  ap("luis-herrera", "2026-10-15", "10:00 AM", "Initial / Evaluation", "Completed", { checkIn: { source: "QR", time: "9:55 AM" } }),
  ap("luis-herrera", "2026-11-13", "10:00 AM", "Follow-up", "Completed", { checkIn: { source: "QR", time: "9:58 AM" } }),
  ap("luis-herrera", "2026-11-18", "8:30 AM", "Follow-up", "Completed", { checkIn: { source: "QR", time: "8:26 AM" } }),
  ap("luis-herrera", "2026-11-25", "10:00 AM", "Follow-up", "Scheduled"),
  ap("marcus-johnson", "2026-09-24", "9:15 AM", "Initial / Evaluation", "Completed", { checkIn: { source: "Manual", time: "9:20 AM" } }),
  ap("marcus-johnson", "2026-10-08", "9:15 AM", "Recurring session", "No-show", { series: "Every other week" }),
  ap("marcus-johnson", "2026-10-29", "9:15 AM", "Recurring session", "Completed", { checkIn: { source: "QR", time: "9:11 AM" }, series: "Every other week" }),
  ap("marcus-johnson", "2026-11-04", "9:15 AM", "Recurring session", "No-show", { series: "Every other week" }),
  ap("marcus-johnson", "2026-11-18", "9:15 AM", "Recurring session", "No-show", { series: "Every other week" }),
  ap("elena-torres", "2026-10-22", "11:00 AM", "Initial / Evaluation", "Completed", { checkIn: { source: "QR", time: "10:52 AM" } }),
  ap("elena-torres", "2026-11-10", "11:00 AM", "Follow-up", "Completed", { checkIn: { source: "QR", time: "10:57 AM" } }),
  ap("elena-torres", "2026-11-18", "2:00 PM", "Examination", "Scheduled"),
  ap("elena-torres", "2026-11-24", "11:00 AM", "Follow-up", "Scheduled"),
  // Upcoming
  ap("derek-kim", "2026-10-12", "9:00 AM", "Initial / Evaluation", "Completed", { checkIn: { source: "QR", time: "8:54 AM" } }),
  ap("derek-kim", "2026-10-29", "2:00 PM", "Recurring session", "Completed", { checkIn: { source: "QR", time: "1:56 PM" }, series: "Every Thursday" }),
  ap("derek-kim", "2026-11-12", "2:00 PM", "Recurring session", "Completed", { checkIn: { source: "Manual", time: "2:04 PM" }, series: "Every Thursday" }),
  ap("derek-kim", "2026-11-19", "2:00 PM", "Recurring session", "Scheduled", { series: "Every Thursday" }),
  ap("sofia-patel", "2026-10-20", "2:15 PM", "Initial / Evaluation", "Completed", { checkIn: { source: "QR", time: "2:10 PM" } }),
  ap("sofia-patel", "2026-11-03", "2:15 PM", "Follow-up", "Completed", { checkIn: { source: "QR", time: "2:12 PM" } }),
  ap("sofia-patel", "2026-11-14", "2:15 PM", "Follow-up", "Completed", { checkIn: { source: "Manual", time: "2:20 PM" } }),
  ap("sofia-patel", "2026-11-20", "9:00 AM", "Follow-up", "Scheduled"),
  ap("rachel-brooks", "2026-09-10", "3:30 PM", "Initial / Evaluation", "Completed", { checkIn: { source: "QR", time: "3:24 PM" } }),
  ap("rachel-brooks", "2026-10-03", "3:30 PM", "Recurring session", "Completed", { checkIn: { source: "QR", time: "3:26 PM" }, series: "Every Saturday" }),
  ap("rachel-brooks", "2026-11-07", "3:30 PM", "Recurring session", "Completed", { checkIn: { source: "QR", time: "3:25 PM" }, series: "Every Saturday" }),
  ap("rachel-brooks", "2026-11-14", "3:30 PM", "Recurring session", "Completed", { checkIn: { source: "QR", time: "3:28 PM" }, series: "Every Saturday" }),
  ap("rachel-brooks", "2026-11-21", "3:30 PM", "Recurring session", "Scheduled", { series: "Every Saturday" }),
  ap("rachel-brooks", "2026-11-28", "2:00 PM", "Procedure", "Scheduled", { procedureId: "pr-rfa" }),
  ap("sofia-patel", "2026-11-17", "2:00 PM", "Procedure", "Pending approval", { procedureId: "pr-mbb" }),
];

/* ---------- orders, referrals and procedures ---------- */

export type ReqKind = "Order" | "Referral" | "Procedure";
export type OrderStatus = "pending" | "rejected" | "assigned" | "awaiting-facility" | "scheduled" | "shipped" | "missed" | "completed";
export type ReferralStatus = "pending" | "rejected" | "awaiting-provider" | "needs-scheduling" | "scheduled" | "fulfilled" | "no-show" | "follow-up" | "completed";
export type ProcedureStatus = "pending" | "needs-scheduling" | "rejected" | "date-passed" | "scheduled" | "completed";
export type ReqStatus = OrderStatus | ReferralStatus | ProcedureStatus;

export interface ReqEvent { label: string; date?: string; by?: string; done: boolean; current?: boolean }

export interface Request {
  id: string;
  kind: ReqKind;
  patientId: string;
  title: string;
  status: ReqStatus;
  placed: string; // ISO
  urgency?: "Routine" | "Urgent";
  // order
  orderType?: "Imaging" | "Lab work" | "Medical equipment" | "Other";
  bodyPart?: string;
  facility?: string;
  /** Scheduled, shipped, missed or completed date. */
  eventDate?: string;
  // referral
  direction?: "sent" | "received";
  provider?: string;
  providerSpecialty?: string;
  receivedFrom?: string;
  /** Provider the attorney chose instead of the requested one (RF-05). */
  changedFrom?: string;
  // procedure
  requestedBy?: "you" | "attorney";
  date?: string; // proposed / scheduled date
  time?: string;
  description?: string;
  notes?: string;
  reason?: string; // rejection reason
  records: string[];
  results?: string[];
  approvedOn?: string;
  /** Date the attorney rejected it (OR-07, RF-06, PA-10). */
  rejectedOn?: string;
}

export const seedRequests: Request[] = [
  // Orders (LS-01)
  { id: "or-mri-c", kind: "Order", patientId: "ana-morales", title: "MRI, cervical spine", orderType: "Imaging", bodyPart: "Neck", urgency: "Routine", status: "assigned", facility: "Houston Imaging Partners", placed: "2026-11-18", approvedOn: "2026-11-18", notes: "Pain radiating into the left arm. Compare with the October X-ray.", records: ["Initial evaluation notes.pdf", "Pain management assessment.pdf"] },
  { id: "or-mri-sh", kind: "Order", patientId: "sofia-patel", title: "MRI, left shoulder", orderType: "Imaging", bodyPart: "Shoulder", urgency: "Routine", status: "pending", placed: "2026-11-18", notes: "Limited overhead range of motion after six weeks of therapy.", records: ["Progress notes, November.pdf"] },
  { id: "or-brace-k", kind: "Order", patientId: "marcus-johnson", title: "Knee brace", orderType: "Medical equipment", bodyPart: "Knee", urgency: "Routine", status: "rejected", placed: "2026-11-14", reason: "Exam notes missing. Attach the knee exam from October and resubmit.", records: [] },
  { id: "or-ncs", kind: "Order", patientId: "elena-torres", title: "Nerve conduction study", orderType: "Other", bodyPart: "Wrist", urgency: "Urgent", status: "awaiting-facility", facility: "Austin Neurodiagnostics", placed: "2026-11-13", approvedOn: "2026-11-14", notes: "Numbness in the right hand. Rule out carpal tunnel.", records: ["Initial evaluation notes.pdf"] },
  { id: "or-xr-k", kind: "Order", patientId: "derek-kim", title: "X-ray, right knee", orderType: "Imaging", bodyPart: "Knee", urgency: "Routine", status: "scheduled", facility: "Austin Imaging Group", eventDate: "2026-11-24", placed: "2026-11-12", approvedOn: "2026-11-12", records: [] },
  { id: "or-blood", kind: "Order", patientId: "ana-morales", title: "Blood panel, inflammation markers", orderType: "Lab work", urgency: "Routine", status: "missed", facility: "Gulf Coast Lab Partners", eventDate: "2026-11-12", placed: "2026-11-05", approvedOn: "2026-11-06", records: [] },
  { id: "or-brace-lb", kind: "Order", patientId: "ana-morales", title: "Lumbar support brace", orderType: "Medical equipment", bodyPart: "Lower back", urgency: "Routine", status: "shipped", facility: "Gulf Coast Medical Supply", eventDate: "2026-11-17", placed: "2026-11-10", approvedOn: "2026-11-11", records: [] },
  { id: "or-us-sh", kind: "Order", patientId: "rachel-brooks", title: "Ultrasound, right shoulder", orderType: "Imaging", bodyPart: "Shoulder", urgency: "Routine", status: "completed", facility: "Houston Imaging Partners", eventDate: "2026-11-03", placed: "2026-10-28", approvedOn: "2026-10-29", records: [], results: ["Ultrasound right shoulder report.pdf", "Ultrasound images.zip"] },
  { id: "or-mri-l", kind: "Order", patientId: "ana-morales", title: "MRI, lumbar spine", orderType: "Imaging", bodyPart: "Lower back", urgency: "Routine", status: "completed", facility: "Houston Imaging Partners", eventDate: "2026-11-10", placed: "2026-10-28", approvedOn: "2026-10-29", records: [], results: ["MRI lumbar spine results.pdf"] },
  // Referrals (LS-02)
  { id: "rf-spine", kind: "Referral", patientId: "ana-morales", title: "Spine surgery consult", direction: "sent", provider: "San Antonio Spine Center", providerSpecialty: "Spine surgery", urgency: "Routine", status: "pending", placed: "2026-11-18", notes: "Persistent lumbar pain with a disc protrusion at L4-L5 after the MRI. Conservative care and an epidural injection have not been enough. Requesting a surgical consult.", records: ["MRI lumbar spine results.pdf", "Initial evaluation notes.pdf"] },
  { id: "rf-maya", kind: "Referral", patientId: "maya-ortiz", title: "Initial appointment needed", direction: "received", provider: "Dr. Marcus Allen", receivedFrom: "Coastal Chiropractic Network", urgency: "Urgent", status: "needs-scheduling", placed: "2026-11-18", notes: "Neck and upper back pain not improving after four weeks of chiropractic care. Please evaluate for pain management.", records: ["Referral form.pdf", "Chiropractic progress notes.pdf"] },
  { id: "rf-chiro", kind: "Referral", patientId: "derek-kim", title: "Chiropractic care", direction: "sent", provider: "Texas Spine Network", providerSpecialty: "Chiropractic", urgency: "Routine", status: "rejected", placed: "2026-11-17", reason: "Patient already in treatment with another chiropractor.", records: [] },
  { id: "rf-pain", kind: "Referral", patientId: "elena-torres", title: "Pain management", direction: "sent", provider: "Gulf Coast Pain Care", providerSpecialty: "Pain management", urgency: "Routine", status: "awaiting-provider", placed: "2026-11-13", approvedOn: "2026-11-14", records: [] },
  { id: "rf-ortho-a", kind: "Referral", patientId: "ana-morales", title: "Orthopedic consult", direction: "sent", provider: "North Texas Orthopedics", providerSpecialty: "Orthopedics", urgency: "Routine", status: "scheduled", eventDate: "2026-11-24", placed: "2026-10-20", approvedOn: "2026-10-21", records: [] },
  { id: "rf-pt", kind: "Referral", patientId: "sofia-patel", title: "Physical therapy", direction: "sent", provider: "Dallas Physical Therapy Alliance", providerSpecialty: "Physical therapy", urgency: "Urgent", status: "follow-up", eventDate: "2026-11-25", placed: "2026-10-06", approvedOn: "2026-10-07", records: [] },
  { id: "rf-ortho-m", kind: "Referral", patientId: "marcus-johnson", title: "Orthopedic consult", direction: "sent", provider: "North Texas Orthopedics", providerSpecialty: "Orthopedics", urgency: "Routine", status: "no-show", eventDate: "2026-11-12", placed: "2026-10-24", approvedOn: "2026-10-25", records: [] },
  { id: "rf-ortho-r", kind: "Referral", patientId: "rachel-brooks", title: "Orthopedic consult", direction: "sent", provider: "North Texas Orthopedics", providerSpecialty: "Orthopedics", urgency: "Routine", status: "completed", placed: "2026-09-18", approvedOn: "2026-09-19", records: [], results: ["Orthopedic treatment summary.pdf"] },
  // Procedures (LS-03)
  { id: "pr-facet", kind: "Procedure", patientId: "ana-morales", title: "Facet joint injection", requestedBy: "attorney", status: "needs-scheduling", placed: "2026-11-17", approvedOn: "2026-11-17", description: "Facet joint injection at L4-L5 and L5-S1, requested by the attorney after the MRI.", records: [] },
  { id: "pr-lesi", kind: "Procedure", patientId: "ana-morales", title: "Lumbar epidural steroid injection", requestedBy: "you", status: "pending", date: "2026-11-21", time: "2:00 PM", placed: "2026-11-14", description: "Fluoroscopy-guided injection at L4-L5 to reduce lower back and leg pain. Recommended after the MRI showed a disc protrusion.", notes: "Patient should arrange a ride home.", records: ["MRI lumbar spine results.pdf", "Initial evaluation notes.pdf"] },
  { id: "pr-epi", kind: "Procedure", patientId: "derek-kim", title: "Epidural injection", requestedBy: "you", status: "rejected", date: "2026-11-19", time: "9:00 AM", placed: "2026-11-10", description: "Knee joint injection to reduce swelling.", reason: "Records incomplete. Attach the knee X-ray report before resubmitting.", records: [] },
  { id: "pr-mbb", kind: "Procedure", patientId: "sofia-patel", title: "Medial branch block", requestedBy: "you", status: "date-passed", date: "2026-11-17", time: "2:00 PM", placed: "2026-11-06", description: "Diagnostic medial branch block at C5-C6 for upper back pain.", records: [] },
  { id: "pr-tpi", kind: "Procedure", patientId: "ana-morales", title: "Trigger point injections", requestedBy: "you", status: "completed", date: "2026-10-28", time: "9:00 AM", placed: "2026-10-16", approvedOn: "2026-10-17", description: "Trigger point injections in the trapezius.", records: [] },
  { id: "pr-rfa", kind: "Procedure", patientId: "rachel-brooks", title: "Radiofrequency ablation", requestedBy: "you", status: "scheduled", date: "2026-11-28", time: "2:00 PM", placed: "2026-11-05", approvedOn: "2026-11-06", description: "Radiofrequency ablation of the suprascapular nerve.", records: [] },
];

/** Status labels as the design writes them, per kind. */
export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: string }> = {
  pending: { label: "Pending attorney approval", tone: "warning" },
  rejected: { label: "Rejected by attorney", tone: "danger" },
  assigned: { label: "Assigned to facility", tone: "info" },
  "awaiting-facility": { label: "Awaiting facility onboarding", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "info" },
  shipped: { label: "Shipped", tone: "info" },
  missed: { label: "Missed", tone: "danger" },
  completed: { label: "Results uploaded", tone: "success" },
};
export const REFERRAL_STATUS: Record<ReferralStatus, { label: string; tone: string }> = {
  pending: { label: "Pending attorney approval", tone: "warning" },
  rejected: { label: "Rejected by attorney", tone: "danger" },
  "awaiting-provider": { label: "Awaiting provider onboarding", tone: "neutral" },
  "needs-scheduling": { label: "Needs scheduling", tone: "brand" },
  scheduled: { label: "Scheduled", tone: "info" },
  fulfilled: { label: "Fulfilled", tone: "success" },
  "no-show": { label: "No-show", tone: "danger" },
  "follow-up": { label: "Follow-up scheduled", tone: "info" },
  completed: { label: "Treatment completed", tone: "success" },
};
export const PROCEDURE_STATUS: Record<ProcedureStatus, { label: string; tone: string }> = {
  pending: { label: "Pending attorney approval", tone: "warning" },
  "needs-scheduling": { label: "Needs scheduling", tone: "brand" },
  rejected: { label: "Rejected by attorney", tone: "danger" },
  "date-passed": { label: "Date passed, propose a new date", tone: "warning" },
  scheduled: { label: "Scheduled", tone: "info" },
  completed: { label: "Completed", tone: "success" },
};
export function statusOf(r: Request): { label: string; tone: string } {
  if (r.kind === "Order") return ORDER_STATUS[r.status as OrderStatus];
  if (r.kind === "Referral") return REFERRAL_STATUS[r.status as ReferralStatus];
  return PROCEDURE_STATUS[r.status as ProcedureStatus];
}
export const KIND_ICON: Record<ReqKind, string> = { Order: "clipboard-list", Referral: "user-plus", Procedure: "activity" };
export const BODY_PARTS = ["Neck", "Upper back", "Lower back", "Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle", "Other"];
export const ORDER_TYPES = ["Imaging", "Lab work", "Medical equipment", "Other"] as const;

/* ---------- records, requests for records, bills ---------- */

export type Uploader = "Attorney" | "Other provider" | "Facility" | "You";
export interface RecordDoc {
  id: string;
  patientId: string;
  title: string;
  meta: string; // "PDF · 3.2 MB · 8 pages"
  from: string;
  fromInitials: string;
  fromSub: string;
  by: Uploader;
  date: string; // ISO
  time: string;
  isNew?: boolean;
  isBill?: boolean;
}

let recSeq = 0;
const rd = (patientId: string, title: string, meta: string, from: string, fromInitials: string, fromSub: string, by: Uploader, date: string, time: string, extra: Partial<RecordDoc> = {}): RecordDoc =>
  ({ id: `rd-${++recSeq}`, patientId, title, meta, from, fromInitials, fromSub, by, date, time, ...extra });

export const seedRecords: RecordDoc[] = [
  rd("ana-morales", "MRI lumbar spine results.pdf", "PDF · 3.2 MB · 8 pages", "Houston Imaging Partners", "HI", "Imaging facility", "Facility", "2026-11-12", "10:14 AM", { isNew: true }),
  rd("ana-morales", "Spine surgery consultation.pdf", "PDF · 1.4 MB · 4 pages", "Dr. Elena Ruiz", "ER", "San Antonio Spine Center", "Other provider", "2026-11-08", "3:05 PM"),
  rd("ana-morales", "Referral form.pdf", "PDF · 148 KB · 2 pages", "Jordan Cole", "JC", "Cole & Partners Law", "Attorney", "2026-10-02", "9:12 AM"),
  rd("ana-morales", "Initial evaluation notes.pdf", "PDF · 412 KB · 5 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-10-14", "4:30 PM"),
  rd("ana-morales", "X-ray cervical spine.jpg", "JPG · 2.1 MB", "Houston Imaging Partners", "HI", "Imaging facility", "Facility", "2026-10-12", "11:40 AM"),
  rd("ana-morales", "Insurance authorization letter.pdf", "PDF · 96 KB · 1 page", "Jordan Cole", "JC", "Cole & Partners Law", "Attorney", "2026-09-28", "2:18 PM"),
  rd("ana-morales", "Epidural injection report.pdf", "PDF · 880 KB · 3 pages", "Dr. Marcus Webb", "MW", "Gulf Coast Orthopedics", "Other provider", "2026-10-21", "1:02 PM"),
  rd("ana-morales", "Bill, October visits.pdf", "PDF · 214 KB · 2 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-10-30", "5:10 PM", { isBill: true }),
  rd("ana-morales", "Pain management assessment.pdf", "PDF · 356 KB · 4 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-10-28", "10:02 AM"),
  rd("sofia-patel", "Progress notes, November.pdf", "PDF · 290 KB · 3 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-11-14", "4:40 PM"),
  rd("maya-ortiz", "Referral form.pdf", "PDF · 148 KB · 2 pages", "Dr. Marcus Allen", "MA", "Coastal Chiropractic Network", "Other provider", "2026-11-14", "11:20 AM", { isNew: true }),
  rd("maya-ortiz", "Chiropractic progress notes.pdf", "PDF · 520 KB · 6 pages", "Dr. Marcus Allen", "MA", "Coastal Chiropractic Network", "Other provider", "2026-11-14", "11:21 AM", { isNew: true }),
  rd("derek-kim", "Knee X-ray report.pdf", "PDF · 610 KB · 2 pages", "Austin Imaging Group", "AI", "Imaging facility", "Facility", "2026-11-10", "9:30 AM"),
  rd("derek-kim", "Initial evaluation notes.pdf", "PDF · 380 KB · 4 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-10-12", "12:15 PM"),
  rd("derek-kim", "Referral form.pdf", "PDF · 152 KB · 2 pages", "Alicia Reyes", "AR", "Reyes Injury Law", "Attorney", "2026-10-08", "3:45 PM"),
  rd("rachel-brooks", "Ultrasound right shoulder report.pdf", "PDF · 1.1 MB · 3 pages", "Houston Imaging Partners", "HI", "Imaging facility", "Facility", "2026-11-03", "2:20 PM"),
  rd("rachel-brooks", "Orthopedic treatment summary.pdf", "PDF · 740 KB · 5 pages", "North Texas Orthopedics", "NT", "Other provider", "Other provider", "2026-10-30", "11:00 AM"),
  rd("marcus-johnson", "Referral form.pdf", "PDF · 150 KB · 2 pages", "Daniel Webb", "DW", "Webb Trial Group", "Attorney", "2026-09-20", "10:40 AM"),
  rd("marcus-johnson", "Initial evaluation notes.pdf", "PDF · 402 KB · 5 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-09-24", "1:30 PM"),
  rd("elena-torres", "Referral form.pdf", "PDF · 146 KB · 2 pages", "Alicia Reyes", "AR", "Reyes Injury Law", "Attorney", "2026-10-18", "9:05 AM"),
  rd("elena-torres", "Initial evaluation notes.pdf", "PDF · 395 KB · 4 pages", "Lone Star Pain Specialists", "LS", "Provider’s clinic", "You", "2026-10-22", "3:15 PM"),
  rd("luis-herrera", "Referral form.pdf", "PDF · 149 KB · 2 pages", "Alicia Reyes", "AR", "Reyes Injury Law", "Attorney", "2026-09-30", "4:20 PM"),
  rd("luis-herrera", "Lumbar X-ray report.pdf", "PDF · 520 KB · 2 pages", "Houston Imaging Partners", "HI", "Imaging facility", "Facility", "2026-10-06", "10:10 AM"),
  rd("tom-nguyen", "Referral form.pdf", "PDF · 151 KB · 2 pages", "Jordan Cole", "JC", "Cole & Partners Law", "Attorney", "2026-11-12", "2:00 PM", { isNew: true }),
];

export interface RecordRequest {
  id: string;
  patientId: string;
  title: string;
  by: string; // attorney or case manager name
  byInitials: string;
  byRole: string; // "Attorney · Cole & Partners Law"
  requested: string; // ISO
  note?: string;
  status: "open" | "sent";
  sentOn?: string;
  sentFiles?: string[];
}
export const seedRecordRequests: RecordRequest[] = [
  { id: "rr-1", patientId: "ana-morales", title: "MRI lumbar spine results", by: "Jordan Cole", byInitials: "JC", byRole: "Attorney · Cole & Partners Law", requested: "2026-11-16", note: "Needed for the demand letter.", status: "open" },
  { id: "rr-2", patientId: "ana-morales", title: "Treatment notes from October", by: "Jordan Cole", byInitials: "JC", byRole: "Attorney · Cole & Partners Law", requested: "2026-11-16", status: "open" },
  { id: "rr-3", patientId: "ana-morales", title: "October billing statement", by: "Maya Brooks", byInitials: "MB", byRole: "Case manager · Cole & Partners Law", requested: "2026-11-17", status: "open" },
  { id: "rr-4", patientId: "derek-kim", title: "Knee X-ray report", by: "Alicia Reyes", byInitials: "AR", byRole: "Attorney · Reyes Injury Law", requested: "2026-11-14", status: "open" },
];

export interface Bill { id: string; patientId: string; title: string; meta: string; uploaded: string }
export const seedBills: Bill[] = [
  { id: "bl-1", patientId: "ana-morales", title: "Bill, November visits.pdf", meta: "PDF · 188 KB · 2 pages", uploaded: "2026-11-18" },
  { id: "bl-2", patientId: "sofia-patel", title: "Bill, office visit.pdf", meta: "PDF · 120 KB · 1 page", uploaded: "2026-11-14" },
  { id: "bl-3", patientId: "ana-morales", title: "Bill, October visits.pdf", meta: "PDF · 214 KB · 2 pages", uploaded: "2026-10-30" },
  { id: "bl-4", patientId: "derek-kim", title: "Bill, injection series.pdf", meta: "PDF · 236 KB · 2 pages", uploaded: "2026-10-28" },
  { id: "bl-5", patientId: "ana-morales", title: "Bill, initial evaluation.pdf", meta: "PDF · 164 KB · 1 page", uploaded: "2026-10-14" },
  { id: "bl-6", patientId: "ana-morales", title: "Bill, X-ray cervical spine.pdf", meta: "PDF · 98 KB · 1 page", uploaded: "2026-10-12" },
];

/* ---------- notifications (NT-01, NT-02) ---------- */

export interface Alert { id: string; patientId: string; title: string; sub: string; when: string; group: "Today" | "Earlier"; read: boolean; action: "Open" | "Upload records"; to: string; tone: "red" | "amber" | "brand";
  /** NT-01c: a reminder about a records request still open. NT-01b: the attorney withdrew the request (row dimmed, no action). */
  variant?: "reminder" | "withdrawn" }
export const seedAlerts: Alert[] = [
  { id: "al-1", patientId: "ana-morales", title: "Order rejected", sub: "MRI, cervical spine · Reason: exam notes missing", when: "1h ago", group: "Today", read: false, action: "Open", to: "/provider/orders?open=or-mri-c", tone: "red" },
  { id: "al-2", patientId: "derek-kim", title: "Procedure rejected", sub: "Epidural injection · Reason: records incomplete", when: "2h ago", group: "Today", read: false, action: "Open", to: "/provider/procedures?open=pr-epi", tone: "red" },
  { id: "al-3", patientId: "sofia-patel", title: "Proposed date has passed", sub: "Medial branch block · Propose a new date", when: "5h ago", group: "Today", read: false, action: "Open", to: "/provider/procedures?open=pr-mbb", tone: "amber" },
  { id: "al-4", patientId: "derek-kim", title: "Referral rejected", sub: "Chiropractic care · Reason: patient already in treatment", when: "Yesterday", group: "Earlier", read: true, action: "Open", to: "/provider/referrals?open=rf-chiro", tone: "red" },
  { id: "al-5", patientId: "ana-morales", title: "Records requested", sub: "Jordan Cole requested the MRI report", when: "Yesterday", group: "Earlier", read: true, action: "Upload records", to: "/provider/documents", tone: "amber" },
  { id: "al-6", patientId: "ana-morales", title: "Procedure needs scheduling", sub: "Facet joint injection · Approved by Jordan Cole", when: "Nov 17", group: "Earlier", read: true, action: "Open", to: "/provider/procedures?open=pr-facet", tone: "brand" },
  { id: "al-7", patientId: "ana-morales", title: "Reminder: records still requested", sub: "Jordan Cole is still waiting on the MRI report — requested a few days ago", when: "Today", group: "Today", read: false, action: "Upload records", to: "/provider/patients/ana-morales?tab=documents", tone: "amber", variant: "reminder" },
  { id: "al-8", patientId: "derek-kim", title: "Request withdrawn", sub: "Alicia Reyes no longer needs the physical therapy notes — no action needed", when: "Nov 16", group: "Earlier", read: true, action: "Open", to: "/provider/patients/derek-kim?tab=documents", tone: "brand", variant: "withdrawn" },
];
export interface Update { id: string; actor: string; initials: string; text: string; when: string; group: "Today" | "Yesterday" | "Earlier"; read: boolean; to: string }
export const seedUpdates: Update[] = [
  { id: "up-1", actor: "Jordan Cole", initials: "JC", text: "Approved the MRI, cervical spine order for Ana Morales. Assigned to Houston Imaging Partners.", when: "8m ago", group: "Today", read: false, to: "/provider/orders?open=or-mri-c" },
  { id: "up-2", actor: "Jordan Cole", initials: "JC", text: "Approved the lumbar epidural steroid injection for Ana Morales. Fri, Nov 21, 2:00 PM.", when: "12m ago", group: "Today", read: false, to: "/provider/procedures?open=pr-lesi" },
  { id: "up-3", actor: "Jordan Cole", initials: "JC", text: "Approved the spine surgery consult referral for Ana Morales. San Antonio Spine Center.", when: "3h ago", group: "Today", read: false, to: "/provider/referrals?open=rf-spine" },
  { id: "up-4", actor: "Case Watch", initials: "CW", text: "San Antonio Spine Center has not joined yet. The spine surgery consult for Ana Morales waits for them.", when: "Yesterday", group: "Yesterday", read: true, to: "/provider/referrals?open=rf-spine" },
  { id: "up-5", actor: "Rachel Brooks", initials: "RB", text: "Checked in by QR code at 3:28 PM.", when: "Nov 14", group: "Earlier", read: true, to: "/provider/patients/rachel-brooks?tab=appointments" },
  { id: "up-6", actor: "Jordan Cole", initials: "JC", text: "Assigned Tom Nguyen to you.", when: "Nov 12", group: "Earlier", read: true, to: "/provider/patients/tom-nguyen" },
  { id: "up-7", actor: "Houston Imaging Partners", initials: "HI", text: "Uploaded the MRI lumbar spine results for Ana Morales.", when: "Nov 12", group: "Earlier", read: true, to: "/provider/patients/ana-morales?tab=documents" },
];

/* ---------- dates ---------- */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WDL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const parse = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (iso: string, n: number) => { const d = parse(iso); d.setDate(d.getDate() + n); return toIso(d); };
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
/** "Nov 18" */
export const fmtShort = (iso: string) => { const d = parse(iso); return `${MON[d.getMonth()]} ${d.getDate()}`; };
/** "Tue, Nov 18" */
export const fmtDay = (iso: string) => { const d = parse(iso); return `${WD[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`; };
/** "Tuesday, Nov 18, 2026" */
export const fmtLong = (iso: string) => { const d = parse(iso); return `${WDL[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
/** "NOV" */
export const fmtMon = (iso: string) => MON[parse(iso).getMonth()].toUpperCase();
export const dayNum = (iso: string) => parse(iso).getDate();
/** "Today", "Yesterday", or "Nov 14". */
export const fmtRel = (iso: string) => (iso === TODAY ? "Today" : iso === addDays(TODAY, -1) ? "Yesterday" : fmtShort(iso));
/** Minutes after midnight, for sorting "10:30 AM". */
export const timeKey = (t: string) => { const m = t.match(/(\d+):(\d+)\s*(AM|PM)/i); if (!m) return 0; let h = +m[1] % 12; if (m[3].toUpperCase() === "PM") h += 12; return h * 60 + +m[2]; };
export const TIME_SLOTS = (() => { const out: string[] = []; for (let m = 8 * 60; m <= 17 * 60; m += 30) { const h = Math.floor(m / 60), mm = m % 60; out.push(`${((h + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`); } return out; })();
export const initialsOf = (name: string) => name.replace(/^Dr\.\s*/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** Stable avatar colour 0 to 5 (index.css data-pc). */
export const pcOf = (name: string) => { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 6; };

/* ---------- derived ---------- */

export const sortAppts = (a: Appointment, b: Appointment) => a.date.localeCompare(b.date) || timeKey(a.time) - timeKey(b.time);

/** The compliance tracker: last 10 appointments, oldest to newest, as attended / missed / scheduled. */
export function trackerOf(appts: Appointment[]) {
  const list = appts.filter((a) => a.status !== "Cancelled" && a.status !== "Pending approval").sort(sortAppts).slice(-10);
  const cells = list.map((a) => ({ a, s: a.status === "Completed" ? "attended" : a.status === "No-show" ? "missed" : "scheduled" as "attended" | "missed" | "scheduled" }));
  const attended = cells.filter((c) => c.s === "attended").length;
  const missed = cells.filter((c) => c.s === "missed").length;
  const scheduled = cells.filter((c) => c.s === "scheduled").length;
  const past = attended + missed;
  const rate = past ? attended / past : 1;
  const compliance: Compliance = past === 0 ? "On track" : rate >= 0.8 ? "On track" : rate >= 0.6 ? "At risk" : "Off track";
  return { cells, attended, missed, scheduled, compliance };
}
export const COMPLIANCE_TONE: Record<Compliance, string> = { "On track": "success", "At risk": "warning", "Off track": "danger" };
export const APPT_TONE: Record<ApptStatus, string> = { Scheduled: "info", Completed: "success", "No-show": "danger", "Pending approval": "warning", Cancelled: "neutral" };
