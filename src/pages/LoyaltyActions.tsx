import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useLanguage } from "../contexts/LanguageContext";
import { BrandLogo } from "../components/BrandLogo";
import { Button, Card, CardTitle, Input, Modal, NinaPage, PageHeader } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { CheckIcon, GripVerticalIcon, InfoIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { getEnabledActions, setEnabledActions as persistEnabledActions, type LoyaltyActionSource } from "../lib/actionsEnabled";
import { loadSelectedGameSnapshot, saveActionsConfiguration, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { getDefaultActionTarget, loadOrgBusinessConfigsForOrg, type OrgBusinessConfigs } from "../lib/orgConfigs";
import { isDbConfigured, db } from "../lib/dbClient";
import { GoogleReviewLinkGuide, isGoogleReviewLink } from "../components/GoogleReviewLinkGuide";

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

/**
 * Aide à renseigner le lien d'avis Google de l'établissement du compte connecté :
 * remplissage direct depuis le Place ID enregistré, ou ouverture de la fiche Google
 * (où le propriétaire clique sur « Demander des avis » pour copier son lien g.page).
 */
function GoogleReviewLinkHelper({
  businessConfigs,
  onUseLink,
  currentTarget,
}: {
  businessConfigs: OrgBusinessConfigs | null;
  onUseLink: (url: string) => void;
  /** Lien saisi dans le champ, pour avertir s'il n'est pas le « Lien de l'avis » Google. */
  currentTarget?: string;
}): JSX.Element {
  // Uniquement le « Lien de l'avis » enregistré dans Entreprise (g.page/r/…/review), jamais un lien généré.
  const savedLink = businessConfigs?.reviewUrl?.trim() ?? "";
  const reviewUrl = isGoogleReviewLink(savedLink) ? savedLink : null;
  const searchQuery = [businessConfigs?.name, businessConfigs?.address].filter(Boolean).join(" ").trim();
  const searchUrl = searchQuery ? `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}` : null;

  return (
    <div className="space-y-2 rounded-[20px] bg-nina-field p-4" data-testid="google-review-link-helper">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!reviewUrl}
          onClick={() => reviewUrl && onUseLink(reviewUrl)}
        >
          Utiliser mon lien d'avis Google
        </Button>
        <Button
          type="button"
          variant="light"
          size="sm"
          disabled={!searchUrl}
          onClick={() => searchUrl && window.open(searchUrl, "_blank", "noopener,noreferrer")}
        >
          Ouvrir ma fiche Google ↗
        </Button>
      </div>
      <p className="text-[12px] leading-5 text-nina-muted">
        {reviewUrl
          ? "« Utiliser mon lien d'avis Google » remplit le lien d'avis de votre établissement."
          : "Enregistrez votre « Lien de l'avis » Google dans la page Entreprise pour le reprendre ici en un clic."}
      </p>
      <GoogleReviewLinkGuide value={currentTarget} className="bg-nina-card" />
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
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
  const [searchParams, setSearchParams] = useSearchParams();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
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

  // Lien « ?addAction=1 » : ouvre la modale d'ajout (sans se relancer quand openModal change).
  const openModalRef = useRef(openModal);
  openModalRef.current = openModal;
  useEffect(() => {
    const shouldOpen = searchParams.get("addAction") === "1";
    if (!shouldOpen) return;
    openModalRef.current();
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

  /**
   * Déplace une action dans la liste (glisser-déposer ou flèches clavier) puis persiste le nouvel ordre.
   */
  const moveRow = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    updateRows(next);
  };

  const limitReached = rows.length >= MAX_ACTIONS;
  const editingRow = rows.find((row) => row.id === editingRowId) ?? null;
  const customerSteps = [
    ...rows.map((row) => actionDefinitions.find((item) => item.id === row.source)?.title ?? row.source),
    "Tourner la roue",
    "Récupérer son gain",
  ];

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Performance"
        title={t('loyaltyActions.title')}
        description={t('loyaltyActions.description')}
        actions={
          <Button
            onClick={() => openModal()}
            disabled={limitReached}
            title={limitReached ? t('loyaltyActions.limitReached', { max: MAX_ACTIONS }) : ""}
          >
            <PlusIcon className="h-4 w-4" strokeWidth={2.75} />
            {t('loyaltyActions.addActionBtn')}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-8")}>
          <CardTitle
            aside={
              <div className="flex items-center gap-2 text-[13px] font-bold text-nina-muted" aria-label={`${rows.length} actions sur ${MAX_ACTIONS}`}>
                <span className="flex gap-1" aria-hidden="true">
                  {Array.from({ length: MAX_ACTIONS }).map((_, index) => (
                    <span key={index} className={`h-1.5 w-5 rounded-full ${index < rows.length ? "bg-nina-bordeaux" : "bg-nina-sand"}`} />
                  ))}
                </span>
                {rows.length} / {MAX_ACTIONS}
              </div>
            }
          >
            {t('loyaltyActions.orderHeader')}
          </CardTitle>

          <ul className="flex flex-col gap-2" aria-label={t('loyaltyActions.orderHeader')}>
            {rows.map((row, index) => {
              const def = actionDefinitions.find((item) => item.id === row.source);
              return (
                <li
                  key={row.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragIndex !== null) moveRow(dragIndex, index);
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex items-center gap-3 rounded-[20px] bg-nina-field px-3 py-3 transition-opacity ${dragIndex === index ? "opacity-50" : ""}`}
                >
                  <button
                    type="button"
                    className="grid h-8 w-6 shrink-0 cursor-grab place-items-center rounded-full text-nina-muted active:cursor-grabbing"
                    aria-label={`Déplacer ${def?.title ?? row.source} (flèches haut/bas)`}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowUp") {
                        event.preventDefault();
                        moveRow(index, index - 1);
                      } else if (event.key === "ArrowDown") {
                        event.preventDefault();
                        moveRow(index, index + 1);
                      }
                    }}
                  >
                    <GripVerticalIcon className="h-4 w-4" strokeWidth={2.5} />
                  </button>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-nina-bordeaux font-display text-[15px] text-nina-card">
                    {index + 1}
                  </span>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-nina-card">
                    {def?.domain ? <BrandLogo domain={def.domain} alt={def.title} className="h-5 w-5" /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-bold">{def?.title ?? row.source}</div>
                    <div className="truncate text-[13px] text-nina-muted" title={row.target}>{row.target || "Aucune cible"}</div>
                  </div>
                  <Button variant="icon" onClick={() => openEditModal(row)} aria-label="Modifier le lien" title="Modifier le lien">
                    <PencilIcon className="h-4 w-4" strokeWidth={2.5} />
                  </Button>
                  <Button
                    variant="icon"
                    aria-label="Supprimer"
                    title="Supprimer"
                    onClick={() => updateRows(rows.filter((item) => item.id !== row.id))}
                  >
                    <Trash2Icon className="h-4 w-4" strokeWidth={2.5} />
                  </Button>
                </li>
              );
            })}
          </ul>

          {!limitReached ? (
            <button
              type="button"
              onClick={() => openModal()}
              className="mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-nina-dash text-[14px] font-bold text-nina-bordeaux transition-colors hover:bg-nina-field"
            >
              <PlusIcon className="h-4 w-4" strokeWidth={2.75} />
              {t('loyaltyActions.addActionBtn')}
            </button>
          ) : (
            <div className="mt-3 flex items-start gap-2 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">
              <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
              {t('loyaltyActions.limitReached', { max: MAX_ACTIONS })}
            </div>
          )}
        </Card>

        <Card tone="sand" {...reveal("lg:col-span-4 self-start")}>
          <CardTitle>Ce que vit votre client</CardTitle>
          <ol className="relative flex flex-col gap-4">
            <span className="absolute bottom-3 left-[13px] top-3 w-0.5 bg-nina-card" aria-hidden="true" />
            {customerSteps.map((step, index) => (
              <li key={`${step}-${index}`} className="relative flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-nina-card text-[13px] font-bold text-nina-bordeaux">
                  {index + 1}
                </span>
                <span className="text-[15px] font-bold">{step}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title="Ajouter une action"
        description="Choisissez une plateforme à ajouter. Si elle n'est pas encore active, elle sera activée automatiquement."
      >
        {selectableActionDefinitions.length === 0 ? (
          <p className="mb-4 text-[14px] text-nina-muted">
            Aucune plateforme disponible à ajouter. Supprimez une action existante pour en ajouter une autre.
          </p>
        ) : null}

        <form onSubmit={handleSubmitNewAction} className="space-y-5">
          <div className="space-y-2">
            <div className="text-[13px] font-bold">Plateforme</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="list" aria-label="Plateformes disponibles">
              {selectableActionDefinitions.map((def) => {
                const isSelected = newActionSource === def.id;
                return (
                  <button
                    key={def.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`flex w-full items-center gap-3 rounded-[20px] px-3 py-3 text-left transition-colors ${
                      isSelected ? "bg-nina-bordeaux text-nina-card" : "bg-nina-field hover:bg-nina-sand"
                    }`}
                    onClick={() => selectNewActionSource(def.id)}
                  >
                    {def.domain ? (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-nina-card">
                        <BrandLogo domain={def.domain} alt={def.title} className="h-5 w-5" />
                      </span>
                    ) : null}
                    <span className="flex-1 text-[15px] font-bold">{def.title}</span>
                    {isSelected ? <CheckIcon className="h-4 w-4" strokeWidth={3} /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="new-action-target" className="text-[13px] font-bold">URL cible</label>
            <Input
              id="new-action-target"
              value={newActionTarget}
              onChange={(e) => setNewActionTarget(e.target.value)}
              placeholder="https://..."
            />
            {newActionSource && !newActionTarget.trim() ? (
              <p className="text-[12px] font-semibold text-nina-bordeaux">
                Aucun lien trouvé dans Entreprise pour cette plateforme : saisissez l'URL à ouvrir.
              </p>
            ) : null}
            {newActionSource === "google" ? (
              <GoogleReviewLinkHelper businessConfigs={businessConfigs} onUseLink={setNewActionTarget} currentTarget={newActionTarget} />
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={limitReached || !newActionSource || rows.some((row) => row.source === newActionSource)}
            >
              Ajouter
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={isEditModalOpen} onClose={closeEditModal} title="Modifier le lien" description="Mettez à jour l'URL associée à cette action.">
        <div className="space-y-2">
          <label htmlFor="edit-action-target" className="text-[13px] font-bold">URL cible</label>
          <Input
            id="edit-action-target"
            value={editingTarget}
            onChange={(e) => setEditingTarget(e.target.value)}
            placeholder="https://..."
          />
          {editingRow?.source === "google" ? (
            <GoogleReviewLinkHelper businessConfigs={businessConfigs} onUseLink={setEditingTarget} currentTarget={editingTarget} />
          ) : null}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <Button variant="secondary" onClick={closeEditModal}>
            Annuler
          </Button>
          <Button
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
      </Modal>
    </NinaPage>
  );
};
