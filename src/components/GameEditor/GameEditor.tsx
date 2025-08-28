import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, ChevronLeft, ChevronRight, Sparkles, Settings, Gift, Palette, Upload, RotateCcw, Plus, Trash2, Check } from "lucide-react";

interface GameEditorProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isCreating: boolean;
  onGameCreated?: (gameData: any) => void;
}

interface Prize {
  id: string;
  name: string;
  probability: number;
  type: 'percentage' | 'item' | 'freebie';
  value: string;
}

interface GameSettings {
  name: string;
  description: string;
  segments: number;
  wheelTheme: string;
  ringColor: string;
  wheelColor: string;
  prizes: Prize[];
  pageTitle: string;
  pageSubtitle: string;
  titleFont: string;
  titleSize: string;
  subtitleFont: string;
  subtitleSize: string;
  backgroundColor: string;
  backgroundType: 'solid' | 'gradient';
  gradientTemplate: string;
  playButtonText: string;
  playButtonColor: string;
  playButtonTextColor: string;
  useDefaultLogo: boolean;
  customLogo: File | null;
  customLogoPreview: string;
  pageBanner: File | null;
  pageBannerPreview: string;
}

const wheelThemes = [
  { id: 'classic', name: 'Classic Red', primary: '#DC2626', secondary: '#FFFFFF' },
  { id: 'ocean', name: 'Ocean Blue', primary: '#2563EB', secondary: '#DBEAFE' },
  { id: 'forest', name: 'Forest Green', primary: '#059669', secondary: '#D1FAE5' },
  { id: 'sunset', name: 'Sunset Orange', primary: '#EA580C', secondary: '#FED7AA' },
  { id: 'royal', name: 'Royal Purple', primary: '#7C3AED', secondary: '#E9D5FF' }
];

const gradientTemplates = [
  { id: 'purple', name: 'Purple Dream', gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { id: 'ocean', name: 'Ocean Breeze', gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' },
  { id: 'sunset', name: 'Sunset Glow', gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' },
  { id: 'forest', name: 'Forest Mist', gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' },
  { id: 'fire', name: 'Fire Blaze', gradient: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)' },
  { id: 'cosmic', name: 'Cosmic Purple', gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }
];

const fontOptions = [
  'Inter', 'Montserrat', 'Roboto', 'Open Sans', 'Lato', 'Poppins'
];

const sizeOptions = [
  { value: 'sm', label: 'Small', pixels: '18px' },
  { value: 'md', label: 'Medium', pixels: '24px' },
  { value: 'lg', label: 'Large', pixels: '32px' },
  { value: 'xl', label: 'Extra Large', pixels: '40px' }
];

export const GameEditor: React.FC<GameEditorProps> = ({ 
  isOpen, 
  onClose, 
  gameData, 
  isCreating,
  onGameCreated 
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [gameSettings, setGameSettings] = useState<GameSettings>({
    name: gameData?.name || '',
    description: gameData?.description || '',
    segments: gameData?.segments || 6,
    wheelTheme: gameData?.wheelTheme || 'classic',
    ringColor: gameData?.ringColor || '#FFD700',
    wheelColor: gameData?.wheelColor || '#DC2626',
    prizes: gameData?.prizes || [
      { id: '1', name: '10% Discount', probability: 25, type: 'percentage', value: '10' },
      { id: '2', name: 'Free Coffee', probability: 20, type: 'item', value: 'Free Coffee' },
      { id: '3', name: '5% Discount', probability: 30, type: 'percentage', value: '5' },
      { id: '4', name: 'Try Again', probability: 25, type: 'freebie', value: 'Try Again' }
    ],
    pageTitle: gameData?.pageTitle || 'Spin & Win Amazing Prizes!',
    pageSubtitle: gameData?.pageSubtitle || 'Play our game and discover incredible rewards',
    titleFont: gameData?.titleFont || 'Inter',
    titleSize: gameData?.titleSize || 'lg',
    subtitleFont: gameData?.subtitleFont || 'Inter',
    subtitleSize: gameData?.subtitleSize || 'md',
    backgroundColor: gameData?.backgroundColor || '#ffffff',
    backgroundType: gameData?.backgroundType || 'solid',
    gradientTemplate: gameData?.gradientTemplate || 'purple',
    playButtonText: gameData?.playButtonText || 'PLAY NOW!',
    playButtonColor: gameData?.playButtonColor || '#FFC107',
    playButtonTextColor: gameData?.playButtonTextColor || '#000000',
    useDefaultLogo: gameData?.useDefaultLogo !== false,
    customLogo: null,
    customLogoPreview: gameData?.customLogoPreview || '',
    pageBanner: null,
    pageBannerPreview: gameData?.pageBannerPreview || ''
  });

  const steps = [
    { number: 1, title: 'General Settings', icon: Settings },
    { number: 2, title: 'Wheel Configuration', icon: Settings },
    { number: 3, title: 'Prizes & Rewards', icon: Gift },
    { number: 4, title: 'Customize Page', icon: Palette }
  ];

  // Validation functions
  const validateStep1 = () => {
    const newErrors: {[key: string]: string} = {};
    
    if (!gameSettings.name.trim()) {
      newErrors.name = 'Game name is required';
    }
    
    if (!gameSettings.description.trim()) {
      newErrors.description = 'Game description is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep3 = () => {
    const totalProbability = gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0);
    if (Math.abs(totalProbability - 100) > 0.1) {
      setErrors({ prizes: 'Total probability must equal 100%' });
      return false;
    }
    setErrors({});
    return true;
  };

  // Navigation functions
  const handleNext = () => {
    let isValid = true;
    
    if (currentStep === 1) {
      isValid = validateStep1();
    } else if (currentStep === 3) {
      isValid = validateStep3();
    }
    
    if (isValid && currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSave = () => {
    if (currentStep === 3 && !validateStep3()) return;
    
    const gameDataToSave = {
      id: gameData?.id || Date.now().toString(),
      ...gameSettings,
      createdAt: gameData?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    if (onGameCreated) {
      onGameCreated(gameDataToSave);
    }
    
    onClose();
  };

  // Prize management functions
  const addPrize = () => {
    const newPrize: Prize = {
      id: Date.now().toString(),
      name: 'New Prize',
      probability: 0,
      type: 'item',
      value: 'New Prize'
    };
    
    setGameSettings(prev => ({
      ...prev,
      prizes: [...prev.prizes, newPrize]
    }));
  };

  const updatePrize = (index: number, field: keyof Prize, value: any) => {
    setGameSettings(prev => ({
      ...prev,
      prizes: prev.prizes.map((prize, i) => 
        i === index ? { ...prize, [field]: value } : prize
      )
    }));
  };

  const removePrize = (index: number) => {
    setGameSettings(prev => ({
      ...prev,
      prizes: prev.prizes.filter((_, i) => i !== index)
    }));
  };

  const autoBalancePrizes = () => {
    const prizeCount = gameSettings.prizes.length;
    const equalProbability = Math.floor(100 / prizeCount);
    const remainder = 100 - (equalProbability * prizeCount);
    
    setGameSettings(prev => ({
      ...prev,
      prizes: prev.prizes.map((prize, index) => ({
        ...prize,
        probability: index < remainder ? equalProbability + 1 : equalProbability
      }))
    }));
  };

  // File upload handlers
  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      setGameSettings(prev => ({
        ...prev,
        customLogo: file,
        customLogoPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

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

  // Wheel rendering function
  const renderWheelPreview = () => {
    const centerX = 120;
    const centerY = 120;
    const radius = 100;
    const anglePerSegment = 360 / gameSettings.segments;
    const theme = wheelThemes.find(t => t.id === gameSettings.wheelTheme) || wheelThemes[0];

    return (
      <div className="flex justify-center">
        <svg width="240" height="240" className="drop-shadow-lg">
          <circle cx={centerX} cy={centerY} r={radius + 10} fill={gameSettings.ringColor} />
          
          {Array.from({ length: gameSettings.segments }).map((_, index) => {
            const startAngle = (index * anglePerSegment) * (Math.PI / 180);
            const endAngle = ((index + 1) * anglePerSegment) * (Math.PI / 180);
            
            const x1 = centerX + radius * Math.cos(startAngle);
            const y1 = centerY + radius * Math.sin(startAngle);
            const x2 = centerX + radius * Math.cos(endAngle);
            const y2 = centerY + radius * Math.sin(endAngle);
            
            const pathData = [
              `M ${centerX} ${centerY}`,
              `L ${x1} ${y1}`,
              `A ${radius} ${radius} 0 0 1 ${x2} ${y2}`,
              'Z'
            ].join(' ');

            const segmentColor = index % 2 === 0 ? theme.primary : theme.secondary;
            const prize = gameSettings.prizes[index % gameSettings.prizes.length];

            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path d={pathData} fill={segmentColor} stroke="#FFFFFF" strokeWidth="2" />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="10"
                  fill={segmentColor === theme.secondary ? '#333' : '#FFF'}
                  fontWeight="bold"
                  transform={`rotate(${textAngle * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize?.name.substring(0, 8) || `Prize ${index + 1}`}
                </text>
              </g>
            );
          })}
          
          <circle cx={centerX} cy={centerY} r="15" fill="#FFD700" />
        </svg>
      </div>
    );
  };

  // Page preview rendering
  const renderPagePreview = () => {
    const backgroundStyle = gameSettings.backgroundType === 'gradient' 
      ? { background: gradientTemplates.find(t => t.id === gameSettings.gradientTemplate)?.gradient }
      : { backgroundColor: gameSettings.backgroundColor };

    return (
      <div 
        className="w-full h-full rounded-lg border-2 border-gray-200 relative overflow-hidden flex flex-col"
        style={backgroundStyle}
      >
        {/* Banner */}
        {gameSettings.pageBannerPreview && (
          <div className="w-full h-20 bg-cover bg-center" style={{ backgroundImage: `url(${gameSettings.pageBannerPreview})` }} />
        )}
        
        {/* Logo */}
        {(gameSettings.useDefaultLogo || gameSettings.customLogoPreview) && (
          <div className="flex justify-center py-4">
            <img 
              src={gameSettings.useDefaultLogo ? "/revyulogo.png" : gameSettings.customLogoPreview} 
              alt="Logo" 
              className="h-12 w-auto object-contain"
            />
          </div>
        )}
        
        {/* Content */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 text-center">
          <h1 
            className="font-bold mb-2"
            style={{ 
              fontFamily: gameSettings.titleFont,
              fontSize: sizeOptions.find(s => s.value === gameSettings.titleSize)?.pixels,
              color: gameSettings.backgroundType === 'gradient' ? '#FFFFFF' : '#2d2d2d'
            }}
          >
            {gameSettings.pageTitle}
          </h1>
          
          <p 
            className="mb-4"
            style={{ 
              fontFamily: gameSettings.subtitleFont,
              fontSize: sizeOptions.find(s => s.value === gameSettings.subtitleSize)?.pixels,
              color: gameSettings.backgroundType === 'gradient' ? '#E5E7EB' : '#6B7280'
            }}
          >
            {gameSettings.pageSubtitle}
          </p>
          
          {/* Mini Wheel */}
          <div className="mb-4" style={{ transform: 'scale(0.4)' }}>
            {renderWheelPreview()}
          </div>
          
          <button 
            className="px-6 py-2 bg-yellow-400 text-black font-bold rounded-full shadow-lg"
            style={{ 
              backgroundColor: gameSettings.playButtonColor,
              color: gameSettings.playButtonTextColor
            }}
          >
            {gameSettings.playButtonText}
          </button>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[20px] w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[24px] font-bold">
              {isCreating ? 'Create New Game' : 'Edit Game'}
            </h2>
            <p className="text-[#6b7280] text-[14px] mt-1">
              Step {currentStep} of 4: {steps[currentStep - 1].title}
            </p>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Progress Bar */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-200 ${
                  currentStep >= step.number 
                    ? 'bg-[#C4BAD9] border-[#C4BAD9] text-white' 
                    : 'border-gray-300 text-gray-400'
                }`}>
                  {currentStep > step.number ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <step.icon className="w-5 h-5" />
                  )}
                </div>
                <span className={`ml-3 text-sm font-medium ${
                  currentStep >= step.number ? 'text-[#2d2d2d]' : 'text-gray-400'
                }`}>
                  {step.title}
                </span>
                {index < steps.length - 1 && (
                  <div className={`w-16 h-0.5 mx-4 ${
                    currentStep > step.number ? 'bg-[#C4BAD9]' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {/* Step 1: General Settings */}
          {currentStep === 1 && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto">
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-gradient-to-br from-[#C4BAD9] to-[#B8A8D1] rounded-full flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-[#2d2d2d] text-[28px] font-bold mb-4">
                    Let's Create Your Game!
                  </h3>
                  <p className="text-[#6b7280] text-[16px] leading-relaxed">
                    Start by giving your game a name and description that will attract players.
                  </p>
                </div>

                <div className="space-y-6">
                  <div>
                    <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                      Game Name *
                    </label>
                    <input
                      type="text"
                      value={gameSettings.name}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, name: e.target.value }))}
                      className={`w-full p-4 border-2 rounded-lg text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                        errors.name ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Enter your game name..."
                    />
                    {errors.name && (
                      <p className="text-red-600 text-[14px] mt-2">{errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                      Game Description *
                    </label>
                    <textarea
                      value={gameSettings.description}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, description: e.target.value }))}
                      rows={4}
                      className={`w-full p-4 border-2 rounded-lg text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 resize-none ${
                        errors.description ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Describe your game and what players can win..."
                    />
                    {errors.description && (
                      <p className="text-red-600 text-[14px] mt-2">{errors.description}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Wheel Configuration */}
          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Settings Panel */}
                <div className="space-y-6 overflow-y-auto">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-4">Wheel Configuration</h3>
                    
                    {/* Wheel Themes */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Choose Theme
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {wheelThemes.map((theme) => (
                          <button
                            key={theme.id}
                            onClick={() => setGameSettings(prev => ({ ...prev, wheelTheme: theme.id }))}
                            className={`p-3 rounded-lg border-2 transition-all duration-200 ${
                              gameSettings.wheelTheme === theme.id
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                                : 'border-gray-300 hover:border-gray-400'
                            }`}
                          >
                            <div className="flex items-center space-x-3">
                              <div className="flex space-x-1">
                                <div className="w-4 h-4 rounded" style={{ backgroundColor: theme.primary }} />
                                <div className="w-4 h-4 rounded" style={{ backgroundColor: theme.secondary }} />
                              </div>
                              <span className="text-[14px] font-medium">{theme.name}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Segments */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Number of Segments
                      </label>
                      <div className="flex space-x-2">
                        {[4, 6, 8, 10, 12].map((num) => (
                          <button
                            key={num}
                            onClick={() => setGameSettings(prev => ({ ...prev, segments: num }))}
                            className={`px-4 py-2 rounded-lg border-2 transition-all duration-200 ${
                              gameSettings.segments === num
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                                : 'border-gray-300 hover:border-gray-400'
                            }`}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Colors */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                          Ring Color
                        </label>
                        <input
                          type="color"
                          value={gameSettings.ringColor}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, ringColor: e.target.value }))}
                          className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                          Wheel Color
                        </label>
                        <input
                          type="color"
                          value={gameSettings.wheelColor}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, wheelColor: e.target.value }))}
                          className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Play Button Customization */}
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-3">
                      Play Button
                    </label>
                    <div className="space-y-3">
                      <div>
                        <label className="text-[12px] font-medium text-gray-600 block mb-1">
                          Button Text
                        </label>
                        <input
                          type="text"
                          value={gameSettings.playButtonText}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonText: e.target.value }))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          placeholder="PLAY NOW!"
                        />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[12px] font-medium text-gray-600 block mb-1">
                            Button Color
                          </label>
                          <input
                            type="color"
                            value={gameSettings.playButtonColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonColor: e.target.value }))}
                            className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="text-[12px] font-medium text-gray-600 block mb-1">
                            Text Color
                          </label>
                          <input
                            type="color"
                            value={gameSettings.playButtonTextColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonTextColor: e.target.value }))}
                            className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                          />
                        </div>
                      </div>
                      
                      {/* Button Preview */}
                      <div className="flex justify-center p-4 bg-gray-50 rounded-lg">
                        <button 
                          className="px-6 py-3 font-bold rounded-full shadow-lg transition-all duration-200 hover:shadow-xl text-[14px]"
                          style={{ 
                            backgroundColor: gameSettings.playButtonColor,
                            color: gameSettings.playButtonTextColor
                          }}
                        >
                          {gameSettings.playButtonText}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Live Preview</h4>
                  <div className="flex-1 bg-gray-50 rounded-lg border-2 border-gray-200 flex items-center justify-center">
                    {renderWheelPreview()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Prizes & Rewards */}
          {currentStep === 3 && (
            <div className="h-full p-6">
              <div className="h-full flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-[#2d2d2d] text-[20px] font-bold">Prizes & Rewards</h3>
                  <div className="flex items-center space-x-3">
                    <Button
                      onClick={autoBalancePrizes}
                      variant="outline"
                      className="text-[#C4BAD9] border-[#C4BAD9] hover:bg-[#C4BAD9] hover:text-white"
                    >
                      Auto Balance
                    </Button>
                    <Button
                      onClick={addPrize}
                      className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-white"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Prize
                    </Button>
                  </div>
                </div>

                {/* Probability Total */}
                <div className="mb-4">
                  <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                    Math.abs(gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0) - 100) < 0.1
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}>
                    Total: {gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0).toFixed(1)}%
                  </div>
                  {errors.prizes && (
                    <p className="text-red-600 text-[14px] mt-2">{errors.prizes}</p>
                  )}
                </div>

                {/* Prizes Grid */}
                <div className="flex-1 overflow-y-auto">
                  <div className="space-y-4">
                    {gameSettings.prizes.map((prize, index) => (
                      <Card key={prize.id} className="border border-gray-200">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-[16px] font-semibold text-[#2d2d2d]">Prize {index + 1}</span>
                            <Button
                              onClick={() => removePrize(index)}
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>

                          <div className="grid grid-cols-4 gap-3">
                            {/* Prize Name */}
                            <div>
                              <label className="text-[12px] font-medium text-gray-600 block mb-2">
                                Prize Name
                              </label>
                              <input
                                type="text"
                                value={prize.name}
                                onChange={(e) => updatePrize(index, 'name', e.target.value)}
                                className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                placeholder="Prize name"
                              />
                            </div>

                            {/* Prize Type */}
                            <div>
                              <label className="text-[12px] font-medium text-gray-600 block mb-2">
                                Type
                              </label>
                              <select
                                value={prize.type}
                                onChange={(e) => updatePrize(index, 'type', e.target.value as 'percentage' | 'item' | 'freebie')}
                                className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              >
                                <option value="percentage">Percentage</option>
                                <option value="item">Item</option>
                                <option value="freebie">Freebie</option>
                              </select>
                            </div>

                            {/* Prize Value */}
                            <div>
                              <label className="text-[12px] font-medium text-gray-600 block mb-2">
                                Value
                              </label>
                              <input
                                type="text"
                                value={prize.value}
                                onChange={(e) => updatePrize(index, 'value', e.target.value)}
                                className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                placeholder="Prize value"
                              />
                            </div>

                            {/* Probability */}
                            <div>
                              <label className="text-[12px] font-medium text-gray-600 block mb-2">
                                Probability (%)
                              </label>
                              <input
                                type="number"
                                value={prize.probability}
                                onChange={(e) => updatePrize(index, 'probability', parseFloat(e.target.value) || 0)}
                                className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                min="0"
                                max="100"
                                step="0.1"
                              />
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

          {/* Step 4: Customize Page */}
          {currentStep === 4 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Settings Panel */}
                <div className="space-y-6 overflow-y-auto">
                  <h3 className="text-[#2d2d2d] text-[20px] font-bold">Customize Page</h3>
                  
                  {/* Content Settings */}
                  <div className="space-y-4">
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-2">
                        Page Title
                      </label>
                      <input
                        type="text"
                        value={gameSettings.pageTitle}
                        onChange={(e) => setGameSettings(prev => ({ ...prev, pageTitle: e.target.value }))}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[14px]"
                        placeholder="Enter page title..."
                      />
                    </div>

                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-2">
                        Page Subtitle
                      </label>
                      <input
                        type="text"
                        value={gameSettings.pageSubtitle}
                        onChange={(e) => setGameSettings(prev => ({ ...prev, pageSubtitle: e.target.value }))}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[14px]"
                        placeholder="Enter page subtitle..."
                      />
                    </div>

                    {/* Typography */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[12px] font-medium text-gray-600 block mb-1">
                          Title Font
                        </label>
                        <select
                          value={gameSettings.titleFont}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, titleFont: e.target.value }))}
                          className="w-full p-2 border border-gray-300 rounded text-[12px]"
                        >
                          {fontOptions.map(font => (
                            <option key={font} value={font}>{font}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[12px] font-medium text-gray-600 block mb-1">
                          Title Size
                        </label>
                        <select
                          value={gameSettings.titleSize}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, titleSize: e.target.value }))}
                          className="w-full p-2 border border-gray-300 rounded text-[12px]"
                        >
                          {sizeOptions.map(size => (
                            <option key={size.value} value={size.value}>{size.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Play Button Customization */}
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-3">
                      Play Button Customization
                    </label>
                    <div className="space-y-3">
                      <div>
                        <label className="text-[12px] font-medium text-gray-600 block mb-1">
                          Button Text
                        </label>
                        <input
                          type="text"
                          value={gameSettings.playButtonText}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonText: e.target.value }))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          placeholder="PLAY NOW!"
                        />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[12px] font-medium text-gray-600 block mb-1">
                            Button Color
                          </label>
                          <input
                            type="color"
                            value={gameSettings.playButtonColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonColor: e.target.value }))}
                            className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="text-[12px] font-medium text-gray-600 block mb-1">
                            Text Color
                          </label>
                          <input
                            type="color"
                            value={gameSettings.playButtonTextColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonTextColor: e.target.value }))}
                            className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                          />
                        </div>
                      </div>
                      
                      {/* Button Preview */}
                      <div className="flex justify-center p-4 bg-gray-50 rounded-lg">
                        <button 
                          className="px-6 py-3 font-bold rounded-full shadow-lg transition-all duration-200 hover:shadow-xl text-[14px]"
                          style={{ 
                            backgroundColor: gameSettings.playButtonColor,
                            color: gameSettings.playButtonTextColor
                          }}
                        >
                          {gameSettings.playButtonText}
                        </button>
                      </div>
                    </div>
                  </div>
                  {/* Background Settings */}
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-3">
                      Background
                    </label>
                    <div className="space-y-3">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setGameSettings(prev => ({ ...prev, backgroundType: 'solid' }))}
                          className={`px-3 py-2 rounded-lg border text-[12px] font-medium ${
                            gameSettings.backgroundType === 'solid'
                              ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                              : 'border-gray-300'
                          }`}
                        >
                          Solid Color
                        </button>
                        <button
                          onClick={() => setGameSettings(prev => ({ ...prev, backgroundType: 'gradient' }))}
                          className={`px-3 py-2 rounded-lg border text-[12px] font-medium ${
                            gameSettings.backgroundType === 'gradient'
                              ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                              : 'border-gray-300'
                          }`}
                        >
                          Gradient
                        </button>
                      </div>

                      {gameSettings.backgroundType === 'solid' ? (
                        <input
                          type="color"
                          value={gameSettings.backgroundColor}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, backgroundColor: e.target.value }))}
                          className="w-full h-10 rounded border border-gray-300 cursor-pointer"
                        />
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {gradientTemplates.map((template) => (
                            <button
                              key={template.id}
                              onClick={() => setGameSettings(prev => ({ ...prev, gradientTemplate: template.id }))}
                              className={`h-12 rounded-lg border-2 transition-all duration-200 ${
                                gameSettings.gradientTemplate === template.id
                                  ? 'border-white shadow-lg scale-105'
                                  : 'border-gray-300'
                              }`}
                              style={{ background: template.gradient }}
                              title={template.name}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Logo Settings */}
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-3">
                      Logo
                    </label>
                    <div className="space-y-3">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setGameSettings(prev => ({ ...prev, useDefaultLogo: true }))}
                          className={`px-3 py-2 rounded-lg border text-[12px] font-medium ${
                            gameSettings.useDefaultLogo
                              ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                              : 'border-gray-300'
                          }`}
                        >
                          Default Logo
                        </button>
                        <button
                          onClick={() => setGameSettings(prev => ({ ...prev, useDefaultLogo: false }))}
                          className={`px-3 py-2 rounded-lg border text-[12px] font-medium ${
                            !gameSettings.useDefaultLogo
                              ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                              : 'border-gray-300'
                          }`}
                        >
                          Custom Logo
                        </button>
                      </div>

                      {!gameSettings.useDefaultLogo && (
                        <div>
                          <input
                            ref={logoInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                          <button
                            onClick={() => logoInputRef.current?.click()}
                            className="w-full p-3 border-2 border-dashed border-gray-300 rounded-lg text-center hover:border-[#C4BAD9] transition-colors"
                          >
                            <Upload className="w-5 h-5 mx-auto mb-1 text-gray-400" />
                            <span className="text-[12px] text-gray-600">Upload Logo</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Banner Settings */}
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-semibold block mb-3">
                      Banner Image
                    </label>
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleBannerUpload}
                      className="hidden"
                    />
                    <button
                      onClick={() => bannerInputRef.current?.click()}
                      className="w-full p-3 border-2 border-dashed border-gray-300 rounded-lg text-center hover:border-[#C4BAD9] transition-colors"
                    >
                      <Upload className="w-5 h-5 mx-auto mb-1 text-gray-400" />
                      <span className="text-[12px] text-gray-600">Upload Banner</span>
                    </button>
                  </div>
                </div>

                {/* Live Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Live Preview</h4>
                  <div className="flex-1">
                    {renderPagePreview()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button
            onClick={handlePrevious}
            disabled={currentStep === 1}
            variant="outline"
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Previous
          </Button>
          
          <div className="flex items-center space-x-3">
            <Button
              onClick={onClose}
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              Cancel
            </Button>
            {currentStep === 4 ? (
              <Button
                onClick={handleSave}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                {isCreating ? 'Create Game' : 'Save Changes'}
              </Button>
            ) : (
              <Button
                onClick={handleNext}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};