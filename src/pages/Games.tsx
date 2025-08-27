import React, { useState } from "react";
import { PlusIcon, CopyIcon, QrCodeIcon, Edit3, Archive, X } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { useLanguage } from "../contexts/LanguageContext";
import { useTheme } from "../contexts/ThemeContext";
import { GameEditor } from "../components/GameEditor/GameEditor";
import { ParticipantsList } from "../components/ParticipantsList/ParticipantsList";
import { GamePreview } from "../components/GamePreview/GamePreview";
import { FlyerDesigner } from "../components/FlyerDesigner/FlyerDesigner";
import { QRCodeModal } from "../components/QRCodeModal/QRCodeModal.tsx";
import { GameAnalytics } from "../components/GameAnalytics/GameAnalytics";
import { BusinessCustomization } from "../components/BusinessCustomization/BusinessCustomization";
import { GameDisclaimer } from "../components/GameDisclaimer/GameDisclaimer";
import { FortuneWheelGame } from "../components/FortuneWheelGame/FortuneWheelGame";
import { Palette } from "lucide-react";

export const Games = (): JSX.Element => {
  const { t } = useLanguage();
  const { currentTheme } = useTheme();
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
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(false);
  const [selectedGameForDisclaimer, setSelectedGameForDisclaimer] = useState(null);
  const [isFortuneWheelOpen, setIsFortuneWheelOpen] = useState(false);
  const [autoOpenFlyer, setAutoOpenFlyer] = useState(false);
  const [newlyCreatedGame, setNewlyCreatedGame] = useState(null);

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
    {
      id: "7",
      name: "Quiz Mystère", 
      participants: 112,
      giftRedeemed: 88,
      prizes: 5,
      gameLink: "https://zp1v56uxy8rdx5ypatb...",
      get status() { return gameStatuses["7"] || "active"; },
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

  // Fonction pour gérer la création réussie d'un jeu
  const handleGameCreated = (gameData: any) => {
    // Ajouter le nouveau jeu à la liste
    const newGame = {
      ...gameData,
      participants: 0,
      giftRedeemed: 0,
      prizes: gameData.prizes?.length || 6,
      gameLink: `https://zp1v56uxy8rdx5ypatb${Math.random().toString(36).substr(2, 9)}...`,
    };
    
    setGames(prev => [newGame, ...prev]);
    setGameStatuses(prev => ({
      ...prev,
      [newGame.id]: "active"
    }));
    
    // Fermer l'éditeur
    setIsEditorOpen(false);
    
    // Lancer automatiquement le popup de flyer après un court délai
    setTimeout(() => {
      setNewlyCreatedGame(newGame);
      setEditingGame(newGame);
      setAutoOpenFlyer(true);
      setIsFlyerOpen(true);
    }, 500);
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
    // Open the Fortune Wheel Game directly
    setEditingGame(game);
    setIsFortuneWheelOpen(true);
  };

  const handleStartGameFromDisclaimer = () => {
    if (selectedGameForDisclaimer) {
      setEditingGame(selectedGameForDisclaimer);
      setIsPreviewOpen(true);
    }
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

  // Function to get game colors based on game ID
  const getGameColors = (gameId: number) => {
    const colorSchemes = [
      { primary: '#DC2626', secondary: '#EF4444' }, // Red
      { primary: '#2563EB', secondary: '#3B82F6' }, // Blue  
      { primary: '#059669', secondary: '#10B981' }, // Green
      { primary: '#7C3AED', secondary: '#8B5CF6' }, // Purple
      { primary: '#EA580C', secondary: '#F97316' }, // Orange
      { primary: '#DB2777', secondary: '#EC4899' }, // Pink
    ];
    return colorSchemes[(gameId - 1) % colorSchemes.length];
  };

  // Function to render wheel preview
  const renderWheelPreview = (game: any, gameId: number) => {
    const centerX = 130;
    const centerY = 130;
    const radius = 110;
    const anglePerSegment = 360 / 6;
    const prizes = ["GAIN 1", "GAIN 2", "GAIN 3", "GAIN 4", "GAIN 5", "GAIN 6"];
    const colors = getGameColors(gameId);

    return (
      <div className="w-full h-full flex items-center justify-center">
        <svg width="260" height="260" className="drop-shadow-2xl">
          <defs>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <radialGradient id="bulbGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFD700" stopOpacity="1"/>
              <stop offset="50%" stopColor="#FFA500" stopOpacity="0.9"/>
              <stop offset="100%" stopColor="#FF8C00" stopOpacity="0.7"/>
            </radialGradient>
            <linearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFD700"/>
              <stop offset="50%" stopColor="#FFA500"/>
              <stop offset="100%" stopColor="#FF8C00"/>
            </linearGradient>
          </defs>

          {/* Outer golden ring */}
          <circle cx={centerX} cy={centerY} r={radius + 25} fill="url(#goldRing)" stroke="#B8860B" strokeWidth="3" />
          <circle cx={centerX} cy={centerY} r={radius + 12} fill="#8B4513" stroke="#654321" strokeWidth="2" />
          
          {/* Golden bulbs around the rim - 28 bulbs */}
          {[...Array(28)].map((_, i) => {
            const angle = (i * 12.86) * (Math.PI / 180); // 28 bulbs
            const circleRadius = radius + 18;
            const x = centerX + circleRadius * Math.cos(angle);
            const y = centerY + circleRadius * Math.sin(angle);
            return (
              <g key={i}>
                {/* Glow effect */}
                <circle
                  cx={x}
                  cy={y}
                  r="9"
                  fill="url(#bulbGradient)"
                  filter="url(#glow)"
                  opacity="0.9"
                />
                {/* Main bulb */}
                <circle
                  cx={x}
                  cy={y}
                  r="6"
                  fill="#FFD700"
                  stroke="#B8860B"
                  strokeWidth="1"
                />
                {/* Highlight */}
                <circle
                  cx={x - 1.5}
                  cy={y - 1.5}
                  r="2.5"
                  fill="#FFFFFF"
                  opacity="0.8"
                />
              </g>
            );
          })}
        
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

            // Alternating colors: red and white like in the image
            const segmentColor = index % 2 === 0 ? '#DC143C' : '#FFFFFF';

            // Calculate text position
            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                  stroke="#000000"
                  strokeWidth="2"
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="12"
                  fill={segmentColor === '#FFFFFF' ? '#000000' : '#FFFFFF'}
                  fontWeight="bold"
                  fontFamily="Arial, sans-serif"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize}
                </text>
              </g>
            );
          })}
          
          {/* Center black circle */}
          <circle cx={centerX} cy={centerY} r="15" fill="#000000" />
          
          {/* Yellow pointer at top */}
          <g transform={`translate(${centerX}, ${centerY - radius - 18})`}>
            <polygon
              points="-10,0 10,0 0,18"
              fill="#FFD700"
              stroke="#B8860B"
              strokeWidth="1"
            />
          </g>
        </svg>
      </div>
    );
  };
                key={i}
                cx={x}
                cy={y}
                r="4"
                fill="#FFD700"
                stroke="#B8860B"
                strokeWidth="0.5"
              />
            );
          })}
        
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

            const segmentColor = index % 2 === 0 ? colors.primary : '#F5F5F5';

            // Calculate text position
            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="12"
                  fill={segmentColor === '#F5F5F5' ? '#333' : '#FFF'}
                  fontWeight="bold"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize}
                </text>
              </g>
            );
          })}
          
          {/* Center golden circle - detailed */}
          <circle cx={centerX} cy={centerY} r="20" fill="#FFD700" stroke="#B8860B" strokeWidth="1" />
          <circle cx={centerX} cy={centerY} r="15" fill="#FFA500" />
          <circle cx={centerX} cy={centerY} r="10" fill="#FFD700" />
          
          {/* Pointer */}
          {/* Pointer - Top position pointing down */}
          <g transform={`translate(${centerX}, ${centerY - radius - 15})`}>
            <polygon
              points="-12,20 12,20 0,0"
              fill="#FFFFFF"
              stroke="#B8860B"
              strokeWidth="1"
            />
            <polygon
              points="-10,18 10,18 0,2"
              fill="#DC2626"
            />
          </g>
        </svg>
      </div>
    );
  };

  return (
    <>
      <div className="w-full h-full flex gap-6">
        {/* Main Content */}
      <div 
        className="flex-1 bg-theme-gradient rounded-[25px] shadow-xl p-6 min-h-[calc(100vh-32px)]"
      >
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
              className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4 mr-2" />
              {t('games.createGame')}
            </Button>
          </div>
        </div>
      </header>

      {/* Games Grid */}
      <div className="relative">
        <div className="grid grid-cols-4 gap-3 mt-8 pb-4 px-3 flex-1 content-center">
        {games.map((game) => (
          <div key={game.id} className="relative flex flex-col items-center">
            {/* Wheel Background */}
            <div className="w-72 h-72 flex items-center justify-center relative z-0 mb-[-160px]">
              <div className="w-full h-full flex items-center justify-center">
                {renderWheelPreview(game, parseInt(game.id))}
              </div>
            </div>
            
            {/* White Card Content */}
            <Card className="bg-white rounded-[16px] border-0 hover:shadow-lg transition-all duration-200 w-full pt-2 pb-4 px-2 relative z-20 -mt-200">
              <CardContent className="px-6 pt-0 pb-[10px] flex-1 flex flex-col">
                {/* Title with Edit Button */}
                <div className="flex items-center mb-0.5">
                  <h3 className="text-[#2d2d2d] text-[17px] [font-family:'Inter',Helvetica] font-semibold truncate">
                    {game.name}
                  </h3>
                  <div className="ml-auto pl-4">
                    <Button
                      onClick={() => handleEditGame(game)}
                      className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary px-6 py-1 rounded-[25px] text-[10px] font-medium shadow-sm transition-all duration-200 flex-shrink-0 h-6"
                    >
                      Edit
                    </Button>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-1 mb-1">
                  <div className="text-center">
                    <div className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-bold">
                      {game.participants}
                    </div>
                    <div className="text-[#9ca3af] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                      Participants
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-bold">
                      {game.giftRedeemed}%
                    </div>
                    <div className="text-[#9ca3af] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                      Gift redeemed
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-bold">
                      {game.prizes}
                    </div>
                    <div className="text-[#9ca3af] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                      Prizes
                    </div>
                  </div>
                </div>

                {/* Game Link */}
                <div className="mb-1">
                  <div className="text-[#9ca3af] text-[13px] [font-family:'Inter',Helvetica] font-normal mb-1">
                    Game Link :
                  </div>
                  <div className="flex items-center justify-between bg-[#f8f9fa] rounded-[6px] p-1">
                    <span className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal truncate">
                      {game.gameLink}
                    </span>
                    <div className="flex items-center space-x-1 ml-1">
                      <Button variant="ghost" size="sm" className="p-0.5 h-auto hover:bg-gray-200 rounded">
                        <CopyIcon
                          className="w-2.5 h-2.5 text-[#6b7280]"
                          onClick={() => handleCopyLink(game.gameLink)}
                        />
                      </Button>
                      <Button 
                        variant="ghost" 
                        className="p-0.5 h-auto hover:bg-gray-200 rounded"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQRCode(game);
                        }}
                      >
                        <QrCodeIcon className="w-2.5 h-2.5 text-[#6b7280]" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Status */}
                {/* Interactive Functionality: Clickable status button */}
                <button 
                  onClick={() => handleToggleGameStatus(game.id)}
                  className={`w-full text-center py-1 rounded-[25px] my-2 text-[12px] [font-family:'Inter',Helvetica] font-medium transition-all duration-200 hover:opacity-80 cursor-pointer ${getStatusColor(game.status)}`}
                >
                  {getStatusText(game.status)}
                </button>

                {/* Action Buttons */}
                <div className="flex items-center justify-between space-x-0.5 mt-auto pt-3">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewParticipants(game)}
                    className="group flex flex-col items-center space-y-1 text-[#6b7280] text-[8px] px-0.5 py-1 flex-1 hover:text-[#2d2d2d] transition-all duration-300 mt-2 hover:bg-transparent"
                  >
                    <img 
                      src="/players.png" 
                      alt="Players" 
                      className="w-8 h-8 transition-all duration-300 group-hover:transform group-hover:-translate-y-2 group-hover:scale-110 group-hover:drop-shadow-lg"
                    />
                    <span>{t('games.players')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleViewGame(game)}
                    className="group flex flex-col items-center space-y-1 text-[#6b7280] text-[8px] px-0.5 py-1 flex-1 hover:text-[#2d2d2d] transition-all duration-300 mt-2 hover:bg-transparent"
                  >
                    <img 
                      src="/preview.png" 
                      alt="Preview" 
                      className="w-8 h-8 transition-all duration-300 group-hover:transform group-hover:-translate-y-2 group-hover:scale-110 group-hover:drop-shadow-lg"
                    />
                    <span>{t('games.view')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleFlyerDesign(game)}
                    className="group flex flex-col items-center space-y-1 text-[#6b7280] text-[8px] px-0.5 py-1 flex-1 hover:text-[#2d2d2d] transition-all duration-300 mt-2 hover:bg-transparent"
                  >
                    <img 
                      src="/flyer.png" 
                      alt="Flyer" 
                      className="w-8 h-8 transition-all duration-300 group-hover:transform group-hover:-translate-y-2 group-hover:scale-110 group-hover:drop-shadow-lg"
                    />
                    <span>{t('games.flyer')}</span>
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleAnalytics(game)}
                    className="group flex flex-col items-center space-y-1 text-[#6b7280] text-[8px] px-0.5 py-1 flex-1 hover:text-[#2d2d2d] transition-all duration-300 mt-2 hover:bg-transparent"
                  >
                    <img 
                      src="/stats.png" 
                      alt="Analytics" 
                      className="w-8 h-8 transition-all duration-300 group-hover:transform group-hover:-translate-y-2 group-hover:scale-110 group-hover:drop-shadow-lg"
                    />
                    <span>{t('games.analytics')}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
        </div>
        
        {/* Bouton "Voir plus" aligné centré avec le 4ème jeu */}
        <div className="flex justify-center mt-[-200px] ml-[calc(75%)] relative z-30">
          <Button 
            onClick={() => setIsArchivedModalOpen(true)}
            className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm transition-all duration-200 flex items-center"
          >
            <Archive className="w-4 h-4 mr-2" />
            Voir plus
          </Button>
        </div>
      </div>

      {/* Copy Message */}
      {copyMessage && (
        <div 
          className="fixed bottom-4 right-4 bg-theme-primary text-theme-text px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in"
        >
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
                          {renderWheelPreview(game, parseInt(game.id))}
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
                              className="flex-1 bg-theme-primary hover:bg-theme-primary-hover text-theme-text text-[11px] px-2 py-2 rounded-[25px] font-medium"
                            >
                              {t('games.reactivate')}
                            </Button>
                            <Button 
                              onClick={() => handleEditGame(game)}
                              variant="outline"
                              className="flex-1 border-gray-300 text-[#595959] hover:bg-gray-50 text-[11px] px-2 py-2 rounded-[25px]"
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
        onGameCreated={handleGameCreated}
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
        onClose={() => {
          setIsFlyerOpen(false);
          // Reset de l'état auto-open après fermeture
          setAutoOpenFlyer(false);
          setNewlyCreatedGame(null);
        }}
        gameData={editingGame}
        isAutoOpened={autoOpenFlyer}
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
      
      <GameDisclaimer
        isOpen={isDisclaimerOpen}
        onClose={() => {
          setIsDisclaimerOpen(false);
          setSelectedGameForDisclaimer(null);
        }}
        gameData={selectedGameForDisclaimer}
        onStartGame={handleStartGameFromDisclaimer}
      />
      
      <FortuneWheelGame
        isOpen={isFortuneWheelOpen}
        onClose={() => setIsFortuneWheelOpen(false)}
        gameData={editingGame}
      />
    </>
  );
};