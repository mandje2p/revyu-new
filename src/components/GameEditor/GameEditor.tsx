import React, { useState, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Plus, Trash2, Settings, Save, Eye, Edit3, RotateCcw, Palette, Upload, Image } from "lucide-react";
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
  const [activeTab, setActiveTab] = useState('general');
  const [gameSettings, setGameSettings] = useState({
    name: gameData?.name || "New Wheel Game",
    description: gameData?.description || "",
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

  const handleSaveGame = () => {
    try {
      // Validation des données du jeu
      if (!gameSettings.name.trim()) {
        alert('Le nom du jeu est requis');
        return;
      }

      if (getTotalProbability() !== 100) {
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-7xl h-[85vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              {isCreating ? 'New game' : 'Edit game'}
            </h2>
            <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
              {isCreating ? 'Set up the rules and options for your game' : `Editing ${gameSettings.name}`}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button 
              variant="outline" 
              onClick={onClose}
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              Discard
            </Button>
            <Button
              className="bg-[#2d2d2d] hover:bg-[#1a1a1a] text-white px-6"
              onClick={() => {
                handleSaveGame();
              }}
            >
              {isCreating ? 'Create game' : 'Save changes'}
            </Button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar Navigation */}
          <div className="w-56 bg-gray-50 border-r border-gray-200">
            <div className="p-4 space-y-1">
              {[
                { id: 'general', label: 'General Settings', icon: Settings },
                { id: 'wheel', label: 'Wheel Configuration', icon: RotateCcw },
                { id: 'prizes', label: 'Prizes & Rewards', icon: Plus },
                { id: 'custom', label: 'Page Settings', icon: Palette },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-left transition-colors text-[14px] font-medium ${
                    activeTab === tab.id
                      ? 'bg-[#C4BAD9] text-[#2d2d2d]'
                      : 'text-[#6b7280] hover:bg-gray-100'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Main Content with Live Preview */}
          <div className="flex flex-1">
            {/* Settings Panel */}
            <div className="w-96 p-6 overflow-y-auto bg-white">
              {activeTab === 'general' && (
                <div className="max-w-2xl">
                  <div className="mb-6">
                    <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                      Game Information
                    </h3>
                    <p className="text-[#6b7280] text-[14px]">
                      Basic details about your game
                    </p>
                  </div>
                  
                  <div className="space-y-6">
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                        Game name
                      </label>
                      <input
                        type="text"
                        value={gameSettings.name}
                        onChange={(e) => setGameSettings({ ...gameSettings, name: e.target.value })}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C0FF3C] focus:border-transparent"
                        placeholder="Enter game name"
                      />
                    </div>
                    
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                        Description
                      </label>
                      <textarea
                        value={gameSettings.description}
                        onChange={(e) => setGameSettings({ ...gameSettings, description: e.target.value })}
                        rows={3}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] resize-none focus:ring-2 focus:ring-[#C0FF3C] focus:border-transparent"
                        placeholder="Describe your game..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'wheel' && (
                <div className="max-w-2xl">
                  <div className="mb-6">
                    <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                      Wheel Configuration
                    </h3>
                    <p className="text-[#6b7280] text-[14px]">
                      Customize the appearance and behavior of your wheel
                    </p>
                  </div>

                  <div className="space-y-6">
                    {/* Color Templates */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-3">
                        Color Templates
                      </label>
                      <div className="grid grid-cols-5 gap-3">
                        {colorTemplates.map((template, index) => (
                          <button
                            key={index}
                            onClick={() => applyColorTemplate(template)}
                            className="relative h-16 rounded-lg overflow-hidden border-2 border-gray-300 hover:border-[#C4BAD9] transition-colors group"
                            style={{ background: template.gradient }}
                          >
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200" />
                            <div className="absolute bottom-1 left-1 right-1">
                              <div className="bg-white bg-opacity-90 rounded px-1 py-0.5">
                                <span className="text-[10px] font-medium text-gray-800 block truncate">
                                  {template.name}
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-3">
                        Number of segments
                      </label>
                      <div className="grid grid-cols-3 gap-3">
                        {segmentOptions.map((option) => (
                          <button
                            key={option}
                            onClick={() => updateSegments(option)}
                            className={`p-3 rounded-lg border-2 transition-colors text-[14px] font-medium ${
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

                    {/* Ring Color and Wheel Color side by side */}
                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-3">
                          Ring Color
                        </label>
                        <input
                          type="color"
                          value={gameSettings.ringColor || '#DC143C'}
                          onChange={(e) => setGameSettings({ ...gameSettings, ringColor: e.target.value })}
                          className="w-full h-12 rounded-lg border border-gray-300 cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-3">
                          Wheel Color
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
              )}

              {activeTab === 'custom' && (
                <div className="max-w-2xl">
                  <div className="mb-6">
                    <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                      {t('gameEditor.pageLanguage')}
                    </h3>
                    <p className="text-[#6b7280] text-[14px]">
                      {t('gameEditor.pageLanguageDesc')}
                    </p>
                  </div>
                  
                  <div className="space-y-6">
                    {/* Language Selection */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-3">
                        {t('gameEditor.pageLanguage')}
                      </label>
                      
                      <div className="space-y-3">
                        {/* Use Default Language Option */}
                        <label className="flex items-center space-x-3 cursor-pointer">
                          <input
                            type="radio"
                            name="languageOption"
                            checked={!gameSettings.useCustomLanguage}
                            onChange={() => setGameSettings(prev => ({
                              ...prev,
                              useCustomLanguage: false,
                              pageLanguage: 'default'
                            }))}
                            className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                          />
                          <div>
                            <span className="text-[#2d2d2d] text-[14px] font-medium">
                              {t('gameEditor.useDefault')}
                            </span>
                            <p className="text-[#6b7280] text-[12px]">
                              Utilise la langue par défaut de l'entreprise (Français 🇫🇷)
                            </p>
                          </div>
                        </label>
                        
                        {/* Custom Language Option */}
                        <label className="flex items-center space-x-3 cursor-pointer">
                          <input
                            type="radio"
                            name="languageOption"
                            checked={gameSettings.useCustomLanguage}
                            onChange={() => setGameSettings(prev => ({
                              ...prev,
                              useCustomLanguage: true
                            }))}
                            className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                          />
                          <div className="flex-1">
                            <span className="text-[#2d2d2d] text-[14px] font-medium">
                              {t('gameEditor.customLanguage')}
                            </span>
                            <p className="text-[#6b7280] text-[12px] mb-2">
                              Choisir une langue spécifique pour ce jeu
                            </p>
                            
                            {gameSettings.useCustomLanguage && (
                              <select
                                value={gameSettings.pageLanguage === 'default' ? 'fr' : gameSettings.pageLanguage}
                                onChange={(e) => setGameSettings(prev => ({
                                  ...prev,
                                  pageLanguage: e.target.value
                                }))}
                                className="w-full p-2 border border-gray-300 rounded-lg text-[#2d2d2d] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              >
                                {availableLanguages.map((lang) => (
                                  <option key={lang.code} value={lang.code}>
                                    {lang.flag} {lang.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Page Title */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                        Page Title
                      </label>
                      <input
                        type="text"
                        value={gameSettings.pageTitle}
                        onChange={(e) => setGameSettings({ ...gameSettings, pageTitle: e.target.value })}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        placeholder="Enter page title"
                      />
                    </div>
                    
                    {/* Page Subtitle */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                        Page Subtitle
                      </label>
                      <textarea
                        value={gameSettings.pageSubtitle}
                        onChange={(e) => setGameSettings({ ...gameSettings, pageSubtitle: e.target.value })}
                        rows={2}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        placeholder="Enter page subtitle"
                      />
                    </div>
                    
                    {/* Page Banner */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                        Page Banner
                      </label>
                      {gameSettings.pageBannerPreview ? (
                        <div className="space-y-3">
                          <div className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg overflow-hidden">
                            <img 
                              src={gameSettings.pageBannerPreview} 
                              alt="Banner Preview" 
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex space-x-2">
                            <label className="flex-1 bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-3 py-2 rounded-lg cursor-pointer text-center transition-colors text-[12px] font-medium">
                              <Upload className="w-3 h-3 inline mr-1" />
                              Change Banner
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/jpg"
                                onChange={handleBannerUpload}
                                className="hidden"
                              />
                            </label>
                            <button
                              onClick={handleRemoveBanner}
                              className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-[12px] font-medium"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#C4BAD9] transition-colors">
                          <Upload className="w-6 h-6 text-gray-400 mb-1" />
                          <span className="text-[12px] text-gray-600">Upload banner image</span>
                          <span className="text-[10px] text-gray-400">PNG, JPG (max 5MB, 16:9 recommended)</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/jpg"
                            onChange={handleBannerUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'prizes' && (
                <div className="max-w-3xl">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                        Prize Configuration
                      </h3>
                      <p className="text-[#6b7280] text-[14px]">
                        Set up prizes and their probability rates ({gameSettings.segments} segments)
                      </p>
                    </div>
                    <div className="flex items-center space-x-4">
                      <span className="text-[#6b7280] text-[14px]">
                        Total: {getTotalProbability()}%
                      </span>
                      <Button
                        onClick={redistributeProbabilities}
                        variant="outline"
                        className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
                      >
                        Auto Balance
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {gameSettings.prizes.map((prize, index) => (
                      <div key={prize.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                        <div className="grid grid-cols-12 gap-4 items-center">
                          <div className="col-span-1 text-center">
                            <span className="text-[#6b7280] text-[12px] font-medium">#{index + 1}</span>
                          </div>
                          
                          <div className="col-span-4">
                            <label className="text-[#6b7280] text-[12px] block mb-1">Prize name</label>
                            <input
                              type="text"
                              value={prize.name}
                              onChange={(e) => updatePrize(index, 'name', e.target.value)}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Prize name"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[#6b7280] text-[12px] block mb-1">Type</label>
                            <select
                              value={prize.type}
                              onChange={(e) => updatePrize(index, 'type', e.target.value)}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              <option value="percentage">% Discount</option>
                              <option value="fixed">Fixed Prize</option>
                            </select>
                          </div>

            <div className="flex flex-col h-full">
                            <label className="text-[#6b7280] text-[12px] block mb-1">Value</label>
                            <input
                              type="text"
                              value={prize.value}
                              onChange={(e) => updatePrize(index, 'value', e.target.value)}
              {/* Full Game Page Preview */}
                              placeholder={prize.type === 'percentage' ? '10' : 'Free Coffee'}
                className="flex-1 rounded-lg border-2 border-gray-200 relative overflow-hidden"
                          </div>

                </div>
              )}

            </div>

            {/* Live Preview Panel */}
            <div className="flex-1 bg-gray-50 border-l border-gray-200 p-6 min-w-96">
              <div className="sticky top-0">
                <h4 className="text-[#2d2d2d] text-[16px] font-medium mb-4">Live Preview</h4>
                {renderWheelPreview()}
                
                <div className="mt-6 space-y-2">
                  <div className="text-[#6b7280] text-[12px] font-medium">Game Info:</div>
                  <div className="text-[#2d2d2d] text-[14px] font-semibold">{gameSettings.name}</div>
                  <div className="text-[#6b7280] text-[12px]">{gameSettings.segments} segments</div>
                  <div className="text-[#6b7280] text-[12px]">{gameSettings.prizes.length} prizes configured</div>
                {/* Game Page Layout Preview */}
                <div className="h-full flex flex-col">
                  {/* Banner Section */}
                  {gameSettings.pageBannerPreview && (
                    <div className="w-full h-16 overflow-hidden">
                      <img 
                        src={gameSettings.pageBannerPreview} 
                        alt="Game Banner" 
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  
                  {/* Logo Section */}
                  {(useDefaultLogo || customization.logoPreview) && (
                    <div className="flex justify-center py-2">
                      <img 
                        src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                        alt="Logo" 
                        className="h-6 w-auto object-contain"
                      />
                    </div>
                  )}
                  
                  {/* Title and Subtitle */}
                  <div className="text-center px-4 py-2">
                    <h1 
                      className="text-lg font-bold mb-1"
                      style={{ color: customization.textColor }}
                    >
                      {gameSettings.pageTitle || "Spin & Win Amazing Prizes!"}
                    </h1>
                    <p 
                      className="text-sm mb-3"
                      style={{ color: customization.textColor }}
                    >
                      {gameSettings.pageSubtitle || "Play our game and discover incredible rewards"}
                    </p>
                  </div>
                  
                  {/* Wheel Section */}
                  <div className="flex-1 flex items-center justify-center px-4">
                    <div className="transform scale-75">
                      {renderWheelPreview()}
                    </div>
                  </div>
                  
                  {/* Sample Button */}
                  <div className="text-center pb-4">
                    <button 
                      className="px-6 py-2 rounded-[25px] font-semibold text-white shadow-lg text-sm"
                      style={{ backgroundColor: customization.buttonColor }}
                    >
                      JOUER MAINTENANT !
                    </button>
                  </div>