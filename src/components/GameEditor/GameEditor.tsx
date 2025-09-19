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

const steps = [
  { number: 1, title: 'General Settings', icon: Settings },
  { number: 2, title: 'Wheel Configuration', icon: Gift },
  { number: 3, title: 'Prizes & Rewards', icon: Sparkles },
  { number: 4, title: 'Customize Page', icon: Palette }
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
    title: gameData?.title || "SPIN & WIN",
    subtitle: gameData?.subtitle || "AMAZING PRIZES AWAIT",
    title: gameData?.title || "SPIN & WIN",
    subtitle: gameData?.subtitle || "AMAZING PRIZES AWAIT",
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
    launchButtonText: gameData?.launchButtonText || 'LAUNCH WHEEL',
    launchButtonColor: gameData?.launchButtonColor || '#FFC107',
    launchButtonTextColor: gameData?.launchButtonTextColor || '#000000'
  });

  const colorVariants = [
    { id: 1, name: 'Rouge', color: '#DC2626', image: '/Revyu-0.jpg' },
    { id: 2, name: 'Violet', color: '#9B59B6', image: '/Revyu-flyer-1-6.jpg' },
    { id: 3, name: 'Bleu', color: '#3498DB', image: '/Revyu-flyer-1-2.jpg' },
    { id: 4, name: 'Vert', color: '#27AE60', image: '/Revyu-flyer-1-3.jpg' },
    { id: 5, name: 'Orange', color: '#E67E22', image: '/Revyu-flyer-1-4.jpg' },
    { id: 6, name: 'Gris', color: '#95A5A6', image: '/Revyu-flyer-1-5.jpg' }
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

  // File handling functions
  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setGameSettings(prev => ({
          ...prev,
          customLogo: file,
          customLogoPreview: e.target?.result as string,
          useDefaultLogo: false
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setGameSettings(prev => ({
          ...prev,
          pageBanner: file,
          pageBannerPreview: e.target?.result as string
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const resetToDefaultLogo = () => {
    setGameSettings(prev => ({
      ...prev,
      useDefaultLogo: true,
      customLogo: null,
      customLogoPreview: ''
    }));
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
  };

  const removeBanner = () => {
    setGameSettings(prev => ({
      ...prev,
      pageBanner: null,
      pageBannerPreview: ''
    }));
    if (bannerInputRef.current) {
      bannerInputRef.current.value = '';
    }
  };

  // Apply gradient template
  const applyGradientTemplate = (template: any) => {
    setGameSettings(prev => ({
      ...prev,
      gradientTemplate: template.id,
      gradientColor1: template.color1,
      gradientColor2: template.color2
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {isCreating ? 'Create New Game' : 'Edit Game'}
            </h2>
            <p className="text-gray-600 mt-1">
              {steps.find(step => step.number === currentStep)?.title}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Progress Steps */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.number;
              const isCompleted = currentStep > step.number;
              
              return (
                <div key={step.number} className="flex items-center">
                  <div className={`
                    flex items-center justify-center w-10 h-10 rounded-full border-2 transition-colors
                    ${isActive ? 'bg-blue-600 border-blue-600 text-white' : 
                      isCompleted ? 'bg-green-600 border-green-600 text-white' : 
                      'border-gray-300 text-gray-400'}
                  `}>
                    {isCompleted ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                  </div>
                  <div className="ml-3">
                    <p className={`text-sm font-medium ${isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-500'}`}>
                      Step {step.number}
                    </p>
                    <p className={`text-xs ${isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-400'}`}>
                      {step.title}
                    </p>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={`w-16 h-0.5 mx-4 ${isCompleted ? 'bg-green-600' : 'bg-gray-300'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Step 1: General Settings */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Game Name *
                </label>
                <input
                  type="text"
                  value={gameSettings.name}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, name: e.target.value }))}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.name ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Enter game name"
                />
                {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Game Description *
                </label>
                <textarea
                  value={gameSettings.description}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, description: e.target.value }))}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.description ? 'border-red-500' : 'border-gray-300'
                  }`}
                  rows={3}
                  placeholder="Describe your game"
                />
                {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Number of Segments
                </label>
                <select
                  value={gameSettings.segments}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, segments: parseInt(e.target.value) }))}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {[4, 6, 8, 10, 12].map(num => (
                    <option key={num} value={num}>{num} segments</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Step 2: Wheel Configuration */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-4">
                  Wheel Theme
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {wheelThemes.map(theme => (
                    <div
                      key={theme.id}
                      onClick={() => setGameSettings(prev => ({
                        ...prev,
                        wheelTheme: theme.id,
                        ringColor: theme.ringColor,
                        wheelColor: theme.wheelColor
                      }))}
                      className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                        gameSettings.wheelTheme === theme.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="flex space-x-1">
                          <div
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: theme.ringColor }}
                          />
                          <div
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: theme.wheelColor }}
                          />
                        </div>
                        <span className="text-sm font-medium">{theme.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Ring Color
                  </label>
                  <div className="flex items-center space-x-3">
                    <input
                      type="color"
                      value={gameSettings.ringColor}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, ringColor: e.target.value }))}
                      className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                    />
                    <input
                      type="text"
                      value={gameSettings.ringColor}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, ringColor: e.target.value }))}
                      className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Wheel Color
                  </label>
                  <div className="flex items-center space-x-3">
                    <input
                      type="color"
                      value={gameSettings.wheelColor}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, wheelColor: e.target.value }))}
                      className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                    />
                    <input
                      type="text"
                      value={gameSettings.wheelColor}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, wheelColor: e.target.value }))}
                      className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Prizes & Rewards */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Configure Prizes</h3>
                <Button
                  onClick={addPrize}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  size="sm"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Prize
                </Button>
              </div>

              {errors.prizes && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-red-600 text-sm">{errors.prizes}</p>
                </div>
              )}

              <div className="space-y-4">
                {gameSettings.prizes.map((prize, index) => (
                  <Card key={prize.id} className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Prize Name
                        </label>
                        <input
                          type="text"
                          value={prize.name}
                          onChange={(e) => updatePrize(index, 'name', e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Type
                        </label>
                        <select
                          value={prize.type}
                          onChange={(e) => updatePrize(index, 'type', e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="percentage">Percentage</option>
                          <option value="item">Item</option>
                          <option value="freebie">Freebie</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Probability (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={prize.probability}
                          onChange={(e) => updatePrize(index, 'probability', parseFloat(e.target.value) || 0)}
                          className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>

                      <div className="flex items-center space-x-2">
                        <Button
                          onClick={() => removePrize(index)}
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">
                    Total Probability:
                  </span>
                  <span className={`text-sm font-bold ${
                    Math.abs(gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0) - 100) < 0.1
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}>
                    {gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Customize Page */}
          {currentStep === 4 && (
            <div className="space-y-8">
              {/* Page Content Section */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Page Content</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                      Titre principal
                    </label>
                    <input
                      type="text"
                      value={gameSettings.title}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white mb-2"
                      placeholder="SPIN & WIN"
                    />
                    
                    <div className="flex items-center justify-between">
                      <span className="text-[#6b7280] text-[11px]">
                        Titre accrocheur
                      </span>
                      <span className="text-[#6b7280] text-[11px]">
                        {gameSettings.title.length}/20
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                      Sous-titre (max 30 caractères)
                    </label>
                    <input
                      type="text"
                      value={gameSettings.subtitle}
                      onChange={(e) => {
                        if (e.target.value.length <= 30) {
                          setGameSettings(prev => ({ ...prev, subtitle: e.target.value }));
                        }
                      }}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white mb-2"
                      placeholder="AMAZING PRIZES AWAIT"
                    />
                    
                    <div className="flex items-center justify-between">
                      <span className="text-[#6b7280] text-[11px]">
                        Description courte
                      </span>
                      <span className="text-[#6b7280] text-[11px]">
                        {gameSettings.subtitle.length}/30
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                      Titre de la page
                    </label>
                    <input
                      type="text"
                      value={gameSettings.pageTitle}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, pageTitle: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white"
                      placeholder="Spin & Win Amazing Prizes!"
                    />
                  </div>

                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                      Description de la page
                    </label>
                    <input
                      type="text"
                      value={gameSettings.pageSubtitle}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, pageSubtitle: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white"
                      placeholder="Play our game and discover incredible rewards"
                    />
                  </div>
                </div>
              </div>

              {/* Typography Section */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Typography</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Title Font
                    </label>
                    <select
                      value={gameSettings.titleFont}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, titleFont: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {fontOptions.map(font => (
                        <option key={font} value={font}>{font}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Title Size
                    </label>
                    <select
                      value={gameSettings.titleSize}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, titleSize: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {sizeOptions.map(size => (
                        <option key={size.value} value={size.value}>
                          {size.label} ({size.pixels})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Subtitle Font
                    </label>
                    <select
                      value={gameSettings.subtitleFont}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, subtitleFont: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {fontOptions.map(font => (
                        <option key={font} value={font}>{font}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Subtitle Size
                    </label>
                    <select
                      value={gameSettings.subtitleSize}
                      onChange={(e) => setGameSettings(prev => ({ ...prev, subtitleSize: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {sizeOptions.map(size => (
                        <option key={size.value} value={size.value}>
                          {size.label} ({size.pixels})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Background Section */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Background</h3>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-4">
                      Background Type
                    </label>
                    <div className="flex space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="backgroundType"
                          value="solid"
                          checked={gameSettings.backgroundType === 'solid'}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, backgroundType: e.target.value as 'solid' | 'gradient' }))}
                          className="mr-2"
                        />
                        Solid Color
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="backgroundType"
                          value="gradient"
                          checked={gameSettings.backgroundType === 'gradient'}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, backgroundType: e.target.value as 'solid' | 'gradient' }))}
                          className="mr-2"
                        />
                        Gradient
                      </label>
                    </div>
                  </div>

                  {gameSettings.backgroundType === 'solid' ? (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Background Color
                      </label>
                      <div className="flex items-center space-x-3">
                        <input
                          type="color"
                          value={gameSettings.backgroundColor}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, backgroundColor: e.target.value }))}
                          className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                        />
                        <input
                          type="text"
                          value={gameSettings.backgroundColor}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, backgroundColor: e.target.value }))}
                          className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-4">
                          Gradient Templates
                        </label>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                          {gradientTemplates.map(template => (
                            <div
                              key={template.id}
                              onClick={() => applyGradientTemplate(template)}
                              className={`p-3 rounded-lg cursor-pointer border-2 transition-all ${
                                gameSettings.gradientTemplate === template.id
                                  ? 'border-blue-500'
                                  : 'border-gray-200 hover:border-gray-300'
                              }`}
                              style={{
                                background: `linear-gradient(135deg, ${template.color1}, ${template.color2})`
                              }}
                            >
                              <div className="text-white text-sm font-medium text-center">
                                {template.name}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Gradient Color 1
                          </label>
                          <div className="flex items-center space-x-3">
                            <input
                              type="color"
                              value={gameSettings.gradientColor1}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, gradientColor1: e.target.value }))}
                              className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                            />
                            <input
                              type="text"
                              value={gameSettings.gradientColor1}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, gradientColor1: e.target.value }))}
                              className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Gradient Color 2
                          </label>
                          <div className="flex items-center space-x-3">
                            <input
                              type="color"
                              value={gameSettings.gradientColor2}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, gradientColor2: e.target.value }))}
                              className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                            />
                            <input
                              type="text"
                              value={gameSettings.gradientColor2}
                              onChange={(e) => setGameSettings(prev => ({ ...prev, gradientColor2: e.target.value }))}
                              className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Buttons Section */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Buttons</h3>
                
                <div className="space-y-6">
                  <div>
                    <h4 className="text-md font-medium text-gray-800 mb-4">Play Button</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Button Text
                        </label>
                        <input
                          type="text"
                          value={gameSettings.playButtonText}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonText: e.target.value }))}
                          className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Background Color
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="color"
                            value={gameSettings.playButtonColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonColor: e.target.value }))}
                            className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                          />
                          <input
                            type="text"
                            value={gameSettings.playButtonColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonColor: e.target.value }))}
                            className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Text Color
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="color"
                            value={gameSettings.playButtonTextColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonTextColor: e.target.value }))}
                            className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                          />
                          <input
                            type="text"
                            value={gameSettings.playButtonTextColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, playButtonTextColor: e.target.value }))}
                            className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-md font-medium text-gray-800 mb-4">Launch Button</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Button Text
                        </label>
                        <input
                          type="text"
                          value={gameSettings.launchButtonText}
                          onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonText: e.target.value }))}
                          className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Background Color
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="color"
                            value={gameSettings.launchButtonColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonColor: e.target.value }))}
                            className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                          />
                          <input
                            type="text"
                            value={gameSettings.launchButtonColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonColor: e.target.value }))}
                            className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Text Color
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="color"
                            value={gameSettings.launchButtonTextColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonTextColor: e.target.value }))}
                            className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                          />
                          <input
                            type="text"
                            value={gameSettings.launchButtonTextColor}
                            onChange={(e) => setGameSettings(prev => ({ ...prev, launchButtonTextColor: e.target.value }))}
                            className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Logo Section */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Logo</h3>
                
                <div className="space-y-4">
                  <div className="flex items-center space-x-4">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="logoType"
                        checked={gameSettings.useDefaultLogo}
                        onChange={() => setGameSettings(prev => ({ ...prev, useDefaultLogo: true }))}
                        className="mr-2"
                      />
                      Use Default Logo
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="logoType"
                        checked={!gameSettings.useDefaultLogo}
                        onChange={() => setGameSettings(prev => ({ ...prev, useDefaultLogo: false }))}
                        className="mr-2"
                      />
                      Custom Logo
                    </label>
                  </div>

                  {!gameSettings.useDefaultLogo && (
                    <div className="space-y-4">
                      <div>
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                        <div className="flex items-center space-x-4">
                          <Button
                            onClick={() => logoInputRef.current?.click()}
                            variant="outline"
                            className="flex items-center space-x-2"
                          >
                            <Upload className="w-4 h-4" />
                            <span>Upload Logo</span>
                          </Button>
                          {gameSettings.customLogoPreview && (
                            <Button
                              onClick={resetToDefaultLogo}
                              variant="outline"
                              className="flex items-center space-x-2 text-red-600 hover:text-red-700"
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>Reset to Default</span>
                            </Button>
                          )}
                        </div>
                      </div>

                      {gameSettings.customLogoPreview && (
                        <div className="border border-gray-300 rounded-lg p-4">
                          <img
                            src={gameSettings.customLogoPreview}
                            alt="Custom logo preview"
                            className="max-w-32 max-h-32 object-contain"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Banner Section */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Page Banner (Optional)</h3>
                
                <div className="space-y-4">
                  <div>
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleBannerUpload}
                      className="hidden"
                    />
                    <div className="flex items-center space-x-4">
                      <Button
                        onClick={() => bannerInputRef.current?.click()}
                        variant="outline"
                        className="flex items-center space-x-2"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Upload Banner</span>
                      </Button>
                      {gameSettings.pageBannerPreview && (
                        <Button
                          onClick={removeBanner}
                          variant="outline"
                          className="flex items-center space-x-2 text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Remove Banner</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {gameSettings.pageBannerPreview && (
                    <div className="border border-gray-300 rounded-lg p-4">
                      <img
                        src={gameSettings.pageBannerPreview}
                        alt="Page banner preview"
                        className="max-w-full max-h-48 object-contain"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="flex items-center space-x-3">
            {currentStep > 1 && (
              <Button
                onClick={handlePrevious}
                variant="outline"
                className="flex items-center space-x-2"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </Button>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <Button
              onClick={onClose}
              variant="outline"
            >
              Cancel
            </Button>
            
            {currentStep < 4 ? (
              <Button
                onClick={handleNext}
                className="bg-blue-600 hover:bg-blue-700 text-white flex items-center space-x-2"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                onClick={handleSave}
                className="bg-green-600 hover:bg-green-700 text-white flex items-center space-x-2"
              >
                <Check className="w-4 h-4" />
                <span>{isCreating ? 'Create Game' : 'Save Changes'}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};