import { BrowserRouter as Router, Navigate, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { Layout } from "./components/Layout/Layout";
import { Dashboard } from "./pages/Dashboard";
import Business from "./pages/Business";
import { FAQ } from "./pages/FAQ";
import { Settings } from "./pages/Settings";
import { Account } from "./pages/Account";
import { GoogleReviews } from "./pages/GoogleReviews";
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
import { AuthLogin } from "./pages/AuthLogin";
import { AuthSignup } from "./pages/AuthSignup";
import { AuthForgotPassword } from "./pages/AuthForgotPassword";
import { FortuneWheelPlay } from "./pages/FortuneWheelPlay";
import { Redeem } from "./pages/Redeem";
import { AuthProvider } from "./hooks/useAuth";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthCallback } from "./pages/AuthCallback";
import { VerifyPhone } from "./pages/VerifyPhone";
import { Onboarding } from "./pages/Onboarding";

/**
 * Assemble le routage principal de l'application et redirige les anciens accès `/games` vers le dashboard.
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
          <Router>
            <Routes>
              <Route path="/auth" element={<AuthLanding />} />
              <Route path="/auth/login" element={<AuthLogin />} />
              <Route path="/auth/signup" element={<AuthSignup />} />
              <Route path="/auth/forgot-password" element={<AuthForgotPassword />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/games/*" element={<Navigate to="/" replace />} />
              <Route
                path="/verify-phone"
                element={
                  <ProtectedRoute allowUnverified>
                    <VerifyPhone />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute allowIncompleteOnboarding>
                    <Onboarding />
                  </ProtectedRoute>
                }
              />
              <Route path="/play" element={<FortuneWheelPlay />} />
              <Route path="/redeem" element={<Redeem />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="todo-now" element={<TodoNow />} />
                <Route path="loyalty/performance" element={<LoyaltyPerformance />} />
                <Route path="loyalty/game-config" element={<LoyaltyGameConfig />} />
                <Route path="loyalty/actions" element={<LoyaltyActions />} />
                <Route path="loyalty/customization" element={<LoyaltyCustomization />} />
                <Route path="loyalty/gains" element={<LoyaltyGains />} />
                <Route path="loyalty/preview" element={<LoyaltyPreview />} />
                <Route path="google-reviews" element={<GoogleReviews />} />
                <Route path="communications" element={<Communications />} />
                <Route path="users" element={<Users />} />
                <Route path="business" element={<Business />} />
                <Route path="account" element={<Account />} />
                <Route path="faq" element={<FAQ />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Routes>
          </Router>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
