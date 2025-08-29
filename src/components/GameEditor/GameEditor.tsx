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
    const centerX = 200;
    const centerY = 200;
    const radius = 160;
    const anglePerSegment = 360 / gameSettings.segments;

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
          <circle cx={centerX} cy={centerY} r={radius + 8} fill="none" stroke="#ffca4f" strokeWidth="3" />
          <circle cx={centerX} cy={centerY} r={radius + 5} fill={gameSettings.ringColor} />
          <circle cx={centerX} cy={centerY} r={radius} fill="none" stroke="#ffca4f" strokeWidth="7" />
          
          {/* Scintillating bulbs inside the ring - larger and more diffuse */}
          {[...Array(24)].map((_, i) => {
            const angle = (i * 15) * (Math.PI / 180); // 24 bulbs, 15 degrees apart
            const circleRadius = radius + 6; // Inside the ring border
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
              points="-15,10 15,10 0,35"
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

            // Alternating pattern: white and wheel color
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
                  fontSize={index % 2 === 0 ? (gameSettings.segments <= 6 ? "28" : "20") : (gameSettings.segments <= 6 ? "18" : "14")}
                  fill={index % 2 === 0 ? '#000000' : '#FFFFFF'}
                  fontWeight="bold"
                  fontFamily="Arial, sans-serif"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  <tspan className={index % 2 === 0 ? "animate-pulse" : ""}>
                    {index % 2 === 0 ? "🎁" : "PERDU"}
                  </tspan>
                </text>
              </g>
            );
          })}
          
          {/* Smaller center circle (Ring Color) */}
          <circle cx={centerX} cy={centerY} r="12" fill={gameSettings.ringColor} />
          
          {/* Golden triangle cursor pointing down from top - above segments */}
          <g transform={`translate(${centerX}, ${centerY - radius + 4})`}>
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
          <div className="mb-4" style={{ transform: 'scale(0.6)' }}>
            {renderWheelPreview()}
          </div>
          
          <h1 
            className="font-bold mb-2"
            style={{ 
              fontFamily: gameSettings.titleFont,
              fontSize: sizeOptions.find(s => s.value === gameSettings.titleSize)?.pixels,
              color: '#FFFFFF'
            }}
          >
            {gameSettings.pageTitle}
          </h1>
          
          <p 
            className="mb-4"
            style={{ 
              fontFamily: gameSettings.subtitleFont,
              fontSize: sizeOptions.find(s => s.value === gameSettings.subtitleSize)?.pixels,
              color: '#FFFFFF'
            }}
          >
            {gameSettings.pageSubtitle}
          </p>
          
          <button 
            className="mt-4 px-6 py-3 rounded-lg font-bold text-lg"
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
      <Card className="w-full max-w-6xl h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-4">
            <Sparkles className="h-6 w-6 text-yellow-500" />
            <h2 className="text-2xl font-bold">
              {isCreating ? 'Create New Game' : 'Edit Game'}
            </h2>
          </div>
          <Button