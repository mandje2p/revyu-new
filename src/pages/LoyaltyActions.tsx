import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { BrandLogo } from "../components/BrandLogo";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { PencilIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { getEnabledActions, setEnabledActions as persistEnabledActions, type LoyaltyActionSource } from "../lib/actionsEnabled";
import { loadSelectedGameSnapshot, saveActionsConfiguration, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { getDefaultActionTarget, loadOrgBusinessConfigsForOrg, type OrgBusinessConfigs } from "../lib/orgConfigs";
import { isDbConfigured, db } from "../lib/dbClient";

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";
const WHEEL_ACTIONS_STORAGE_KEY = "revyu.wheelActions.v1";
const MAX_ACTIONS = 2;

type StoredAction = {
  id: string;
  source: LoyaltyActionSource;
  target: string;
};

type ActionDefinition = {
  id: LoyaltyActionSource;
  title: string;
  domain?: string;
};

type StoredGame = {
  id: string;
  config?: {
    actions?: StoredAction[];
  };
};

type PendingActionSync = {
  rows: StoredAction[];
  enabledActions: LoyaltyActionSource[];
};

const GENERIC_DEFAULT_TARGETS: Record<LoyaltyActionSource, string> = {
  google: getDefaultActionTarget("google", null),
  instagram: getDefaultActionTarget("instagram", null),
  tiktok: getDefaultActionTarget("tiktok", null),
  facebook: getDefaultActionTarget("facebook", null),
  tripadvisor: getDefaultActionTarget("tripadvisor", null),
};

const LEGACY_GENERIC_DEFAULT_TARGETS: Partial<Record<LoyaltyActionSource, string>> = {
  google: "https://search.google.com/local/writereview?placeid=...",
};

/**
 * Compare deux listes d'actions en tenant compte de l'ordre, de la source et de la cible.
 *
 * @param {StoredAction[]} left Première liste à comparer.
 * @param {StoredAction[]} right Seconde liste à comparer.
 * @returns {boolean} `true` si les deux listes sont strictement équivalentes.
 * @example
 * areActionsEqual([{ id: "1", source: "google", target: "https://..." }], [{ id: "1", source: "google", target: "https://..." }]);
 */
function areActionsEqual(left: StoredAction[], right: StoredAction[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((action, index) => {
    const compared = right[index];
    return compared && action.id === compared.id && action.source === compared.source && action.target === compared.target;
  });
}

/** Lien officiel « laisser un avis » Google pour une fiche (équivalent du lien g.page de « Demander des avis »). */
function buildGoogleWriteReviewUrl(placeId: string | null | undefined): string | null {
  const id = placeId?.trim();
  return id ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(id)}` : null;
}

/**
 * Aide à renseigner le lien d'avis Google de l'établissement du compte connecté :
 * remplissage direct depuis le Place ID enregistré, ou ouverture de la fiche Google
 * (où le propriétaire clique sur « Demander des avis » pour copier son lien g.page).
 */
function GoogleReviewLinkHelper({
  businessConfigs,
  onUseLink,
}: {
  businessConfigs: OrgBusinessConfigs | null;
  onUseLink: (url: string) => void;
}): JSX.Element {
  const reviewUrl = buildGoogleWriteReviewUrl(businessConfigs?.placeId);
  const searchQuery = [businessConfigs?.name, businessConfigs?.address].filter(Boolean).join(" ").trim();
  const searchUrl = searchQuery ? `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}` : null;

  return (
    <div className="space-y-2 rounded-[12px] border border-[#e5e7eb] bg-[#f9fafb] p-3" data-testid="google-review-link-helper">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-auto px-3 py-2 text-[12px]"
          disabled={!reviewUrl}
          onClick={() => reviewUrl && onUseLink(reviewUrl)}
        >
          Utiliser mon lien d'avis Google
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-auto px-3 py-2 text-[12px]"
          disabled={!searchUrl}
          onClick={() => searchUrl && window.open(searchUrl, "_blank", "noopener,noreferrer")}
        >
          Ouvrir ma fiche Google ↗
        </Button>
      </div>
      <p className="text-[11px] leading-4 text-[#6b7280]">
        {reviewUrl
          ? "« Utiliser mon lien d'avis Google » remplit le lien d'avis de votre établissement. "
          : "Sélectionnez votre établissement Google dans la page Entreprise pour remplir le lien automatiquement. "}
        Vous pouvez aussi ouvrir votre fiche Google (connecté au compte Google propriétaire), cliquer sur
        « Demander des avis », copier le lien puis le coller ci-dessus.
      </p>
    </div>
  );
}

/**
 * Remplace uniquement les cibles vides/génériques par les URLs configurées dans Business.
 *
 * @param {StoredAction[]} rows Actions actuellement affichées.
 * @param {OrgBusinessConfigs | null} businessConfigs Configuration Business de l'organisation.
 * @returns {StoredAction[]} Actions enrichies sans écraser les URLs personnalisées déjà saisies.
 * @example
 * hydrateActionTargetsWithBusinessDefaults(rows, businessConfigs);
 */
function hydrateActionTargetsWithBusinessDefaults(
  rows: StoredAction[],
  businessConfigs: OrgBusinessConfigs | null,
): StoredAction[] {
  return rows.map((row) => {
    const recommendedTarget = getDefaultActionTarget(row.source, businessConfigs);
    const currentTarget = row.target.trim();
    const genericTarget = GENERIC_DEFAULT_TARGETS[row.source];
    const legacyGenericTarget = LEGACY_GENERIC_DEFAULT_TARGETS[row.source] ?? null;
    // Un lien d'avis choisi par l'utilisateur (g.page, writereview…) n'est jamais écrasé.
    if (!currentTarget || currentTarget === genericTarget || currentTarget === legacyGenericTarget) {
      return { ...row, target: recommendedTarget };
    }
    return row;
  });
}

/**
 * Parse une valeur JSON attendue sous forme de tableau.
 *
 * @param raw Chaîne JSON (souvent issue de `localStorage.getItem`) ou `null`.
 * @returns Le tableau parsé si le JSON est valide et que la valeur est un tableau, sinon `null`.
 * @throws {never} Les erreurs de parsing JSON sont interceptées et converties en `null`.
 * @example
 * const rows = parseJsonArray('[{"id":"a","source":"google","target":"..."}]');
 * // => [{ id: "a", source: "google", target: "..." }]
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
 * // => [{ id: "game-1", config: { actions: [...] } }, ...]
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
 * Récupère les actions configurées pour le jeu actuellement sélectionné.
 *
 * La sélection est basée sur `revyu.games.selectedId` et les données sont lues depuis `revyu.games.v1`.
 *
 * @returns La liste des actions du jeu sélectionné (tableau vide si aucun jeu n'est sélectionné).
 * @example
 * const actions = readActionsForSelectedGame();
 * // => [{ id: "action-1", source: "google", target: "https://..." }]
 */
const readActionsForSelectedGame = (): StoredAction[] => {
  const selectedId = readSelectedGameId();
  if (!selectedId) return [];
  const games = readGames();
  const selected = games.find((g) => String(g.id) === selectedId);
  const actions = (selected?.config?.actions ?? []) as StoredAction[];
  return Array.isArray(actions) ? actions : [];
};

/**
 * Persiste les actions configurées dans la config du jeu sélectionné.
 *
 * La persistance se fait dans `localStorage` (`revyu.games.v1`). Si aucun jeu n'est sélectionné
 * (`revyu.games.selectedId` absent), la fonction ne fait rien.
 *
 * @param actions Liste des actions à enregistrer pour le jeu sélectionné.
 * @returns void
 * @throws {never} Les erreurs `localStorage` (quota, accès interdit, JSON invalide) sont ignorées.
 * @example
 * writeActionsForSelectedGame([{ id: "a1", source: "google", target: "https://..." }]);
 */
const writeActionsForSelectedGame = (actions: StoredAction[]) => {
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
        actions,
      },
    };

    const nextGames = [...games];
    nextGames[idx] = nextGame;
    window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(nextGames));
  } catch {
    return;
  }
};

/**
 * Lit la liste d'actions stockée dans la clé globale `revyu.wheelActions.v1`.
 *
 * Cette clé sert de fallback lorsque l'admin n'a pas encore de jeu sélectionné (ou si `revyu.games.v1` est incomplet),
 * afin de garantir la persistance de la configuration entre refresh et d'alimenter `fortune-wheel.html` (mode preview).
 *
 * @returns Tableau d'actions ou `[]` si absent/invalide.
 */
const readWheelActionsFromStorage = (): StoredAction[] => {
  try {
    const raw = window.localStorage.getItem(WHEEL_ACTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredAction[]) : [];
  } catch {
    return [];
  }
};

/**
 * Persiste la configuration d'actions dans `revyu.wheelActions.v1`.
 *
 * @param actions Liste d'actions à persister.
 */
const writeWheelActions = (actions: StoredAction[]) => {
  try {
    window.localStorage.setItem(WHEEL_ACTIONS_STORAGE_KEY, JSON.stringify(actions));
  } catch {
    // ignore
  }
};

/**
 * Page "Actions à réaliser" du module fidélité : gestion de l'ordre des actions (plateforme + cible) par jeu.
 *
 * Lit/écrit la configuration dans `localStorage` via les helpers du fichier afin de rester synchronisé avec
 * le jeu sélectionné (clé `revyu.games.selectedId`).
 *
 * Note UI : la suppression d'une action se fait via un bouton icône (corbeille) sans libellé visible.
 * L'accessibilité est assurée via `aria-label="Supprimer"` et un tooltip natif via `title="Supprimer"`.
 *
 * @returns {JSX.Element} L'interface de configuration des actions.
 * @throws {Error} Si le composant est rendu en dehors d'un `Router` (hook `useSearchParams`).
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @example
 * <Route path="/loyalty/actions" element={<LoyaltyActions />} />
 */
export const LoyaltyActions = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editingTarget, setEditingTarget] = useState("");
  const [enabledActions, setEnabledActions] = useState<LoyaltyActionSource[]>(() => getEnabledActions());
  const [remoteSnapshot, setRemoteSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [businessConfigs, setBusinessConfigs] = useState<OrgBusinessConfigs | null>(null);
  const source = (searchParams.get("source") || "").trim() as LoyaltyActionSource;
  const pendingRemoteSyncRef = useRef<PendingActionSync | null>(null);

  const actionDefinitions = useMemo<ActionDefinition[]>(
    () => [
      { id: "google", title: "Avis Google", domain: "google.com" },
      { id: "instagram", title: "Instagram", domain: "instagram.com" },
      { id: "tiktok", title: "TikTok", domain: "tiktok.com" },
      { id: "facebook", title: "Facebook", domain: "facebook.com" },
      { id: "tripadvisor", title: "Tripadvisor", domain: "tripadvisor.com" },
    ],
    [],
  );

  const [rows, setRows] = useState<StoredAction[]>(() => {
    if (typeof window === "undefined") return [];
    const stored = readActionsForSelectedGame();
    if (stored.length > 0) return stored;
    const wheelStored = readWheelActionsFromStorage();
    if (wheelStored.length > 0) return wheelStored;
    const googleDef = actionDefinitions.find((def) => def.id === "google");
    if (!googleDef) return [];
    return [{ id: "action-1", source: "google", target: getDefaultActionTarget(googleDef.id, null) }];
  });

  const [newActionSource, setNewActionSource] = useState<LoyaltyActionSource | "">("");
  const [newActionTarget, setNewActionTarget] = useState("");

  /**
   * Met à jour l'état des actions affichées et persiste immédiatement la configuration.
   *
   * @param next Nouvelle liste d'actions (ordre inclus) à appliquer au jeu sélectionné.
   * @param nextEnabledActions Liste des plateformes activées à persister/synchroniser (ex: quand on ajoute une action sur une plateforme jusque-là inactive).
   * @returns void
   * @throws {never} Les erreurs de persistance sont gérées par `writeActionsForSelectedGame`.
   * @example
   * updateRows([{ id: "a1", source: "google", target: "https://..." }]);
   */
  const updateRows = (next: StoredAction[], nextEnabledActions: LoyaltyActionSource[] = enabledActions) => {
    setRows(next);
    writeActionsForSelectedGame(next);
    writeWheelActions(next);
    if (!remoteSnapshot || !isDbConfigured || !db || typeof window === "undefined") {
      pendingRemoteSyncRef.current = {
        rows: next,
        enabledActions: nextEnabledActions,
      };
      return;
    }
    saveActionsConfiguration(db, window.localStorage, remoteSnapshot, next, nextEnabledActions)
      .then((snapshot) => {
        if (!snapshot) return;
        setRemoteSnapshot(snapshot);
        setEnabledActions(snapshot.enabledActions);
        pendingRemoteSyncRef.current = null;
      })
      .catch(() => null);
  };

  useEffect(() => {
    const next = readActionsForSelectedGame();
    if (next.length > 0) setRows(next);
    else {
      const wheelStored = readWheelActionsFromStorage();
      if (wheelStored.length > 0) setRows(wheelStored);
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key !== GAMES_STORAGE_KEY && event.key !== SELECTED_GAME_ID_KEY) return;
      const updated = readActionsForSelectedGame();
      if (updated.length > 0) setRows(updated);
      else setRows(readWheelActionsFromStorage());
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    const dataClient = db;
    if (!isDbConfigured || !dataClient || typeof window === "undefined") return;

    let isMounted = true;
    loadSelectedGameSnapshot(dataClient, window.localStorage)
      .then(async (snapshot) => {
        if (!isMounted || !snapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, snapshot);
        setRemoteSnapshot(snapshot);
        const storedRows = readActionsForSelectedGame();
        const wheelStored = readWheelActionsFromStorage();
        const localRows = storedRows.length > 0 ? storedRows : wheelStored;
        const nextEnabledActions =
          localRows.length > 0
            ? [...new Set([...snapshot.enabledActions, ...localRows.map((action) => action.source)])]
            : snapshot.enabledActions;

        setEnabledActions(nextEnabledActions);
        persistEnabledActions(nextEnabledActions);

        if (localRows.length > 0 && !areActionsEqual(localRows, snapshot.actions)) {
          setRows(localRows);
          persistEnabledActions(nextEnabledActions);
          pendingRemoteSyncRef.current = {
            rows: localRows,
            enabledActions: nextEnabledActions,
          };
        } else if (snapshot.actions.length > 0) {
          setRows(snapshot.actions);
        }

        const nextBusinessConfigs = await loadOrgBusinessConfigsForOrg(dataClient, snapshot.orgId);
        if (!isMounted) return;
        setBusinessConfigs(nextBusinessConfigs);
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!remoteSnapshot || !pendingRemoteSyncRef.current || !isDbConfigured || !db || typeof window === "undefined") return;

    const pendingSync = pendingRemoteSyncRef.current;
    saveActionsConfiguration(db, window.localStorage, remoteSnapshot, pendingSync.rows, pendingSync.enabledActions)
      .then((snapshot) => {
        if (!snapshot) return;
        setRemoteSnapshot(snapshot);
        setEnabledActions(snapshot.enabledActions);
        pendingRemoteSyncRef.current = null;
      })
      .catch(() => null);
  }, [remoteSnapshot]);

  useEffect(() => {
    if (!businessConfigs) return;
    setRows((prev) => {
      const next = hydrateActionTargetsWithBusinessDefaults(prev, businessConfigs);
      if (areActionsEqual(prev, next)) return prev;
      writeActionsForSelectedGame(next);
      writeWheelActions(next);
      return next;
    });
  }, [businessConfigs]);

  /**
   * Ouvre la modale d'ajout d'action en synchronisant les plateformes activées et la sélection initiale.
   *
   * La liste affichée dans la modale contient toutes les plateformes encore disponibles sur des lignes
   * pleine largeur (sans option grisée). Si l'utilisateur ajoute une action sur une plateforme encore inactive, elle sera
   * automatiquement activée (et reflétée dans “Accueil & performance” via `revyu.actions.enabled.v1`).
   *
   * @returns void
   * @throws {never} Toute erreur potentielle (lecture de l'URL ou du `localStorage`) est gérée en amont par les helpers utilisés.
   * @example
   * // Ouvre la modale et pré-sélectionne la première plateforme disponible.
   * openModal();
   */
  const openModal = () => {
    if (rows.length >= MAX_ACTIONS) return;
    const enabled = getEnabledActions();
    setEnabledActions(enabled);

    const alreadySelected = new Set(rows.map((row) => row.source));
    const selectable = actionDefinitions
      .filter((def) => !alreadySelected.has(def.id))
      .sort((a, b) => a.title.localeCompare(b.title));

    const isKnownSource = actionDefinitions.some((def) => def.id === source);
    const initialSource =
      source && isKnownSource && !alreadySelected.has(source) ? source : selectable[0]?.id ?? "";

    if (initialSource) {
      setNewActionSource(initialSource);
      setNewActionTarget(getDefaultActionTarget(initialSource, businessConfigs));
    } else {
      setNewActionSource("");
      setNewActionTarget("");
    }

    setIsModalOpen(true);
  };

  useEffect(() => {
    const shouldOpen = searchParams.get("addAction") === "1";
    if (!shouldOpen) return;
    openModal();
  }, [searchParams]);

  /**
   * Ferme la modale d'ajout d'action et nettoie les paramètres d'URL associés.
   *
   * @returns void
   * @throws {never} Les erreurs liées à la mise à jour des `searchParams` sont gérées par React Router.
   * @example
   * // Ferme la modale et supprime ?addAction=1&source=...
   * closeModal();
   */
  const closeModal = () => {
    setIsModalOpen(false);
    const next = new URLSearchParams(searchParams);
    next.delete("addAction");
    next.delete("source");
    setSearchParams(next, { replace: true });
  };

  /**
   * Sélectionne une plateforme à ajouter et préremplit sa cible recommandée.
   *
   * @param {LoyaltyActionSource} nextSource Plateforme choisie par l'utilisateur dans la liste.
   * @returns {void}
   * @throws {never} Utilise toujours une URL par défaut sûre, même sans config Business.
   * @example
   * selectNewActionSource("instagram");
   */
  const selectNewActionSource = (nextSource: LoyaltyActionSource) => {
    setNewActionSource(nextSource);
    setNewActionTarget(getDefaultActionTarget(nextSource, businessConfigs));
  };

  const sortedActionDefinitions = useMemo(() => {
    return [...actionDefinitions].sort((a, b) => a.title.localeCompare(b.title));
  }, [actionDefinitions]);

  const selectableActionDefinitions = useMemo(() => {
    const alreadySelected = new Set(rows.map((row) => row.source));
    return sortedActionDefinitions.filter((def) => !alreadySelected.has(def.id));
  }, [rows, sortedActionDefinitions]);

  /**
   * Ajoute une action (plateforme + cible) au jeu sélectionné, puis persiste la configuration.
   *
   * Les soumissions invalides sont ignorées (plateforme absente ou déjà sélectionnée).
   * Si la plateforme n'est pas encore active dans “Performance”, elle est automatiquement activée.
   *
   * @param event Événement de soumission du formulaire de la modale.
   * @returns void
   * @throws {never} Les erreurs de persistance sont gérées par `writeActionsForSelectedGame`.
   * @example
   * <form onSubmit={handleSubmitNewAction}>
   *   ...
   * </form>
   */
  const handleSubmitNewAction = (event: FormEvent) => {
    event.preventDefault();
    if (!newActionSource) return;
    if (rows.length >= MAX_ACTIONS) return;

    if (!actionDefinitions.some((def) => def.id === newActionSource)) return;

    const alreadySelected = rows.some((row) => row.source === newActionSource);
    if (alreadySelected) return;

    const nextEnabledActions = enabledActions.includes(newActionSource)
      ? enabledActions
      : [...new Set([...enabledActions, newActionSource])];
    if (nextEnabledActions !== enabledActions) {
      persistEnabledActions(nextEnabledActions);
      setEnabledActions(nextEnabledActions);
    }

    const next: StoredAction[] = [
      ...rows,
      {
        id: `${Date.now()}-${newActionSource}`,
        source: newActionSource,
        target: newActionTarget.trim(),
      },
    ];

    updateRows(next, nextEnabledActions);
    closeModal();
  };

  const openEditModal = (row: StoredAction) => {
    setEditingRowId(row.id);
    setEditingTarget(row.target);
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingRowId(null);
    setEditingTarget("");
  };

  return (
    <PremiumPage>
      <PremiumHero
        title={t('loyaltyActions.title')}
        description={t('loyaltyActions.description')}
      />

      <div className="rounded-[28px] bg-[#fdf1e5] p-4 sm:p-6">
      <div className="space-y-6">
        <div className="rounded-[20px] bg-[#fef3f0] border border-[#f5d5cc] p-4">
          <p className="text-[12px] leading-5 text-[#8B1A2A] font-medium">
            ℹ️ {t('loyaltyActions.maxActionsWarning', { max: MAX_ACTIONS })}
          </p>
        </div>

        <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-4 sm:p-6">
            <div className="grid gap-4 min-[460px]:grid-cols-[minmax(0,1fr)_max-content] min-[460px]:items-start lg:flex lg:items-start lg:justify-between">
              <div className="flex items-start gap-3">
                <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">{t('loyaltyActions.choiceTitle')}</div>
                  <div className="mt-1 text-[12px] leading-5 text-[#6b7280]">
                    {t('loyaltyActions.choiceDesc')}
                  </div>
                </div>
              </div>
              <Button
                onClick={() => {
                  openModal();
                }}
                className="h-auto px-4 py-2 text-[12px]"
                disabled={rows.length >= MAX_ACTIONS}
                title={rows.length >= MAX_ACTIONS ? t('loyaltyActions.limitReached', { max: MAX_ACTIONS }) : ""}
              >
                {t('loyaltyActions.addActionBtn')}
              </Button>
            </div>

            <div className="mt-5 overflow-hidden rounded-[14px] border border-gray-200 bg-white lg:hidden">
              <table className="w-full table-fixed text-left">
                <thead className="bg-gray-50">
                  <tr className="text-[14px] text-[#6b7280]">
                    <th className="w-[92px] px-3 py-3 font-medium sm:px-4">{t('loyaltyActions.orderHeader')}</th>
                    <th className="w-[116px] px-3 py-3 font-medium sm:px-4">{t('loyaltyActions.actionHeader')}</th>
                    <th className="px-3 py-3 font-medium sm:px-4">{t('loyaltyActions.targetHeader')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const def = actionDefinitions.find((item) => item.id === row.source);
                    return (
                      <tr key={row.id} className="border-t border-gray-100 text-[12px]">
                        <td className="px-3 py-3 align-top text-[#2d2d2d] sm:px-4">{`Action ${index + 1}`}</td>
                        <td className="px-3 py-3 align-top text-[#2d2d2d] sm:px-4">
                          <div className="flex items-center gap-2">
                            {def?.domain ? (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-gray-100 bg-white">
                                <BrandLogo domain={def.domain} alt={def.title} className="w-4 h-4" />
                              </span>
                            ) : null}
                            <span>{def?.title ?? row.source}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top sm:px-4">
                          <div className="space-y-2">
                            <div className="break-all text-black underline">{row.target}</div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                className="inline-flex shrink-0 items-center gap-1 text-[14px] text-[#6b7280] hover:text-[#2d2d2d]"
                                onClick={() => openEditModal(row)}
                                aria-label="Modifier le lien"
                                title="Modifier le lien"
                              >
                                <PencilIcon className="w-3.5 h-3.5" />
                                {t('loyaltyActions.editBtn')}
                              </button>
                              <button
                                type="button"
                                aria-label="Supprimer"
                                title="Supprimer"
                                className="inline-flex items-center justify-center text-[#6b7280] hover:text-[#2d2d2d]"
                                onClick={() => updateRows(rows.filter((item) => item.id !== row.id))}
                              >
                                <Trash2Icon className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {rows.length < MAX_ACTIONS ? (
                    <tr className="border-t border-gray-100">
                      <td colSpan={3} className="px-3 py-3 sm:px-4">
                        <button
                          type="button"
                          onClick={() => {
                            openModal();
                          }}
                          className="text-[12px] text-black underline inline-flex items-center gap-2"
                        >
                          <PlusIcon className="w-4 h-4" />
                          {t('loyaltyActions.addActionBtn')}
                        </button>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="mt-5 hidden overflow-x-auto lg:block">
              <table className="w-full text-left border border-gray-200 rounded-[14px] overflow-hidden bg-white">
                <thead className="bg-gray-50">
                  <tr className="text-[14px] text-[#6b7280]">
                    <th className="px-4 py-3 font-medium">{t('loyaltyActions.orderHeader')}</th>
                    <th className="px-4 py-3 font-medium">{t('loyaltyActions.actionHeader')}</th>
                    <th className="px-4 py-3 font-medium">{t('loyaltyActions.targetHeader')}</th>
                    <th className="px-4 py-3 font-medium text-right"> </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const def = actionDefinitions.find((item) => item.id === row.source);
                    return (
                      <tr key={row.id} className="border-t border-gray-100 text-[12px]">
                        <td className="px-4 py-3 text-[#2d2d2d]">{`Action ${index + 1}`}</td>
                        <td className="px-4 py-3 text-[#2d2d2d]">
                          <div className="flex items-center gap-2">
                            {def?.domain ? (
                              <span className="w-6 h-6 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                                <BrandLogo domain={def.domain} alt={def.title} className="w-4 h-4" />
                              </span>
                            ) : null}
                            <span>{def?.title ?? row.source}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="text-black underline truncate max-w-[360px]">{row.target}</div>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-[14px] text-[#6b7280] hover:text-[#2d2d2d] shrink-0"
                              onClick={() => openEditModal(row)}
                              aria-label="Modifier le lien"
                              title="Modifier le lien"
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                              {t('loyaltyActions.editBtn')}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            aria-label="Supprimer"
                            title="Supprimer"
                            className="inline-flex items-center justify-center text-[#6b7280] hover:text-[#2d2d2d]"
                            onClick={() => updateRows(rows.filter((item) => item.id !== row.id))}
                          >
                            <Trash2Icon className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {rows.length < MAX_ACTIONS ? (
                    <tr className="border-t border-gray-100">
                      <td colSpan={4} className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            openModal();
                          }}
                          className="text-[12px] text-black underline inline-flex items-center gap-2"
                        >
                          <PlusIcon className="w-4 h-4" />
                          {t('loyaltyActions.addActionBtn')}
                        </button>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            {rows.length >= MAX_ACTIONS ? (
              <div className="mt-3 text-[14px] leading-5 text-[#6b7280]">
                {t('loyaltyActions.limitReached', { max: MAX_ACTIONS })}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={closeModal} />
          <div className="relative w-full max-w-lg bg-white rounded-[18px] shadow-xl border border-gray-100">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">Ajouter une action</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  Choisissez une plateforme à ajouter. Si elle n'est pas encore active, elle sera activée automatiquement dans “Accueil &amp; performance”.
                </div>
              </div>
              <Button variant="ghost" onClick={closeModal} className="h-auto p-2 rounded-full hover:bg-gray-100" aria-label="Fermer">
                <XIcon className="w-4 h-4 text-[#6b7280]" />
              </Button>
            </div>

            <div className="px-5 py-4">
              {selectableActionDefinitions.length === 0 ? (
                <div className="text-[12px] text-[#6b7280] mb-4">
                  Aucune plateforme disponible à ajouter. Supprimez une action existante pour en ajouter une autre.
                </div>
              ) : null}

              <form onSubmit={handleSubmitNewAction} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[12px] text-[#6b7280]">Plateforme</label>
                  <div className="space-y-2" role="list" aria-label="Plateformes disponibles">
                    {selectableActionDefinitions.map((def) => {
                      const isSelected = newActionSource === def.id;
                      return (
                        <button
                          key={def.id}
                          type="button"
                          role="button"
                          aria-pressed={isSelected}
                          className={`flex w-full items-center justify-between gap-3 rounded-[14px] border px-3 py-3 text-left transition ${
                            isSelected
                              ? "border-[#3d5afe] bg-[#eef2ff] shadow-[0_0_0_1px_rgba(61,90,254,0.14)]"
                              : "border-gray-200 bg-white hover:border-[#c7d2fe] hover:bg-[#f8faff]"
                          }`}
                          onClick={() => selectNewActionSource(def.id)}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            {def.domain ? (
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gray-100 bg-white">
                                <BrandLogo domain={def.domain} alt={def.title} className="h-5 w-5" />
                              </span>
                            ) : null}
                            <span className="min-w-0">
                              <span className="block text-[13px] font-semibold text-[#2d2d2d]">{def.title}</span>
                              <span className="block text-[14px] text-[#6b7280]">Utiliser le lien recommandé pour {def.title.toLowerCase()}.</span>
                            </span>
                          </span>
                          <span className={`shrink-0 text-[14px] font-medium ${isSelected ? "text-black underline" : "text-[#9ca3af]"}`}>
                            {isSelected ? "Sélectionnée" : "Disponible"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[12px] text-[#6b7280]">Cible</label>
                  <input
                    value={newActionTarget}
                    onChange={(e) => setNewActionTarget(e.target.value)}
                    className="w-full rounded-[12px] border border-gray-200 px-3 py-2 text-[12px] text-[#2d2d2d] bg-white"
                    placeholder="https://..."
                  />
                  {newActionSource === "google" ? (
                    <GoogleReviewLinkHelper businessConfigs={businessConfigs} onUseLink={setNewActionTarget} />
                  ) : null}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Button variant="outline" type="button" onClick={closeModal} className="h-auto px-4 py-2 text-[12px]">
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    className="h-auto px-4 py-2 text-[12px]"
                    disabled={
                      rows.length >= MAX_ACTIONS ||
                      !newActionSource ||
                      rows.some((row) => row.source === newActionSource)
                    }
                  >
                    Ajouter
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {isEditModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={closeEditModal} />
          <div className="relative w-full max-w-lg bg-white rounded-[18px] shadow-xl border border-gray-100">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">Modifier le lien</div>
                <div className="text-[#6b7280] text-[12px] mt-1">Mettez à jour l'URL associée à cette action.</div>
              </div>
              <Button
                variant="ghost"
                onClick={closeEditModal}
                className="h-auto p-2 rounded-full hover:bg-gray-100"
                aria-label="Fermer"
              >
                <XIcon className="w-4 h-4 text-[#6b7280]" />
              </Button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div className="space-y-2">
                <label className="text-[12px] text-[#6b7280]">Cible</label>
                <input
                  value={editingTarget}
                  onChange={(e) => setEditingTarget(e.target.value)}
                  className="w-full rounded-[12px] border border-gray-200 px-3 py-2 text-[12px] text-[#2d2d2d] bg-white"
                  placeholder="https://..."
                />
                {rows.find((row) => row.id === editingRowId)?.source === "google" ? (
                  <GoogleReviewLinkHelper businessConfigs={businessConfigs} onUseLink={setEditingTarget} />
                ) : null}
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" type="button" onClick={closeEditModal} className="h-auto px-4 py-2 text-[12px]">
                  Annuler
                </Button>
                <Button
                  type="button"
                  className="h-auto px-4 py-2 text-[12px]"
                  disabled={!editingRowId}
                  onClick={() => {
                    if (!editingRowId) return;
                    const next = rows.map((row) => (row.id === editingRowId ? { ...row, target: editingTarget.trim() } : row));
                    updateRows(next);
                    closeEditModal();
                  }}
                >
                  Enregistrer
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      </div>
    </PremiumPage>
  );
};
