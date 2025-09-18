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
  gradientColor1: string;
  gradientColor2: string;
  prizes: Prize[];
  pageTitle: string;
  pageSubtitle: string;
  scanHereText: string;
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
  titleBackgroundColor: string;
  launchButtonText: string;
  launchButtonColor: string;
  launchButtonTextColor: string;
  wheelButtonText: string;
  wheelButtonColor: string;
  wheelButtonTextColor: string;
}

const wheelThemes = [
  { id: 'classic', name: 'Classic Red', ringColor: '#FFD700', wheelColor: '#DC2626' },
  { id: 'ocean', name: 'Ocean Blue', ringColor: '#00CED1', wheelColor: '#1E90FF' },
  { id: 'forest', name: 'Forest Green', ringColor: '#32CD32', wheelColor: '#228B22' },
  { id: 'sunset', name: 'Sunset Orange', ringColor: '#FF6347', wheelColor: '#FF4500' },
  { id: 'royal', name: 'Royal Purple', ringColor: '#9370DB', wheelColor: '#8A2BE2' }
];

const gradientTemplates = [
  { id: 'purple', name: 'Purple Dream', color1: '#667eea', color2: '#764ba2' },
  { id: 'ocean', name: 'Ocean Breeze', color1: '#4facfe', color2: '#00f2fe' },
  { id: 'sunset', name: 'Sunset Glow', color1: '#fa709a', color2: '#fee140' },
  { id: 'forest', name: 'Forest Mist', color1: '#43e97b', color2: '#38f9d7' },
  { id: 'fire', name: 'Fire Blaze', color1: '#ff6b6b', color2: '#ee5a24' }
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
    gradientColor1: gameData?.gradientColor1 || '#667eea',
    gradientColor2: gameData?.gradientColor2 || '#764ba2',
    prizes: gameData?.prizes || [
      { id: '1', name: '10% Discount', probability: 25, type: 'percentage', value: '10' },
      { id: '2', name: 'Free Coffee', probability: 20, type: 'item', value: 'Free Coffee' },
      { id: '3', name: '5% Discount', probability: 30, type: 'percentage', value: '5' },
      { id: '4', name: 'Try Again', probability: 25, type: 'freebie', value: 'Try Again' },
      { id: '5', name: '20% Discount', probability: 0, type: 'percentage', value: '20' },
      { id: '6', name: 'Free Dessert', probability: 0, type: 'item', value: 'Free Dessert' }
    ],
    pageTitle: gameData?.pageTitle || 'Spin & Win Amazing Prizes!',
    pageSubtitle: gameData?.pageSubtitle || 'Play our game and discover incredible rewards',
    scanHereText: gameData?.scanHereText || 'Scan Here',
    titleFont: gameData?.titleFont || 'Inter',
    titleSize: gameData?.titleSize || 'lg',
    subtitleFont: gameData?.subtitleFont || 'Inter',
    subtitleSize: gameData?.subtitleSize || 'md',
    backgroundColor: gameData?.backgroundColor || '#ffffff',
    backgroundType: gameData?.backgroundType || 'solid',
    gradientTemplate: gameData?.gradientTemplate || 'purple',
    playButtonText: gameData?.playButtonText || 'PLAY NOW 🚀',
    playButtonColor: gameData?.playButtonColor || '#FFC107',
    playButtonTextColor: gameData?.playButtonTextColor || '#000000',
    useDefaultLogo: gameData?.useDefaultLogo !== false,
    customLogo: null,
    customLogoPreview: gameData?.customLogoPreview || '',
    pageBanner: null,
    pageBannerPreview: gameData?.pageBannerPreview || '',
    titleBackgroundColor: gameData?.titleBackgroundColor || '#ffffff',
    launchButtonText: gameData?.launchButtonText || 'LAUNCH THE WHEEL',
    launchButtonColor: gameData?.launchButtonColor || '#FFC107',
    launchButtonTextColor: gameData?.launchButtonTextColor || '#000000',
    wheelButtonText: gameData?.wheelButtonText || 'LAUNCH THE WHEEL',
    wheelButtonColor: gameData?.wheelButtonColor || '#FFC107',
    wheelButtonTextColor: gameData?.wheelButtonTextColor || '#000000'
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
    const centerX = 200;
    const centerY = 200;
    const radius = 160;
    const anglePerSegment = 360 / 6; // Fixed 6 segments exactly like the image

    return (
      <div className="flex justify-center">
        <svg width="400" height="400" className="drop-shadow-lg">
          {/* Definitions for effects */}
          <defs>
            <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="8" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <radialGradient id="bulbGradient" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#FFFF99" stopOpacity="1"/>
              <stop offset="50%" stopColor="#FFD700" stopOpacity="0.8"/>
              <stop offset="100%" stopColor="#FFA500" stopOpacity="0.2"/>
            </radialGradient>
            <linearGradient id="wheelGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gameSettings.wheelColor} stopOpacity="1"/>
              <stop offset="100%" stopColor={gameSettings.wheelColor} stopOpacity="0.7"/>
            </linearGradient>
          </defs>
          
          {/* Ring Color with external and internal yellow borders - enlarged */}
          <circle cx={centerX} cy={centerY} r={radius + 25} fill="none" stroke="#ffca4f" strokeWidth="3" />
          <circle cx={centerX} cy={centerY} r={radius + 22} fill={gameSettings.ringColor} />
          <circle cx={centerX} cy={centerY} r={radius} fill="none" stroke="#ffca4f" strokeWidth="7" />
          
          {/* Scintillating bulbs inside the ring - larger and more diffuse */}
          {[...Array(24)].map((_, i) => {
            const angle = (i * 15) * (Math.PI / 180); // 24 bulbs, 15 degrees apart
            const circleRadius = radius + 13; // Inside the ring border
            const x = centerX + circleRadius * Math.cos(angle);
            const y = centerY + circleRadius * Math.sin(angle);
            return (
              <g key={i}>
                {/* Yellow bulb glow effect like real bulbs */}
                <circle
                  cx={x}
                  cy={y}
                  r="18"
                  fill="url(#bulbGradient)"
                  filter="url(#glow)"
                  opacity="0.35"
                />
                {/* Main bulb */}
                <circle
                  cx={x}
                  cy={y}
                  r="5"
                  fill="#FFFF99"
                />
                {/* Subtle highlight */}
              </g>
            );
          })}
          
          {/* Yellow cursor pointing down from top - positioned above bulbs */}
          <g transform={`translate(${centerX}, ${centerY - radius + 5})`} style={{ zIndex: 10 }}>
            <polygon
              points="-15,0 15,0 0,25"
              fill="#f4c040"
            />
          </g>
          
          {/* Wheel segments */}
          {[...Array(gameSettings.segments)].map((_, index) => {
            const segmentAngle = 360 / gameSettings.segments;
            const startAngle = (index * segmentAngle) * (Math.PI / 180);
            const endAngle = ((index + 1) * segmentAngle) * (Math.PI / 180);
            
            const x1 = centerX + radius * Math.cos(startAngle);
            const y1 = centerY + radius * Math.sin(startAngle);
            const x2 = centerX + radius * Math.cos(endAngle);
            const y2 = centerY + radius * Math.sin(endAngle);
            
            const largeArcFlag = segmentAngle > 180 ? 1 : 0;
            
            const pathData = [
              `M ${centerX} ${centerY}`,
              `L ${x1} ${y1}`,
              `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
              'Z'
            ].join(' ');

            // Alternating pattern: white and wheel color with gradient
            const segmentColor = index % 2 === 0 ? '#FFFFFF' : gameSettings.wheelColor;

            // Calculate text position
            const textAngle = startAngle + (segmentAngle * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={index % 2 === 0 ? "28" : "18"}
                  fill={index % 2 === 0 ? '#000000' : '#FFFFFF'}
                  fontWeight="bold"
                  fontFamily="Arial, sans-serif"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {index % 2 === 0 ? "🎁" : "PERDU"}
                </text>
              </g>
            );
          })}
          
          {/* Smaller center circle (Ring Color) */}
          <circle cx={centerX} cy={centerY} r="12" fill={gameSettings.ringColor} />
          
          {/* Golden triangle cursor pointing down from top - above segments */}
          <g transform={`translate(${centerX}, ${centerY - radius})`}>
            <polygon
              points="-15,0 15,0 0,25"
              fill="#FFD700"
            />
          </g>
        </svg>
      </div>
    );
  };

  // Page preview rendering with 90° gradient
  const renderPagePreview = () => {
    const backgroundStyle = { 
      background: `linear-gradient(180deg, ${gameSettings.gradientColor1} 0%, ${gameSettings.gradientColor2} 100%)` 
    };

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
              className="h-12 w-auto"
              src={gameSettings.useDefaultLogo ? "/revyulogo.png" : gameSettings.customLogoPreview} 
              alt="Logo" 
            />
          </div>
        )}
        
        {/* Content */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 text-center">
          <h1 
            className="font-bold mb-2 text-white"
            style={{ 
              fontFamily: gameSettings.titleFont,
              fontSize: sizeOptions.find(s => s.value === gameSettings.titleSize)?.pixels
            }}
          >
            {gameSettings.pageTitle}
          </h1>
          
          <p 
            className="mb-6 text-sm text-white"
            style={{ 
              fontFamily: gameSettings.subtitleFont,
              fontSize: '16px'
            }}
          >
            {gameSettings.pageSubtitle}
          </p>
          
          {/* Play Button */}
          <button 
            className="px-6 py-3 font-bold rounded-full shadow-lg transition-all duration-200 mb-2"
            style={{ 
              backgroundColor: gameSettings.playButtonColor,
              color: gameSettings.playButtonTextColor
            }}
          >
            {gameSettings.playButtonText}
          </button>
          
          {/* Wheel */}
          <div className="flex justify-center mb-2">
            <div style={{ transform: 'scale(1.2)' }}>
              {renderWheelPreview()}
            </div>
          </div>
          
          {/* Launch Button */}
          <div className="mt-1 text-center">
            <button 
              className="px-6 py-3 font-bold rounded-full shadow-lg transition-all duration-200 mb-4"
              style={{ 
                backgroundColor: gameSettings.launchButtonColor,
                color: gameSettings.launchButtonTextColor
              }}
            >
              {gameSettings.launchButtonText}
            </button>
          </div>
          
          {/* Scan Here Text */}
          <p 
            className="text-white text-sm font-medium"
          >
            {gameSettings.scanHereText}
          </p>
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

                  {/* Button Settings */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                        Button Settings
                      </h3>
                      
                      <div className="grid grid-cols-2 gap-4">
                        {/* Play Now Button Settings */}
                        <div className="space-y-3">
                          <h4 className="text-[#2d2d2d] text-[12px] font-medium">Play Now Button (Above Wheel)</h4>
                          <div>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Button Text
                            </label>
                            <input
                              type="text"
                              value={gameSettings.launchButtonText}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonText: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="PLAY NOW 🚀"
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Background Color
                            </label>
                            <input
                              type="color"
                              value={gameSettings.launchButtonColor}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonColor: e.target.value }))}
                              className="w-full h-8 border border-gray-300 rounded-lg cursor-pointer"
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Text Color
                            </label>
                            <input
                              type="color"
                              value={gameSettings.launchButtonTextColor}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonTextColor: e.target.value }))}
                              className="w-full h-8 border border-gray-300 rounded-lg cursor-pointer"
                            />
                          </div>
                        </div>

                        {/* Launch Wheel Button Settings */}
                        <div className="space-y-3">
                          <h4 className="text-[#2d2d2d] text-[12px] font-medium">Launch Wheel Button (Below Wheel)</h4>
                          <div>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Button Text
                            </label>
                            <input
                              type="text"
                              value={gameSettings.wheelButtonText}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, wheelButtonText: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="LAUNCH THE WHEEL"
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Background Color
                            </label>
                            <input
                              type="color"
                              value={gameSettings.wheelButtonColor}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, wheelButtonColor: e.target.value }))}
                              className="w-full h-8 border border-gray-300 rounded-lg cursor-pointer"
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Text Color
                            </label>
                            <input
                              type="color"
                              value={gameSettings.wheelButtonTextColor}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, wheelButtonTextColor: e.target.value }))}
                              className="w-full h-8 border border-gray-300 rounded-lg cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Wheel Configuration */}
          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Settings Panel */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-4">Wheel Configuration</h3>
                    
                    {/* Wheel Themes */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Choose a Theme
                      </label>
                      <div className="grid grid-cols-1 gap-3">
                        {wheelThemes.map((theme) => (
                          <button
                            key={theme.id}
                            onClick={() => setGameSettings(prev => ({
                              ...prev,
                              wheelTheme: theme.id,
                              ringColor: theme.ringColor,
                              wheelColor: theme.wheelColor
                            }))}
                            className={`p-4 rounded-lg border-2 transition-all duration-200 flex items-center justify-between ${
                              gameSettings.wheelTheme === theme.id
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                                : 'border-gray-300 hover:border-gray-400'
                            }`}
                          >
                            <span className="text-[#2d2d2d] font-medium">{theme.name}</span>
                            <div className="flex space-x-2">
                              <div 
                                className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                                style={{ backgroundColor: theme.ringColor }}
                              />
                              <div 
                                className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                                style={{ backgroundColor: theme.wheelColor }}
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Colors */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                          Ring Color
                        </label>
                        <div className="relative cursor-pointer" onClick={() => document.getElementById('ringColorPicker')?.click()}>
                          <input
                            id="ringColorPicker"
                            type="color"
                            value={gameSettings.ringColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, ringColor: e.target.value }))}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                          />
                          <div 
                            className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                            style={{ backgroundColor: gameSettings.ringColor }}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                          Wheel Color
                        </label>
                        <div className="relative cursor-pointer" onClick={() => document.getElementById('wheelColorPicker')?.click()}>
                          <input
                            id="wheelColorPicker"
                            type="color"
                            value={gameSettings.wheelColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, wheelColor: e.target.value }))}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                          />
                          <div 
                            className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                            style={{ backgroundColor: gameSettings.wheelColor }}
                          />
                        </div>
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
                  </div>
                </div>

                {/* Live Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Live Preview</h4>
                  <div className="w-[320px] h-[320px] mb-2">
                    {renderWheelPreview()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Prizes & Rewards */}
          {currentStep === 3 && (
            <div className="h-full p-6">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold">Prizes & Rewards</h3>
                    <p className="text-[#6b7280] text-[14px] mt-1">
                      Configure {gameSettings.segments} prizes for your wheel segments
                    </p>
                  </div>
                  <Button
                    onClick={autoBalancePrizes}
                    variant="outline"
                    className="text-[#C4BAD9] border-[#C4BAD9] hover:bg-[#C4BAD9] hover:text-white"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Auto Balance
                  </Button>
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
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {(() => {
                    // Ensure we have exactly the same number of prizes as segments
                    const currentPrizes = [...gameSettings.prizes];
                    
                    // Add missing prizes if we have fewer than segments
                    while (currentPrizes.length < gameSettings.segments) {
                      currentPrizes.push({
                        id: Date.now().toString() + currentPrizes.length,
                        name: `Prize ${currentPrizes.length + 1}`,
                        probability: 0,
                        type: 'item',
                        value: `Prize ${currentPrizes.length + 1}`
                      });
                    }
                    
                    // Remove extra prizes if we have more than segments
                    const adjustedPrizes = currentPrizes.slice(0, gameSettings.segments);
                    
                    // Update gameSettings if prizes array changed
                    if (adjustedPrizes.length !== gameSettings.prizes.length) {
                      setTimeout(() => {
                        setGameSettings(prev => ({
                          ...prev,
                          prizes: adjustedPrizes
                        }));
                      }, 0);
                    }
                    
                    return adjustedPrizes.map((prize, index) => (
                    <Card key={prize.id} className="border border-gray-200 w-full">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[16px] font-semibold text-[#2d2d2d]">Prize {index + 1}</span>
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
                    ));
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Customize Page */}
          {currentStep === 4 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Settings Panel */}
                <div className="space-y-4 overflow-y-auto">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-4">Page Customization</h3>
                    
                    {/* Page Text Settings - 3 fields on same line */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Page Text Settings
                      </label>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Page Title
                          </label>
                          <input
                            type="text"
                            value={gameSettings.pageTitle}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, pageTitle: e.target.value }))}
                            className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Enter page title"
                          />
                        </div>
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Page Subtitle
                          </label>
                          <input
                            type="text"
                            value={gameSettings.pageSubtitle}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, pageSubtitle: e.target.value }))}
                            className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Enter page subtitle"
                          />
                        </div>
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Scan Here Text
                          </label>
                          <input
                            type="text"
                            value={gameSettings.scanHereText}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, scanHereText: e.target.value }))}
                            className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Scan Here"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Background Templates */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Background Template
                      </label>
                      <select
                        value={gameSettings.gradientTemplate}
                        onChange={(e) => {
                          const selectedTemplate = gradientTemplates.find(t => t.id === e.target.value);
                          if (selectedTemplate) {
                            setGameSettings(prev => ({
                              ...prev,
                              gradientTemplate: e.target.value,
                              gradientColor1: selectedTemplate.color1,
                              gradientColor2: selectedTemplate.color2
                            }));
                          }
                        }}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      >
                        {gradientTemplates.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Custom Background Colors */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                          Start Color
                        </label>
                        <div className="relative cursor-pointer" onClick={() => document.getElementById('gradientColor1Picker')?.click()}>
                          <input
                            id="gradientColor1Picker"
                            type="color"
                            value={gameSettings.gradientColor1}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, gradientColor1: e.target.value }))}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                          />
                          <div 
                            className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                            style={{ backgroundColor: gameSettings.gradientColor1 }}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                          End Color
                        </label>
                        <div className="relative cursor-pointer" onClick={() => document.getElementById('gradientColor2Picker')?.click()}>
                          <input
                            id="gradientColor2Picker"
                            type="color"
                            value={gameSettings.gradientColor2}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, gradientColor2: e.target.value }))}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                          />
                          <div 
                            className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                            style={{ backgroundColor: gameSettings.gradientColor2 }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Button Settings */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                      {/* Play Button Settings */}
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Play Button Settings (Above Wheel)
                        </label>
                        <div className="space-y-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Button Text
                            </label>
                            <input
                              type="text"
                              value={gameSettings.playButtonText}
                              onChange={(e) => setGameSettings(prev => ({...prev, playButtonText: e.target.value}))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Button text"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Background Color
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('buttonColorPicker')?.click()}>
                              <input
                                id="buttonColorPicker"
                                type="color"
                                value={gameSettings.playButtonColor}
                                onChange={(e) => setGameSettings(prev => ({...prev, playButtonColor: e.target.value}))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: gameSettings.playButtonColor }}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Text Color
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('buttonTextColorPicker')?.click()}>
                              <input
                                id="buttonTextColorPicker"
                                type="color"
                                value={gameSettings.playButtonTextColor}
                                onChange={(e) => setGameSettings(prev => ({...prev, playButtonTextColor: e.target.value}))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: gameSettings.playButtonTextColor }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Launch Wheel Button Settings */}
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Launch Button Settings (Below Wheel)
                        </label>
                        <div className="space-y-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Button Text
                            </label>
                            <input
                              type="text"
                              value={gameSettings.launchButtonText}
                              onChange={(e) => setGameSettings(prev => ({...prev, launchButtonText: e.target.value}))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Launch button text"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Background Color
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('launchButtonColorPicker')?.click()}>
                              <input
                                id="launchButtonColorPicker"
                                type="color"
                                value={gameSettings.launchButtonColor}
                                onChange={(e) => setGameSettings(prev => ({...prev, launchButtonColor: e.target.value}))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: gameSettings.launchButtonColor }}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Text Color
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('launchButtonTextColorPicker')?.click()}>
                              <input
                                id="launchButtonTextColorPicker"
                                type="color"
                                value={gameSettings.launchButtonTextColor}
                                onChange={(e) => setGameSettings(prev => ({...prev, launchButtonTextColor: e.target.value}))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-10 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: gameSettings.launchButtonTextColor }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Live Preview</h4>
                  <div className="flex-1 overflow-hidden">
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
            onClick={onClose}
            variant="outline"
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
          >
            Cancel
          </Button>
          
          <div className="flex items-center space-x-3">
            <Button
              onClick={handlePrevious}
              disabled={currentStep === 1}
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50 disabled:opacity-50"
            >
              <ChevronLeft className="w-4 h-4 mr-2" />
              Previous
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