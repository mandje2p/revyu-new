import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarIcon, KeyRoundIcon, MailIcon, QrCodeIcon } from "lucide-react";
import { Button } from "../ui/button";
import { useTheme } from "../../contexts/ThemeContext";
import { DASHBOARD_PATH } from "../../lib/routes";

/**
 * Résout le libellé affiché dans la Topbar à partir du pathname React Router.
 *
 * @param pathname Chemin courant (ex: `/loyalty/actions`).
 * @returns Le titre à afficher dans l'entête.
 * @example
 * getTopbarTitleKey("/loyalty/actions"); // "Actions à réaliser"
 */
const getTopbarTitleKey = (pathname: string): string => {
  if (pathname.startsWith("/todo-now")) return "À faire maintenant";
  if (pathname === DASHBOARD_PATH) return "Tableau de bord";
  if (pathname.startsWith("/loyalty/performance")) return "Accueil & performance";
  if (pathname.startsWith("/loyalty/game-config")) return "Configuration du jeu";
  if (pathname.startsWith("/loyalty/actions")) return "Actions à réaliser";
  if (pathname.startsWith("/loyalty/customization")) return "Jeu & personnalisation";
  if (pathname.startsWith("/loyalty/gains")) return "Gains & Conditions";
  if (pathname.startsWith("/loyalty/preview")) return "Aperçu & test";
  if (pathname.startsWith("/google-reviews")) return "Gérer les avis";
  if (pathname.startsWith("/communications")) return "Communications clients";
  if (pathname.startsWith("/users")) return "Mes utilisateurs";
  if (pathname.startsWith("/business")) return "Business";
  if (pathname.startsWith("/account")) return "Compte";
  if (pathname.startsWith("/faq")) return "FAQ";
  if (pathname.startsWith("/settings")) return "Paramètres";
  return "Tableau de bord";
};

/**
 * Affiche une barre de navigation haute (Topbar) avec un titre et quelques raccourcis.
 *
 * @deprecated La Topbar n'est plus rendue par le [Layout](file:///Users/mandjelebel/Documents/2%20Points/Revyu/revyu/src/components/Layout/Layout.tsx)
 * global. Chaque page est désormais responsable de son entête si nécessaire.
 *
 * @returns Un composant React (header) contenant le titre courant et des boutons de navigation.
 * @throws {Error} Si `useTheme()` est utilisé en dehors d'un `ThemeProvider`.
 * @example
 * // Si vous devez la réutiliser localement sur une page :
 * <Topbar />
 */
export const Topbar = (): JSX.Element => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentTheme } = useTheme();

  const titleKey = useMemo(() => getTopbarTitleKey(location.pathname), [location.pathname]);

  return (
    <header className="z-40">
      <div
        className="rounded-[20px] shadow-xl border border-theme bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60"
        style={{ backgroundColor: currentTheme.colors.cardBackground }}
      >
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[18px] font-montserrat font-semibold text-[#2d2d2d] truncate">{titleKey}</h1>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => navigate("/faq")}
              className="rounded-[18px] h-auto px-3 py-2 text-[12px] text-[#2d2d2d] hover:bg-white/60"
            >
              <MailIcon className="w-4 h-4 mr-2" />
              Contactez-nous
            </Button>

            <Button
              onClick={() => navigate("/loyalty/preview")}
              className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-3 py-2 h-auto text-[12px]"
            >
              <QrCodeIcon className="w-4 h-4 mr-2" />
              QR Code
            </Button>

            <Button
              onClick={() => navigate("/settings")}
              className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-3 py-2 h-auto text-[12px]"
            >
              <KeyRoundIcon className="w-4 h-4 mr-2" />
              Mon Code PIN
            </Button>

            <div className="hidden lg:flex items-center gap-2 rounded-[18px] px-3 py-2 bg-white border border-gray-200 text-[12px] text-[#2d2d2d]">
              <CalendarIcon className="w-4 h-4 text-[#6b7280]" />
              <span>22/04/2026 - 22/05/2026</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
