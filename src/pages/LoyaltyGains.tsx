import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useToast } from "../components/Toast";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ToggleSwitch } from "../components/ui/toggle-switch";
import { LiquidToggle, GooeyFilter } from "../components/ui/liquid-toggle";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { Spinner } from "../components/ui/spinner";
import { Trash2Icon } from "lucide-react";
import {
  buildSnapshotPlayLink,
  loadSelectedGameSnapshot,
  savePrizesConfiguration,
  syncSnapshotToLocalStorage,
  type AdminGameSnapshot,
} from "../lib/adminGame";
import { resolvePlayLink } from "../lib/playLink";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type GainRow = {
  id: string;
  name: string;
  category: string;
  probability: number;
  stockInitial: string;
  stockUnlimited: boolean;
};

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
 * Page "Gains & conditions" du module fidélité : édition des lots/probabilités avec sauvegarde manuelle.
 *
 * La page conserve un brouillon local en mémoire pendant l'édition, puis persiste au clic sur "ENREGISTRER" :
 * - la config du jeu sélectionné (`revyu.games.v1`)
 * - la clé dédiée à la roue (`revyu.wheelPrizes.v1`) consommée par `fortune-wheel.html`
 * - la configuration distante Supabase quand elle est disponible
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
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [lossProbabilityPct, setLossProbabilityPct] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_LOSS_PROBABILITY_PCT;
    return readLossProbabilityPctForSelectedGame();
  });
  const [alwaysWin, setAlwaysWin] = useState(() => lossProbabilityPct === 0);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveRevision, setSaveRevision] = useState(0);
  const [remoteSnapshot, setRemoteSnapshot] = useState<AdminGameSnapshot | null>(null);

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

  const remoteSnapshotRef = useRef<AdminGameSnapshot | null>(null);
  const gainsRef = useRef<GainRow[]>(gains);
  const lossProbabilityRef = useRef<number>(lossProbabilityPct);
  const saveRevisionRef = useRef<number>(saveRevision);
  const inFlightSaveRef = useRef(false);

  useEffect(() => {
    remoteSnapshotRef.current = remoteSnapshot;
  }, [remoteSnapshot]);

  useEffect(() => {
    gainsRef.current = gains;
  }, [gains]);

  useEffect(() => {
    lossProbabilityRef.current = lossProbabilityPct;
    setAlwaysWin(lossProbabilityPct === 0);
  }, [lossProbabilityPct]);

  useEffect(() => {
    saveRevisionRef.current = saveRevision;
  }, [saveRevision]);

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
   * Marque le brouillon local comme modifié en attente d'une sauvegarde manuelle.
   *
   * - Réinitialise l'UI de sauvegarde (on repasse en état "idle")
   * - Incrémente une révision locale pour détecter d'éventuelles modifications survenues pendant un enregistrement
   *
   * @returns {void}
   * @example
   * // Après une saisie utilisateur
   * markDirty();
   */
  const markDirty = () => {
    setSaveStatus("idle");
    setSaveError(null);
    setSaveRevision((value) => value + 1);
  };

  /**
   * Persiste la configuration (gains + probabilité PERDU) dans Supabase.
   *
   * Déclenchée :
   * - manuellement via le bouton "ENREGISTRER"
   * - via "Réessayer" en cas d'erreur
   *
   * Gestion de concurrence :
   * - si une sauvegarde est déjà en cours, les nouveaux clics sont ignorés jusqu'à la fin de la requête.
   * - une réponse distante obsolète n'écrase jamais des modifications locales plus récentes encore en cours d'édition.
   *
   * @returns {Promise<void>} Résout une fois la sauvegarde terminée (succès ou erreur UI).
   * @throws {never} Les erreurs Supabase sont capturées et reflétées via `saveStatus="error"`.
   * @example
   * await runRemoteSave();
   */
  const runRemoteSave = async (): Promise<void> => {
    if (!isSupabaseConfigured || !supabase || typeof window === "undefined") return;
    const snapshot = remoteSnapshotRef.current;
    if (!snapshot) return;

    if (inFlightSaveRef.current) return;

    const revisionAtStart = saveRevisionRef.current;
    inFlightSaveRef.current = true;
    setSaveStatus("saving");
    setSaveError(null);

    try {
      const nextSnapshot = await savePrizesConfiguration(
        supabase,
        window.localStorage,
        snapshot,
        gainsRef.current,
        { lossProbabilityPct: lossProbabilityRef.current },
      );

      if (!nextSnapshot) {
        throw new Error("savePrizesConfiguration returned null");
      }

      const hasNewerLocalChanges = saveRevisionRef.current !== revisionAtStart;
      remoteSnapshotRef.current = nextSnapshot;
      setRemoteSnapshot(nextSnapshot);
      if (!hasNewerLocalChanges) {
        setGains(nextSnapshot.prizes);
        setLossProbabilityPct(nextSnapshot.wheel.lossProbabilityPct);
        setSaveStatus("idle");
        pushToast({ tone: "success", message: t('loyaltyGains.saved') });
      } else {
        setSaveStatus("idle");
      }
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "unknown error";
      setSaveStatus("error");
      setSaveError(message);
    } finally {
      inFlightSaveRef.current = false;
    }
  };

  /**
   * Met à jour le brouillon local des gains affichés sans persister immédiatement la configuration.
   *
   * @param next Nouvelle liste de gains à appliquer au jeu sélectionné.
   * @returns void
   * @throws {never} Ne lève pas d'erreur ; le brouillon reste purement local jusqu'au clic sur "ENREGISTRER".
   * @example
   * updateGains([{ id: "1", name: "Boisson", category: "Boisson", probability: 25, stockInitial: "-", stockUnlimited: true }]);
   */
  const updateGains = (next: GainRow[]) => {
    setGains(next);
    markDirty();
  };

  /**
   * Met à jour le brouillon local de la probabilité "PERDU" sans persister immédiatement la configuration.
   *
   * @param next Nouvelle probabilité brute saisie par l'utilisateur.
   * @returns void
   * @throws {never} Ne lève pas d'erreur ; la valeur est normalisée entre 0 et 100 puis conservée localement.
   * @example
   * updateLossProbability(40);
   */
  const updateLossProbability = (next: number) => {
    const normalized = Math.max(0, Math.min(100, Math.round(next)));
    setLossProbabilityPct(normalized);
    markDirty();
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
   * // Dans le composant : <Button onClick={handleSave}>Enregistrer</Button>
   */
  const handleSave = () => {
    writePrizesForSelectedGame(gains);
    writeWheelSettingsForSelectedGame(lossProbabilityPct);
    writeWheelPrizes(gains, lossProbabilityPct);
    setSaveError(null);
    if (!remoteSnapshot || !isSupabaseConfigured || !supabase || typeof window === "undefined") {
      setSaveStatus("idle");
      pushToast({ tone: "success", message: t('loyaltyGains.saved') });
      return;
    }
    void runRemoteSave();
  };

  /**
   * Construit le lien réel vers la route publique `/play` utilisée par la roue de production.
   *
   * Le lien inclut le `gameId` et les paramètres Supabase quand ils sont disponibles, afin que les
   * ouvertures depuis l'admin utilisent exactement le même parcours que les joueurs.
   *
   * @returns {string} URL absolue vers `/play` si possible, sinon fallback sur `resolvePlayLink()`.
   * @throws {never} Ne lève pas d'erreur ; retourne toujours un fallback exploitable.
   * @example
   * const playLink = getPlayLink();
   */
  const playLink = useMemo(() => {
    if (remoteSnapshot) return buildSnapshotPlayLink(remoteSnapshot);
    return resolvePlayLink();
  }, [remoteSnapshot]);

  return (
    <PremiumPage>
      <PremiumHero
        title={t('loyaltyGains.title')}
        description={t('loyaltyGains.description')}
      />

      <div className="rounded-[28px] bg-[#fdf1e5] p-4 sm:p-6">
      <div className="space-y-6">
        <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">{t('loyaltyGains.prizeChoice')}</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  {t('loyaltyGains.prizeDesc')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                {saveStatus === "saving" ? (
                  <div className="inline-flex items-center gap-2 text-[12px] text-[#6b7280]" aria-live="polite">
                    <Spinner size="sm" className="!w-3.5 !h-3.5 !border-2" />
                    {t('loyaltyGains.saving')}
                  </div>
                ) : null}
                {saveStatus === "error" ? (
                  <div
                    className="inline-flex items-center gap-2 text-[12px] text-red-600"
                    aria-live="polite"
                    title={saveError ?? undefined}
                  >
                    {t('loyaltyGains.savingError')}
                    <button type="button" className="underline" onClick={handleSave}>
                      {t('loyaltyGains.retry')}
                    </button>
                  </div>
                ) : null}
                <Button
                  variant="outline"
                  className="h-auto min-h-[42px] px-4 py-2 text-[12px]"
                  onClick={handleSave}
                  disabled={saveStatus === "saving"}
                >
                  {t('loyaltyGains.save')}
                </Button>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-full">

                <div className="mt-4 grid gap-3 grid-cols-1 md:grid-cols-[1fr_max-content]">
                  <div>
                    <div className="flex items-center gap-4">
                      <span className="text-[18px] font-semibold text-[#2d2d2d]">{t('loyaltyGains.winAll')}</span>
                      <div className="relative">
                        <GooeyFilter />
                        <LiquidToggle
                          checked={alwaysWin}
                          onCheckedChange={(checked) => {
                            setAlwaysWin(checked);
                            if (checked) {
                              updateLossProbability(0);
                            } else if (lossProbabilityPct === 0) {
                              updateLossProbability(DEFAULT_LOSS_PROBABILITY_PCT);
                            }
                          }}
                          variant="default"
                        />
                      </div>
                    </div>
                    <div className="text-[13px] leading-5 text-[#6b7280] mt-2">
                      {t('loyaltyGains.lossDesc')}
                    </div>
                  </div>
                </div>

                {!alwaysWin ? (
                  <div className="mt-4 grid gap-3 min-[460px]:grid-cols-[minmax(0,1fr)_112px] min-[460px]:items-center lg:flex lg:flex-wrap lg:items-center">
                    <div className="text-[12px] font-medium text-[#2d2d2d]">{t('loyaltyGains.lossProbability')}</div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={lossProbabilityPct}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        updateLossProbability(Number.isFinite(parsed) ? parsed : DEFAULT_LOSS_PROBABILITY_PCT);
                      }}
                      className="w-full rounded-[12px] border border-gray-200 bg-white px-3 py-2 text-[12px] text-[#2d2d2d]"
                      aria-label={t('loyaltyGains.lossProbability')}
                    />
                    <div className="text-[14px] leading-5 text-[#6b7280]">{t('loyaltyGains.lossProbDesc')}</div>
                  </div>
                ) : null}

                <div className="mt-5 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:flex lg:items-center lg:justify-end">
                  <Button asChild variant="outline" className="h-auto min-h-[42px] px-4 py-2 text-[12px]">
                    <a href={playLink} target="_blank" rel="noopener noreferrer">
                      {t('loyaltyGains.drawBtn')}
                    </a>
                  </Button>
                  <Button
                    onClick={() => {
                      const next: GainRow = {
                        id: `p-${Date.now()}`,
                        name: t('loyaltyGains.newGain'),
                        category: "Autre",
                        probability: 0,
                        stockInitial: "-",
                        stockUnlimited: true,
                      };
                      updateGains([...gains, next]);
                    }}
                    className="app-shell-button h-auto min-h-[42px] px-4 py-2 text-[12px]"
                  >
                    {t('loyaltyGains.addGainBtn')}
                  </Button>
                </div>

                <div className="mt-4 overflow-hidden rounded-[14px] border border-gray-200 bg-white">
                  <table className="w-full table-fixed text-left">
                    <thead className="bg-gray-50">
                      <tr className="text-[14px] text-[#6b7280]">
                        <th className="px-3 py-3 font-medium sm:px-4">{t('loyaltyGains.gainName')}</th>
                        <th className="w-[112px] px-3 py-3 font-medium sm:px-4">{t('loyaltyGains.probability')}</th>
                        <th className="w-[52px] px-3 py-3 text-right font-medium sm:px-4"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {gains.map((row) => (
                        <tr key={row.id} className="border-t border-gray-100 text-[12px]">
                          <td className="px-3 py-3 align-top sm:px-4">
                            <input
                              value={row.name}
                              onChange={(e) => {
                                const next = gains.map((g) => (g.id === row.id ? { ...g, name: e.target.value } : g));
                                updateGains(next);
                              }}
                              className="w-full rounded-[12px] border border-gray-200 bg-white px-3 py-2 text-[12px] text-[#2d2d2d]"
                            />
                          </td>
                          <td className="px-3 py-3 align-top sm:px-4">
                            <input
                              type="number"
                              value={row.probability}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                const prob = Number.isFinite(parsed) ? parsed : 0;
                                updateGains(gains.map((g) => (g.id === row.id ? { ...g, probability: prob } : g)));
                              }}
                              className="w-full rounded-[12px] border border-gray-200 bg-white px-3 py-2 text-[12px] text-[#2d2d2d]"
                            />
                          </td>
                          <td className="px-3 py-3 text-right align-top sm:px-4">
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
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </PremiumPage>
  );
};
