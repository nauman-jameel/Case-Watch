/* Billing (sidebar list), ported from the design boards LS-04 (bills across patients) and
   LS-06 (Upload bill from the list: the upload window asks for the patient first). */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProviderShell } from "../Shell";
import { fmtRel } from "../data";
import { useProvider } from "../store";
import { DesignStyles, Icon, useToast } from "../ui";
import { UploadDialog } from "../dialogs/records";
import { SentTo } from "./patients/RecordsTabs";
import "../css/records.css";

export function BillingList() {
  const s = useProvider();
  const navigate = useNavigate();
  const [toast, showToast] = useToast();
  const [upload, setUpload] = useState(false);
  const [q, setQ] = useState("");

  const n = q.trim().toLowerCase();
  const rows = s.bills
    .map((b) => ({ b, p: s.patient(b.patientId) }))
    .filter(({ b, p }) => !n || `${b.title} ${p?.name ?? ""}`.toLowerCase().includes(n))
    .sort((x, y) => y.b.uploaded.localeCompare(x.b.uploaded));
  const openPatient = (pid: string) => navigate(`/provider/patients/${pid}?tab=billing`);

  return (
    <>
      <DesignStyles board="LS-04-Billing-list" extra={["LS-06-Upload-bill-from-list"]} />
      <ProviderShell overlay={toast}>
        <main className="page" style={{ padding: "24px" }}>
          <div className="page-header" style={{ alignItems: "center" }}>
            <div><h1 className="page-title">Billing</h1></div>
            <div className="page-actions">
              <button type="button" className="btn btn-primary" onClick={() => setUpload(true)}><Icon name="upload" />Upload bill</button>
            </div>
          </div>
          <div className="rv-toolbar">
            <div className="input rv-search" data-size="sm">
              <Icon name="search" />
              <input type="search" placeholder="Search bills" aria-label="Search bills" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {rows.length ? (
            <div className="table-card" data-list="billpt">
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Bills">
                <table className="table">
                  <caption className="sr-only">Bills</caption>
                  <thead>
                    <tr>
                      <th scope="col"><Icon name="receipt" />Bill</th>
                      <th scope="col"><Icon name="user" />Patient</th>
                      <th scope="col"><Icon name="calendar" />Uploaded</th>
                      <th scope="col"><Icon name="send" />Sent to</th>
                      <th scope="col" className="col-actions"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ b, p }) => (
                      <tr key={b.id} data-interactive="" tabIndex={0} onClick={() => openPatient(b.patientId)} onKeyDown={(e) => e.key === "Enter" && openPatient(b.patientId)}>
                        <td><div className="cell-primary"><span className="tk-doc"><Icon name="receipt" /></span><span>{b.title}</span></div></td>
                        <td><div className="cell-primary"><span className="avatar" data-size="sm" data-tone="brand">{p?.initials}</span><span>{p?.name}</span></div></td>
                        <td className="cell-secondary">{fmtRel(b.uploaded)}</td>
                        <td>{p && <SentTo {...s.attorneyOf(p)} />}</td>
                        <td className="hx-act" onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="icon-btn btn-ghost" data-size="sm" aria-label={`Download ${b.title}`} onClick={() => showToast(`Downloading ${b.title}`)}><Icon name="download" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="hx-empty">
              <span className="fl-badge"><Icon name={s.bills.length ? "search" : "receipt"} /></span>
              <h2>{s.bills.length ? "No matching bills" : "No bills uploaded yet"}</h2>
              <p>{s.bills.length ? "Try a different search." : "Bills you upload for your patients show up here."}</p>
            </div>
          )}
        </main>
      </ProviderShell>
      {upload && <UploadDialog mode="bill" onClose={() => setUpload(false)} onDone={showToast} />}
    </>
  );
}
