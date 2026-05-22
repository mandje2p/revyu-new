import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import {
  BotIcon,
  CalendarIcon,
  KeyRoundIcon,
  MailIcon,
  MessageSquareIcon,
  PlusIcon,
  QrCodeIcon,
  StarIcon,
} from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";

export const Dashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const { currentTheme } = useTheme();
  const [interactionTab, setInteractionTab] = useState<"participants" | "reviews">("participants");

  const [interactionSources, setInteractionSources] = useState(() => [
    { id: "games", label: "Jeux", enabled: true },
    { id: "googleReviews", label: "Avis Google", enabled: true },
    { id: "instagram", label: "Instagram", enabled: false },
    { id: "sms", label: "SMS", enabled: true },
    { id: "referral", label: "Parrainage", enabled: false },
    { id: "tiktok", label: "TikTok", enabled: false },
  ]);

  const kpis = useMemo(
    () => ({
      participants: 0,
      reviewsCollected: 0,
      rating: 4.9,
      progressDone: 4,
      progressTotal: 5,
    }),
    [],
  );

  const progressValue = Math.round((kpis.progressDone / kpis.progressTotal) * 100);

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-9 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Tableau de bord</h2>
              <p className="text-[#6b7280] text-[12px]">Suivi des interactions et de la performance</p>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <Button
                variant="outline"
                className="rounded-[18px] h-auto px-4 py-2 text-[12px]"
                onClick={() => navigate("/google-reviews")}
              >
                <StarIcon className="w-4 h-4 mr-2 text-[#ffac00]" />
                Avis Google
              </Button>
              <Button
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-2 h-auto text-[12px]"
                onClick={() => navigate("/games?create=1")}
              >
                <PlusIcon className="w-4 h-4 mr-2" />
                Créer un jeu
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-5">
                <div className="text-[12px] text-[#6b7280]">Participants</div>
                <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{kpis.participants}</div>
              </CardContent>
            </Card>

            <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-5">
                <div className="text-[12px] text-[#6b7280]">Avis collectés</div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="text-[22px] font-semibold text-[#2d2d2d]">{kpis.reviewsCollected}</div>
                  <div className="flex -space-x-2">
                    {["#e5e7eb", "#d1d5db", "#cbd5e1"].map((color, idx) => (
                      <div
                        key={color}
                        className="w-7 h-7 rounded-full border-2 border-white"
                        style={{ backgroundColor: color, zIndex: 10 - idx }}
                      />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-5">
                <div className="text-[12px] text-[#6b7280]">Note Google</div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="text-[22px] font-semibold text-[#2d2d2d]">{kpis.rating.toFixed(1)}</div>
                  <StarIcon className="w-4 h-4 text-[#ffac00]" />
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12px] text-[#6b7280]">Votre progression</div>
                    <div className="text-[12px] text-[#2d2d2d] font-medium mt-1">Actions complétées</div>
                  </div>
                  <div className="text-[12px] font-semibold text-[#2d2d2d]">
                    {kpis.progressDone}/{kpis.progressTotal}
                  </div>
                </div>
                <div className="mt-3">
                  <Progress value={progressValue} className="h-3 bg-gray-100" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card
              className="rounded-[22px] border-0 lg:col-span-9"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-[#2d2d2d] text-[14px] font-semibold">Interactions clients</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={`text-[12px] px-3 py-2 rounded-[14px] border ${
                        interactionTab === "participants"
                          ? "bg-white border-gray-200 text-[#2d2d2d]"
                          : "bg-transparent border-transparent text-[#6b7280] hover:bg-white/60"
                      }`}
                      onClick={() => setInteractionTab("participants")}
                    >
                      Participants
                    </button>
                    <button
                      type="button"
                      className={`text-[12px] px-3 py-2 rounded-[14px] border ${
                        interactionTab === "reviews"
                          ? "bg-white border-gray-200 text-[#2d2d2d]"
                          : "bg-transparent border-transparent text-[#6b7280] hover:bg-white/60"
                      }`}
                      onClick={() => setInteractionTab("reviews")}
                    >
                      Avis collectés
                    </button>
                    <div className="hidden md:flex items-center gap-2 ml-2 text-[11px] text-[#6b7280]">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#7c3aed]" />
                        Aujourd’hui
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#c4bad9]" />
                        Mois précédent
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 bg-white rounded-[18px] border border-gray-100 min-h-[260px] flex items-center justify-center">
                  <div className="text-center px-6">
                    <div className="text-[13px] font-semibold text-[#2d2d2d]">Pas encore de données</div>
                    <p className="text-[12px] text-[#6b7280] mt-2 max-w-[440px]">
                      Vos premières interactions apparaîtront ici dès qu’un client jouera ou laissera un avis.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card
              className="rounded-[22px] border-0 lg:col-span-3"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-6">
                <div className="text-[#2d2d2d] text-[14px] font-semibold mb-4">Origine des interactions</div>
                <div className="space-y-3">
                  {interactionSources.map((source) => (
                    <div key={source.id} className="flex items-center justify-between gap-3">
                      <div className="text-[12px] text-[#2d2d2d]">{source.label}</div>
                      <button
                        type="button"
                        onClick={() =>
                          setInteractionSources((prev) =>
                            prev.map((s) => (s.id === source.id ? { ...s, enabled: !s.enabled } : s)),
                          )
                        }
                        className={`text-[10px] font-medium px-2 py-1 rounded-full border ${
                          source.enabled ? "bg-green-100 text-green-700 border-green-100" : "bg-white text-[#6b7280] border-gray-200"
                        }`}
                      >
                        {source.enabled ? "Actif" : "Activer"}
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card
              className="rounded-[22px] border-0 lg:col-span-8"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="text-[#2d2d2d] text-[14px] font-semibold">Interactions sur votre fiche</div>
                  <div className="text-[12px] font-semibold text-[#2d2d2d]">+0</div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Appels", value: 0 },
                    { label: "Clics sur la fiche", value: 0 },
                    { label: "Demandes d’itinéraire", value: 0 },
                  ].map((item) => (
                    <div key={item.label} className="bg-white rounded-[16px] border border-gray-100 p-4">
                      <div className="text-[11px] text-[#6b7280]">{item.label}</div>
                      <div className="mt-2 text-[18px] font-semibold text-[#2d2d2d]">{item.value}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card
              className="rounded-[22px] border-0 lg:col-span-4"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-6">
                <div className="text-[#2d2d2d] text-[14px] font-semibold">Campagnes SMS</div>
                <p className="text-[12px] text-[#6b7280] mt-2">
                  Activez votre solde pour envoyer votre première campagne et suivre vos résultats.
                </p>
                <Button
                  variant="outline"
                  className="mt-4 rounded-[18px] h-auto px-4 py-2 text-[12px]"
                  onClick={() => navigate("/settings")}
                >
                  Recharger mon solde
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-6">
              <div className="text-[#2d2d2d] text-[14px] font-semibold mb-4">Actions rapides</div>
              <div className="space-y-2">
                {[
                  {
                    label: "Activer les réponses auto aux avis",
                    hint: "Gagnez du temps",
                    icon: <BotIcon className="w-4 h-4" />,
                    onClick: () => navigate("/google-reviews"),
                  },
                  {
                    label: "Générer mon QR code",
                    hint: "À afficher en caisse",
                    icon: <QrCodeIcon className="w-4 h-4" />,
                    onClick: () => navigate("/games"),
                  },
                  {
                    label: "Ajouter une action",
                    hint: "Avis, jeu, réseau social...",
                    icon: <PlusIcon className="w-4 h-4" />,
                    onClick: () => navigate("/games"),
                  },
                  {
                    label: "Lancer une campagne SMS",
                    hint: "Relancez vos clients",
                    icon: <MessageSquareIcon className="w-4 h-4" />,
                    onClick: () => navigate("/settings"),
                  },
                  {
                    label: "Contactez-nous",
                    hint: "On répond vite",
                    icon: <MailIcon className="w-4 h-4" />,
                    onClick: () => navigate("/faq"),
                  },
                  {
                    label: "Modifier mon code PIN",
                    hint: "Sécuriser l’accès",
                    icon: <KeyRoundIcon className="w-4 h-4" />,
                    onClick: () => navigate("/settings"),
                  },
                ].map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.onClick}
                    className="w-full flex items-start gap-3 rounded-[16px] px-3 py-3 bg-white border border-gray-100 hover:bg-gray-50 transition-colors text-left"
                  >
                    <div className="mt-0.5 text-[#2d2d2d]">{action.icon}</div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#2d2d2d]">{action.label}</div>
                      <div className="text-[10px] text-[#6b7280] mt-0.5">{action.hint}</div>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-6">
              <div className="text-[#2d2d2d] text-[14px] font-semibold mb-2">Clients les plus engagés</div>
              <p className="text-[12px] text-[#6b7280]">
                Vos premiers clients apparaîtront ici dès que votre programme sera actif.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-[#9ca3af]">
                <CalendarIcon className="w-4 h-4" />
                <span>Période : 22/04/2026 – 22/05/2026</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
