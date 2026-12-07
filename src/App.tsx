import { useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useAuth } from "./lib/auth-context";
import {
  ApplicationStatus, CreateAccount, FirmDetails, ForgotPassword, NewPassword, PasswordUpdated, ResetCode,
  ResubmitDetails, SignIn, SignedOut, TwoFactorChoose, TwoFactorVerify, Welcome,
} from "./pages/auth/AuthPages";
import Dashboard from "./pages/Dashboard";
import PatientsList from "./pages/patients/PatientsList";
import PatientDetail from "./pages/patients/PatientDetail";
import CasesTreatments from "./pages/CasesTreatments";
import { AppShell, ComingSoon } from "./components/AppShell";
import Notifications from "./pages/Notifications";
import Approvals from "./pages/Approvals";
import DocumentsToReview from "./pages/DocumentsToReview";
import ReviewDocument from "./pages/ReviewDocument";
import { DesignStyles } from "./design/DesignStyles";
import { providerRoutes } from "./provider/routes";

function RequireAuth({ children }: { children: React.ReactElement }) {
  const { isAuthenticated, lastLogoutReason } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) navigate(lastLogoutReason === "inactivity" ? "/signed-out" : "/sign-in", { replace: true });
  }, [isAuthenticated, lastLogoutReason]);

  if (!isAuthenticated) return null;
  return children;
}

const SOON = [
  { path: "/providers", title: "Providers" },
  { path: "/case-managers", title: "Case managers" },
  { path: "/settings", title: "Settings" },
];

export default function App() {
  const { isAuthenticated } = useAuth();
  const guard = (el: React.ReactElement) => <RequireAuth>{el}</RequireAuth>;

  return (
    <Routes>
      <Route path="/" element={<Navigate to={isAuthenticated ? "/dashboard" : "/sign-in"} replace />} />
      <Route path="/sign-in" element={<SignIn />} />
      <Route path="/signed-out" element={<SignedOut />} />
      <Route path="/create-account" element={<CreateAccount />} />
      <Route path="/firm-details" element={<FirmDetails />} />
      <Route path="/application-status" element={<ApplicationStatus />} />
      <Route path="/resubmit-details" element={<ResubmitDetails />} />
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-code" element={<ResetCode />} />
      <Route path="/new-password" element={<NewPassword />} />
      <Route path="/password-updated" element={<PasswordUpdated />} />
      <Route path="/two-factor" element={<TwoFactorChoose />} />
      <Route path="/two-factor/verify" element={<TwoFactorVerify />} />

      <Route path="/dashboard" element={guard(<Dashboard />)} />
      <Route path="/patients" element={guard(<PatientsList />)} />
      <Route path="/patients/:patientId" element={guard(<PatientDetail />)} />
      <Route path="/cases" element={guard(<CasesTreatments />)} />
      <Route path="/treatments" element={<Navigate to="/cases?tab=treatments" replace />} />
      <Route path="/notifications" element={guard(<Notifications />)} />
      <Route path="/approvals" element={guard(<Approvals />)} />
      <Route path="/documents-to-review" element={guard(<DocumentsToReview />)} />
      <Route path="/documents-to-review/:patientId/:treatmentId/:docId" element={guard(<ReviewDocument />)} />
      {SOON.map(({ path, title }) => (
        <Route
          key={path}
          path={path}
          element={guard(
            <>
              <DesignStyles board="FL-L15-Dashboard-empty" />
              <AppShell><ComingSoon title={title} /></AppShell>
            </>,
          )}
        />
      ))}
      {providerRoutes}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
