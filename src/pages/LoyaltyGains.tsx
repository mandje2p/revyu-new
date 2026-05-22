import { useMemo, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ToggleSwitch } from "../components/ui/toggle-switch";
import { ChevronDownIcon, LockIcon, PlusIcon, XIcon } from "lucide-react";

type GainRow = {
  id: string;
  name: string;
  category: string;
  stockInitial: string;
  stockUnlimited: boolean;
};

const categories = ["Nourriture", "Codes promo", "Boisson", "Autre"];

export const LoyaltyGains = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [showBanner, setShowBanner] = useState(true);
  const [alwaysWin, setAlwaysWin] = useState(false);

  const [gains, setGains] = useState<GainRow[]>(() => [
    { id: "1", name: "Boisson", category: "Boisson", stockInitial: "-", stockUnlimited: true },
    { id: "2", name: "Burger", category: "Nourriture", stockInitial: "-", stockUnlimited: true },
    { id: "3", name: "-15%", category: "Codes promo", stockInitial: "-", stockUnlimited: true },
    { id: "4", name: "-10%", category: "Codes promo", stockInitial: "-", stockUnlimited: true },
  ]);

  const promos = useMemo(
    () => [
      { code: "WELCOME10", statut: "Actif", expiration: "—" },
      { code: "SPRING15", statut: "Actif", expiration: "—" },
    ],
    [],
  );

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Configuration</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="rounded-[18px] h-auto px-4 py-2 text-[12px]">
              Mon code PIN
            </Button>
            <Button className="bg-[#ffb800] hover:bg-[#f0a900] text-[#2d2d2d] rounded-[18px] px-4 py-2 h-auto text-[12px]">
              QR CODE
            </Button>
            <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]">
              SAUVEGARDER
            </Button>
          </div>
        </div>

        {showBanner && (
          <div className="bg-[#fff4c2] border border-[#ffd36a] rounded-[14px] px-4 py-3 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center border border-[#ffd36a]">
                <LockIcon className="w-4 h-4 text-[#b45309]" />
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#2d2d2d]">
                  Votre code PIN est toujours celui par défaut (1234)
                </div>
                <div className="text-[11px] text-[#6b7280] mt-1">
                  Pour plus de sécurité, nous vous recommandons de le personnaliser avant que vos clients récupèrent leurs cadeaux.
                </div>
              </div>
            </div>
            <button
              type="button"
              className="p-1 rounded hover:bg-white/60"
              onClick={() => setShowBanner(false)}
              aria-label="Fermer"
            >
              <XIcon className="w-4 h-4 text-[#6b7280]" />
            </button>
          </div>
        )}

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <div className="w-1 rounded-full bg-[#3d5afe] mt-1.5" style={{ height: 22 }} />
              <div className="flex-1">
                <div className="text-[#2d2d2d] text-[14px] font-semibold">CHOIX DES GAINS</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  Choisissez les récompenses que vos clients pourront remporter en jouant.
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="inline-flex items-center gap-3 text-[12px] text-[#2d2d2d] font-medium">
                    <span>Jeu 100% gagnant</span>
                    <ToggleSwitch checked={alwaysWin} onCheckedChange={setAlwaysWin} />
                  </div>
                  <div className="text-[11px] text-[#6b7280]">
                    Si décoché, une case “Perdu” sera automatiquement ajoutée au jeu.
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-[18px] h-auto px-4 py-2 text-[12px] text-[#6b7280]"
                    disabled
                  >
                    LANCER LE TIRAGE AU SORT
                  </Button>
                  <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]">
                    AJOUTER UN GAIN +
                  </Button>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left border border-gray-200 rounded-[14px] overflow-hidden bg-white">
                    <thead className="bg-gray-50">
                      <tr className="text-[11px] text-[#6b7280]">
                        <th className="px-4 py-3 font-medium">Nom du gain</th>
                        <th className="px-4 py-3 font-medium">Catégorie</th>
                        <th className="px-4 py-3 font-medium">Stock initial</th>
                        <th className="px-4 py-3 font-medium">Stock restant</th>
                        <th className="px-4 py-3 font-medium text-right"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {gains.map((row) => (
                        <tr key={row.id} className="border-t border-gray-100 text-[12px]">
                          <td className="px-4 py-3 text-[#2d2d2d]">{row.name}</td>
                          <td className="px-4 py-3">
                            <div className="relative">
                              <select
                                value={row.category}
                                onChange={(e) =>
                                  setGains((prev) =>
                                    prev.map((g) => (g.id === row.id ? { ...g, category: e.target.value } : g)),
                                  )
                                }
                                className="w-full rounded-[12px] border border-gray-200 px-3 py-2 text-[12px] text-[#2d2d2d] bg-white appearance-none pr-8"
                              >
                                {categories.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                              <ChevronDownIcon className="w-4 h-4 text-[#6b7280] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[#2d2d2d]">{row.stockInitial}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-[12px] text-[#2d2d2d]">{row.stockUnlimited ? "Illimité" : "—"}</span>
                              <ToggleSwitch
                                size="sm"
                                checked={row.stockUnlimited}
                                onCheckedChange={(checked) =>
                                  setGains((prev) => prev.map((g) => (g.id === row.id ? { ...g, stockUnlimited: checked } : g)))
                                }
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button type="button" className="text-[12px] text-[#6b7280] hover:text-[#2d2d2d]">
                              Supprimer
                            </button>
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-gray-100">
                        <td colSpan={5} className="px-4 py-3">
                          <button type="button" className="text-[12px] text-[#3d5afe] inline-flex items-center gap-2">
                            <PlusIcon className="w-4 h-4" />
                            Ajouter un gain
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 border border-gray-200 rounded-[16px] overflow-hidden bg-white">
                  <div className="px-4 py-3 flex items-center justify-between">
                    <div className="text-[12px] font-semibold text-[#2d2d2d]">VOS CODES PROMOS</div>
                    <button type="button" className="p-1 rounded hover:bg-gray-50" aria-label="Ouvrir">
                      <ChevronDownIcon className="w-4 h-4 text-[#6b7280]" />
                    </button>
                  </div>
                  <div className="px-4 pb-4">
                    <div className="flex items-center justify-between">
                      <div className="text-[12px] text-[#6b7280]">Codes Promo</div>
                      <div className="flex items-center gap-2">
                        <Button variant="outline" className="rounded-[18px] h-auto px-3 py-2 text-[12px]">
                          IMPORTER
                        </Button>
                        <Button className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-3 py-2 h-auto text-[12px]">
                          + AJOUTER UN CODE
                        </Button>
                      </div>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left border border-gray-200 rounded-[14px] overflow-hidden">
                        <thead className="bg-gray-50">
                          <tr className="text-[11px] text-[#6b7280]">
                            <th className="px-4 py-3 font-medium">Code Promo</th>
                            <th className="px-4 py-3 font-medium">Statut</th>
                            <th className="px-4 py-3 font-medium">Date d’expiration</th>
                            <th className="px-4 py-3 font-medium text-right"> </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white">
                          {promos.map((promo) => (
                            <tr key={promo.code} className="border-t border-gray-100 text-[12px]">
                              <td className="px-4 py-3 text-[#2d2d2d]">{promo.code}</td>
                              <td className="px-4 py-3 text-[#2d2d2d]">{promo.statut}</td>
                              <td className="px-4 py-3 text-[#2d2d2d]">{promo.expiration}</td>
                              <td className="px-4 py-3 text-right">
                                <button type="button" className="text-[12px] text-[#6b7280] hover:text-[#2d2d2d]">
                                  Supprimer
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
