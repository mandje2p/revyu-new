import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { useToast } from "../components/Toast";
import { Button, Card, CardTitle, NinaPage, PageHeader, Tag, Toggle, ninaButtonClasses, ninaInputClasses } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { Spinner } from "../components/ui/spinner";
import { PlusIcon, Trash2Icon } from "lucide-react";
import {
  buildSnapshotPlayLink,
  loadSelectedGameSnapshot,
  savePrizesConfiguration,
  syncSnapshotToLocalStorage,
  type AdminGameSnapshot,
} from "../lib/adminGame";
import { resolvePlayLink } from "../lib/playLink";
import { isDbConfigured, db } from "../lib/dbClient";
import { GainDeliveryCard } from "../components/GainDeliveryCard";
import { balanceProbabilities, fillLastTo100 } from "../lib/probabilities";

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

/** Couleurs des gains dans la barre de répartition. */
const GAIN_COLORS = ["#7B1F1F", "#7a8a5e", "#C67139", "#D99A2B", "#5F1717", "#A8B58C", "#E3A77E", "#6B5F55"];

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
 * - la configuration distante la base MySQL quand elle est disponible
 *
 * Note UI : la suppression d'un gain se fait via un bouton icône (corbeille) sans libellé visible.
 * L'accessibilité est assurée via `aria-label="Supprimer"` sur le bouton.
 *
 * @returns {JSX.Element} L'interface d'édition des gains.
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @example
 * <Route path="/loyalty/gains" element={<LoyaltyGains />} />
 */
/**
 * Répartit 100 % à parts égales entre les gains (au centième), le reste d'arrondi allant aux premiers gains :
 * 3 gains → 33,34 / 33,33 / 33,33 ; 4 gains → 25 / 25 / 25 / 25. Le total fait toujours exactement 100 %.
 */
export const splitEvenly = (rows: GainRow[]): GainRow[] => {
  if (rows.length === 0) return rows;
  const base = Math.floor(10000 / rows.length);
  const remainder = 10000 - base * rows.length;
  return rows.map((row, index) => ({ ...row, probability: (base + (index < remainder ? 1 : 0)) / 100 }));
};

/** Les probabilités actuelles correspondent-elles déjà à une répartition égale ? */
const isEvenSplit = (rows: GainRow[]): boolean =>
  rows.length > 0 && splitEvenly(rows).every((row, index) => Math.abs(row.probability - rows[index].probability) < 0.011);

export const LoyaltyGains = (): JSX.Element => {
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
  const { pushToast } = useToast();
  const [lossProbabilityPct, setLossProbabilityPct] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_LOSS_PROBABILITY_PCT;
    return readLossProbabilityPctForSelectedGame();
  });
  const [alwaysWin, setAlwaysWin] = useState(() => lossProbabilityPct === 0);
  /** Saisie brute du champ « Perdu » : vider le champ ne doit pas basculer le jeu en 100 % gagnant. */
  const [lossInput, setLossInput] = useState(() => String(lossProbabilityPct));
  /** Probabilité « Perdu » lue depuis le stockage ou le serveur : l'interrupteur « 100 % gagnant » suit la valeur reçue. */
  const loadLossProbability = (value: number) => {
    setLossProbabilityPct(value);
    setLossInput(String(value));
    setAlwaysWin(value === 0);
  };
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
          { id: "1", name: "Boisson", category: "Boisson", probability: 40, stockInitial: "-", stockUnlimited: true },
          { id: "2", name: "Dessert", category: "Nourriture", probability: 30, stockInitial: "-", stockUnlimited: true },
          { id: "3", name: "-10%", category: "Codes promo", probability: 30, stockInitial: "-", stockUnlimited: true },
        ];
  });
  // Répartition automatique : activée d'office si les % sont déjà répartis à parts égales.
  const [autoSplit, setAutoSplit] = useState(() => isEvenSplit(gains));
  /** Gains chargés depuis le stockage ou le serveur : l'interrupteur suit la répartition reçue. */
  const loadGains = (next: GainRow[]) => {
    setGains(next);
    setAutoSplit(isEvenSplit(next));
  };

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
  }, [lossProbabilityPct]);

  useEffect(() => {
    saveRevisionRef.current = saveRevision;
  }, [saveRevision]);

  useEffect(() => {
    const next = readPrizesForSelectedGame();
    if (next.length > 0) loadGains(next);
    else {
      const wheelStored = readWheelPrizesFromStorage();
      if (wheelStored.length > 0) loadGains(wheelStored);
    }
    loadLossProbability(readLossProbabilityPctForSelectedGame());

    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key !== GAMES_STORAGE_KEY && event.key !== SELECTED_GAME_ID_KEY) return;
      const updated = readPrizesForSelectedGame();
      if (updated.length > 0) loadGains(updated);
      else loadGains(readWheelPrizesFromStorage());
      loadLossProbability(readLossProbabilityPctForSelectedGame());
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!isDbConfigured || !db || typeof window === "undefined") return;

    let isMounted = true;
    loadSelectedGameSnapshot(db, window.localStorage)
      .then((snapshot) => {
        if (!isMounted || !snapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, snapshot);
        setRemoteSnapshot(snapshot);
        if (snapshot.prizes.length > 0) {
          loadGains(snapshot.prizes);
        }
        loadLossProbability(snapshot.wheel.lossProbabilityPct);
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
   * Persiste la configuration (gains + probabilité PERDU) dans la base MySQL.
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
   * @throws {never} Les erreurs la base MySQL sont capturées et reflétées via `saveStatus="error"`.
   * @example
   * await runRemoteSave();
   */
  const runRemoteSave = async (): Promise<void> => {
    if (!isDbConfigured || !db || typeof window === "undefined") return;
    const snapshot = remoteSnapshotRef.current;
    if (!snapshot) return;

    if (inFlightSaveRef.current) return;

    const revisionAtStart = saveRevisionRef.current;
    inFlightSaveRef.current = true;
    setSaveStatus("saving");
    setSaveError(null);

    try {
      const nextSnapshot = await savePrizesConfiguration(
        db,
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
        loadGains(nextSnapshot.prizes);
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
    if (!remoteSnapshot || !isDbConfigured || !db || typeof window === "undefined") {
      setSaveStatus("idle");
      pushToast({ tone: "success", message: t('loyaltyGains.saved') });
      return;
    }
    void runRemoteSave();
  };

  /**
   * Construit le lien réel vers la route publique `/play` utilisée par la roue de production.
   *
   * Le lien inclut le `gameId` et les paramètres la base MySQL quand ils sont disponibles, afin que les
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

  const applyGains = (next: GainRow[]) => updateGains(autoSplit ? splitEvenly(next) : fillLastTo100(next));

  const totalProbability = gains.reduce((sum, row) => sum + (Number.isFinite(row.probability) ? row.probability : 0), 0);
  const totalIsValid = Math.round(totalProbability * 100) / 100 === 100;

  const addGain = () => {
    const next: GainRow = {
      id: `p-${Date.now()}`,
      name: t('loyaltyGains.newGain'),
      category: "Autre",
      probability: 0,
      stockInitial: "-",
      stockUnlimited: true,
    };
    applyGains([...gains, next]);
  };

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Performance"
        title={t('loyaltyGains.title')}
        description={t('loyaltyGains.description')}
        actions={
          <>
            {saveStatus === "saving" ? (
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-nina-muted" aria-live="polite">
                <Spinner size="sm" className="!h-3.5 !w-3.5 !border-2" />
                {t('loyaltyGains.saving')}
              </span>
            ) : null}
            {saveStatus === "error" ? (
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-nina-bordeaux" aria-live="polite" title={saveError ?? undefined}>
                {t('loyaltyGains.savingError')}
                <button type="button" className="underline underline-offset-4" onClick={handleSave}>
                  {t('loyaltyGains.retry')}
                </button>
              </span>
            ) : null}
            <a href={playLink} target="_blank" rel="noopener noreferrer" className={ninaButtonClasses("secondary")}>
              {t('loyaltyGains.drawBtn')}
            </a>
            <Button onClick={handleSave} disabled={saveStatus === "saving"}>
              {t('loyaltyGains.save')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-7")}>
          <CardTitle
            aside={
              <Tag tone={totalIsValid ? "sage" : "tint"} className="px-3 py-1.5 text-[13px]">
                Total {Math.round(totalProbability * 100) / 100} %
              </Tag>
            }
          >
            {t('loyaltyGains.prizeChoice')}
          </CardTitle>

          <div className="mb-4 flex items-center justify-between gap-3 rounded-[20px] bg-nina-field px-4 py-3">
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-nina-ink">Répartition automatique</div>
              <div className="text-[13px] text-nina-muted">
                {autoSplit ? "Les % sont partagés à parts égales et recalculés à chaque ajout ou suppression." : "Activez pour partager 100 % à parts égales entre vos gains."}
              </div>
            </div>
            <Toggle
              label="Répartition automatique"
              checked={autoSplit}
              onChange={(checked) => {
                setAutoSplit(checked);
                if (checked) updateGains(splitEvenly(gains));
              }}
            />
          </div>

          <div className="mb-5 flex h-3.5 w-full gap-1 overflow-hidden rounded-full bg-nina-track" aria-hidden="true">
            {gains
              .filter((row) => row.probability > 0)
              .map((row) => {
                const index = gains.findIndex((g) => g.id === row.id);
                return (
                  <span
                    key={row.id}
                    className="nina-fill h-full rounded-full"
                    style={{ flexGrow: row.probability, flexBasis: 0, backgroundColor: GAIN_COLORS[index % GAIN_COLORS.length] }}
                  />
                );
              })}
          </div>

          <div className="mb-2 grid grid-cols-[1fr_112px_38px] gap-2 px-5 text-[13px] font-bold text-nina-muted">
            <span>{t('loyaltyGains.gainName')}</span>
            <span className="text-right">{t('loyaltyGains.probability')}</span>
            <span />
          </div>
          <div className="flex flex-col gap-2">
            {gains.map((row, index) => (
              <div key={row.id} className="grid grid-cols-[1fr_112px_38px] items-center gap-2 rounded-[20px] bg-nina-field py-2 pl-4 pr-2">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: GAIN_COLORS[index % GAIN_COLORS.length] }} />
                  <input
                    value={row.name}
                    aria-label={t('loyaltyGains.gainName')}
                    onChange={(e) => {
                      const next = gains.map((g) => (g.id === row.id ? { ...g, name: e.target.value } : g));
                      updateGains(next);
                    }}
                    className="h-10 w-full min-w-0 rounded-full bg-transparent px-2 text-[15px] font-bold text-nina-ink outline-none hover:bg-nina-card focus:bg-nina-card focus:ring-2 focus:ring-nina-bordeaux"
                  />
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={row.probability}
                    aria-label={t('loyaltyGains.probability')}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      const prob = Number.isFinite(parsed) ? parsed : 0;
                      // Saisie manuelle : on repasse en répartition libre.
                      setAutoSplit(false);
                      updateGains(balanceProbabilities(gains, gains.findIndex((g) => g.id === row.id), prob));
                    }}
                    className="h-10 w-full rounded-full bg-nina-card pl-3 pr-8 text-right text-[14px] font-bold text-nina-ink outline-none focus:ring-2 focus:ring-nina-bordeaux"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] font-bold text-nina-muted">%</span>
                </div>
                <Button variant="icon" onClick={() => applyGains(gains.filter((g) => g.id !== row.id))} aria-label="Supprimer">
                  <Trash2Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" focusable="false" />
                </Button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addGain}
            className="mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-nina-dash text-[14px] font-bold text-nina-bordeaux transition-colors hover:bg-nina-field"
          >
            <PlusIcon className="h-4 w-4" strokeWidth={2.75} />
            {t('loyaltyGains.addGainBtn')}
          </button>
        </Card>

        <div className="flex flex-col gap-4 self-start lg:col-span-5">
        <Card {...reveal()}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-[22px] font-normal leading-tight">{t('loyaltyGains.winAll')}</h2>
            <Toggle
              label={t('loyaltyGains.winAll')}
              checked={alwaysWin}
              onChange={(checked) => {
                setAlwaysWin(checked);
                if (checked) {
                  updateLossProbability(0);
                } else if (lossProbabilityPct === 0) {
                  updateLossProbability(DEFAULT_LOSS_PROBABILITY_PCT);
                  setLossInput(String(DEFAULT_LOSS_PROBABILITY_PCT));
                }
              }}
            />
          </div>
          <p className="text-[14px] leading-relaxed text-nina-muted">{t('loyaltyGains.lossDesc')}</p>

          {!alwaysWin ? (
            <div className="mt-5 rounded-[22px] bg-nina-field p-4">
              <label htmlFor="loss-probability" className="mb-2 block text-[13px] font-bold">
                {t('loyaltyGains.lossProbability')}
              </label>
              <div className="relative">
                <input
                  id="loss-probability"
                  type="number"
                  min={0}
                  max={100}
                  value={lossInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setLossInput(raw);
                    // Champ vidé pendant la saisie : on attend la nouvelle valeur, sans passer en 100 % gagnant.
                    if (raw.trim() === "") return;
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed)) updateLossProbability(parsed);
                  }}
                  onBlur={() => setLossInput(String(lossProbabilityPct))}
                  className={`${ninaInputClasses("card")} pr-10`}
                  aria-label={t('loyaltyGains.lossProbability')}
                />
                <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[14px] font-bold text-nina-muted">%</span>
              </div>
              <p className="mt-2 text-[13px] text-nina-muted">{t('loyaltyGains.lossProbDesc')}</p>
            </div>
          ) : null}
        </Card>
        <GainDeliveryCard {...reveal()} />
        </div>
      </div>
    </NinaPage>
  );
};
