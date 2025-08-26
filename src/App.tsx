import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { Layout } from "./components/Layout/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Games } from "./pages/Games";
import Business from "./pages/Business";
import { FAQ } from "./pages/FAQ";
import { Settings } from "./pages/Settings";
import { AuthLanding } from "./pages/AuthLanding";
import { AuthLogin } from "./pages/AuthLogin";
import { AuthSignup } from "./pages/AuthSignup";
import { AuthForgotPassword } from "./pages/AuthForgotPassword";

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <Router>
          <Routes>
            {/* Authentication Routes */}
            <Route path="/auth" element={<AuthLanding />} />
            <Route path="/auth/login" element={<AuthLogin />} />
            <Route path="/auth/signup" element={<AuthSignup />} />
            <Route path="/auth/forgot-password" element={<AuthForgotPassword />} />
            
            {/* Main Application Routes */}
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="games" element={<Games />} />
              <Route path="business" element={<Business />} />
              <Route path="faq" element={<FAQ />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Routes>
        </Router>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;