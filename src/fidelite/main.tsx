import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { DashboardStoreProvider } from "@/components/sites/dashboard/store";
import { BASE_PATH } from "@/lib/base-path";
import DashboardLayout from "./app/dashboard/layout";
import DashboardPage from "./app/dashboard/page";
import BusinessesPage from "./app/dashboard/businesses/page";
import LoyaltyPage from "./app/dashboard/loyalty/page";
import CustomersPage from "./app/dashboard/customers/page";
import PushNotificationsPage from "./app/dashboard/push-notifications/page";
import ProfilePage from "./app/dashboard/profile/page";
import StaffPage from "./app/dashboard/profile/staff/page";
import NewProgramPage from "./app/programmes/nouveau/page";
import EditProgramPage from "./app/programmes/[id]/modifier/page";
import NewNotificationPage from "./app/notifications/nouvelle/page";
import ScannerPage from "./app/scanner/page";
import ScannerStatsPage from "./app/scanner/statistiques/page";
import PosterPage from "./app/affiche/[passId]/page";
import JoinPage from "./app/rejoindre/[passId]/page";
import ScannerSignInPage from "./app/connexion/page";

// Nina Fidélité : application à part (fidelite.html), servie par Nina sous /fidelite.
// Mêmes adresses que le projet d'origine (/dashboard, /scanner, /rejoindre/<passId>…).

function App() {
  return (
    <BrowserRouter basename={BASE_PATH}>
      <DashboardStoreProvider>
        <Routes>
          <Route path="/dashboard" element={<DashboardLayout><Outlet /></DashboardLayout>}>
            <Route index element={<DashboardPage />} />
            <Route path="businesses" element={<BusinessesPage />} />
            <Route path="loyalty" element={<LoyaltyPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="push-notifications" element={<PushNotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="profile/staff" element={<StaffPage />} />
          </Route>
          <Route path="/programmes/nouveau" element={<NewProgramPage />} />
          <Route path="/programmes/:id/modifier" element={<EditProgramPage />} />
          <Route path="/notifications/nouvelle" element={<NewNotificationPage />} />
          <Route path="/scanner" element={<ScannerPage />} />
          <Route path="/scanner/statistiques" element={<ScannerStatsPage />} />
          <Route path="/affiche/:passId" element={<PosterPage />} />
          <Route path="/rejoindre/:passId" element={<JoinPage />} />
          <Route path="/connexion" element={<ScannerSignInPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </DashboardStoreProvider>
    </BrowserRouter>
  );
}

// Styles toujours à jour après une mise en ligne : /fidelite/app.css garde la même adresse à chaque
// version, et un navigateur (surtout l'app sur l'écran d'accueil de l'iPhone) pouvait garder l'ancien
// fichier — un nouvel écran s'affichait alors sans ses styles. On recharge le fichier avec l'empreinte
// de cette version de l'app (le nom du fichier JS construit, ex. fidelite-AbC123.js) ; rien en dev.
const version = new URL(import.meta.url).pathname.match(/-([\w-]{6,})\.js$/)?.[1];
const styles = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href^="/fidelite/app.css"]');
if (version && styles && !styles.href.includes(`v=${version}`)) {
  const fresh = styles.cloneNode() as HTMLLinkElement;
  fresh.href = `/fidelite/app.css?v=${version}`;
  fresh.onload = () => styles.remove();
  styles.after(fresh);
}

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
