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
      )
    }
    )
    )
  }
}