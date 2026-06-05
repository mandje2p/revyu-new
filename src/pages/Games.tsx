import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Archive, CopyIcon, Edit3, EyeIcon, PlusIcon, QrCodeIcon, UsersIcon, BarChart3Icon, Palette } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { LoadingOverlay } from "../components/ui/spinner";
import { useLanguage } from "../contexts/LanguageContext";
import { useTheme } from "../contexts/ThemeContext";
import { GameEditor } from "../components/GameEditor/GameEditor";
import { ParticipantsList } from "../components/ParticipantsList/ParticipantsList";
import { FlyerDesigner } from "../components/FlyerDesigner/FlyerDesigner";
import { QRCodeModal } from "../components/QRCodeModal/QRCodeModal";
import { GameAnalytics } from "../components/GameAnalytics/GameAnalytics";
import { BusinessCustomization } from "../components/BusinessCustomization/BusinessCustomization";
import { FortuneWheelGame } from "../components/FortuneWheelGame/FortuneWheelGame.tsx";
import { FlyerInvitation } from "../components/FlyerInvitation/FlyerInvitation";

type Game = {
  id: string;
  name: string;
  participants: number;
  giftRedeemed: number;
  prizes: number;
  gameLink: string;
  status: "active" | "pause";
  config?: any;
};

type ArchivedGame = Game & { archivedDate: string };

/**
 * Retourne le libellé et les classes Tailwind du badge de statut d'un jeu.
 *
 * @param {Game["status"]} status Statut logique du jeu.
 * @returns {{ label: string; className: string }} Métadonnées d'affichage du badge.
 * @throws {never} Ne lève pas d'erreur (valeurs inattendues retombent sur "pause").
 * @example
 * getStatusBadge("active"); // => { label: "Actif", className: "bg-green-100 text-green-700" }
 */
const getStatusBadge = (status: Game["status"]) => {
  if (status === "active") return { label: "Actif", className: "bg-green-100 text-green-700" };
  return { label: "En pause", className: "bg-red-100 text-red-700" };
};

/**
 * Page "Jeux" : liste des jeux, actions rapides (éditer/diffuser/suivre) et modales associées.
 *
 * @returns {JSX.Element} L'interface principale de gestion des jeux.
 * @throws {Error} Si le composant est rendu en dehors d'un `Router` (hook `useSearchParams`).
 * @throws {Error} Si le composant est rendu en dehors d'un `LanguageProvider` (hook `useLanguage`).
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @example
 * <Route path="/games" element={<Games />} />
 */
export const Games = (): JSX.Element => {
  const { t } = useLanguage();
  const { currentTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);
  const [isFlyerOpen, setIsFlyerOpen] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isCustomizationOpen, setIsCustomizationOpen] = useState(false);
  const [isFortuneWheelOpen, setIsFortuneWheelOpen] = useState(false);
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [isFlyerInvitationOpen, setIsFlyerInvitationOpen] = useState(false);
  const [autoOpenFlyer, setAutoOpenFlyer] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");

  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedGameId, setSelectedGameId] = useState<string>("1");

  /**
   * Construit une configuration par défaut pour un jeu (roue de fortune) à partir d'un nom et d'un nombre de segments.
   *
   * @param {string} name Nom du jeu.
   * @param {number} segments Nombre de segments/parts de la roue.
   * @returns {{ name: string; segments: number; ringColor: string; wheelColor: string; prizes: Array<{ id: string; name: string; probability: number; type: string; value: string }>; launchButtonText: string }} Configuration initiale.
   * @throws {never} Ne lève pas d'erreur ; un `segments <= 0` produira simplement une config incohérente (probabilités `NaN/Infinity`).
   * @example
   * const cfg = makeDefaultGameConfig("Roue", 6);
   */
  const makeDefaultGameConfig = (name: string, segments: number) => ({
    name,
    segments,
    ringColor: "#ffca4f",
    wheelColor: "#ff0000",
    prizes: Array.from({ length: segments }).map((_, idx) => {
      const defaults = [
        { name: "Boisson", probability: 20, type: "item", value: "Boisson" },
        { name: "Burger", probability: 15, type: "item", value: "Burger" },
        { name: "-15%", probability: 15, type: "percentage", value: "15" },
        { name: "-10%", probability: 15, type: "percentage", value: "10" },
        { name: "Dessert", probability: 15, type: "item", value: "Dessert" },
        { name: "Perdu", probability: 20, type: "freebie", value: "Perdu" },
      ];
      const d = defaults[idx % defaults.length];
      const base = Math.floor(100 / segments);
      const remainder = 100 - base * segments;
      const probability = base + (idx < remainder ? 1 : 0);
      return { id: String(idx + 1), ...d, probability };
    }),
    launchButtonText: "Lancer",
  });

  const [games, setGames] = useState<Game[]>([
    { id: "1", name: "Roue de Noël Magique", participants: 124, giftRedeemed: 87, prizes: 6, gameLink: "https://zp1v56uxy8rdx5ypatb...", status: "active", config: makeDefaultGameConfig("Roue de Noël Magique", 6) },
    { id: "2", name: "Défi Gourmand Hiver", participants: 156, giftRedeemed: 92, prizes: 8, gameLink: "https://zp1v56uxy8rdx5ypatb...", status: "active", config: makeDefaultGameConfig("Défi Gourmand Hiver", 8) },
    { id: "3", name: "Tournoi des Saveurs", participants: 98, giftRedeemed: 74, prizes: 5, gameLink: "https://zp1v56uxy8rdx5ypatb...", status: "pause", config: makeDefaultGameConfig("Tournoi des Saveurs", 5) },
    { id: "4", name: "Roulette Café Premium", participants: 67, giftRedeemed: 83, prizes: 4, gameLink: "https://zp1v56uxy8rdx5ypatb...", status: "pause", config: makeDefaultGameConfig("Roulette Café Premium", 4) },
  ]);

  const [archivedGames, setArchivedGames] = useState<ArchivedGame[]>([
    { id: "7", name: "Summer Festival 2023", participants: 345, giftRedeemed: 94, prizes: 12, gameLink: "https://zp1v56uxy8rdx5ypatb...", status: "pause", archivedDate: "2023-09-15" },
    { id: "8", name: "Back to School 2023", participants: 278, giftRedeemed: 86, prizes: 9, gameLink: "https://zp1v56uxy8rdx5ypatb...", status: "pause", archivedDate: "2023-10-30" },
  ]);

  const selectedGame = useMemo(
    () => games.find((g) => g.id === selectedGameId) || games[0],
    [games, selectedGameId],
  );

  useEffect(() => {
    const shouldCreate = searchParams.get("create") === "1";
    if (!shouldCreate) return;
    setIsCreating(true);
    setEditingGame(null);
    setIsEditorOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete("create");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  /**
   * Alterne le statut d'un jeu (actif/pause) dans la liste en mémoire.
   *
   * @param {string} gameId Identifiant du jeu ciblé.
   * @returns {void}
   * @example
   * toggleStatus("1");
   */
  const toggleStatus = (gameId: string) => {
    setGames((prev) =>
      prev.map((g) => (g.id === gameId ? { ...g, status: g.status === "active" ? "pause" : "active" } : g)),
    );
  };

  /**
   * Ouvre l'éditeur en mode création de jeu.
   *
   * @returns {void}
   * @example
   * handleCreateGame();
   */
  const handleCreateGame = () => {
    setIsCreating(true);
    setEditingGame(null);
    setIsEditorOpen(true);
  };

  /**
   * Ajoute un jeu nouvellement créé, puis déclenche l'invitation à créer un flyer.
   *
   * @param {any} gameData Données remontées par `GameEditor` (schéma libre).
   * @returns {void}
   * @throws {Error} Si `window` n'est pas disponible (rendu SSR) ou si `setTimeout` est indisponible.
   * @example
   * handleGameCreated({ name: "Mon jeu", prizes: [] });
   */
  const handleGameCreated = (gameData: any) => {
    setIsLoading(true);

    window.setTimeout(() => {
      const newGame: Game = {
        id: String(Date.now()),
        name: gameData?.name ?? "Nouveau jeu",
        participants: 0,
        giftRedeemed: 0,
        prizes: Array.isArray(gameData?.prizes) ? gameData.prizes.length : 6,
        gameLink: `https://zp1v56uxy8rdx5ypatb${Math.random().toString(36).slice(2, 9)}...`,
        status: "active",
        config: gameData,
      };

      setGames((prev) => [newGame, ...prev]);
      setSelectedGameId(newGame.id);
      setEditingGame(newGame);
      setIsEditorOpen(false);
      setIsLoading(false);

      window.setTimeout(() => setIsFlyerInvitationOpen(true), 300);
    }, 900);
  };

  /**
   * Ferme l'invitation et ouvre automatiquement le designer de flyer.
   *
   * @returns {void}
   * @example
   * handleFlyerInvitationAccept();
   */
  const handleFlyerInvitationAccept = () => {
    setIsFlyerInvitationOpen(false);
    setAutoOpenFlyer(true);
    setIsFlyerOpen(true);
  };

  /**
   * Ferme l'invitation à créer un flyer.
   *
   * @returns {void}
   * @example
   * handleFlyerInvitationDecline();
   */
  const handleFlyerInvitationDecline = () => {
    setIsFlyerInvitationOpen(false);
    setAutoOpenFlyer(false);
  };

  /**
   * Copie un lien dans le presse-papiers et affiche un toast temporaire.
   *
   * @param {string} link Lien à copier.
   * @returns {Promise<void>} Promesse résolue après la mise à jour des états.
   * @throws {DOMException} Peut être levée par `navigator.clipboard.writeText` (permission refusée, contexte non sécurisé).
   * @example
   * await handleCopyLink("https://example.com/play");
   */
  const handleCopyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopyMessage("Lien copié !");
    } catch {
      setCopyMessage("Copie impossible");
    } finally {
      window.setTimeout(() => setCopyMessage(""), 2500);
    }
  };

  /**
   * Réactive un jeu archivé : le retire des archives et le remet dans la liste active.
   *
   * @param {ArchivedGame} game Jeu archivé à réactiver.
   * @returns {void}
   * @example
   * handleReactivateGame({ id: "7", name: "...", archivedDate: "2023-09-15", ... });
   */
  const handleReactivateGame = (game: ArchivedGame) => {
    setArchivedGames((prev) => prev.filter((g) => g.id !== game.id));
    setGames((prev) => [{ ...game, status: "active" }, ...prev]);
    setIsArchivedModalOpen(false);
  };

  return (
    <>
      <div
        className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
        style={{ background: currentTheme.colors.backgroundGradient }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[#2d2d2d] text-[16px] font-semibold">{t("games.title")}</h2>
                  <p className="text-[#6b7280] text-[12px]">{t("games.subtitle")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => setIsArchivedModalOpen(true)}
                    className="bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-3 py-2 h-auto border border-gray-200"
                    title={t("games.archivedGames")}
                    aria-label={t("games.archivedGames")}
                  >
                    <Archive className="w-4 h-4" />
                  </Button>
                  <Button
                    onClick={handleCreateGame}
                    className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-2 h-auto"
                  >
                    <PlusIcon className="w-4 h-4 mr-2" />
                    {t("games.createGame")}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                {games.map((game) => {
                  const badge = getStatusBadge(game.status);
                  const isSelected = game.id === selectedGameId;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => setSelectedGameId(game.id)}
                      className={`w-full text-left rounded-[18px] border px-4 py-3 transition-colors ${
                        isSelected ? "bg-white border-gray-200" : "bg-white/70 border-transparent hover:bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#2d2d2d] truncate">{game.name}</div>
                          <div className="text-[11px] text-[#6b7280] mt-1">
                            {game.participants} participants · {game.prizes} lots
                          </div>
                        </div>
                        <span className={`text-[10px] font-medium px-2 py-1 rounded-full ${badge.className}`}>{badge.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-6">
            <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-[#2d2d2d] text-[16px] font-semibold truncate">{selectedGame?.name}</h3>
                    <p className="text-[#6b7280] text-[12px] mt-1 line-clamp-1">
                      Lien : <span className="font-mono">{selectedGame?.gameLink}</span>
                    </p>
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => toggleStatus(selectedGame.id)}
                        className={`text-[11px] font-medium px-3 py-1 rounded-full ${getStatusBadge(selectedGame.status).className}`}
                        aria-label="Toggle game status"
                      >
                        {getStatusBadge(selectedGame.status).label}
                      </button>
                      <div className="text-[11px] text-[#6b7280]">
                        {selectedGame.participants} participants · {selectedGame.giftRedeemed}% gift redeemed
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => handleCopyLink(selectedGame.gameLink)}
                      className="bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-3 py-2 h-auto border border-gray-200"
                      title="Copier le lien"
                    >
                      <CopyIcon className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsQRModalOpen(true);
                      }}
                      className="bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-3 py-2 h-auto border border-gray-200"
                      title="QR Code"
                    >
                      <QrCodeIcon className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsFortuneWheelOpen(true);
                      }}
                      className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-2 h-auto"
                    >
                      <EyeIcon className="w-4 h-4 mr-2" />
                      Démo
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-6">
                  <div className="text-[11px] text-[#6b7280]">1. Workflow</div>
                  <h4 className="text-[#2d2d2d] text-[14px] font-semibold mt-1 mb-3">Configurer</h4>
                  <div className="space-y-2">
                    <Button
                      onClick={() => {
                        setIsCreating(false);
                        setEditingGame(selectedGame);
                        setIsEditorOpen(true);
                      }}
                      className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-3 h-auto justify-start"
                    >
                      <Edit3 className="w-4 h-4 mr-2" />
                      {t("games.edit")}
                    </Button>
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsCustomizationOpen(true);
                      }}
                      className="w-full bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-4 py-3 h-auto justify-start border border-gray-200"
                    >
                      <Palette className="w-4 h-4 mr-2" />
                      {t("games.customizePage")}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-6">
                  <div className="text-[11px] text-[#6b7280]">2. Workflow</div>
                  <h4 className="text-[#2d2d2d] text-[14px] font-semibold mt-1 mb-3">Diffuser</h4>
                  <div className="space-y-2">
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsFlyerOpen(true);
                      }}
                      className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-3 h-auto justify-start"
                    >
                      Créer un flyer
                    </Button>
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsQRModalOpen(true);
                      }}
                      className="w-full bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-4 py-3 h-auto justify-start border border-gray-200"
                    >
                      <QrCodeIcon className="w-4 h-4 mr-2" />
                      QR Code
                    </Button>
                    <Button
                      onClick={() => handleCopyLink(selectedGame.gameLink)}
                      className="w-full bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-4 py-3 h-auto justify-start border border-gray-200"
                    >
                      <CopyIcon className="w-4 h-4 mr-2" />
                      Copier le lien
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-6">
                  <div className="text-[11px] text-[#6b7280]">3. Workflow</div>
                  <h4 className="text-[#2d2d2d] text-[14px] font-semibold mt-1 mb-3">Suivre</h4>
                  <div className="space-y-2">
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsParticipantsOpen(true);
                      }}
                      className="w-full bg-white hover:bg-gray-50 text-[#2d2d2d] rounded-[18px] px-4 py-3 h-auto justify-start border border-gray-200"
                    >
                      <UsersIcon className="w-4 h-4 mr-2" />
                      {t("games.players")}
                    </Button>
                    <Button
                      onClick={() => {
                        setEditingGame(selectedGame);
                        setIsAnalyticsOpen(true);
                      }}
                      className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-3 h-auto justify-start"
                    >
                      <BarChart3Icon className="w-4 h-4 mr-2" />
                      {t("games.analytics")}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {copyMessage && (
        <div className="fixed bottom-4 right-4 bg-theme-primary text-theme-text px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in">
          {copyMessage}
        </div>
      )}

      {isArchivedModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[12px] w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-[#2d2d2d] text-[18px] font-semibold">{t("games.archivedGames")}</h2>
                <p className="text-[#6b7280] text-[12px] mt-1">{archivedGames.length} jeux archivés</p>
              </div>
              <Button variant="outline" onClick={() => setIsArchivedModalOpen(false)} className="rounded-[18px] h-auto px-3 py-2">
                Fermer
              </Button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {archivedGames.map((game) => (
                <div key={game.id} className="flex items-center justify-between bg-gray-50 rounded-[16px] p-4">
                  <div className="min-w-0">
                    <div className="text-[#2d2d2d] text-[13px] font-semibold truncate">{game.name}</div>
                    <div className="text-[#6b7280] text-[11px] mt-1">
                      Archivé le {new Date(game.archivedDate).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => handleReactivateGame(game)}
                      className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-2 h-auto"
                    >
                      {t("games.reactivate")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <GameEditor
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        gameData={editingGame?.config}
        isCreating={isCreating}
        onGameCreated={handleGameCreated}
      />

      <ParticipantsList isOpen={isParticipantsOpen} onClose={() => setIsParticipantsOpen(false)} gameData={editingGame} />

      <FlyerDesigner
        isOpen={isFlyerOpen}
        onClose={() => {
          setIsFlyerOpen(false);
          setAutoOpenFlyer(false);
        }}
        gameData={editingGame}
        isAutoOpened={autoOpenFlyer}
      />

      <FlyerInvitation
        isOpen={isFlyerInvitationOpen}
        onAccept={handleFlyerInvitationAccept}
        onDecline={handleFlyerInvitationDecline}
        gameData={editingGame}
      />

      <QRCodeModal isOpen={isQRModalOpen} onClose={() => setIsQRModalOpen(false)} gameData={editingGame} />

      <GameAnalytics isOpen={isAnalyticsOpen} onClose={() => setIsAnalyticsOpen(false)} gameData={editingGame} />

      <BusinessCustomization isOpen={isCustomizationOpen} onClose={() => setIsCustomizationOpen(false)} businessData={editingGame} />

      <FortuneWheelGame isOpen={isFortuneWheelOpen} onClose={() => setIsFortuneWheelOpen(false)} gameData={editingGame?.config} />

      {isLoading && <LoadingOverlay message="Création du jeu en cours..." />}
    </>
  );
};
