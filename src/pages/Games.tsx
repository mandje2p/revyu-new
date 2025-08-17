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
    const centerX = 100;
    const centerY = 100;
    const radius = 80;
    const anglePerSegment = 360 / 6;
    
    // Différentes palettes de couleurs pour chaque jeu
    const colorPalettes = {
      "1": { 
        colors: ["#DC2626", "#FFFFFF", "#DC2626", "#FFFFFF", "#DC2626", "#FFFFFF"],
        border: "#FFD700",
        center: "#FFD700",
        prizes: ["10%", "Coffee", "5%", "Again", "20%", "Dessert"]
      },
      "2": { 
        colors: ["#2563EB", "#E5E7EB", "#2563EB", "#E5E7EB", "#2563EB", "#E5E7EB"],
        border: "#C0C0C0",
        center: "#C0C0C0",
        prizes: ["15%", "Drink", "10%", "Try", "25%", "Snack"]
      },
      "3": { 
        colors: ["#059669", "#FEF3C7", "#059669", "#FEF3C7", "#059669", "#FEF3C7"],
        border: "#CD7F32",
        center: "#CD7F32",
        prizes: ["20%", "Meal", "5%", "Spin", "30%", "Gift"]
      },
      "4": { 
        colors: ["#7C3AED", "#FCE7F3", "#7C3AED", "#FCE7F3", "#7C3AED", "#FCE7F3"],
        border: "#EC4899",
        center: "#EC4899",
        prizes: ["12%", "Tea", "8%", "Play", "18%", "Cake"]
      },
      "5": { 
        colors: ["#EA580C", "#FFF7ED", "#EA580C", "#FFF7ED", "#EA580C", "#FFF7ED"],
        border: "#F59E0B",
        center: "#F59E0B",
        prizes: ["25%", "Lunch", "15%", "Retry", "35%", "Treat"]
      },
      "6": { 
        colors: ["#0891B2", "#F0F9FF", "#0891B2", "#F0F9FF", "#0891B2", "#F0F9FF"],
        border: "#06B6D4",
        center: "#06B6D4",
        prizes: ["22%", "Dinner", "12%", "Again", "28%", "Prize"]
      }
    };
    
    const palette = colorPalettes[game.id] || colorPalettes["1"];

    return (
      <div className="w-full h-40 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-t-[16px] relative overflow-hidden">
        <svg width="200" height="200" className="drop-shadow-xl transform hover:scale-105 transition-transform duration-300">
          {/* Outer decorative border */}
          <circle cx={centerX} cy={centerY} r={radius + 6} fill={palette.border} />
          <circle cx={centerX} cy={centerY} r={radius + 3} fill={palette.center} opacity="0.8" />
        
          {palette.prizes.map((prize, index) => {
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

            const segmentColor = palette.colors[index];

          // Calculate text position
          const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.65;
          const textX = centerX + textRadius * Math.cos(textAngle);
          const textY = centerY + textRadius * Math.sin(textAngle);

          return (
            <g key={index}>
                {/* Segment shadow */}
                <path
                  d={pathData}
                  fill="rgba(0,0,0,0.1)"
                  transform="translate(2,2)"
                />
                {/* Main segment */}
              <path
              key={index}
              d={pathData}
                  stroke={palette.border}
                  strokeWidth="2"
              strokeWidth="1"
            />
                {/* Segment highlight */}
                <path
                  d={pathData}
                  fill="url(#segmentGradient)"
                  opacity="0.3"
                />
              <text
                x={textX}
                y={textY}
                textAnchor="middle"
                dominantBaseline="middle"
                  fontSize="10"
                  fill={segmentColor.includes('FFF') || segmentColor.includes('E5E') || segmentColor.includes('FEF') || segmentColor.includes('FCE') || segmentColor.includes('F0F') ? '#333' : '#FFF'}
                fontWeight="bold"
                  textShadow="1px 1px 2px rgba(0,0,0,0.3)"
                transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
              >
                  {prize}
              </text>
            </g>
          );
        })}
        
          {/* Gradient definitions */}
          <defs>
            <radialGradient id="segmentGradient" cx="50%" cy="30%" r="70%">
              <stop offset="0%" stopColor="white" stopOpacity="0.6"/>
              <stop offset="100%" stopColor="white" stopOpacity="0"/>
            </radialGradient>
            <radialGradient id="centerGradient" cx="30%" cy="30%" r="70%">
              <stop offset="0%" stopColor="white" stopOpacity="0.8"/>
              <stop offset="100%" stopColor="transparent"/>
            </radialGradient>
          </defs>
          
          {/* Center decorative circle */}
          <circle cx={centerX} cy={centerY} r="12" fill={palette.center} />
          <circle cx={centerX} cy={centerY} r="10" fill="url(#centerGradient)" />
          <circle cx={centerX} cy={centerY} r="8" fill={palette.border} opacity="0.9" />
        
          {/* Decorative pointer */}
          <polygon
            points={`${centerX},${centerY-radius-10} ${centerX-8},${centerY-radius+5} ${centerX+8},${centerY-radius+5}`}
            fill={palette.center}
            stroke="white"
            strokeWidth="2"
            filter="drop-shadow(2px 2px 4px rgba(0,0,0,0.3))"
          />
        </svg>
        
        {/* Decorative elements */}
        <div className="absolute top-2 left-2 w-3 h-3 bg-white rounded-full opacity-60"></div>
        <div className="absolute top-4 right-3 w-2 h-2 bg-white rounded-full opacity-40"></div>
        <div className="absolute bottom-3 left-4 w-2 h-2 bg-white rounded-full opacity-50"></div>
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
      <div className="grid grid-cols-4 gap-6 h-[calc(100vh-180px)] pb-6">
        {games.map((game) => (
          <Card key={game.id} className="bg-white rounded-[16px] border-0 hover:shadow-lg transition-all duration-200 h-fit flex flex-col">
            <CardContent className="p-0">
              {/* Game Wheel Preview */}
              {renderWheelPreview(game)}
              
              {/* Game Info */}
              <div className="p-4 flex-1 flex flex-col">
                {/* Title with Edit Button */}
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold line-clamp-1 flex-1 mr-2">
                    {game.name}
                  </h3>
                  <Button
                    onClick={() => handleEditGame(game)}
                    className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-3 py-1 rounded-[8px] text-[10px] font-medium shadow-sm transition-all duration-200 flex-shrink-0"
                  >
                    Edit
                  </Button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="text-center">
                    <div className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-bold">
                      {game.participants}
                    </div>
                    <div className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal">
                      Participants
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-bold">
                      {game.giftRedeemed}%
                    </div>
                    <div className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal">
                      Gift redeemed
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-bold">
                      {game.prizes}
                    </div>
                    <div className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal">
                      Prizes
                    </div>
                  </div>
                </div>

                {/* Game Link */}
                <div className="mb-4">
                  <div className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal mb-1">
                    Game Link :
                  </div>
                  <div className="flex items-center justify-between bg-[#f5f5f5] rounded-[6px] p-2">
                    <span className="text-[#595959] text-[9px] [font-family:'Inter',Helvetica] font-normal truncate">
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
                  className={`w-full text-center py-2 rounded-[6px] mb-4 text-[10px] [font-family:'Inter',Helvetica] font-medium transition-all duration-200 hover:opacity-80 cursor-pointer ${getStatusColor(game.status)}`}
                >
                  {getStatusText(game.status)}
                </button>

                {/* Action Buttons - 4 buttons in a single row */}
                <div className="flex items-center justify-between space-x-1 mt-auto pt-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewParticipants(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] hover:bg-[#f8f8f8] text-[8px] px-1 py-2 flex-1"
                  >
                    <UsersIcon className="w-4 h-4" />
                    <span>{t('games.players')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewGame(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] hover:bg-[#f8f8f8] text-[8px] px-1 py-2 flex-1"
                  >
                    <EyeIcon className="w-4 h-4" />
                    <span>{t('games.view')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleFlyerDesign(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] hover:bg-[#f8f8f8] text-[8px] px-1 py-2 flex-1"
                  >
                    <FileTextIcon className="w-4 h-4" />
                    <span>{t('games.flyer')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleAnalytics(game)}
                    className="flex flex-col items-center space-y-1 text-[#595959] hover:bg-[#f8f8f8] text-[8px] px-1 py-2 flex-1"
                  >
                    <BarChart3Icon className="w-4 h-4" />
                    <span>{t('games.analytics')}</span>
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