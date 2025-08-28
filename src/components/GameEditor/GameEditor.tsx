import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Plus, Trash2, Settings, Save, Eye, Edit3, RotateCcw, Palette, Upload, Image, Sparkles, Target, Gift, TrendingUp, Users, FileText, Printer } from "lucide-react";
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
  const [currentSection, setCurrentSection] = useState<'create' | 'edit' | 'customize'>('create');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  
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
    backgroundColor: '#ffffff',
    textColor: '#2d2d2d',
    buttonColor: '#C4BAD9',
    backgroundGradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    useGradientBackground: false,
    logo: null as File | null,
    logoPreview: "",
    useDefaultLogo: true,
    titleFont: 'Inter',
    subtitleFont: 'Inter',
    titleSize: '32px',
    subtitleSize: '18px',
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

  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const [uploadError, setUploadError] = useState("");
  const [bannerUploadError, setBannerUploadError] = useState("");

  const segmentOptions = [2, 4, 6, 8, 10, 12];
  const defaultLogoUrl = "/revyulogo.png";
  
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

  const backgroundGradients = [
    'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  ];

  const fontOptions = [
    'Inter', 'Montserrat', 'Roboto', 'Open Sans', 'Lato', 'Poppins'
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

  const validateForm = () => {
    const newErrors: {[key: string]: string} = {};
    
    if (!gameSettings.name.trim()) {
      newErrors.name = 'Game name is required';
    }
    
    if (!gameSettings.pageTitle.trim()) {
      newErrors.pageTitle = 'Page title is required';
    }
    
    if (!gameSettings.pageSubtitle.trim()) {
      newErrors.pageSubtitle = 'Page subtitle is required';
    }

    const totalProbability = gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0);
    if (totalProbability !== 100) {
      newErrors.prizes = 'Prize probabilities must total 100%';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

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

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Please upload a valid image file (PNG, JPG, SVG)');
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('File size must be less than 2MB');
      return;
    }

    setUploadError('');
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setGameSettings(prev => ({
        ...prev,
        logo: file,
        logoPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setBannerUploadError('Please upload a valid image file (PNG, JPG)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setBannerUploadError('File size must be less than 5MB');
      return;
    }

    setBannerUploadError('');
    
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

  const handleRemoveLogo = () => {
    setGameSettings(prev => ({
      ...prev,
      logo: null,
      logoPreview: ""
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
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

  const applyColorTemplate = (template: any) => {
    setGameSettings(prev => ({
      ...prev,
      wheelColor1: template.wheelColor1,
      ringColor: template.ringColor
    }));
  };

  const handleSaveGame = () => {
    if (!validateForm()) {
      return;
    }

    try {
      console.log('Saving game settings:', gameSettings);
      
      if (isCreating && onGameCreated) {
        const newGameData = {
          ...gameSettings,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
          status: 'active'
        };
        
        onGameCreated(newGameData);
      } else {
        onClose();
      }
      
    } catch (error) {
      console.error('Error saving game:', error);
      setErrors({ general: 'Error saving game' });
    }
  };

  const handleReset = () => {
    setGameSettings({
      name: "New Wheel Game",
      description: "",
      pageTitle: "Spin & Win Amazing Prizes!",
      pageSubtitle: "Play our game and discover incredible rewards",
      pageBanner: null,
      pageBannerPreview: "",
      pageLanguage: 'default',
      useCustomLanguage: false,
      segments: 6,
      wheelColor1: '#DC2626',
      wheelColor2: '#FFFFFF',
      ringColor: '#DC143C',
      backgroundColor: '#ffffff',
      textColor: '#2d2d2d',
      buttonColor: '#C4BAD9',
      backgroundGradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      useGradientBackground: false,
      logo: null,
      logoPreview: "",
      useDefaultLogo: true,
      titleFont: 'Inter',
      subtitleFont: 'Inter',
      titleSize: '32px',
      subtitleSize: '18px',
      prizes: [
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
    setErrors({});
    setUploadError("");
    setBannerUploadError("");
  };

  // Render wheel preview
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
              const angle = (i * 22.5) * (Math.PI / 180);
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

  // Render live preview for customize section
  const renderLivePreview = () => {
    const backgroundStyle = gameSettings.useGradientBackground 
      ? { background: gameSettings.backgroundGradient }
      : { backgroundColor: gameSettings.backgroundColor };

    return (
      <div 
        className="w-full h-full rounded-lg border-2 border-gray-200 relative overflow-hidden flex flex-col items-center justify-center p-6"
        style={backgroundStyle}
      >
        {/* Banner */}
        {gameSettings.pageBannerPreview && (
          <div className="w-full h-24 mb-4 rounded-lg overflow-hidden">
            <img 
              src={gameSettings.pageBannerPreview} 
              alt="Banner" 
              className="w-full h-full object-cover"
            />
          </div>
        )}
        
        {/* Logo */}
        {(gameSettings.useDefaultLogo || gameSettings.logoPreview) && (
          <div className="mb-4">
            <img 
              src={gameSettings.useDefaultLogo ? defaultLogoUrl : gameSettings.logoPreview} 
              alt="Logo" 
              className="h-12 w-auto object-contain"
            />
          </div>
        )}
        
        {/* Title */}
        <h1 
          className="font-bold mb-2 text-center"
          style={{ 
            color: gameSettings.textColor,
            fontFamily: gameSettings.titleFont,
            fontSize: gameSettings.titleSize
          }}
        >
          {gameSettings.pageTitle}
        </h1>
        
        {/* Subtitle */}
        <p 
          className="mb-4 text-center"
          style={{ 
            color: gameSettings.textColor,
            fontFamily: gameSettings.subtitleFont,
            fontSize: gameSettings.subtitleSize
          }}
        >
          {gameSettings.pageSubtitle}
        </p>
        
        {/* Wheel Preview */}
        <div className="mb-4 scale-75">
          {renderWheelPreview()}
        </div>
        
        {/* Button */}
        <button 
          className="px-6 py-3 rounded-[25px] font-bold text-white shadow-lg"
          style={{ backgroundColor: gameSettings.buttonColor }}
        >
          PLAY NOW!
        </button>
      </div>
    );
  };

  const renderCreateSection = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-4">
          <Plus className="w-8 h-8 text-[#7C3AED]" />
        </div>
        <h3 className="text-[#2d2d2d] text-[24px] font-bold mb-2">
          Create New Game
        </h3>
        <p className="text-[#6b7280] text-[16px]">
          Set up your interactive game to engage customers and collect reviews
        </p>
      </div>

      <div className="grid grid-cols-3 gap-6 mb-8">
        <div className="text-center p-6 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200">
          <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Users className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
            More Engagement
          </h4>
          <p className="text-[#6b7280] text-[12px] leading-relaxed">
            Increase customer interaction by up to 400%
          </p>
        </div>

        <div className="text-center p-6 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200">
          <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
            Better Reviews
          </h4>
          <p className="text-[#6b7280] text-[12px] leading-relaxed">
            Collect 300% more positive Google reviews
          </p>
        </div>

        <div className="text-center p-6 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200">
          <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Gift className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
            Customer Loyalty
          </h4>
          <p className="text-[#6b7280] text-[12px] leading-relaxed">
            Create memorable and fun experiences
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 shadow-lg">
        <div className="space-y-6">
          <div>
            <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
              Game Name *
            </label>
            <input
              type="text"
              value={gameSettings.name}
              onChange={(e) => setGameSettings({ ...gameSettings, name: e.target.value })}
              className={`w-full p-4 border-2 rounded-xl text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                errors.name ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Ex: Magic Fortune Wheel"
            />
            {errors.name && (
              <p className="text-red-600 text-[12px] mt-1">{errors.name}</p>
            )}
          </div>
          
          <div>
            <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
              Description
            </label>
            <textarea
              value={gameSettings.description}
              onChange={(e) => setGameSettings({ ...gameSettings, description: e.target.value })}
              rows={3}
              className="w-full p-4 border-2 border-gray-300 rounded-xl text-[#2d2d2d] text-[16px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
              placeholder="Describe your game and its purpose..."
            />
          </div>

          <div>
            <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
              Number of Segments
            </label>
            <div className="grid grid-cols-6 gap-3">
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
        </div>
      </div>
    </div>
  );

  const renderEditSection = () => (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-4">
          <Edit3 className="w-8 h-8 text-[#7C3AED]" />
        </div>
        <h3 className="text-[#2d2d2d] text-[24px] font-bold mb-2">
          Edit Game Settings
        </h3>
        <p className="text-[#6b7280] text-[16px]">
          Modify your game configuration and prizes
        </p>
      </div>

      <div className="grid grid-cols-2 gap-8">
        {/* Left Column - Settings */}
        <div className="space-y-6">
          {/* Color Templates */}
          <div className="bg-white rounded-xl p-6 shadow-lg">
            <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
              Color Themes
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

          {/* Custom Colors */}
          <div className="bg-white rounded-xl p-6 shadow-lg">
            <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
              Custom Colors
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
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
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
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

        {/* Right Column - Preview */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4 text-center">
            Live Preview
          </h3>
          {renderWheelPreview()}
          
          <div className="mt-6 space-y-2 text-center">
            <div className="text-[#6b7280] text-[12px] font-medium">Game Info:</div>
            <div className="text-[#2d2d2d] text-[14px] font-semibold">{gameSettings.name}</div>
            <div className="text-[#6b7280] text-[12px]">{gameSettings.segments} segments</div>
            <div className="text-[#6b7280] text-[12px]">{gameSettings.prizes.length} prizes configured</div>
          </div>
        </div>
      </div>

      {/* Prizes Configuration */}
      <div className="bg-white rounded-xl p-6 shadow-lg">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-[#2d2d2d] text-[20px] font-semibold mb-1">
              Prizes Configuration
            </h3>
            <p className="text-[#6b7280] text-[14px]">
              Configure {gameSettings.segments} prizes for your wheel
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
              Auto Balance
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
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Prize Name</label>
                  <input
                    type="text"
                    value={prize.name}
                    onChange={(e) => updatePrize(index, 'name', e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder="Ex: 10% discount"
                  />
                </div>

                <div className="col-span-2">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Type</label>
                  <select
                    value={prize.type}
                    onChange={(e) => updatePrize(index, 'type', e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                  >
                    <option value="percentage">% Discount</option>
                    <option value="fixed">Fixed Prize</option>
                  </select>
                </div>

                <div className="col-span-3">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Value</label>
                  <input
                    type="text"
                    value={prize.value}
                    onChange={(e) => updatePrize(index, 'value', e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder={prize.type === 'percentage' ? '10' : 'Free Coffee'}
                  />
                </div>

                <div className="col-span-2">
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">Probability (%)</label>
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
              ⚠️ Probabilities must total exactly 100% to save the game.
            </p>
          </div>
        )}

        {errors.prizes && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800 text-[14px] font-medium">
              {errors.prizes}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderCustomizeSection = () => (
    <div className="grid grid-cols-2 gap-8 h-full">
      {/* Left Column - Customization Controls */}
      <div className="space-y-6 overflow-y-auto pr-4">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-4">
            <Palette className="w-8 h-8 text-[#7C3AED]" />
          </div>
          <h3 className="text-[#2d2d2d] text-[24px] font-bold mb-2">
            Customize Your Page
          </h3>
          <p className="text-[#6b7280] text-[16px]">
            Personalize the appearance of your game page
          </p>
        </div>

        {/* Page Content */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
            Page Content
          </h4>
          
          <div className="space-y-4">
            <div>
              <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                Main Title *
              </label>
              <input
                type="text"
                value={gameSettings.pageTitle}
                onChange={(e) => setGameSettings({ ...gameSettings, pageTitle: e.target.value })}
                className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                  errors.pageTitle ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Spin & Win Amazing Prizes!"
              />
              {errors.pageTitle && (
                <p className="text-red-600 text-[12px] mt-1">{errors.pageTitle}</p>
              )}
            </div>

            <div>
              <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                Subtitle *
              </label>
              <input
                type="text"
                value={gameSettings.pageSubtitle}
                onChange={(e) => setGameSettings({ ...gameSettings, pageSubtitle: e.target.value })}
                className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                  errors.pageSubtitle ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Play our game and discover incredible rewards"
              />
              {errors.pageSubtitle && (
                <p className="text-red-600 text-[12px] mt-1">{errors.pageSubtitle}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Title Font
                </label>
                <select
                  value={gameSettings.titleFont}
                  onChange={(e) => setGameSettings({ ...gameSettings, titleFont: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                >
                  {fontOptions.map(font => (
                    <option key={font} value={font}>{font}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Title Size
                </label>
                <select
                  value={gameSettings.titleSize}
                  onChange={(e) => setGameSettings({ ...gameSettings, titleSize: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                >
                  <option value="24px">Small (24px)</option>
                  <option value="32px">Medium (32px)</option>
                  <option value="40px">Large (40px)</option>
                  <option value="48px">Extra Large (48px)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Subtitle Font
                </label>
                <select
                  value={gameSettings.subtitleFont}
                  onChange={(e) => setGameSettings({ ...gameSettings, subtitleFont: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                >
                  {fontOptions.map(font => (
                    <option key={font} value={font}>{font}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Subtitle Size
                </label>
                <select
                  value={gameSettings.subtitleSize}
                  onChange={(e) => setGameSettings({ ...gameSettings, subtitleSize: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                >
                  <option value="14px">Small (14px)</option>
                  <option value="16px">Medium (16px)</option>
                  <option value="18px">Large (18px)</option>
                  <option value="20px">Extra Large (20px)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Logo Settings */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
            Logo Settings
          </h4>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="logoOption"
                  checked={gameSettings.useDefaultLogo}
                  onChange={() => setGameSettings({ ...gameSettings, useDefaultLogo: true })}
                  className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                />
                <span className="text-[#2d2d2d] text-[14px]">Use default company logo</span>
              </label>
              
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="logoOption"
                  checked={!gameSettings.useDefaultLogo}
                  onChange={() => setGameSettings({ ...gameSettings, useDefaultLogo: false })}
                  className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                />
                <span className="text-[#2d2d2d] text-[14px]">Upload custom logo</span>
              </label>
            </div>

            {!gameSettings.useDefaultLogo && (
              <div className="space-y-3">
                {gameSettings.logoPreview ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                      <img 
                        src={gameSettings.logoPreview} 
                        alt="Custom Logo Preview" 
                        className="max-h-16 w-auto object-contain mx-auto"
                      />
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        variant="outline"
                        className="flex-1 text-[12px] py-2 rounded-[25px]"
                      >
                        Change Logo
                      </Button>
                      <Button
                        onClick={handleRemoveLogo}
                        variant="outline"
                        className="text-red-600 border-red-300 hover:bg-red-50 text-[12px] py-2 rounded-[25px]"
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-[#C4BAD9] transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-[#6b7280] text-[14px] mb-1">
                      Click to upload or drag & drop
                    </p>
                    <p className="text-[#9ca3af] text-[12px]">
                      PNG, JPG, SVG (max 2MB)
                    </p>
                  </div>
                )}
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                
                {uploadError && (
                  <p className="text-red-600 text-[12px]">{uploadError}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Banner Settings */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
            Banner Image
          </h4>
          
          <div className="space-y-3">
            {gameSettings.pageBannerPreview ? (
              <div className="space-y-3">
                <div className="w-full h-24 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg overflow-hidden">
                  <img 
                    src={gameSettings.pageBannerPreview} 
                    alt="Banner Preview" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex space-x-2">
                  <Button
                    onClick={() => bannerInputRef.current?.click()}
                    variant="outline"
                    className="flex-1 text-[12px] py-2 rounded-[25px]"
                  >
                    Change Banner
                  </Button>
                  <Button
                    onClick={handleRemoveBanner}
                    variant="outline"
                    className="text-red-600 border-red-300 hover:bg-red-50 text-[12px] py-2 rounded-[25px]"
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <div
                className="w-full h-24 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#C4BAD9] transition-colors"
                onClick={() => bannerInputRef.current?.click()}
              >
                <Upload className="w-6 h-6 text-gray-400 mb-1" />
                <span className="text-[12px] text-gray-600">Upload banner image</span>
                <span className="text-[10px] text-gray-400">PNG, JPG (max 5MB)</span>
              </div>
            )}
            
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              onChange={handleBannerUpload}
              className="hidden"
            />
            
            {bannerUploadError && (
              <p className="text-red-600 text-[12px]">{bannerUploadError}</p>
            )}
          </div>
        </div>

        {/* Background Settings */}
        <div className="bg-white rounded-xl p-6 shadow-lg">
          <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
            Background Settings
          </h4>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="backgroundType"
                  checked={!gameSettings.useGradientBackground}
                  onChange={() => setGameSettings({ ...gameSettings, useGradientBackground: false })}
                  className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                />
                <span className="text-[#2d2d2d] text-[14px]">Solid color</span>
              </label>
              
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="backgroundType"
                  checked={gameSettings.useGradientBackground}
                  onChange={() => setGameSettings({ ...gameSettings, useGradientBackground: true })}
                  className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                />
                <span className="text-[#2d2d2d] text-[14px]">Gradient background</span>
              </label>
            </div>

            {!gameSettings.useGradientBackground ? (
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Background Color
                </label>
                <input
                  type="color"
                  value={gameSettings.backgroundColor}
                  onChange={(e) => setGameSettings({ ...gameSettings, backgroundColor: e.target.value })}
                  className="w-full h-12 rounded-lg border border-gray-300 cursor-pointer"
                />
              </div>
            ) : (
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Gradient Templates
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {backgroundGradients.map((gradient, index) => (
                    <button
                      key={index}
                      onClick={() => setGameSettings({ ...gameSettings, backgroundGradient: gradient })}
                      className={`h-12 rounded-lg border-2 transition-colors ${
                        gameSettings.backgroundGradient === gradient 
                          ? 'border-[#C4BAD9]' 
                          : 'border-gray-300 hover:border-[#C4BAD9]'
                      }`}
                      style={{ background: gradient }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Text Color
                </label>
                <input
                  type="color"
                  value={gameSettings.textColor}
                  onChange={(e) => setGameSettings({ ...gameSettings, textColor: e.target.value })}
                  className="w-full h-12 rounded-lg border border-gray-300 cursor-pointer"
                />
              </div>
              
              <div>
                <label className="text-[#6b7280] text-[14px] font-medium block mb-2">
                  Button Color
                </label>
                <input
                  type="color"
                  value={gameSettings.buttonColor}
                  onChange={(e) => setGameSettings({ ...gameSettings, buttonColor: e.target.value })}
                  className="w-full h-12 rounded-lg border border-gray-300 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column - Live Preview */}
      <div className="flex flex-col">
        <div className="text-center mb-4">
          <h4 className="text-[#2d2d2d] text-[18px] font-semibold flex items-center justify-center">
            <Eye className="w-5 h-5 mr-2" />
            Live Preview
          </h4>
          <p className="text-[#6b7280] text-[14px]">
            See your changes in real-time
          </p>
        </div>
        
        <div className="flex-1 min-h-[600px]">
          {renderLivePreview()}
        </div>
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
                {isCreating ? 'Create New Game' : 'Edit Game'}
              </h2>
              <p className="text-[#6b7280] text-[14px] mt-1">
                {currentSection === 'create' && 'Set up your game basics'}
                {currentSection === 'edit' && 'Modify game settings and prizes'}
                {currentSection === 'customize' && 'Customize your game page appearance'}
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            onClick={onClose} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-gray-500" />
          </Button>
        </div>

        {/* Section Navigation */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setCurrentSection('create')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-[14px] font-medium transition-all duration-200 ${
                currentSection === 'create'
                  ? 'bg-white text-[#2d2d2d] shadow-sm'
                  : 'text-[#6b7280] hover:text-[#2d2d2d]'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Create Game</span>
            </button>
            <button
              onClick={() => setCurrentSection('edit')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-[14px] font-medium transition-all duration-200 ${
                currentSection === 'edit'
                  ? 'bg-white text-[#2d2d2d] shadow-sm'
                  : 'text-[#6b7280] hover:text-[#2d2d2d]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Edit Game</span>
            </button>
            <button
              onClick={() => setCurrentSection('customize')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-[14px] font-medium transition-all duration-200 ${
                currentSection === 'customize'
                  ? 'bg-white text-[#2d2d2d] shadow-sm'
                  : 'text-[#6b7280] hover:text-[#2d2d2d]'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Customize Page</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {currentSection === 'create' && renderCreateSection()}
          {currentSection === 'edit' && renderEditSection()}
          {currentSection === 'customize' && renderCustomizeSection()}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button
            onClick={handleReset}
            variant="outline"
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 px-6 py-3 rounded-[25px] font-semibold text-[16px] transition-all duration-200"
          >
            <RotateCcw className="w-5 h-5 mr-2" />
            Reset
          </Button>
          
          <div className="text-[#6b7280] text-[14px]">
            {currentSection === 'create' && 'Configure your game basics'}
            {currentSection === 'edit' && 'Modify settings and prizes'}
            {currentSection === 'customize' && 'Personalize your page'}
          </div>
          
          <Button
            onClick={handleSaveGame}
            className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-[25px] font-semibold text-[16px] transition-all duration-200"
          >
            <Save className="w-5 h-5 mr-2" />
            {isCreating ? 'Create Game' : 'Save Changes'}
          </Button>
        </div>

        {/* Error Messages */}
        {errors.general && (
          <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 bg-red-50 border border-red-200 rounded-lg p-4 shadow-lg">
            <p className="text-red-800 text-[14px] font-medium">{errors.general}</p>
          </div>
        )}
      </div>
    </div>
  );
};