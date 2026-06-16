import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ToggleSwitch } from "../components/ui/toggle-switch";
import { BrandLogo } from "../components/BrandLogo";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";

type Review = {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  dateLabel: string;
  replied: boolean;
};

type AutoReplySettings = {
  enabled: boolean;
  minRating: 4 | 5;
  template: string;
};

type BusinessProfileSummary = {
  businessName: string;
  category: string;
  address: string;
  placeId: string;
  statusLabel: string;
  lastSyncLabel: string;
};

const STORAGE_KEY = "revyu:autoReplySettings";

const defaultSettings: AutoReplySettings = {
  enabled: false,
  minRating: 4,
  template:
    "Merci {name} pour votre avis ! Nous sommes ravis que votre expérience ait été positive. À très bientôt.",
};

/**
 * Parse les réglages de réponse automatique stockés en localStorage.
 *
 * @param {string | null} value Valeur JSON brute lue depuis le stockage navigateur.
 * @returns {AutoReplySettings | null} Réglages valides ou `null` si le payload est absent/invalide.
 * @throws {never} Ne lève pas d'erreur ; tout JSON invalide ou schéma incomplet retourne `null`.
 * @example
 * parseStoredSettings('{"enabled":true,"minRating":5,"template":"Merci {name}"}');
 */
export const parseStoredSettings = (value: string | null): AutoReplySettings | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<AutoReplySettings>;
    if (typeof parsed !== "object" || parsed === null) return null;
    if (typeof parsed.enabled !== "boolean") return null;
    if (parsed.minRating !== 4 && parsed.minRating !== 5) return null;
    if (typeof parsed.template !== "string") return null;
    return { enabled: parsed.enabled, minRating: parsed.minRating, template: parsed.template };
  } catch {
    return null;
  }
};

export const GoogleReviews = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const { t } = useLanguage();
  const businessProfile = useMemo<BusinessProfileSummary>(
    () => ({
      businessName: "Revyu Paris Centre",
      category: "Restaurant · Google Business Profile",
      address: "123 Rue de la Paix, 75001 Paris",
      placeId: "ChIJ-example-google-business",
      statusLabel: "Connecté",
      lastSyncLabel: "Dernière synchro il y a 5 min",
    }),
    [],
  );

  const reviews: Review[] = useMemo(
    () => [
      {
        id: "r1",
        author: "Marie D.",
        rating: 5,
        comment: "Super expérience, équipe très sympa. Merci !",
        dateLabel: "Aujourd’hui",
        replied: true,
      },
      {
        id: "r2",
        author: "Pierre M.",
        rating: 4,
        comment: "Très bien dans l’ensemble, je reviendrai.",
        dateLabel: "Hier",
        replied: false,
      },
      {
        id: "r3",
        author: "Sophie B.",
        rating: 5,
        comment: "Service rapide et jeu très fun.",
        dateLabel: "Il y a 3 jours",
        replied: false,
      },
    ],
    [],
  );

  const [settings, setSettings] = useState<AutoReplySettings>(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = parseStoredSettings(localStorage.getItem(STORAGE_KEY));
    if (stored) setSettings(stored);
  }, []);

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="rounded-[22px] border-0 lg:col-span-3" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                    <BrandLogo domain="google.com" alt="Google Business" className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-[#2d2d2d] text-[16px] font-semibold">Google Business Profile</h2>
                    <p className="text-[#6b7280] text-[12px]">
                      Vos avis et réponses sont rattachés à la fiche établissement connectée.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 lg:min-w-[720px]">
                <div className="rounded-[18px] border border-gray-100 bg-white px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wide text-[#9ca3af]">Établissement</div>
                  <div className="mt-1 text-[12px] font-semibold text-[#2d2d2d]">{businessProfile.businessName}</div>
                  <div className="mt-1 text-[11px] text-[#6b7280]">{businessProfile.category}</div>
                </div>
                <div className="rounded-[18px] border border-gray-100 bg-white px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wide text-[#9ca3af]">Adresse</div>
                  <div className="mt-1 text-[12px] font-medium text-[#2d2d2d]">{businessProfile.address}</div>
                </div>
                <div className="rounded-[18px] border border-gray-100 bg-white px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wide text-[#9ca3af]">Statut</div>
                  <div className="mt-1 inline-flex items-center rounded-full bg-green-100 px-2 py-1 text-[11px] font-medium text-green-700">
                    {businessProfile.statusLabel}
                  </div>
                  <div className="mt-2 text-[11px] text-[#6b7280]">{businessProfile.lastSyncLabel}</div>
                </div>
                <div className="rounded-[18px] border border-gray-100 bg-white px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wide text-[#9ca3af]">Place ID</div>
                  <div className="mt-1 text-[12px] font-medium text-[#2d2d2d] break-all">{businessProfile.placeId}</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0 lg:col-span-2" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                    <BrandLogo domain="google.com" alt="Google" className="w-4 h-4" />
                  </span>
                  <h2 className="text-[#2d2d2d] text-[16px] font-semibold">{t("googleReviews.inbox.title")}</h2>
                </div>
                <p className="text-[#6b7280] text-[12px]">{t("googleReviews.inbox.subtitle")}</p>
              </div>
              <Button className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-2 h-auto">
                {t("googleReviews.inbox.sync")}
              </Button>
            </div>

            <div className="space-y-3">
              {reviews.map((review) => (
                <div key={review.id} className="bg-white rounded-[16px] border border-gray-100 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[#2d2d2d] text-[13px] font-semibold truncate">
                          {review.author}
                        </span>
                        <span className="rounded-full bg-[#f3f4f6] px-2 py-1 text-[10px] font-medium text-[#6b7280]">
                          Google Business
                        </span>
                        <span className="text-[#ffac00] text-[12px]">
                          {"★".repeat(review.rating)}
                          <span className="text-[#e5e7eb]">{"★".repeat(5 - review.rating)}</span>
                        </span>
                      </div>
                      <p className="text-[#6b7280] text-[12px] mt-1 line-clamp-2">{review.comment}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-[10px] text-[#9ca3af]">{review.dateLabel}</span>
                      <span
                        className={`text-[10px] font-medium px-2 py-1 rounded-full ${
                          review.replied ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {review.replied ? t("googleReviews.inbox.replied") : t("googleReviews.inbox.toReply")}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Button variant="outline" className="rounded-[18px] h-auto px-3 py-2 text-[12px]">
                      {t("googleReviews.inbox.reply")}
                    </Button>
                    <Button variant="outline" className="rounded-[18px] h-auto px-3 py-2 text-[12px]">
                      {t("googleReviews.inbox.openOnGoogle")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <h2 className="text-[#2d2d2d] text-[16px] font-semibold mb-1">{t("googleReviews.autoReply.title")}</h2>
            <p className="text-[#6b7280] text-[12px] mb-5">{t("googleReviews.autoReply.subtitle")}</p>

            <div className="space-y-4">
              <label className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12px] font-medium text-[#2d2d2d]">
                    {t("googleReviews.autoReply.enable")}
                  </div>
                  <div className="text-[11px] text-[#6b7280]">
                    {t("googleReviews.autoReply.enableHint")}
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.enabled}
                  onCheckedChange={(checked) => setSettings((s) => ({ ...s, enabled: checked }))}
                />
              </label>

              <div>
                <div className="text-[12px] font-medium text-[#2d2d2d] mb-2">
                  {t("googleReviews.autoReply.minRating")}
                </div>
                <div className="flex gap-2">
                  {[4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, minRating: value as 4 | 5 }))}
                      className={`flex-1 rounded-[16px] px-3 py-2 text-[12px] border transition-colors ${
                        settings.minRating === value
                          ? "bg-[#2a2a2a] text-theme-primary border-[#2a2a2a]"
                          : "bg-white text-[#2d2d2d] border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {t("googleReviews.autoReply.minRatingValue").replace("{rating}", String(value))}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[12px] font-medium text-[#2d2d2d] mb-2">
                  {t("googleReviews.autoReply.template")}
                </div>
                <textarea
                  value={settings.template}
                  onChange={(e) => setSettings((s) => ({ ...s, template: e.target.value }))}
                  rows={7}
                  className="w-full rounded-[16px] border border-gray-200 bg-white px-3 py-2 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                <p className="text-[10px] text-[#9ca3af] mt-2">
                  {t("googleReviews.autoReply.variablesHint")}
                </p>
              </div>

              <Button
                onClick={handleSave}
                className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-3 h-auto"
              >
                {saved ? t("googleReviews.autoReply.saved") : t("googleReviews.autoReply.save")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
