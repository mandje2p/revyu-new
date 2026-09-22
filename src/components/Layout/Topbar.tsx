import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarIcon, KeyRoundIcon, MailIcon, QrCodeIcon } from "lucide-react";
import { Button } from "../ui/button";
import { useTheme } from "../../contexts/ThemeContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { DASHBOARD_PATH } from "../../lib/routes";

/**
 * Resolves the label displayed in the Topbar from the React Router pathname.
 *
 * @param pathname Current path (ex: `/loyalty/actions`).
 * @param t Translation function from useLanguage.
 * @returns The translation key to use for the title.
 * @example
 * getTopbarTitleKey("/loyalty/actions", t); // nav.topbar.loyaltyActions
 */
const getTopbarTitleKey = (pathname: string): string => {
  if (pathname.startsWith("/todo-now")) return "nav.topbar.todoNow";
  if (pathname === DASHBOARD_PATH) return "nav.topbar.dashboard";
  if (pathname.startsWith("/loyalty/performance")) return "nav.topbar.loyaltyPerformance";
  if (pathname.startsWith("/loyalty/game-config")) return "nav.topbar.gameConfig";
  if (pathname.startsWith("/loyalty/actions")) return "nav.topbar.loyaltyActions";
  if (pathname.startsWith("/loyalty/customization")) return "nav.topbar.customization";
  if (pathname.startsWith("/loyalty/gains")) return "nav.topbar.gains";
  if (pathname.startsWith("/loyalty/preview")) return "nav.topbar.preview";
  if (pathname.startsWith("/google-reviews")) return "nav.topbar.googleReviews";
  if (pathname.startsWith("/communications")) return "nav.topbar.communications";
  if (pathname.startsWith("/users")) return "nav.topbar.users";
  if (pathname.startsWith("/business")) return "nav.topbar.business";
  if (pathname.startsWith("/account")) return "nav.topbar.account";
  if (pathname.startsWith("/faq")) return "nav.topbar.faq";
  if (pathname.startsWith("/settings")) return "nav.topbar.settings";
  return "nav.topbar.dashboard";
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
  const { t } = useLanguage();

  const titleKey = useMemo(() => getTopbarTitleKey(location.pathname), [location.pathname]);

  return (
    <header className="z-40">
      <div
        className="rounded-[20px] shadow-xl border border-theme bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60"
        style={{ backgroundColor: currentTheme.colors.cardBackground }}
      >
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[18px] font-montserrat font-semibold text-[#2d2d2d] truncate">{t(titleKey)}</h1>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => navigate("/faq")}
              className="h-auto px-3 py-2 text-[12px] text-[#2d2d2d] hover:bg-white/60"
            >
              <MailIcon className="w-4 h-4 mr-2" />
              {t("nav.topbar.contactUs")}
            </Button>

            <Button
              onClick={() => navigate("/loyalty/preview")}
              className="app-shell-button h-auto px-3 py-2 text-[12px]"
            >
              <QrCodeIcon className="w-4 h-4 mr-2" />
              {t("nav.topbar.qrCode")}
            </Button>

            <Button
              onClick={() => navigate("/settings")}
              className="app-shell-button h-auto px-3 py-2 text-[12px]"
            >
              <KeyRoundIcon className="w-4 h-4 mr-2" />
              {t("nav.topbar.myPin")}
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
