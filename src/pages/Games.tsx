import React, { useState } from "react";
import { PlusIcon, UsersIcon, EyeIcon, FileTextIcon, CopyIcon, QrCodeIcon, Edit3, BarChart3Icon, Archive, X } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { useLanguage } from "../contexts/LanguageContext";
import { GameEditor } from "../components/GameEditor/GameEditor";
import { ParticipantsList } from "../components/ParticipantsList/ParticipantsList";
import { GamePreview } from "../components/GamePreview/GamePreview";
import { FlyerDesigner } from "../components/FlyerDesigner/FlyerDesigner";
import { QRCodeModal } from "../components/QRCodeModal/QRCodeModal.tsx";
import { GameAnalytics } from "../components/GameAnalytics/GameAnalytics";
import { BusinessCustomization } from "../components/BusinessCustomization/BusinessCustomization";
import { Palette } from "lucide-react";

export const Games = (): JSX.Element => {
  const { t } = useLanguage();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isFlyerOpen, setIsFlyerOpen] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isCustomizationOpen, setIsCustomizationOpen] = useState(false);
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");

  // Interactive Functionality: Game status management
  const [gameStatuses, setGameStatuses] = useState<{[key: string]: string}>({
    "1": "active",
    "2": "active", 
    "3": "pause",
    "4": "pause",
    "5": "pause",
    "6": "pause"
  });

  // Function to toggle game status between active and pause
  const handleToggleGameStatus = (gameId: string) => {
    setGameStatuses(prev => ({
      ...prev,
      [gameId]: prev[gameId] === "active" ? "pause" : "active"
    }));
  };

  const [games, setGames] = useState([
    {
      id: "1",
      name: "Roue de Noël Magique",
      participants: 124,
      giftRedeemed: 87,
      prizes: 6,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["1"] || "active"; },
    },
    {
      id: "2", 
      name: "Défi Gourmand Hiver",
      participants: 156,
      giftRedeemed: 92,
      prizes: 8,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["2"] || "pause"; },
    },
    {
      id: "3",
      name: "Tournoi des Saveurs", 
      participants: 98,
      giftRedeemed: 74,
      prizes: 5,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["3"] || "pause"; },
    },
    {
      id: "4",
      name: "Roulette Café Premium", 
      participants: 67,
      giftRedeemed: 83,
      prizes: 4,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["4"] || "pause"; },
    },
    {
      id: "5",
      name: "Jeu des Délices Sucrés", 
      participants: 134,
      giftRedeemed: 89,
      prizes: 7,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["5"] || "pause"; },
    },
    {
      id: "6",
      name: "Aventure Culinaire", 
      participants: 78,
      giftRedeemed: 95,
      prizes: 6,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["6"] || "active"; },
    },
  ]);

  const [archivedGames, setArchivedGames] = useState([
    {
      id: "7",
      name: "Summer Festival 2023", 
      participants: 345,
      giftRedeemed: 94,
      prizes: 12,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      status: "archived",
      archivedDate: "2023-09-15",
    },
    {
      id: "8",
      name: "Back to School 2023", 
      participants: 278,
      giftRedeemed: 86,
      prizes: 9,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      status: "archived",
      archivedDate: "2023-10-30",
    },
    {
      id: "9",
      name: "Halloween Spooktacular", 
      participants: 412,
      giftRedeemed: 92,
      prizes: 15,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      status: "archived",
      archivedDate: "2023-11-05",
    },
    {
      id: "10",
      name: "Black Friday Deals", 
      participants: 567,
      giftRedeemed: 89,
      prizes: 20,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      status: "archived",
      archivedDate: "2023-12-01",
    },
  ]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-700';
      case 'pause': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active': return 'Active';
      case 'pause': return 'Pause';
      default: return 'Unknown';
    }
  };

  const handleCreateGame = () => {
    setIsCreating(true);
    setEditingGame(null);
    setIsEditorOpen(true);
  };

  const handleEditGame = (game: any) => {
    setIsCreating(false);
    setEditingGame(game);
    setIsEditorOpen(true);
  };

  const handleViewParticipants = (game: any) => {
    setEditingGame(game);
    setIsParticipantsOpen(true);
  };

  const handleViewGame = (game: any) => {
    setEditingGame(game);
    setIsPreviewOpen(true);
  };

  const handleFlyerDesign = (game: any) => {
    setEditingGame(game);
    setIsFlyerOpen(true);
  };

  const handleQRCode = (game: any) => {
    setEditingGame(game);
    setIsQRModalOpen(true);
  };

  const handleAnalytics = (game: any) => {
    setEditingGame(game);
    setIsAnalyticsOpen(true);
  };

  const handleCustomization = (game: any) => {
    setEditingGame(game);
    setIsCustomizationOpen(true);
  };

  const handleReactivateGame = (game: any) => {
    // Remove from archived games
    setArchivedGames(prev => prev.filter(g => g.id !== game.id));
    
    // Add to active games at the beginning with active status
    const reactivatedGame = {
      ...game,
      status: "active"
    };
    setGames(prev => [reactivatedGame, ...prev]);
    setGameStatuses(prev => ({
      ...prev,
      [game.id]: "active"
    }));
    
    setIsArchivedModalOpen(false);
  };

  const handleCopyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopyMessage("Link copied!");
      setTimeout(() => setCopyMessage(""), 3000);
    } catch (err) {
      console.error('Failed to copy link:', err);
      setCopyMessage("Failed to copy");
      setTimeout(() => setCopyMessage(""), 3000);
    }
  };

  const renderWheelPreview = (game: any) => {
    const centerX = 80;
    const centerY = 80;
    const radius = 70;
    const anglePerSegment = 360 / 6;
    const prizes = ["10%", "Coffee", "5%", "Again", "20%", "Dessert"];

    return (
      <div className="w-full h-full flex items-center justify-center">
        <svg width="160" height="160" className="drop-shadow-lg wheel-animation">
        {/* Outer golden border */}
        <circle cx={centerX} cy={centerY} r={radius + 6} fill="#FFD700" />
        <circle cx={centerX} cy={centerY} r={radius + 4} fill="#FFA500" />
        
        {prizes.map((prize, index) => {
          const startAngle = (index * anglePerSegment) * (Math.PI / 180);
          const endAngle = ((index + 1) * anglePerSegment) * (Math.PI / 180);
          
          const x1 = centerX + radius * Math.cos(startAngle);
          const y1 = centerY + radius * Math.sin(startAngle);
          const x2 = centerX + radius * Math.cos(endAngle);
          const y2 = centerY + radius * Math.sin(endAngle);
          
          const largeArcFlag = anglePerSegment > 180 ? 1 : 0;
          
          const pathData = [
            `M ${centerX} ${centerY}`,
            `L ${x1} ${y1}`,
            `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
            'Z'
          ].join(' ');

          const segmentColor = index % 2 === 0 ? '#DC2626' : '#FFFFFF';

          // Calculate text position
          const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
          const textRadius = radius * 0.7;
          const textX = centerX + textRadius * Math.cos(textAngle);
          const textY = centerY + textRadius * Math.sin(textAngle);

          return (
            <g key={index}>
              <path
              key={index}
              d={pathData}
              fill={segmentColor}
              stroke="#FFD700"
              strokeWidth="2"
            />
              <text
                x={textX}
                y={textY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10"
                fill={segmentColor === '#FFFFFF' ? '#333' : '#FFF'}
                fontWeight="bold"
                transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
              >
                {prize}
              </text>
            </g>
          );
        })}
        
        {/* Center golden circle */}
        <circle cx={centerX} cy={centerY} r="10" fill="#FFD700" />
        <circle cx={centerX} cy={centerY} r="8" fill="#FFA500" />
        
        {/* Pointer */}
        <polygon
          points={`${centerX},${centerY-radius-10} ${centerX-8},${centerY-radius+4} ${centerX+8},${centerY-radius+4}`}
          fill="#DC2626"
          stroke="#FFD700"
          strokeWidth="2"
        />
      </svg>
      </div>
    );
  };

  return (
    <>
      <div className="w-full h-full flex gap-6">
        {/* Main Content */}
        <div className="flex-1 bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] rounded-[25px] shadow-xl p-6">
      {/* Header */}
      <header className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
              {t('games.title')}
            </h1>
            <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
              {t('games.subtitle')}
            </p>
          </div>
          {/* Button Layout: Position buttons directly adjacent for better visual hierarchy */}
          <div className="flex items-center space-x-2">
            <Button 
              onClick={handleCreateGame}
              className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm"
            >
              <PlusIcon className="w-4 h-4 mr-2" />
              {t('games.createGame')}
            </Button>
            <Button 
              onClick={() => handleCustomization(games[0])}
              className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm"
            >
              <Palette className="w-4 h-4 mr-2" />
              {t('games.customizePage')}
            </Button>
            <Button 
              onClick={() => setIsArchivedModalOpen(true)}
              className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm"
            >
              <Archive className="w-4 h-4 mr-2" />
              {t('games.viewArchived')}
            </Button>
          </div>
        </div>
      </header>

      {/* Games Grid */}
      <div className="grid grid-cols-4 gap-4 h-[calc(100vh-180px)] pb-6">
        {games.map((game) => (
          <Card key={game.id} className="bg-white rounded-[12px] border-0 hover:shadow-lg transition-all duration-200 h-fit flex flex-col relative overflow-visible">
            <CardContent className="p-0">
              {/* Red Circle Wheel - Positioned to overflow from top */}
              <div className="relative flex justify-center -mt-16 mb-2 z-10">
                <div className="w-32 h-32 bg-red-500 rounded-full flex items-center justify-center shadow-lg">
                  {/* Optional: Add wheel content here if needed */}
                </div>
                {/* Edit Button positioned on the wheel */}
                <Button
                  onClick={() => handleEditGame(game)}
                  className="absolute top-2 right-2 bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-3 py-1 rounded-[8px] text-[10px] font-medium shadow-sm transition-all duration-200"
                >
                  Edit
                </Button>
              </div>

              {/* Background area - reduced height */}
              <div className="h-8 bg-gray-100 rounded-t-[12px] -mt-8 pt-8 mb-4"></div>

              {/* Game Title */}
              <div className="px-4 mb-3">
                <h3 className="text-[#2d2d2d] text-[16px] font-semibold text-center">
                  {game.name}
                </h3>
              </div>

              {/* Stats Row */}
              <div className="px-4 mb-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-[#2d2d2d] text-[20px] font-bold">
                      {game.participants}
                    </div>
                    <div className="text-[#9ca3af] text-[12px]">
                      Participants
                    </div>
                  </div>
                  <div>
                    <div className="text-[#2d2d2d] text-[20px] font-bold">
                      {game.giftRedeemed}%
                    </div>
                    <div className="text-[#9ca3af] text-[12px]">
                      Gift redeemed
                    </div>
                  </div>
                  <div>
                    <div className="text-[#2d2d2d] text-[20px] font-bold">
                      {game.prizes}
                    </div>
                    <div className="text-[#9ca3af] text-[12px]">
                      Prizes
                    </div>
                  </div>
                </div>
              </div>

              {/* Game Link Section */}
              <div className="px-4 mb-4">
                <div className="text-[#9ca3af] text-[12px] mb-2">
                  Game Link :
                </div>
                <div className="flex items-center justify-between bg-[#f5f5f5] rounded-[6px] p-2">
                  <span className="text-[#6b7280] text-[12px] truncate flex-1">
                    {game.gameLink}
                  </span>
                  <div className="flex items-center space-x-2 ml-2">
                    <Button variant="ghost" size="sm" className="p-1 h-auto">
                      <CopyIcon 
                        className="w-4 h-4 text-[#9ca3af]" 
                        onClick={() => handleCopyLink(game.gameLink)}
                      />
                    </Button>
                    <Button variant="ghost" size="sm" className="p-1 h-auto">
                      <QrCodeIcon 
                        className="w-4 h-4 text-[#9ca3af]" 
                        onClick={() => handleQRCode(game)}
                      />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Status Button */}
              <div className="px-4 mb-4">
                <button 
                  onClick={() => handleToggleGameStatus(game.id)}
                  className="w-full text-center py-2 rounded-[6px] text-[14px] font-medium transition-all duration-200 hover:opacity-80 cursor-pointer bg-green-100 text-green-700"
                >
                  Active
                </button>
              </div>

              {/* Action Buttons - 4 buttons in a row */}
              <div className="px-4 pb-4">
                <div className="grid grid-cols-4 gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewParticipants(game)}
                    className="flex flex-col items-center space-y-1 text-[#6b7280] text-[10px] px-1 py-2"
                  >
                    <UsersIcon className="w-4 h-4" />
                    <span>{t('games.actions.players')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewGame(game)}
                    className="flex flex-col items-center space-y-1 text-[#6b7280] text-[10px] px-1 py-2"
                  >
                    <EyeIcon className="w-4 h-4" />
                    <span>{t('games.actions.view')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleFlyerDesign(game)}
                    className="flex flex-col items-center space-y-1 text-[#6b7280] text-[10px] px-1 py-2"
                  >
                    <FileTextIcon className="w-4 h-4" />
                    <span>{t('games.actions.flyer')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleAnalytics(game)}
                    className="flex flex-col items-center space-y-1 text-[#6b7280] text-[10px] px-1 py-2"
                  >
                    <BarChart3Icon className="w-4 h-4" />
                    <span>{t('games.actions.analytics')}</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
                  {renderWheelPreview(game)}
                </div>
                <Button
                  onClick={() => handleEditGame(game)}
                  className="absolute top-4 right-4 bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-4 py-1.5 rounded-[10px] text-[10px] font-medium shadow-sm transition-all duration-200 min-w-[60px]"
                >
                  Edit
                </Button>
              </div>

              {/* Reduced height background area */}
              <div className="h-16 bg-gray-100 rounded-t-[12px] -mt-12 pt-12"></div>

              {/* Game Info */}
              <div className="p-3 flex-1 flex flex-col">
                <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-2 line-clamp-2">
                  {game.name}
                </h3>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="text-center">
                    <div className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-bold">
                      {game.participants}
                    </div>
                    <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                      Participants
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-bold">
                      {game.giftRedeemed}%
                    </div>
                    <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                      Gift redeemed
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-bold">
                      {game.prizes}
                    </div>
                    <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                      Prizes
                    </div>
                  </div>
                </div>

                {/* Game Link */}
                <div className="mb-3">
                  <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal mb-1">
                    Game Link :
                  </div>
                  <div className="flex items-center justify-between bg-[#f5f5f5] rounded-[6px] p-1.5">
                    <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-normal truncate">
                      {game.gameLink}
                    </span>
                    <div className="flex items-center space-x-1 ml-1">
                      <Button variant="ghost" size="sm" className="p-1 h-auto">
                        <CopyIcon 
                          className="w-3 h-3 text-[#aeafae]" 
                          onClick={() => handleCopyLink(game.gameLink)}
                        />
                      </Button>
                      <Button variant="ghost" size="sm" className="p-1 h-auto">
                        <QrCodeIcon 
                          className="w-3 h-3 text-[#aeafae]" 
                          onClick={() => handleQRCode(game)}
                        />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Status */}
                {/* Interactive Functionality: Clickable status button */}
                <button 
                  onClick={() => handleToggleGameStatus(game.id)}
                  className={`w-full text-center py-1.5 rounded-[6px] mb-3 text-[11px] [font-family:'Inter',Helvetica] font-medium transition-all duration-200 hover:opacity-80 cursor-pointer ${getStatusColor(game.status)}`}
                >
                  {getStatusText(game.status)}
                </button>

                {/* Action Buttons - 4 buttons in a single row */}
                <div className="flex items-center justify-between space-x-1 mt-auto">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewParticipants(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] text-[9px] px-1 py-3 flex-1"
                  >
                    <UsersIcon className="w-5 h-5" />
                    <span>{t('games.actions.players')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewGame(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] text-[9px] px-1 py-3 flex-1"
                  >
                    <EyeIcon className="w-5 h-5" />
                    <span>{t('games.actions.view')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleFlyerDesign(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] text-[9px] px-1 py-3 flex-1"
                  >
                    <FileTextIcon className="w-5 h-5" />
                    <span>{t('games.actions.flyer')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleAnalytics(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] text-[9px] px-1 py-3 flex-1"
                  >
                    <BarChart3Icon className="w-5 h-5" />
                    <span>{t('games.actions.analytics')}</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Copy Message */}
      {copyMessage && (
        <div className="fixed bottom-4 right-4 bg-[#C4BAD9] text-[#2d2d2d] px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in">
          {copyMessage}
        </div>
        )}

        {/* Archived Games Modal */}
        {isArchivedModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-[12px] w-full max-w-6xl h-[85vh] flex flex-col shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div>
                  <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
                    {t('games.archivedGames')}
                  </h2>
                  <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
                    {archivedGames.length} archived games
                  </p>
                </div>
                <Button 
                  variant="outline" 
                  onClick={() => setIsArchivedModalOpen(false)}
                  className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Archived Games Grid */}
              <div className="flex-1 p-6 overflow-y-auto">
                <div className="grid grid-cols-3 gap-6">
                  {archivedGames.map((game) => (
                    <Card key={game.id} className="bg-gray-50 rounded-[16px] border-0 hover:shadow-lg transition-all duration-200 h-fit">
                      <CardContent className="p-0">
                        {/* Game Preview Area */}
                        <div className="h-32 bg-gray-200 rounded-t-[16px] flex items-center justify-center relative overflow-hidden opacity-75">
                          {renderWheelPreview(game)}
                          <div className="absolute top-2 left-2 bg-gray-600 text-white px-2 py-1 rounded text-[10px] font-medium">
                            Archived
                          </div>
                        </div>

                        {/* Game Info */}
                        <div className="p-4">
                          <h3 className="text-[#595959] text-[17px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                            {game.name}
                          </h3>

                          {/* Stats */}
                          <div className="grid grid-cols-3 gap-3 mb-3">
                            <div className="text-center">
                              <div className="text-[#595959] text-[19px] [font-family:'Inter',Helvetica] font-bold">
                                {game.participants}
                              </div>
                              <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                                Participants
                              </div>
                            </div>
                            <div className="text-center">
                              <div className="text-[#595959] text-[19px] [font-family:'Inter',Helvetica] font-bold">
                                {game.giftRedeemed}%
                              </div>
                              <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                                Gift redeemed
                              </div>
                            </div>
                            <div className="text-center">
                              <div className="text-[#595959] text-[19px] [font-family:'Inter',Helvetica] font-bold">
                                {game.prizes}
                              </div>
                              <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                                Prizes
                              </div>
                            </div>
                          </div>

                          {/* Archived Date */}
                          <div className="mb-3">
                            <div className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal mb-1">
                              Archived on: {new Date(game.archivedDate).toLocaleDateString()}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center justify-between space-x-2">
                            <Button 
                              onClick={() => handleReactivateGame(game)}
                              className="flex-1 bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] text-[11px] px-2 py-2 rounded-lg font-medium"
                            >
                              {t('games.reactivate')}
                            </Button>
                            <Button 
                              onClick={() => handleEditGame(game)}
                              variant="outline"
                              className="flex-1 border-gray-300 text-[#595959] hover:bg-gray-50 text-[11px] px-2 py-2 rounded-lg"
                            >
                              {t('games.edit')}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Modals */}
      <GameEditor
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        gameData={editingGame}
        isCreating={isCreating}
      />
      
      <ParticipantsList
        isOpen={isParticipantsOpen}
        onClose={() => setIsParticipantsOpen(false)}
        gameData={editingGame}
      />
      
      <GamePreview
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        gameData={editingGame}
      />
      
      <FlyerDesigner
        isOpen={isFlyerOpen}
        onClose={() => setIsFlyerOpen(false)}
        gameData={editingGame}
      />
      
      <QRCodeModal
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        gameData={editingGame}
      />
      
      <GameAnalytics
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        gameData={editingGame}
      />
      
      <BusinessCustomization
        isOpen={isCustomizationOpen}
        onClose={() => setIsCustomizationOpen(false)}
        businessData={editingGame}
      />
    </>
  );
};