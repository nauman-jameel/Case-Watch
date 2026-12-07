/* Provider portal state. Demo data only: everything resets on reload. */
import React, { createContext, useContext, useMemo, useState } from "react";
import {
  ATTORNEYS, CASE_MANAGERS, ME, TODAY, seedAlerts, seedAppointments, seedBills, seedPatients, seedRecordRequests, seedRecords, seedRequests, seedUpdates,
  sortAppts, trackerOf,
  type Alert, type Appointment, type ApptStatus, type Bill, type Patient, type RecordDoc, type RecordRequest, type Request, type Update,
} from "./data";

let seq = 1000;
export const newId = (p: string) => `${p}-${++seq}`;

/** File name to a design-style meta line, e.g. "PDF · 1.2 MB". */
export function metaFor(name: string) {
  const ext = (name.split(".").pop() || "pdf").toUpperCase();
  const kb = 80 + ((name.length * 137) % 2400);
  return `${ext} · ${kb > 1000 ? `${(kb / 1000).toFixed(1)} MB` : `${kb} KB`}`;
}

export interface ProviderCtx {
  patients: Patient[];
  appointments: Appointment[];
  requests: Request[];
  records: RecordDoc[];
  recordRequests: RecordRequest[];
  bills: Bill[];
  alerts: Alert[];
  updates: Update[];

  patient: (id: string) => Patient | undefined;
  attorneyOf: (p: Patient) => (typeof ATTORNEYS)[string];
  caseManagerOf: (p: Patient) => (typeof CASE_MANAGERS)[string];
  apptsOf: (patientId: string) => Appointment[];
  requestsOf: (patientId: string) => Request[];
  recordsOf: (patientId: string) => RecordDoc[];
  billsOf: (patientId: string) => Bill[];
  openRequestsOf: (patientId: string) => RecordRequest[];
  nextAppt: (patientId: string) => Appointment | undefined;
  lastVisit: (patientId: string) => Appointment | undefined;
  tracker: (patientId: string) => ReturnType<typeof trackerOf>;

  /** Appointments */
  addAppointments: (a: Omit<Appointment, "id">[]) => Appointment[];
  updateAppointment: (id: string, patch: Partial<Appointment>) => void;
  checkIn: (id: string, source?: "QR" | "Manual") => void;
  setApptStatus: (id: string, status: ApptStatus) => void;
  cancelAppointment: (id: string, reason?: string) => void;

  /** Orders, referrals and procedures */
  addRequest: (r: Omit<Request, "id" | "placed"> & { placed?: string }) => Request;
  updateRequest: (id: string, patch: Partial<Request>) => void;

  /** Records and bills */
  addRecords: (patientId: string, names: string[], opts?: { bill?: boolean; metas?: string[] }) => RecordDoc[];
  respondToRequests: (ids: string[], files: string[], metas?: string[]) => void;
  addBill: (patientId: string, names: string[], metas?: string[]) => Bill[];

  /** Notifications */
  setAlertRead: (id: string, read: boolean) => void;
  setUpdateRead: (id: string, read: boolean) => void;
  markAllUpdatesRead: () => void;
  pushUpdate: (u: Omit<Update, "id" | "when" | "group" | "read">) => void;
}

const Ctx = createContext<ProviderCtx | null>(null);

export function ProviderStoreProvider({ children }: { children: React.ReactNode }) {
  const [patients] = useState(seedPatients);
  const [appointments, setAppointments] = useState(seedAppointments);
  const [requests, setRequests] = useState(seedRequests);
  const [records, setRecords] = useState(seedRecords);
  const [recordRequests, setRecordRequests] = useState(seedRecordRequests);
  const [bills, setBills] = useState(seedBills);
  const [alerts, setAlerts] = useState(seedAlerts);
  const [updates, setUpdates] = useState(seedUpdates);

  const value = useMemo<ProviderCtx>(() => {
    const now = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const apptsOf = (pid: string) => appointments.filter((a) => a.patientId === pid).sort(sortAppts);
    const ctx: ProviderCtx = {
      patients, appointments, requests, records, recordRequests, bills, alerts, updates,
      patient: (id) => patients.find((p) => p.id === id),
      attorneyOf: (p) => ATTORNEYS[p.attorney],
      caseManagerOf: (p) => CASE_MANAGERS[p.attorney],
      apptsOf,
      requestsOf: (pid) => requests.filter((r) => r.patientId === pid),
      recordsOf: (pid) => records.filter((r) => r.patientId === pid).sort((a, b) => b.date.localeCompare(a.date)),
      billsOf: (pid) => bills.filter((b) => b.patientId === pid).sort((a, b) => b.uploaded.localeCompare(a.uploaded)),
      openRequestsOf: (pid) => recordRequests.filter((r) => r.patientId === pid && r.status === "open"),
      nextAppt: (pid) => apptsOf(pid).find((a) => a.date >= TODAY && (a.status === "Scheduled" || a.status === "Pending approval")),
      lastVisit: (pid) => [...apptsOf(pid)].reverse().find((a) => a.date <= TODAY && a.status === "Completed"),
      tracker: (pid) => trackerOf(apptsOf(pid)),

      addAppointments: (list) => {
        const made = list.map((a) => ({ ...a, id: newId("ap") }));
        setAppointments((all) => [...all, ...made]);
        return made;
      },
      updateAppointment: (id, patch) => setAppointments((all) => all.map((a) => (a.id === id ? { ...a, ...patch } : a))),
      checkIn: (id, source = "Manual") => setAppointments((all) => all.map((a) => (a.id === id ? { ...a, checkIn: { source, time: now() } } : a))),
      setApptStatus: (id, status) => setAppointments((all) => all.map((a) => (a.id === id ? { ...a, status } : a))),
      cancelAppointment: (id, reason) => setAppointments((all) => all.map((a) => (a.id === id ? { ...a, status: "Cancelled", cancelReason: reason } : a))),

      addRequest: (r) => {
        const made: Request = { ...r, placed: r.placed ?? TODAY, id: newId(r.kind === "Order" ? "or" : r.kind === "Referral" ? "rf" : "pr") };
        setRequests((all) => [made, ...all]);
        return made;
      },
      updateRequest: (id, patch) => setRequests((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r))),

      addRecords: (pid, names, opts) => {
        const made: RecordDoc[] = names.map((title, i) => ({
          id: newId("rd"), patientId: pid, title, meta: opts?.metas?.[i] ?? metaFor(title), from: ME.clinic, fromInitials: ME.clinicInitials, fromSub: "Provider’s clinic",
          by: "You", date: TODAY, time: now(), isBill: opts?.bill,
        }));
        setRecords((all) => [...made, ...all]);
        return made;
      },
      respondToRequests: (ids, files, metas) => {
        setRecordRequests((all) => all.map((r) => (ids.includes(r.id) ? { ...r, status: "sent", sentOn: TODAY, sentFiles: files } : r)));
        const pid = recordRequests.find((r) => ids.includes(r.id))?.patientId;
        if (pid) ctx.addRecords(pid, files, { metas });
      },
      addBill: (pid, names, metas) => {
        const made: Bill[] = names.map((title, i) => ({ id: newId("bl"), patientId: pid, title, meta: metas?.[i] ?? metaFor(title), uploaded: TODAY }));
        setBills((all) => [...made, ...all]);
        ctx.addRecords(pid, names, { bill: true, metas });
        return made;
      },

      setAlertRead: (id, read) => setAlerts((all) => all.map((a) => (a.id === id ? { ...a, read } : a))),
      setUpdateRead: (id, read) => setUpdates((all) => all.map((u) => (u.id === id ? { ...u, read } : u))),
      markAllUpdatesRead: () => setUpdates((all) => all.map((u) => ({ ...u, read: true }))),
      pushUpdate: (u) => setUpdates((all) => [{ ...u, id: newId("up"), when: "Just now", group: "Today", read: false }, ...all]),
    };
    return ctx;
  }, [patients, appointments, requests, records, recordRequests, bills, alerts, updates]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProvider() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useProvider must be used inside ProviderStoreProvider");
  return c;
}
