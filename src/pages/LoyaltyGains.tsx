import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ToggleSwitch } from "../components/ui/toggle-switch";
import { ChevronDownIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { loadSelectedGameSnapshot, savePrizesConfiguration, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { FortuneWheelCanvas, type FortuneWheelHandle, type FortuneWheelPrize } from "../components/FortuneWheelCanvas/FortuneWheelCanvas";

type GainRow = {
  id: string;
  name: string;
  category: string;
  probability: number;
  stockInitial: string;
  stockUnlimited: boolean;
};

const categories = ["Nourriture", "Codes promo", "Boisson", "Autre"];

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";
/**
 * Clé `localStorage` dédiée aux gains de la roue (consommée par `fortune-wheel.html`).
 *
 * Le payload attendu est de la forme `{ prizes: GainRow[]; lossProbabilityPct?: number }`.
 *
 * @example
 * window.localStorage.setItem("revyu.wheelPrizes.v1", JSON.stringify({ prizes: [], lossProbabilityPct: 50 }));
 */
const WHEEL_PRIZES_STORAGE_KEY = "revyu.wheelPrizes.v1";

const DEFAULT_LOSS_PROBABILITY_PCT = 10;

type StoredGame = {
  id: string;
  config?: {
    prizes?: GainRow[];
    wheel?: {
      lossProbabilityPct?: number;
    };
  };
  prizes?: GainRow[];
};

/**
 * Parse une valeur JSON attendue sous forme de tableau.
 *
 * @param raw Chaîne JSON (souvent issue de `localStorage.getItem`) ou `null`.
 * @returns Le tableau parsé si le JSON est valide et que la valeur est un tableau, sinon `null`.
 * @throws {never} Les erreurs de parsing JSON sont interceptées et converties en `null`.
 * @example
 * parseJsonArray('[{"id":"1","name":"Boisson"}]'); // => [{ id: "1", name: "Boisson" }]
 */
const parseJsonArray = (raw: string | null): unknown[] | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/**
 * Lit l'identifiant du jeu sélectionné depuis `localStorage`.
 *
 * @returns L'id du jeu sélectionné (trim) ou `null` si absent/invalide.
 * @throws {never} Toute erreur d'accès à `localStorage` est interceptée et convertie en `null`.
 * @example
 * window.localStorage.setItem("revyu.games.selectedId", "game-1");
 * readSelectedGameId(); // "game-1"
 */
const readSelectedGameId = (): string | null => {
  try {
    const selected = window.localStorage.getItem(SELECTED_GAME_ID_KEY);
    return selected && selected.trim() ? selected.trim() : null;
  } catch {
    return null;
  }
};

/**
 * Lit la liste des jeux persistée dans `localStorage` (`revyu.games.v1`).
 *
 * @returns Un tableau de jeux (peut être vide si absent ou invalide).
 * @throws {never} Les erreurs (JSON invalide, quota, accès interdit) sont interceptées et converties en tableau vide.
 * @example
 * const games = readGames();
 * // => [{ id: "game-1", config: { prizes: [...] } }, ...]
 */
const readGames = (): StoredGame[] => {
  try {
    const parsed = parseJsonArray(window.localStorage.getItem(GAMES_STORAGE_KEY));
    if (!parsed) return [];
    return parsed.filter((g) => g && typeof g === "object") as StoredGame[];
  } catch {
    return [];
  }
};

/**
 * Récupère les gains (prizes) configurés pour le jeu actuellement sélectionné.
 *
 * La sélection est basée sur `revyu.games.selectedId` et les données sont lues depuis `revyu.games.v1`.
 * Cette lecture supporte l'ancien format où les gains pouvaient être stockés directement sur la racine du jeu (`game.prizes`).
 *
 * @returns La liste des gains du jeu sélectionné (tableau vide si aucun jeu n'est sélectionné).
 * @example
 * const prizes = readPrizesForSelectedGame();
 * // => [{ id: "1", name: "Boisson", ... }, ...]
 */
const readPrizesForSelectedGame = (): GainRow[] => {
  const selectedId = readSelectedGameId();
  if (!selectedId) return [];
  const games = readGames();
  const selected = games.find((g) => String(g.id) === selectedId);
  const prizes = (selected?.config?.prizes ?? selected?.prizes ?? []) as GainRow[];
  return Array.isArray(prizes) ? prizes : [];
};

/**
 * Récupère les gains persistés dans la clé dédiée à la roue (`revyu.wheelPrizes.v1`).
 *
 * Supporte deux formats:
 * - tableau brut (`GainRow[]`) (legacy)
 * - objet `{ prizes: GainRow[] }`
 *
 * @returns La liste des gains, ou `[]` si absent/invalide.
 */
const readWheelPrizesFromStorage = (): GainRow[] => {
  try {
    const raw = window.localStorage.getItem(WHEEL_PRIZES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return parsed as GainRow[];
    if (parsed && typeof parsed === "object" && "prizes" in parsed && Array.isArray((parsed as { prizes: unknown }).prizes)) {
      return (parsed as { prizes: GainRow[] }).prizes;
    }
    return [];
  } catch {
    return [];
  }
};

/**
 * Lit la probabilité de tomber sur "PERDU" depuis la config du jeu sélectionné (ou en fallback depuis `revyu.wheelPrizes.v1`).
 *
 * @returns Probabilité en pourcentage, bornée entre 0 et 100.
 * @example
 * const lossProbabilityPct = readLossProbabilityPctForSelectedGame();
 */
const readLossProbabilityPctForSelectedGame = (): number => {
  const selectedId = readSelectedGameId();
  if (!selectedId) return DEFAULT_LOSS_PROBABILITY_PCT;
  const games = readGames();
  const selected = games.find((g) => String(g.id) === selectedId);
  const configured = selected?.config?.wheel?.lossProbabilityPct;
  if (typeof configured === "number" && Number.isFinite(configured)) return Math.max(0, Math.min(100, Math.round(configured)));

  try {
    const raw = window.localStorage.getItem(WHEEL_PRIZES_STORAGE_KEY);
    if (!raw) return DEFAULT_LOSS_PROBABILITY_PCT;
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && "lossProbabilityPct" in parsed) {
      const value = (parsed as { lossProbabilityPct?: unknown }).lossProbabilityPct;
      const numeric = typeof value === "string" ? Number(value) : typeof value === "number" ? value : Number.NaN;
      if (Number.isFinite(numeric)) return Math.max(0, Math.min(100, Math.round(numeric)));
    }
  } catch {
    // ignore
  }

  return DEFAULT_LOSS_PROBABILITY_PCT;
};

/**
 * Persiste les gains (prizes) configurés dans la config du jeu sélectionné.
 *
 * La persistance se fait dans `localStorage` (`revyu.games.v1`). Si aucun jeu n'est sélectionné
 * (`revyu.games.selectedId` absent), la fonction ne fait rien.
 *
 * @param prizes Liste des gains à enregistrer pour le jeu sélectionné.
 * @returns void
 * @throws {never} Les erreurs `localStorage` (quota, accès interdit, JSON invalide) sont ignorées.
 * @example
 * writePrizesForSelectedGame([{ id: "1", name: "Boisson", category: "Boisson", probability: 25, stockInitial: "-", stockUnlimited: true }]);
 */
const writePrizesForSelectedGame = (prizes: GainRow[]) => {
  const selectedId = readSelectedGameId();
  if (!selectedId) return;

  try {
    const games = readGames();
    const idx = games.findIndex((g) => String(g.id) === selectedId);
    if (idx === -1) return;

    const current = games[idx] ?? { id: selectedId };
    const nextGame: StoredGame = {
      ...current,
      config: {
        ...(current.config ?? {}),
        prizes,
      },
    };

    const nextGames = [...games];
    nextGames[idx] = nextGame;
    window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(nextGames));
  } catch {
    // ignore
  }
};

/**
 * Persiste la configuration "roue" du jeu sélectionné dans `revyu.games.v1`.
 *
 * @param lossProbabilityPct Probabilité de tomber sur "PERDU" (0-100).
 * @returns void
 * @example
 * writeWheelSettingsForSelectedGame(40);
 */
const writeWheelSettingsForSelectedGame = (lossProbabilityPct: number) => {
  const selectedId = readSelectedGameId();
  if (!selectedId) return;

  try {
    const games = readGames();
    const idx = games.findIndex((g) => String(g.id) === selectedId);
    if (idx === -1) return;

    const current = games[idx] ?? { id: selectedId };
    const nextGame: StoredGame = {
      ...current,
      config: {
        ...(current.config ?? {}),
        wheel: {
          ...(current.config?.wheel ?? {}),
          lossProbabilityPct,
        },
      },
    };

    const nextGames = [...games];
    nextGames[idx] = nextGame;
    window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(nextGames));
  } catch {
    // ignore
  }
};

/**
 * Persiste une liste de gains dans la clé dédiée à la roue (`revyu.wheelPrizes.v1`), consommée par `fortune-wheel.html`.
 *
 * Le format persisté est `{ prizes: GainRow[]; lossProbabilityPct?: number }` (et non un tableau brut), afin de permettre des évolutions futures
 * du schéma sans casser les clients.
 *
 * @param prizes Liste des gains à enregistrer.
 * @param lossProbabilityPct Probabilité de tomber sur "PERDU" en pourcentage (0-100).
 * @returns void
 * @throws {never} Les erreurs `localStorage` (quota, accès interdit) sont ignorées.
 * @example
 * writeWheelPrizes([{ id: "1", name: "Boisson", category: "Boisson", probability: 25, stockInitial: "-", stockUnlimited: true }], 50);
 */
const writeWheelPrizes = (prizes: GainRow[], lossProbabilityPct: number) => {
  try {
    window.localStorage.setItem(WHEEL_PRIZES_STORAGE_KEY, JSON.stringify({ prizes, lossProbabilityPct }));
  } catch {
    // ignore
  }
};

/**
 * Page "Gains & conditions" du module fidélité : édition des lots/probabilités et sauvegarde dans `localStorage`.
 *
 * La page persiste les gains dans :
 * - la config du jeu sélectionné (`revyu.games.v1`)
 * - la clé dédiée à la roue (`revyu.wheelPrizes.v1`) consommée par `fortune-wheel.html`
 *
 * Note UI : la suppression d'un gain se fait via un bouton icône (corbeille) sans libellé visible.
 * L'accessibilité est assurée via `aria-label="Supprimer"` sur le bouton.
 *
 * @returns {JSX.Element} L'interface d'édition des gains.
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @example
 * <Route path="/loyalty/gains" element={<LoyaltyGains />} />
 */
export const LoyaltyGains = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const [lossProbabilityPct, setLossProbabilityPct] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_LOSS_PROBABILITY_PCT;
    return readLossProbabilityPctForSelectedGame();
  });
  const [alwaysWin, setAlwaysWin] = useState(() => lossProbabilityPct === 0);
  const [isSaved, setIsSaved] = useState(false);
  const [remoteSnapshot, setRemoteSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewIsSpinning, setPreviewIsSpinning] = useState(false);
  const [previewResult, setPreviewResult] = useState<FortuneWheelPrize | null>(null);
  const wheelRef = useRef<FortuneWheelHandle | null>(null);

  const [gains, setGains] = useState<GainRow[]>(() => {
    if (typeof window === "undefined") return [];
    const stored = readPrizesForSelectedGame();
    if (stored.length > 0) return stored;
    const wheelStored = readWheelPrizesFromStorage();
    if (wheelStored.length > 0) return wheelStored;
    return [
          { id: "1", name: "Boisson", category: "Boisson", probability: 25, stockInitial: "-", stockUnlimited: true },
          { id: "2", name: "Burger", category: "Nourriture", probability: 25, stockInitial: "-", stockUnlimited: true },
          { id: "3", name: "-15%", category: "Codes promo", probability: 25, stockInitial: "-", stockUnlimited: true },
          { id: "4", name: "-10%", category: "Codes promo", probability: 25, stockInitial: "-", stockUnlimited: true },
        ];
  });

  useEffect(() => {
    const next = readPrizesForSelectedGame();
    if (next.length > 0) setGains(next);
    else {
      const wheelStored = readWheelPrizesFromStorage();
      if (wheelStored.length > 0) setGains(wheelStored);
    }
    setLossProbabilityPct(readLossProbabilityPctForSelectedGame());

    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key !== GAMES_STORAGE_KEY && event.key !== SELECTED_GAME_ID_KEY) return;
      const updated = readPrizesForSelectedGame();
      if (updated.length > 0) setGains(updated);
      else setGains(readWheelPrizesFromStorage());
      setLossProbabilityPct(readLossProbabilityPctForSelectedGame());
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || typeof window === "undefined") return;

    let isMounted = true;
    loadSelectedGameSnapshot(supabase, window.localStorage)
      .then((snapshot) => {
        if (!isMounted || !snapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, snapshot);
        setRemoteSnapshot(snapshot);
        if (snapshot.prizes.length > 0) {
          setGains(snapshot.prizes);
        }
        setLossProbabilityPct(snapshot.wheel.lossProbabilityPct);
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  /**
   * Met à jour l'état des gains affichés et persiste immédiatement la configuration.
   *
   * @param next Nouvelle liste de gains à appliquer au jeu sélectionné.
   * @returns void
   * @throws {never} Les erreurs de persistance sont gérées par `writePrizesForSelectedGame`.
   * @example
   * updateGains([{ id: "1", name: "Boisson", category: "Boisson", probability: 25, stockInitial: "-", stockUnlimited: true }]);
   */
  const updateGains = (next: GainRow[]) => {
    setGains(next);
    setIsSaved(false);
    writePrizesForSelectedGame(next);
    writeWheelPrizes(next, lossProbabilityPct);
  };

  const updateLossProbability = (next: number) => {
    const normalized = Math.max(0, Math.min(100, Math.round(next)));
    setLossProbabilityPct(normalized);
    setAlwaysWin(normalized === 0);
    setIsSaved(false);
    writeWheelSettingsForSelectedGame(normalized);
    writeWheelPrizes(gains, normalized);
  };

  /**
   * Enregistre la configuration courante des gains via le bouton "ENREGISTRER".
   *
   * La sauvegarde persiste :
   * - les gains dans la config du jeu sélectionné (`revyu.games.v1`)
   * - les gains dans la clé dédiée à la roue (`revyu.wheelPrizes.v1`) pour `fortune-wheel.html`
   *
   * @returns void
   * @throws {never} Les erreurs `localStorage` sont gérées/ignorées par `writePrizesForSelectedGame` et `writeWheelPrizes`.
   * @example
   * // Dans le composant : <Button onClick={handleSave}>ENREGISTRER</Button>
   */
  const handleSave = () => {
    writePrizesForSelectedGame(gains);
    writeWheelSettingsForSelectedGame(lossProbabilityPct);
    writeWheelPrizes(gains, lossProbabilityPct);
    setIsSaved(true);
    if (!remoteSnapshot || !isSupabaseConfigured || !supabase || typeof window === "undefined") return;
    savePrizesConfiguration(supabase, window.localStorage, remoteSnapshot, gains, { lossProbabilityPct })
      .then((snapshot) => {
        if (!snapshot) return;
        setRemoteSnapshot(snapshot);
        setGains(snapshot.prizes);
        setLossProbabilityPct(snapshot.wheel.lossProbabilityPct);
      })
      .catch(() => null);
  };

  const previewPrizes = useMemo<FortuneWheelPrize[]>(() => {
    const winPrizes: FortuneWheelPrize[] = gains
      .map((gain) => ({
        id: gain.id,
        name: gain.name,
        probability: Number.isFinite(gain.probability) ? gain.probability : 0,
      }))
      .filter((p) => p.name && p.name.trim() && p.name.trim().toLowerCase() !== "perdu");

    if (lossProbabilityPct > 0) {
      return [
        ...winPrizes,
        {
          id: "loss",
          name: "Perdu",
          probability: lossProbabilityPct,
        },
      ];
    }

    return winPrizes.length > 0 ? winPrizes : [{ id: "fallback", name: "Perdu", probability: 100 }];
  }, [gains, lossProbabilityPct]);

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Gains &amp; conditions</h2>
          </div>
          <div className="flex items-center gap-3">
            {isSaved ? <div className="text-[12px] text-[#6b7280]">Enregistré</div> : null}
            <Button
              variant="outline"
              className="rounded-[18px] h-auto px-4 py-2 text-[12px] text-[#2d2d2d]"
              onClick={handleSave}
            >
              ENREGISTRER
            </Button>
          </div>
        </div>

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
                    <ToggleSwitch
                      checked={alwaysWin}
                      onCheckedChange={(checked) => {
                        setAlwaysWin(checked);
                        if (checked) {
                          updateLossProbability(0);
                        } else if (lossProbabilityPct === 0) {
                          updateLossProbability(DEFAULT_LOSS_PROBABILITY_PCT);
                        }
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-[#6b7280]">
                    Si décoché, une case “Perdu” sera automatiquement ajoutée au jeu.
                  </div>
                </div>

                {!alwaysWin ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <div className="text-[12px] text-[#2d2d2d] font-medium">Probabilité “PERDU” (%)</div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={lossProbabilityPct}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        updateLossProbability(Number.isFinite(parsed) ? parsed : DEFAULT_LOSS_PROBABILITY_PCT);
                      }}
                      className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[12px] text-[#2d2d2d] bg-white"
                      aria-label="Probabilité PERDU"
                    />
                    <div className="text-[11px] text-[#6b7280]">Définit la chance de tomber sur une case “PERDU”.</div>
                  </div>
                ) : null}

                <div className="mt-5 flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-[18px] h-auto px-4 py-2 text-[12px] text-[#6b7280]"
                    onClick={() => {
                      setIsPreviewOpen(true);
                      setPreviewResult(null);
                      setPreviewIsSpinning(false);
                      window.setTimeout(() => wheelRef.current?.reset(), 0);
                    }}
                  >
                    LANCER LE TIRAGE AU SORT
                  </Button>
                  <Button
                    onClick={() => {
                      const next: GainRow = {
                        id: `p-${Date.now()}`,
                        name: "Nouveau gain",
                        category: "Autre",
                        probability: 0,
                        stockInitial: "-",
                        stockUnlimited: true,
                      };
                      updateGains([...gains, next]);
                    }}
                    className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-4 py-2 h-auto text-[12px]"
                  >
                    AJOUTER UN GAIN +
                  </Button>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left border border-gray-200 rounded-[14px] overflow-hidden bg-white">
                    <thead className="bg-gray-50">
                      <tr className="text-[11px] text-[#6b7280]">
                        <th className="px-4 py-3 font-medium">Nom du gain</th>
                        <th className="px-4 py-3 font-medium">Catégorie</th>
                        <th className="px-4 py-3 font-medium">Probabilité (%)</th>
                        <th className="px-4 py-3 font-medium text-right"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {gains.map((row) => (
                        <tr key={row.id} className="border-t border-gray-100 text-[12px]">
                          <td className="px-4 py-3">
                            <input
                              value={row.name}
                              onChange={(e) => {
                                const next = gains.map((g) => (g.id === row.id ? { ...g, name: e.target.value } : g));
                                updateGains(next);
                              }}
                              className="w-full rounded-[12px] border border-gray-200 px-3 py-2 text-[12px] text-[#2d2d2d] bg-white"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="relative">
                              <select
                                value={row.category}
                                onChange={(e) =>
                                  updateGains(gains.map((g) => (g.id === row.id ? { ...g, category: e.target.value } : g)))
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
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              value={row.probability}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                const prob = Number.isFinite(parsed) ? parsed : 0;
                                updateGains(gains.map((g) => (g.id === row.id ? { ...g, probability: prob } : g)));
                              }}
                              className="w-[92px] rounded-[12px] border border-gray-200 px-3 py-2 text-[12px] text-[#2d2d2d] bg-white"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => updateGains(gains.filter((g) => g.id !== row.id))}
                              aria-label="Supprimer"
                              className="inline-flex items-center justify-center text-[12px] text-[#6b7280] hover:text-[#2d2d2d]"
                            >
                              <Trash2Icon className="w-4 h-4" aria-hidden="true" focusable="false" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-gray-100">
                        <td colSpan={4} className="px-4 py-3">
                          <button type="button" className="text-[12px] text-[#3d5afe] inline-flex items-center gap-2">
                            <PlusIcon className="w-4 h-4" />
                            Ajouter un gain
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {isPreviewOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => {
              if (previewIsSpinning) return;
              setIsPreviewOpen(false);
            }}
          />
          <div className="relative w-full max-w-xl bg-white rounded-[22px] shadow-xl border border-gray-100 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[14px] font-semibold text-[#2d2d2d]">Aperçu du tirage au sort</div>
              <Button
                variant="ghost"
                onClick={() => {
                  if (previewIsSpinning) return;
                  setIsPreviewOpen(false);
                }}
                className="h-auto px-3 py-2 rounded-[12px]"
              >
                Fermer
              </Button>
            </div>

            <div className="mt-5 flex flex-col items-center gap-4">
              <FortuneWheelCanvas
                ref={wheelRef}
                prizes={previewPrizes}
                className="w-[320px] h-[320px]"
                onStateChange={(state) => setPreviewIsSpinning(state !== "IDLE")}
                onSpinEnd={({ prize }) => setPreviewResult(prize)}
              />

              {previewResult ? (
                <div className="text-[12px] text-[#6b7280]">
                  Résultat : <span className="font-semibold text-[#2d2d2d]">{previewResult.name}</span>
                </div>
              ) : (
                <div className="text-[12px] text-[#6b7280]">Cliquez sur “Lancer” pour simuler un tirage.</div>
              )}

              <div className="flex items-center gap-2">
                <Button
                  onClick={() => {
                    if (previewIsSpinning) return;
                    setPreviewResult(null);
                    wheelRef.current?.startSlow();
                    window.setTimeout(() => wheelRef.current?.startFast(), 600);
                    window.setTimeout(() => wheelRef.current?.stop(), 1700);
                  }}
                  className="bg-[#3d5afe] hover:bg-[#2f46d9] text-white rounded-[18px] px-6 py-3 h-auto text-[12px]"
                >
                  Lancer
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (previewIsSpinning) return;
                    setPreviewResult(null);
                    wheelRef.current?.reset();
                  }}
                  className="rounded-[18px] h-auto px-6 py-3 text-[12px]"
                >
                  Réinitialiser
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
