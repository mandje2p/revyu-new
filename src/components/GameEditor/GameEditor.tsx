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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-[90vh] flex">
        {/* Left Panel - Settings */}
        <div className="w-1/2 p-6 border-r overflow-y-auto">
          {/* Step Navigation */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800">
              {isCreating ? 'Create New Game' : 'Edit Game'}
            </h2>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex items-center mb-8">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                    currentStep === step.number
                      ? 'bg-blue-600 text-white'
                      : currentStep > step.number
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {currentStep > step.number ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    step.number
                  )}
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`w-12 h-0.5 mx-2 ${
                      currentStep > step.number ? 'bg-green-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Step Content */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <Settings className="w-5 h-5 mr-2" />
                General Settings
              </h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Game Name *
                </label>
                <input
                  type="text"
                  value={gameSettings.name}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, name: e.target.value }))}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.name ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Enter game name"
                />
                {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description *
                </label>
                <textarea
                  value={gameSettings.description}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, description: e.target.value }))}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.description ? 'border-red-500' : 'border-gray-300'
                  }`}
                  rows={3}
                  placeholder="Describe your game"
                />
                {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description}</p>}
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <Gift className="w-5 h-5 mr-2" />
                Wheel Configuration
              </h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Number of Segments
                </label>
                <select
                  value={gameSettings.segments}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, segments: parseInt(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={4}>4 Segments</option>
                  <option value={6}>6 Segments</option>
                  <option value={8}>8 Segments</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Wheel Theme
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {wheelThemes.map((theme) => (
                    <div
                      key={theme.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        gameSettings.wheelTheme === theme.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setGameSettings(prev => ({ 
                        ...prev, 
                        wheelTheme: theme.id,
                        ringColor: theme.ringColor,
                        wheelColor: theme.wheelColor
                      }))}
                    >
                      <div className="flex items-center space-x-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: theme.wheelColor }}
                        />
                        <span className="text-sm font-medium">{theme.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                  <Sparkles className="w-5 h-5 mr-2" />
                  Prizes & Rewards
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addPrize}
                  className="flex items-center"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Prize
                </Button>
              </div>

              {errors.prizes && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <p className="text-red-600 text-sm">{errors.prizes}</p>
                </div>
              )}

              <div className="space-y-3">
                {gameSettings.prizes.map((prize, index) => (
                  <div key={prize.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="grid grid-cols-12 gap-3 items-center">
                      <div className="col-span-4">
                        <input
                          type="text"
                          value={prize.name}
                          onChange={(e) => updatePrize(index, 'name', e.target.value)}
                          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="Prize name"
                        />
                      </div>
                      <div className="col-span-2">
                        <select
                          value={prize.type}
                          onChange={(e) => updatePrize(index, 'type', e.target.value)}
                          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                          <option value="percentage">% Off</option>
                          <option value="item">Item</option>
                          <option value="freebie">Freebie</option>
                        </select>
                      </div>
                      <div className="col-span-3">
                        <input
                          type="text"
                          value={prize.value}
                          onChange={(e) => updatePrize(index, 'value', e.target.value)}
                          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                          placeholder="Value"
                        />
                      </div>
                      <div className="col-span-2">
                        <div className="flex items-center">
                          <input
                            type="number"
                            value={prize.probability}
                            onChange={(e) => updatePrize(index, 'probability', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                            min="0"
                            max="100"
                            step="0.1"
                          />
                          <span className="ml-1 text-xs text-gray-500">%</span>
                        </div>
                      </div>
                      <div className="col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setGameSettings(prev => ({
                              ...prev,
                              prizes: prev.prizes.filter((_, i) => i !== index)
                            }));
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-gray-50 rounded-lg p-3">
                <div className="text-sm text-gray-600">
                  Total Probability: {gameSettings.prizes.reduce((sum, prize) => sum + prize.probability, 0).toFixed(1)}%
                </div>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <Palette className="w-5 h-5 mr-2" />
                Customize Page
              </h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Page Title
                </label>
                <input
                  type="text"
                  value={gameSettings.pageTitle}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, pageTitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter page title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Page Subtitle
                </label>
                <input
                  type="text"
                  value={gameSettings.pageSubtitle}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, pageSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter page subtitle"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Titre Principal
                </label>
                <input
                  type="text"
                  value={gameSettings.mainTitle}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, mainTitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Titre principal"
                  maxLength={20}
                />
                <p className="text-xs text-gray-500 mt-1">{gameSettings.mainTitle.length}/20 caractères</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sous-titre
                </label>
                <input
                  type="text"
                  value={gameSettings.subtitle}
                  onChange={(e) => setGameSettings(prev => ({ ...prev, subtitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Sous-titre"
                  maxLength={30}
                />
                <p className="text-xs text-gray-500 mt-1">{gameSettings.subtitle.length}/30 caractères</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Variante de couleur
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {colorVariants.map((variant) => (
                    <div
                      key={variant.id}
                      className={`relative p-2 border rounded-lg cursor-pointer transition-all ${
                        gameSettings.selectedVariant === variant.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setGameSettings(prev => ({ ...prev, selectedVariant: variant.id }))}
                    >
                      <div className="flex items-center space-x-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: variant.color }}
                        />
                        <span className="text-sm font-medium">{variant.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 1}
              className="flex items-center"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            
            <div className="flex space-x-2">
              {currentStep < 4 ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  className="flex items-center"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSave}
                  className="flex items-center bg-green-600 hover:bg-green-700"
                >
                  <Check className="w-4 h-4 mr-1" />
                  Save Game
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel - Preview */}
        <div className="w-1/2 p-6 bg-gray-50">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Preview</h3>
          
          <div className="bg-white rounded-lg shadow-lg p-6 h-full">
            <div className="relative w-full h-96 mx-auto">
              {/* Red variant preview */}
              {gameSettings.selectedVariant === 1 && (
                <div 
                  className="w-full h-full rounded-lg relative overflow-hidden"
                  style={{
                    background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)'
                  }}
                >
                  {/* Red pastille */}
                  <div 
                    className="absolute top-4 right-4 w-6 h-6 rounded-full"
                    style={{ backgroundColor: '#DC2626' }}
                  />
                  
                  {/* Yellow rectangle with title and subtitle */}
                  <div 
                    className="absolute bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-4 rounded-lg"
                    style={{ backgroundColor: '#FFC107', minWidth: '200px' }}
                  >
                    <div className="text-center">
                      <div 
                        className="font-bold text-black mb-1"
                        style={{ fontSize: '14px' }}
                      >
                        {gameSettings.mainTitle.toUpperCase()}
                      </div>
                      <div 
                        className="font-medium text-black"
                        style={{ fontSize: '10px' }}
                      >
                        {gameSettings.subtitle.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  
                  {/* Wheel segments preview */}
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                    <div className="w-48 h-48 rounded-full border-4 border-yellow-400 bg-white relative">
                      {Array.from({ length: gameSettings.segments }).map((_, index) => (
                        <div
                          key={index}
                          className="absolute inset-0 flex items-center justify-center text-xs font-bold"
                          style={{
                            transform: `rotate(${(360 / gameSettings.segments) * index}deg)`,
                            transformOrigin: 'center'
                          }}
                        >
                          <div 
                            className="text-black"
                            style={{
                              transform: `rotate(-${(360 / gameSettings.segments) * index}deg)`
                            }}
                          >
                            {index % 2 === 0 ? gameSettings.prizes[index]?.name || 'PERDU' : 'PERDU'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              
              {/* Default preview for other variants */}
              {gameSettings.selectedVariant !== 1 && (
                <div className="w-full h-full bg-gray-200 rounded-lg flex items-center justify-center">
                  <p className="text-gray-500">Preview for variant {gameSettings.selectedVariant}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};