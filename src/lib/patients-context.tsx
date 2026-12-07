import React, { createContext, useContext, useMemo, useState } from "react";
import {
  DIRECTORY, TODAY, assignedTreatment, emptyTreatment, fmtShort, hydrate, initialsOf, seedPatients,
  type BillStatus, type DocTag, type Patient, type Person, type TreatmentData,
} from "./patients-data";

interface NewCase {
  bodyParts: string[];
  dateOfInjury: string;
  treatment: string;
  injury: string;
  details: string;
  code?: string;
  caseManager?: Person;
}

interface Ctx {
  patients: Patient[];
  get: (id: string) => Patient | undefined;
  addPatient: (p: { name: string; phone: string; email: string }) => Patient;
  editPatient: (id: string, p: { name: string; phone: string; email: string }) => void;
  setStatus: (id: string, status: Patient["status"]) => void;
  removePatient: (id: string) => void;
  addCase: (id: string, c: NewCase) => string;
  startTreatment: (id: string, caseId: string, provider: string) => string;
  toggleTodo: (id: string, tid: string, todoId: string) => void;
  decideRequest: (id: string, tid: string, reqId: string, decision: "approve" | "reject" | "resend") => void;
  decideAppointment: (id: string, tid: string, index: number, decision: "approve" | "reject") => void;
  tagRecord: (id: string, tid: string, recordId: string, tag: DocTag) => void;
  /** Documents to review: create a referral, order or procedure from a record, and mark the record reviewed. */
  createRequest: (id: string, tid: string, recordId: string, r: NewRequest) => string;
  addRecords: (id: string, tid: string, names: string[]) => void;
  saveBill: (id: string, tid: string, billId: string, data: { amount: number; status: BillStatus; service: string }) => void;
  setSettlement: (id: string, tid: string, amount: number) => void;
}

export interface NewRequest {
  type: "Referral" | "Order" | "Procedure";
  title: string;
  body: string;
  to: string;
  urgency: "Routine" | "Urgent";
  tag: DocTag;
}

let ownSeq = 300;

const PatientsContext = createContext<Ctx | null>(null);

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + Math.random().toString(36).slice(2, 6);
}

export function PatientsProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Patient[]>(seedPatients);
  const update = (id: string, fn: (p: Patient) => Patient) => setList((all) => all.map((p) => (p.id === id ? hydrate(fn(p)) : p)));
  const updateT = (id: string, tid: string, fn: (d: TreatmentData) => TreatmentData) =>
    update(id, (p) => ({ ...p, cases: p.cases.map((c) => ({ ...c, treatments: c.treatments.map((t) => (t.id === tid ? { ...t, data: fn(t.data) } : t)) })) }));

  const value = useMemo<Ctx>(
    () => ({
      patients: list,
      get: (id) => list.find((p) => p.id === id),
      addPatient: ({ name, phone, email }) => {
        const p = hydrate({
          id: slug(name), name, initials: initialsOf(name), email, phone, status: "Invited", cases: [], providers: [], invitedOn: fmtShort(TODAY),
          list: { cases: "" }, compliance: { label: "On track", tone: "success", dots: [], note: "" }, alerts: [],
        });
        setList((all) => [p, ...all]);
        return p;
      },
      editPatient: (id, { name, phone, email }) => update(id, (p) => ({ ...p, name, phone, email, initials: initialsOf(name) })),
      setStatus: (id, status) => update(id, (p) => ({ ...p, status })),
      removePatient: (id) => setList((all) => all.filter((p) => p.id !== id)),
      addCase: (id, c) => {
        const caseId = (c.code ?? `CW-${Math.floor(1100 + Math.random() * 800)}`).toLowerCase();
        update(id, (p) => ({
          ...p,
          caseManager: c.caseManager ?? p.caseManager,
          cases: [
            ...p.cases,
            { id: caseId, name: c.bodyParts.join(" and ") || "New case", code: caseId.toUpperCase(), injury: c.dateOfInjury ? fmtShort(new Date(`${c.dateOfInjury}T12:00:00`)) : undefined, attention: 0, treatments: c.treatment ? [emptyTreatment(`t-${caseId}`, c.treatment)] : [] },
          ],
        }));
        return caseId;
      },
      startTreatment: (id, caseId, provider) => {
        const d = DIRECTORY.find((x) => x.name === provider);
        let tid = `t-${Date.now()}`;
        update(id, (p) => {
          const cases = p.cases.map((c) => {
            if (c.id !== caseId) return c;
            const open = c.treatments.find((t) => !t.provider);
            const name = open?.name ?? d?.sp ?? "Treatment";
            if (open) tid = open.id;
            const t = assignedTreatment(tid, name, provider, c.name);
            const treatments = open ? c.treatments.map((x) => (x === open ? t : x)) : [...c.treatments, t];
            return { ...c, treatments };
          });
          const providers = p.providers.some((x) => x.name === provider)
            ? p.providers
            : [...p.providers, { name: provider, initials: d?.initials ?? initialsOf(provider), role: `${d?.sp ?? "Treating"} specialist`, tag: "Assigned" as const }];
          return { ...p, status: p.status === "Invited" ? p.status : "Active", cases, providers };
        });
        return tid;
      },
      toggleTodo: (id, tid, todoId) =>
        updateT(id, tid, (d) => ({ ...d, doneTodos: d.doneTodos.includes(todoId) ? d.doneTodos.filter((x) => x !== todoId) : [...d.doneTodos, todoId] })),
      decideRequest: (id, tid, reqId, decision) =>
        updateT(id, tid, (d) => ({
          ...d,
          requests: d.requests.map((r) => {
            if (r.id !== reqId) return r;
            if (decision === "approve") return { ...r, status: "Approved", tone: "success", age: "Just now", ageT: "", next: "Provider to schedule", nextSub: "Patient notified", nextT: "g", act: undefined };
            if (decision === "reject") return { ...r, status: "Rejected", tone: "danger", age: "Just now", ageT: "", next: "Provider to resubmit", nextSub: "Rejected just now", nextT: "", reason: "Reason sent to the provider", act: undefined };
            return { ...r, nextSub: "Invitation resent just now", act: undefined };
          }),
          appointments: d.appointments.map((a) => {
            const r = d.requests.find((x) => x.id === reqId);
            if (!r || decision === "resend" || a.status !== "Pending approval" || a.procedure !== r.title) return a;
            return { ...a, status: decision === "approve" ? "Approved" : "Rejected", note: decision === "approve" ? "Approved by you" : "Rejected by you" };
          }),
        })),
      decideAppointment: (id, tid, index, decision) =>
        updateT(id, tid, (d) => {
          const appt = d.appointments[index];
          return {
            ...d,
            appointments: d.appointments.map((a, i) => (i === index ? { ...a, status: decision === "approve" ? "Approved" : "Rejected", note: decision === "approve" ? "Approved by you" : "Rejected by you" } : a)),
            requests: d.requests.map((r) =>
              r.act === "decide" && appt?.procedure === r.title
                ? decision === "approve"
                  ? { ...r, status: "Approved", tone: "success", age: "Just now", ageT: "", next: "Procedure booked", nextSub: appt.date.replace(/^\w+, /, ""), nextT: "g", act: undefined }
                  : { ...r, status: "Rejected", tone: "danger", age: "Just now", ageT: "", next: "Provider to resubmit", nextSub: "Rejected just now", nextT: "", reason: "Reason sent to the provider", act: undefined }
                : r,
            ),
          };
        }),
      tagRecord: (id, tid, recordId, tag) => updateT(id, tid, (d) => ({ ...d, records: d.records.map((r) => (r.id === recordId ? { ...r, tag, isNew: false } : r)) })),
      createRequest: (id, tid, recordId, r) => {
        const reqId = `#REQ-${String(ownSeq++).padStart(3, "0")}`;
        const on = fmtShort(TODAY);
        updateT(id, tid, (d) => ({
          ...d,
          records: d.records.map((x) => (x.id === recordId ? { ...x, tag: r.tag, isNew: false } : x)),
          requests: [
            {
              id: reqId, title: r.title, type: r.type, body: r.body, by: "You", byRole: "Attorney", on, status: r.type === "Order" ? "Sent to facility" : "Sent to provider",
              tone: "neutral", to: r.to, toSub: `Sent ${on}`, urgency: r.urgency, age: "Just now", ageT: "", next: r.type === "Order" ? "Facility to schedule" : "Provider to accept",
              nextSub: "Sent just now", nextT: "", records: "1 record attached",
            },
            ...d.requests,
          ],
        }));
        return reqId;
      },
      addRecords: (id, tid, names) =>
        updateT(id, tid, (d) => ({
          ...d,
          records: [
            ...names.map((n, i) => ({ id: `u${Date.now()}${i}`, title: n, uploaded: "Today", by: "Jordan Cole (you)", byInitials: "JC", byRole: "Attorney", tag: "Untagged" as DocTag, image: /\.dcm$/i.test(n) })),
            ...d.records,
          ],
        })),
      saveBill: (id, tid, billId, { amount, status, service }) =>
        updateT(id, tid, (d) => ({ ...d, bills: d.bills.map((b) => (b.id === billId ? { ...b, amount, status, service, dates: b.dates === "No service dates yet" ? service : b.dates } : b)) })),
      setSettlement: (id, tid, amount) => updateT(id, tid, (d) => ({ ...d, settlement: amount })),
    }),
    [list],
  );

  return <PatientsContext.Provider value={value}>{children}</PatientsContext.Provider>;
}

export function usePatients() {
  const ctx = useContext(PatientsContext);
  if (!ctx) throw new Error("usePatients must be used within PatientsProvider");
  return ctx;
}
