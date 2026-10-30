import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Navigate, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ToastProvider } from "./components/Toast";
import { ThemeProvider } from "./contexts/ThemeContext";
import { Layout } from "./components/Layout/Layout";
import { Dashboard } from "./pages/Dashboard";
import Business from "./pages/Business";
import { FAQ } from "./pages/FAQ";
import { Settings } from "./pages/Settings";
import { Account } from "./pages/Account";
import { GoogleReviews } from "./pages/GoogleReviews";
import { Flyers } from "./pages/Flyers";
import { LoyaltyPerformance } from "./pages/LoyaltyPerformance";
import { LoyaltyGameConfig } from "./pages/LoyaltyGameConfig";
import { LoyaltyActions } from "./pages/LoyaltyActions";
import { LoyaltyCustomization } from "./pages/LoyaltyCustomization";
import { LoyaltyGains } from "./pages/LoyaltyGains";
import { LoyaltyPreview } from "./pages/LoyaltyPreview";
import { Communications } from "./pages/Communications";
import { Users } from "./pages/Users";
import { TodoNow } from "./pages/TodoNow";
import { AuthLanding } from "./pages/AuthLanding";
import { AuthSignup } from "./pages/AuthSignup";
import { AuthForgotPassword } from "./pages/AuthForgotPassword";
import { FortuneWheelPlay } from "./pages/FortuneWheelPlay";
import { Redeem } from "./pages/Redeem";
import { VerifyEmail } from "./pages/VerifyEmail";
import { ResetPassword } from "./pages/ResetPassword";
import { AuthProvider } from "./hooks/useAuth";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PublicAuthRoute } from "./components/PublicAuthRoute";
import { AuthCallback } from "./pages/AuthCallback";
import { Onboarding } from "./pages/Onboarding";
import { SuperAdminDashboard } from "./pages/SuperAdminDashboard";
import { SuperAdminUsers } from "./pages/SuperAdminUsers";
import { SuperAdminAccount } from "./pages/SuperAdminAccount";
import { CustomerService } from "./pages/CustomerService";
import { Invoices } from "./pages/Invoices";
import { SuperAdminProspection } from "./pages/SuperAdminProspection";
import { SuperAdminFlyers } from "./pages/SuperAdminFlyers";
import { FideliteCaisse, FideliteCarte, FideliteInscription, FideliteSection } from "./pages/Fidelite";
import { useAuth } from "./hooks/useAuth";

// Landing publique chargée à part : les visiteurs ne téléchargent pas le code de l'app.
const LandingPage = lazy(() => import("./landing/LandingPage"));
const LegalPage = lazy(() => import("./landing/LegalPage"));
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  LANDING_PATH,
  LEGAL_PATHS,
  type LegalPageKey,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_RESET_PASSWORD_PATH,
  VERIFY_EMAIL_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  LOGIN_PATH,
  ONBOARDING_PATH,
  SUPER_ADMIN_PATH,
  SUPER_ADMIN_FLYERS_PATH,
  SUPER_ADMIN_PROSPECTION_PATH,
  SUPER_ADMIN_USERS_PATH,
  VERIFY_PHONE_PATH,
} from "./lib/routes";
import { isSuperAdminUser, readSuperAdminImpersonation } from "./lib/superAdmin";
import { ImpersonationBar } from "./components/admin/ImpersonationBar";

/**
 * Route intermédiaire du dashboard : redirige le super-admin vers son cockpit
 * dédié tant qu'aucune impersonation tenant n'est active.
 *
 * @returns {JSX.Element} Dashboard classique ou redirection vers `/super-admin`.
 * @throws {Error} Si utilisé hors `AuthProvider`.
 * @example
 * <Route path="/dashboard" element={<DashboardEntry />} />
 */
const DashboardEntry = (): JSX.Element => {
  const { user } = useAuth();
  const hasActiveImpersonation =
    typeof window !== "undefined" ? Boolean(readSuperAdminImpersonation(window.localStorage)) : false;

  if (isSuperAdminUser(user) && !hasActiveImpersonation) {
    return <Navigate to={SUPER_ADMIN_PATH} replace />;
  }

  return <Dashboard />;
};

/**
 * Assemble le routage principal de l'application avec accueil auth public sur `/`
 * et dashboard privé sur `/dashboard`.
 *
 * @returns {JSX.Element} L'arbre global de providers et de routes React Router.
 * @throws {never} Ne lève pas directement d'erreur ; les restrictions d'accès sont déléguées à `ProtectedRoute`.
 * @example
 * <App />
 */
function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            <Router>
            <ImpersonationBar />
            <Routes>
              <Route
                path={LANDING_PATH}
                element={
                  <Suspense fallback={<div className="min-h-screen bg-nina-bg" />}>
                    <LandingPage />
                  </Suspense>
                }
              />
              {(Object.keys(LEGAL_PATHS) as LegalPageKey[]).map((key) => (
                <Route
                  key={key}
                  path={LEGAL_PATHS[key]}
                  element={
                    <Suspense fallback={<div className="min-h-screen bg-nina-bg" />}>
                      <LegalPage page={key} />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path={AUTH_ALIAS_PATH}
                element={
                  <PublicAuthRoute>
                    <AuthLanding />
                  </PublicAuthRoute>
                }
              />
              <Route
                path={AUTH_LOGIN_PATH}
                element={
                  <PublicAuthRoute>
                    <AuthLanding />
                  </PublicAuthRoute>
                }
              />
              <Route
                path={AUTH_SIGNUP_PATH}
                element={
                  <PublicAuthRoute>
                    <AuthSignup />
                  </PublicAuthRoute>
                }
              />
              <Route
                path={AUTH_FORGOT_PASSWORD_PATH}
                element={
                  <PublicAuthRoute>
                    <AuthForgotPassword />
                  </PublicAuthRoute>
                }
              />
              <Route path={AUTH_CALLBACK_PATH} element={<AuthCallback />} />
              <Route path={AUTH_RESET_PASSWORD_PATH} element={<ResetPassword />} />
              <Route path={VERIFY_EMAIL_PATH} element={<VerifyEmail />} />
              <Route path={LOGIN_PATH} element={<AuthLanding />} />
              <Route path="/games/*" element={<Navigate to={DASHBOARD_PATH} replace />} />
              <Route
                path={VERIFY_PHONE_PATH}
                element={
                  <ProtectedRoute allowUnverified allowIncompleteOnboarding>
                    <Navigate to={ONBOARDING_PATH} replace />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ONBOARDING_PATH}
                element={
                  <ProtectedRoute allowUnverified allowIncompleteOnboarding>
                    <Onboarding />
                  </ProtectedRoute>
                }
              />
              <Route path="/play" element={<FortuneWheelPlay />} />
              <Route path="/redeem" element={<Redeem />} />
              {/* Fidélité : pages publiques de chaque commerce (inscription, carte du membre). */}
              <Route path="/f/:slug" element={<FideliteInscription />} />
              <Route path="/f/:slug/carte/:card" element={<FideliteCarte />} />

              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path={DASHBOARD_PATH} element={<DashboardEntry />} />
                <Route path={SUPER_ADMIN_PATH} element={<SuperAdminDashboard />} />
                <Route path={SUPER_ADMIN_USERS_PATH} element={<SuperAdminUsers />} />
                <Route path={`${SUPER_ADMIN_USERS_PATH}/:id`} element={<SuperAdminAccount />} />
                <Route path={SUPER_ADMIN_PROSPECTION_PATH} element={<SuperAdminProspection />} />
                <Route path={SUPER_ADMIN_FLYERS_PATH} element={<SuperAdminFlyers />} />
                <Route path="/dashboard/performance" element={<Navigate to="/loyalty/performance" replace />} />
                <Route path="/dashboard/actions" element={<Navigate to="/loyalty/actions" replace />} />
                <Route path="/dashboard/game" element={<Navigate to="/loyalty/customization" replace />} />
                <Route path="/dashboard/reviews" element={<Navigate to="/google-reviews" replace />} />
                <Route path="/todo-now" element={<TodoNow />} />
                <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
                <Route path="/loyalty/game-config" element={<LoyaltyGameConfig />} />
                <Route path="/loyalty/actions" element={<LoyaltyActions />} />
                <Route path="/loyalty/customization" element={<LoyaltyCustomization />} />
                <Route path="/loyalty/gains" element={<LoyaltyGains />} />
                <Route path="/loyalty/preview" element={<LoyaltyPreview />} />
                <Route path="/google-reviews" element={<GoogleReviews />} />
                <Route path="/flyers" element={<Flyers />} />
                <Route path="/communications" element={<Communications />} />
                <Route path="/users" element={<Users />} />
                <Route path="/business" element={<Business />} />
                <Route path="/account" element={<Account />} />
                <Route path="/faq" element={<FAQ />} />
                <Route path="/support" element={<CustomerService />} />
                <Route path="/invoices" element={<Invoices />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/fidelite" element={<Navigate to="/fidelite/tableau" replace />} />
                <Route path="/fidelite/tableau" element={<FideliteSection section="tableau" />} />
                <Route path="/fidelite/caisse" element={<FideliteCaisse />} />
                <Route path="/fidelite/membres" element={<FideliteSection section="membres" />} />
                <Route path="/fidelite/programme" element={<FideliteSection section="programme" />} />
                <Route path="/fidelite/carte" element={<FideliteSection section="carte" />} />
                <Route path="/fidelite/inscription" element={<FideliteSection section="formulaire" />} />
              </Route>
            </Routes>
          </Router>
        </ToastProvider>
      </AuthProvider>
    </LanguageProvider>
  </ThemeProvider>
  );
}

export default App;
