/* Provider portal routes, mounted under /provider in App.tsx. */
import { Navigate, Route } from "react-router-dom";
import { RequireProvider } from "./auth";
import {
  CreatePassword, ForgotPassword, InviteEmail, NewPassword, PasswordUpdated, ProvideDetails, ResetCode, SignIn, VerifyCode, Welcome,
} from "./pages/auth/ProviderAuth";
import { Dashboard } from "./pages/Dashboard";
import { Notifications } from "./pages/Notifications";
import { Appointments } from "./pages/Appointments";
import { Settings } from "./pages/Settings";
import { OrdersList, ProceduresList, ReferralsList } from "./pages/Lists";
import { BillingList } from "./pages/BillingList";
import { Documents } from "./pages/Documents";
import { PatientsList } from "./pages/patients/PatientsList";
import { PatientProfile } from "./pages/patients/PatientProfile";

const g = (el: React.ReactElement) => <RequireProvider>{el}</RequireProvider>;

export const providerRoutes = (
  <>
    <Route path="/provider" element={<Navigate to="/provider/dashboard" replace />} />
    <Route path="/provider/invite" element={<InviteEmail />} />
    <Route path="/provider/create-password" element={<CreatePassword />} />
    <Route path="/provider/details" element={<ProvideDetails />} />
    <Route path="/provider/welcome" element={<Welcome />} />
    <Route path="/provider/sign-in" element={<SignIn />} />
    <Route path="/provider/verify" element={<VerifyCode />} />
    <Route path="/provider/forgot-password" element={<ForgotPassword />} />
    <Route path="/provider/reset-code" element={<ResetCode />} />
    <Route path="/provider/new-password" element={<NewPassword />} />
    <Route path="/provider/password-updated" element={<PasswordUpdated />} />

    <Route path="/provider/dashboard" element={g(<Dashboard />)} />
    <Route path="/provider/notifications" element={g(<Notifications />)} />
    <Route path="/provider/appointments" element={g(<Appointments />)} />
    <Route path="/provider/patients" element={g(<PatientsList />)} />
    <Route path="/provider/patients/:patientId" element={g(<PatientProfile />)} />
    <Route path="/provider/orders" element={g(<OrdersList />)} />
    <Route path="/provider/referrals" element={g(<ReferralsList />)} />
    <Route path="/provider/procedures" element={g(<ProceduresList />)} />
    <Route path="/provider/documents" element={g(<Documents />)} />
    <Route path="/provider/billing" element={g(<BillingList />)} />
    <Route path="/provider/settings" element={g(<Settings />)} />
    <Route path="/provider/*" element={<Navigate to="/provider/dashboard" replace />} />
  </>
);
