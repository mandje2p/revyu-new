import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../contexts/ThemeContext";
import { MailIcon, SettingsIcon, UserIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";

/**
 * Page compte dédiée : affiche les informations principales du profil connecté.
 *
 * @returns {JSX.Element} Vue Compte.
 * @throws {Error} Si rendu hors `AuthProvider`, `ThemeProvider` ou `Router`.
 * @example
 * <Route path="/account" element={<Account />} />
 */
export const Account = (): JSX.Element => {
  const navigate = useNavigate();
  const { currentTheme } = useTheme();
  const { user } = useAuth();

  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
    (typeof metadata.name === "string" && metadata.name.trim()) ||
    user?.email ||
    "Compte";
  const avatarUrl =
    (typeof metadata.picture === "string" && metadata.picture.trim()) ||
    (typeof metadata.avatar_url === "string" && metadata.avatar_url.trim()) ||
    null;

  return (
    <PremiumPage gradient={currentTheme.colors.backgroundGradient}>
      <PremiumHero
        eyebrow="Compte premium"
        title="Compte"
        description="Retrouvez ici vos informations de profil, vos accès transverses et l'entrée vers les réglages sensibles."
        badge={user?.email ? "Profil connecté" : "Session limitée"}
      />

      <div className="rounded-[28px] border border-white/60 bg-white/50 p-4 shadow-[0_24px_80px_rgba(77,46,129,0.08)] backdrop-blur-sm sm:p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Compte</h2>
            <p className="text-[#6b7280] text-[12px] mt-1">Retrouvez ici vos informations de profil et vos accès rapides.</p>
          </div>
          <Button
            variant="outline"
            className="rounded-[18px] h-auto px-4 py-2 text-[12px]"
            onClick={() => navigate("/settings")}
          >
            <SettingsIcon className="w-4 h-4 mr-2" />
            Ouvrir les paramètres
          </Button>
        </div>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-5">
              <div className="w-20 h-20 rounded-full bg-[#C4BAD9] flex items-center justify-center overflow-hidden shrink-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <UserIcon className="w-8 h-8 text-[#2d2d2d]" />
                )}
              </div>

              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-[16px] border border-gray-100 bg-white p-4">
                  <div className="text-[11px] text-[#6b7280]">Nom affiché</div>
                  <div className="mt-2 text-[16px] font-semibold text-[#2d2d2d]">{displayName}</div>
                </div>
                <div className="rounded-[16px] border border-gray-100 bg-white p-4">
                  <div className="text-[11px] text-[#6b7280]">Email</div>
                  <div className="mt-2 text-[16px] font-semibold text-[#2d2d2d] break-all">{user?.email ?? "—"}</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="text-[#2d2d2d] text-[14px] font-semibold mb-4">Accès rapides</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="w-full flex items-start gap-3 rounded-[16px] px-4 py-4 bg-white border border-gray-100 hover:bg-gray-50 transition-colors text-left"
              >
                <SettingsIcon className="w-4 h-4 mt-0.5 text-[#2d2d2d]" />
                <div>
                  <div className="text-[12px] font-medium text-[#2d2d2d]">Sécurité & paramètres</div>
                  <div className="text-[10px] text-[#6b7280] mt-0.5">Mot de passe, facturation et réglages avancés</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => navigate("/faq")}
                className="w-full flex items-start gap-3 rounded-[16px] px-4 py-4 bg-white border border-gray-100 hover:bg-gray-50 transition-colors text-left"
              >
                <MailIcon className="w-4 h-4 mt-0.5 text-[#2d2d2d]" />
                <div>
                  <div className="text-[12px] font-medium text-[#2d2d2d]">Support</div>
                  <div className="text-[10px] text-[#6b7280] mt-0.5">Besoin d’aide sur le compte ou la configuration</div>
                </div>
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </PremiumPage>
  );
};
