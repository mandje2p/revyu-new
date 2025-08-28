import React, { useState, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Plus, Trash2, Settings, Save, Eye, Edit3, RotateCcw, Palette, Upload, Image, Sparkles, Target, Gift, TrendingUp, Users } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";

interface Prize {
  id: string;
  name: string;
  type: 'percentage' | 'fixed';
  value: string;
  probability: number;
}

interface GameEditorProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isCreating?: boolean;
  onGameCreated?: (gameData: any) => void;
}

export const GameEditor: React.FC<GameEditorProps> = ({ 
  isOpen, 
  onClose, 
  gameData, 
  isCreating = false,
  onGameCreated
}) => {
  const { t, availableLanguages } = useLanguage();
  const [currentStep, setCurrentStep] = useState(1);
  const [gameSettings, setGameSettings] = useState({
    name: gameData?.name || "New Wheel Game",
    description: gameData?.description || "",
    pageTitle: gameData?.pageTitle || "Spin & Win Amazing Prizes!",
    pageSubtitle: gameData?.pageSubtitle || "Play our game and discover incredible rewards",
    pageBanner: gameData?.pageBanner || null,
    pageBannerPreview: gameData?.pageBannerPreview || "",
    pageLanguage: gameData?.pageLanguage || 'default',
    useCustomLanguage: gameData?.useCustomLanguage || false,
    pageTitle: gameData?.pageTitle || "Spin & Win Amazing Prizes!",
    pageSubtitle: gameData?.pageSubtitle || "Play our game and discover incredible rewards",
    pageBanner: gameData?.pageBanner || null,
    pageBannerPreview: gameData?.pageBannerPreview || "",
    pageLanguage: gameData?.pageLanguage || 'default',
    useCustomLanguage: gameData?.useCustomLanguage || false,
    segments: gameData?.segments || 6,
    wheelColor1: '#DC2626',
    wheelColor2: '#FFFFFF',
    ringColor: '#DC143C',
    prizes: gameData?.prizes || [
      { id: '1', name: '10% Discount', type: 'percentage', value: '10', probability: 20 },
      { id: '2', name: 'Free Coffee', type: 'fixed', value: 'Free Coffee', probability: 15 },
      { id: '3', name: '5% Discount', type: 'percentage', value: '5', probability: 25 },
      { id: '4', name: 'Try Again', type: 'fixed', value: 'Try Again', probability: 30 },
      { id: '5', name: '20% Discount', type: 'percentage', value: '20', probability: 8 },
      { id: '6', name: 'Free Dessert', type: 'fixed', value: 'Free Dessert', probability: 2 },
    ],
    wheelSettings: {
      spinDuration: 3000,
      spinSound: true,
      winSound: true,
      animation: 'smooth',
    },
    reviewPrompt: "Please leave us a Google review to claim your prize!",
    googleReviewLink: "",
    businessInfo: {
      name: "Restaurant Le Gourmet",
      googlePlaceId: "",
    }
  });

  const segmentOptions = [2, 4, 6, 8, 10, 12];
  const bannerInputRef = useRef<HTMLInputElement>(null);
  
  // Color templates for wheel configuration
  const colorTemplates = [
    { 
      name: 'Classic Red', 
      wheelColor1: '#DC2626', 
      ringColor: '#DC143C',
      gradient: 'linear-gradient(135deg, #DC2626 0%, #DC143C 100%)'
    },
    { 
      name: 'Ocean Blue', 
      wheelColor1: '#2563EB', 
      ringColor: '#1E40AF',
      gradient: 'linear-gradient(135deg, #2563EB 0%, #1E40AF 100%)'
    },
    { 
      name: 'Forest Green', 
      wheelColor1: '#059669', 
      ringColor: '#047857',
      gradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)'
    },
    { 
      name: 'Royal Purple', 
      wheelColor1: '#7C3AED', 
      ringColor: '#6D28D9',
      gradient: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)'
    },
    { 
      name: 'Sunset Orange', 
      wheelColor1: '#EA580C', 
      ringColor: '#DC2626',
      gradient: 'linear-gradient(135deg, #EA580C 0%, #DC2626 100%)'
    }
  ];

  // Synchroniser les prizes avec le nombre de segments
  useEffect(() => {
    const currentPrizes = [...gameSettings.prizes];
    
    if (gameSettings.segments > currentPrizes.length) {
      // Ajouter des prizes
      for (let i = currentPrizes.length; i < gameSettings.segments; i++) {
        currentPrizes.push({
          id: `${i + 1}`,
          name: `Prize ${i + 1}`,
          type: 'fixed',
          value: 'New Prize',
          probability: Math.floor(100 / gameSettings.segments),
        });
      }
    } else if (gameSettings.segments < currentPrizes.length) {
      // Supprimer des prizes
      currentPrizes.splice(gameSettings.segments);
    }

    setGameSettings(prev => ({
      ...prev,
      prizes: currentPrizes
    }));
  }, [gameSettings.segments]);

  if (!isOpen) return null;

  const updateSegments = (newSegmentCount: number) => {
    setGameSettings(prev => ({
      ...prev,
      segments: newSegmentCount
    }));
  };

  const updatePrize = (index: number, field: string, value: any) => {
    const updatedPrizes = [...gameSettings.prizes];
    updatedPrizes[index] = { ...updatedPrizes[index], [field]: value };
    setGameSettings({ ...gameSettings, prizes: updatedPrizes });
  };

  const getTotalProbability = () => {
    return gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0);
  };

  const redistributeProbabilities = () => {
    const equalProbability = Math.floor(100 / gameSettings.prizes.length);
    const remainder = 100 - (equalProbability * gameSettings.prizes.length);
    
    const updatedPrizes = gameSettings.prizes.map((prize, index) => ({
      ...prize,
      probability: equalProbability + (index < remainder ? 1 : 0)
    }));
    
    setGameSettings({ ...gameSettings, prizes: updatedPrizes });
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      alert('Please upload a valid image file (PNG, JPG)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setGameSettings(prev => ({
        ...prev,
        pageBanner: file,
        pageBannerPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveBanner = () => {
    setGameSettings(prev => ({
      ...prev,
      pageBanner: null,
      pageBannerPreview: ""
    }));
  };

  const applyColorTemplate = (template: any) => {
    setGameSettings(prev => ({
      ...prev,
      wheelColor1: template.wheelColor1,
      ringColor: template.ringColor
    }));
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      alert('Please upload a valid image file (PNG, JPG)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setGameSettings(prev => ({
        ...prev,
        pageBanner: file,
        pageBannerPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveBanner = () => {
    setGameSettings(prev => ({
      ...prev,
      pageBanner: null,
      pageBannerPreview: ""
    }));
    if (bannerInputRef.current) {
      bannerInputRef.current.value = "";
    }
  };

  const handleSaveGame = () => {
    try {
      // Validation des données du jeu
      if (!gameSettings.name.trim()) {
        alert('Le nom du jeu est requis');
        return;
      }

      if (currentStep === 4 && getTotalProbability() !== 100) {
        alert('Les probabilités doivent totaliser 100%');
        return;
      }

      // Simulation de la sauvegarde (remplacer par votre API)
      console.log('Saving game settings:', gameSettings);
      
      // Si c'est une création de jeu, déclencher le callback
      if (isCreating && onGameCreated) {
        const newGameData = {
          ...gameSettings,
          id: Date.now().toString(), // ID temporaire
          createdAt: new Date().toISOString(),
          status: 'active'
        };
        
        // Déclencher le callback avec les données du nouveau jeu
        onGameCreated(newGameData);
      } else {
        // Pour les modifications, juste fermer l'éditeur
        onClose();
      }
      
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      alert('Erreur lors de la sauvegarde du jeu');
    }
  };

  const handleNextStep = () => {
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    } else if (currentStep === 4) {
      handleSaveGame();
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const renderWheelPreview = () => {
    const centerX = 120;
    const centerY = 120;
    const radius = 90;
    const anglePerSegment = 360 / gameSettings.segments;

    return (
      <div className="flex justify-center">
        <div className="relative">
          <svg width="240" height="240">
            {/* Outer decorative border with golden circles */}
            <circle cx={centerX} cy={centerY} r={radius + 15} fill={gameSettings.ringColor || '#DC143C'} stroke="#B8860B" strokeWidth="2" />
            
            {/* Golden decorative circles around the border */}
            {[...Array(16)].map((_, i) => {
              const angle = (i * 22.5) * (Math.PI / 180); // 16 circles, 22.5 degrees apart
              const circleRadius = radius + 12;
              const x = centerX + circleRadius * Math.cos(angle);
              const y = centerY + circleRadius * Math.sin(angle);
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r="3"
                  fill="#FFD700"
                  stroke="#B8860B"
                  strokeWidth="0.5"
                />
              );
            })}
            
            {gameSettings.prizes.map((prize, index) => {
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

              const segmentColor = index % 2 === 0 ? gameSettings.wheelColor1 : '#F5F5F5';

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
                    {prize.name === "Try Again" ? "PERDU" : "🎁"}
                  </text>
                </g>
              );
            })}
            
            {/* Center golden circle - detailed */}
            <circle cx={centerX} cy={centerY} r="15" fill="#FFD700" stroke="#B8860B" strokeWidth="1" />
            <circle cx={centerX} cy={centerY} r="12" fill="#FFA500" />
            <circle cx={centerX} cy={centerY} r="8" fill="#FFD700" />
          </svg>
          
          {/* Pointer */}
          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 z-10">
            <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[25px] border-l-transparent border-r-transparent border-t-white drop-shadow-lg"></div>
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[20px] border-l-transparent border-r-transparent border-t-red-600"></div>
          </div>
        </div>
      </div>
    );
  };

  const renderStep1 = () => (
    <div className="text-center max-w-2xl mx-auto">
      <div className="w-20 h-20 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-6">
        <Sparkles className="w-10 h-10 text-[#7C3AED]" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[32px] font-bold mb-6">
        {isCreating ? 'Créer un Nouveau Jeu' : 'Modifier le Jeu'}
      </h2>
      
      <p className="text-[#6b7280] text-[18px] leading-relaxed mb-8">
        {isCreating 
          ? 'Configurez les informations de base de votre jeu interactif pour engager vos clients.'
          : `Modifiez les paramètres de "${gameSettings.name}" pour optimiser l'engagement.`
        }
      </p>

      {/* Benefits Grid */}
      <div className="grid grid-cols-3 gap-6 mb-8">
        <div className="text-center p-6 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200">
          <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Users className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
            Plus d'Engagement
          </h4>
          <p className="text-[#6b7280] text-[12px] leading-relaxed">
            Augmentez l'interaction client jusqu'à 400%
          </p>
        </div>

        <div className="text-center p-6 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200">
          <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
            Meilleurs Avis
          </h4>
          <p className="text-[#6b7280] text-[12px] leading-relaxed">
            Collectez 300% plus d'avis Google positifs
          </p>
        </div>

        <div className="text-center p-6 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200">
          <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Gift className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
            Fidélisation Client
          </h4>
          <p className="text-[#6b7280] text-[12px] leading-relaxed">
            Créez une expérience mémorable et ludique
          </p>
        </div>
      </div>

      {/* Game Info Form */}
      <div className="bg-white rounded-xl p-6 shadow-lg">
        <div className="space-y-6">
          <div>
            <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3 text-left">
              Nom du Jeu *
            </label>
            <input
              type="text"
              value={gameSettings.name}
              onChange={(e) => setGameSettings({ ...gameSettings, name: e.target.value })}
              className="w-full p-4 border-2 border-gray-300 rounded-xl text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
              placeholder="Ex: Roue de la Fortune Magique"
            />
          </div>
          
          <div>
            <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3 text-left">
              Description
            </label>
            <textarea
              value={gameSettings.description}
              onChange={(e) => setGameSettings({ ...gameSettings, description: e.target.value })}
              rows={3}
              className="w-full p-4 border-2 border-gray-300 rounded-xl text-[#2d2d2d] text-[16px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
              placeholder="Décrivez votre jeu et son objectif..."
            />
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="text-center max-w-4xl mx-auto">
      <div className="w-20 h-20 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-6">
        <Settings className="w-10 h-10 text-[#7C3AED]" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[32px] font-bold mb-6">
        Configuration de la Roue
      </h2>
      
      <p className="text-[#6b7280] text-[18px] leading-relaxed mb-8">
        Personnalisez l'apparence et le comportement de votre roue de la fortune.
      </p>

      <div className="grid grid-cols-2 gap-8">
        {/* Left Column - Settings */}
        <div className="space-y-6">
          {/* Color Templates */}
          <div className="bg-white rounded-xl p-6 shadow-lg">
            <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4 text-left">
              Thèmes de Couleurs
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {colorTemplates.map((template, index) => (
                <button
                  key={index}
                  onClick={() => applyColorTemplate(template)}
                  className="relative h-16 rounded-lg overflow-hidden border-2 border-gray-300 hover:border-[#C4BAD9] transition-colors group"
                  style={{ background: template.gradient }}
                >
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300" />
                  <div className="absolute bottom-1 left-1 right-1">
                    <div className="bg-white bg-opacity-90 rounded px-2 py-1">
                      <span className="text-[10px] font-medium text-gray-800 block truncate">
                        {template.name}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Segments */}
          <div className="bg-white rounded-xl p-6 shadow-lg">
            <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4 text-left">
              Nombre de Segments
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {segmentOptions.map((option) => (
                <button
                  key={option}
                  onClick={() => updateSegments(option)}
                  className={`p-3 rounded-lg border-2 transition-colors text-[16px] font-semibold ${
                    gameSettings.segments === option
                      ? 'border-[#C4BAD9] bg-[#C4BAD9] text-[#2d2d2d]'
                      : 'border-gray-300 text-[#6b7280] hover:border-[#C4BAD9]'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Colors */}
          <div className="bg-white rounded-xl p-6 shadow-lg">
            <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4 text-left">
              Couleurs Personnalisées
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Couleur de l'Anneau
                </label>
                <input
                  type="color"
                  value={gameSettings.ringColor || '#DC143C'}
                  onChange={(e) => setGameSettings({ ...gameSettings, ringColor: e.target.value })}
                  className="w-full h-12 rounded-lg border border-gray-300 cursor-pointer"
                />
              </div>
              
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Couleur de la Roue
                </label>
                <input
                  type="color"
                  value={gameSettings.wheelColor1}
                  onChange={(e) => setGameSettings({ ...gameSettings, wheelColor1: e.target.value })}
                  className="w-full h-12 rounded-lg border border-gray-300 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Preview */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4 text-center">
            Aperçu en Temps Réel
          </h3>
          {renderWheelPreview()}
          
          <div className="mt-6 space-y-2 text-center">
            <div className="text-[#6b7280] text-[12px] font-medium">Informations:</div>
            <div className="text-[#2d2d2d] text-[14px] font-semibold">{gameSettings.name}</div>
            <div className="text-[#6b7280] text-[12px]">{gameSettings.segments} segments</div>
            <div className="text-[#6b7280] text-[12px]">{gameSettings.prizes.length} prix configurés</div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="text-center max-w-6xl mx-auto">
      <div className="w-20 h-20 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-6">
        <Gift className="w-10 h-10 text-[#7C3AED]" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[32px] font-bold mb-6">
        Configuration des Prix
      </h2>
      
      <p className="text-[#6b7280] text-[18px] leading-relaxed mb-8">
        Définissez les prix attractifs et leurs probabilités pour maximiser l'engagement.
      </p>

      <div className="bg-white rounded-xl p-6 shadow-lg">
        <div className="flex items-center justify-between mb-6">
          <div className="text-left">
            <h3 className="text-[#2d2d2d] text-[20px] font-semibold mb-1">
              Prix et Probabilités
            </h3>
            <p className="text-[#6b7280] text-[14px]">
              Configurez {gameSettings.segments} prix pour votre roue
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-[#6b7280] text-[16px] font-medium">
              Total: <span className={getTotalProbability() === 100 ? 'text-green-600' : 'text-red-600'}>{getTotalProbability()}%</span>
            </span>
            <Button
              onClick={redistributeProbabilities}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-4 py-2 rounded-lg font-medium"
            >
              Équilibrer Auto
            </Button>
          </div>
        </div>

        <div className="space-y-4 max-h-96 overflow-y-auto">
          {gameSettings.prizes.map((prize, index) => (
            <div key={prize.id} className="border-2 border-gray-200 rounded-xl p-4 bg-gray-50 hover:bg-gray-100 transition-colors">
              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-1 text-center">
                  <div className="w-8 h-8 bg-[#C4BAD9] rounded-full flex items-center justify-center">
                    <span className="text-[#2d2d2d] text-[14px] font-bold">#{index + 1}</span>
                  </div>
                </div>
                
                <div className="col-span-4">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Nom du Prix</label>
                  <input
                    type="text"
                    value={prize.name}
                    onChange={(e) => updatePrize(index, 'name', e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder="Ex: 10% de réduction"
                  />
                </div>

                <div className="col-span-2">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Type</label>
                  <select
                    value={prize.type}
                    onChange={(e) => updatePrize(index, 'type', e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                  >
                    <option value="percentage">% Réduction</option>
                    <option value="fixed">Prix Fixe</option>
                  </select>
                </div>

                <div className="col-span-3">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Valeur</label>
                  <input
                    type="text"
                    value={prize.value}
                    onChange={(e) => updatePrize(index, 'value', e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder={prize.type === 'percentage' ? '10' : 'Café gratuit'}
                  />
                </div>

                <div className="col-span-2">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Probabilité (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={prize.probability}
                    onChange={(e) => updatePrize(index, 'probability', parseInt(e.target.value) || 0)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {getTotalProbability() !== 100 && (
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-yellow-800 text-[14px] font-medium">
              ⚠️ Les probabilités doivent totaliser exactement 100% pour sauvegarder le jeu.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-[#C4BAD9] to-[#B8A8D1] rounded-full flex items-center justify-center">
              {isCreating ? <Plus className="w-6 h-6 text-white" /> : <Edit3 className="w-6 h-6 text-white" />}
            </div>
            <div>
              <h2 className="text-[#2d2d2d] text-[24px] font-bold">
                {isCreating ? 'Créer un Nouveau Jeu' : 'Modifier le Jeu'}
              </h2>
              <p className="text-[#6b7280] text-[14px] mt-1">
                Étape {currentStep} sur 3 - {currentStep === 1 ? 'Informations de base' : currentStep === 2 ? 'Configuration de la roue' : 'Prix et probabilités'}
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            onClick={onClose} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5 text-gray-500" />
          </Button>
        </div>

        {/* Progress Bar */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-2">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                  currentStep >= step 
                    ? 'bg-[#C4BAD9] text-[#2d2d2d]' 
                    : 'bg-gray-200 text-gray-500'
                }`}>
                  {step}
                </div>
                {step < 3 && <div className={`flex-1 h-1 mx-4 rounded-full ${
                  currentStep > step ? 'bg-[#C4BAD9]' : 'bg-gray-200'
                }`} />}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button
            onClick={handlePrevStep}
            disabled={currentStep === 1}
            variant="outline"
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 px-6 py-3 rounded-[25px] disabled:opacity-50"
          >
            Précédent
          </Button>
          
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 4
          </div>
          
          <Button
            onClick={handleNextStep}
            disabled={currentStep === 4 && getTotalProbability() !== 100}
            className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-[25px] font-semibold text-[16px] transition-all duration-200 disabled:opacity-50"
          >
            {currentStep === 4 ? (
              <>
                <Save className="w-5 h-5 mr-2" />
                {isCreating ? 'Créer le Jeu' : 'Sauvegarder'}
              </>
            ) : currentStep === 3 ? (
              'Personnaliser la Page'
            ) : currentStep === 2 ? (
              'Configurer les Prix'
            ) : (
              'Suivant'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};