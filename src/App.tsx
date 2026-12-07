import { useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { homeFor, signInFor, useAuth, type Role } from "./lib/auth-context";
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
import Analytics from "./pages/directory/Analytics";
import Providers from "./pages/directory/Providers";
import ProviderDetail from "./pages/directory/ProviderDetail";
import ImportProviders from "./pages/directory/ImportProviders";
import DirectoryNotifications from "./pages/directory/DirectoryNotifications";
import DirectorySettings from "./pages/directory/DirectorySettings";

function RequireAuth({ children, role: need = "attorney" }: { children: React.ReactElement; role?: Role }) {
  const { isAuthenticated, lastLogoutReason, role } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) navigate(lastLogoutReason === "inactivity" ? "/signed-out" : signInFor(role), { replace: true });
    else if (role !== need) navigate(homeFor(role), { replace: true });
  }, [isAuthenticated, lastLogoutReason, role, need]);

  if (!isAuthenticated || role !== need) return null;
  return children;
}

const SOON = [
  { path: "/providers", title: "Providers" },
  { path: "/case-managers", title: "Case managers" },
  { path: "/settings", title: "Settings" },
];

export default function App() {
  const { isAuthenticated, role } = useAuth();
  const guard = (el: React.ReactElement) => <RequireAuth>{el}</RequireAuth>;
  const owner = (el: React.ReactElement) => <RequireAuth role="owner">{el}</RequireAuth>;

  return (
    <Routes>
      <Route path="/" element={<Navigate to={isAuthenticated ? homeFor(role) : signInFor(role)} replace />} />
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
      <Route path="/directory/sign-in" element={<SignIn role="owner" />} />
      <Route path="/directory" element={<Navigate to="/directory/analytics" replace />} />
      <Route path="/directory/analytics" element={owner(<Analytics />)} />
      <Route path="/directory/analytics/:tab" element={owner(<Analytics />)} />
      <Route path="/directory/providers" element={owner(<Providers />)} />
      <Route path="/directory/providers/import" element={owner(<ImportProviders />)} />
      <Route path="/directory/providers/:providerId" element={owner(<ProviderDetail />)} />
      <Route path="/directory/notifications" element={owner(<DirectoryNotifications />)} />
      <Route path="/directory/settings" element={owner(<DirectorySettings />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
