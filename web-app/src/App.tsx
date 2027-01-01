import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AyurLoadingScreen } from "@/components/AyurLoadingScreen";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";

const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const PatientOnboardingPage = lazy(() => import("@/pages/PatientOnboardingPage"));
const SchedulePage = lazy(() => import("@/pages/SchedulePage"));
const TherapistVitalsPage = lazy(() => import("@/pages/TherapistVitalsPage"));
const TreatmentPlanPage = lazy(() => import("@/pages/TreatmentPlanPage"));
const VaidyaPatientsPage = lazy(() => import("@/pages/VaidyaPatientsPage"));
const AICareAssistantPage = lazy(() => import("@/pages/AICareAssistantPage"));
const BillingPage = lazy(() => import("@/pages/BillingPage"));
const NotificationsPage = lazy(() => import("@/pages/NotificationsPage"));
const TherapistWorkloadPage = lazy(() => import("@/pages/TherapistWorkloadPage"));
const AdminMasterPage = lazy(() => import("@/pages/AdminMasterPage"));
const AdminAuditLogsPage = lazy(() => import("@/pages/AdminAuditLogsPage"));
const TherapyTrackerPage = lazy(() => import("@/pages/TherapyTrackerPage"));

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<AyurLoadingScreen fullScreen message="Loading AyurSutra module..." />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/schedule"
                  element={
                    <ProtectedRoute>
                      <SchedulePage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/therapy-tracker"
                  element={
                    <ProtectedRoute roles={["PATIENT", "VAIDYA", "ADMIN", "THERAPIST"]}>
                      <TherapyTrackerPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/treatment-plans"
                  element={
                    <ProtectedRoute>
                      <TreatmentPlanPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/vaidya/patients"
                  element={
                    <ProtectedRoute roles={["VAIDYA", "ADMIN"]}>
                      <VaidyaPatientsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/therapist/vitals"
                  element={
                    <ProtectedRoute roles={["THERAPIST", "VAIDYA"]}>
                      <TherapistVitalsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/therapist/workload"
                  element={
                    <ProtectedRoute roles={["ADMIN", "THERAPIST"]}>
                      <TherapistWorkloadPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute roles={["ADMIN", "VAIDYA", "PATIENT", "THERAPIST"]}>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/patient/ai-assistant"
                  element={
                    <ProtectedRoute>
                      <AICareAssistantPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/billing"
                  element={
                    <ProtectedRoute roles={["ADMIN", "PATIENT"]}>
                      <BillingPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/master"
                  element={
                    <ProtectedRoute roles={["ADMIN"]}>
                      <AdminMasterPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/audit-logs"
                  element={
                    <ProtectedRoute roles={["ADMIN"]}>
                      <AdminAuditLogsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/patient/onboarding"
                  element={
                    <ProtectedRoute roles={["PATIENT", "VAIDYA", "ADMIN"]}>
                      <PatientOnboardingPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
