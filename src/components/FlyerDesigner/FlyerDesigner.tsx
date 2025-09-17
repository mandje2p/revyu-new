import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, ChevronLeft, ChevronRight, Palette, Truck, CreditCard, Download, Check, Upload, RotateCcw } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isAutoOpened?: boolean;
}

interface FlyerSettings {
  template: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  titleFont: string;
  titleSize: string;
  useCustomLogo: boolean;
  customLogo: File | null;
  customLogoPreview: string;
  title: string;
  subtitle: string;
  description: string;
  callToAction: string;
  qrCodeSize: string;
  qrCodePosition: string;
  flyerSize: string;
  quantity: number;
  paperType: string;
  easelQuantity?: number;
  playButtonColor: string;
}

interface DeliveryInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  deliveryMethod: 'standard' | 'express' | 'pickup';
  specialInstructions: string;
}

interface OrderSummary {
  flyerQuantity: number;
  flyerPrice: number;
  deliveryPrice: number;
  totalPrice: number;
}

const flyerTemplates = [
  {
    id: 'modern', 
    name: 'Modern Gradient', 
    primaryColor: '#C4BAD9', 
    secondaryColor: '#B8A8D1' 
  },
  { 
    id: 'classic', 
    name: 'Classic Business', 
    primaryColor: '#2563EB', 
    secondaryColor: '#3B82F6' 
  },
  { 
    id: 'vibrant', 
    name: 'Vibrant Colors', 
    primaryColor: '#DC2626', 
    secondaryColor: '#EF4444' 
  },
  { 
    id: 'elegant', 
    name: 'Elegant Dark', 
    primaryColor: '#1F2937', 
    secondaryColor: '#374151' 
  },
  { 
    id: 'nature', 
    name: 'Nature Fresh', 
    primaryColor: '#059669', 
    secondaryColor: '#10B981' 
  }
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

export const FlyerDesigner: React.FC<FlyerDesignerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  isAutoOpened = false 
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [showPrizesSection, setShowPrizesSection] = useState(false);
  const [wheelSegments, setWheelSegments] = useState([
    '10% Réduction', 'Café Gratuit', '5% Réduction', 'Essayez encore',
    '20% Réduction', 'Dessert Gratuit', 'Boisson Gratuite', '15% Réduction'
  ]);

  const [flyerSettings, setFlyerSettings] = useState<FlyerSettings>({
    template: 'modern',
    primaryColor: '#C4BAD9',
    secondaryColor: '#B8A8D1',
    backgroundColor: '#FFFFFF',
    textColor: '#2D2D2D',
    titleFont: 'Inter',
    titleSize: 'lg',
    useCustomLogo: true,
    customLogo: null,
    customLogoPreview: '',
    title: gameData?.name || 'Spin & Win Amazing Prizes!',
    subtitle: 'Play our exciting wheel game',
    description: 'Scan the QR code below to start playing and win incredible rewards!',
    callToAction: 'SCAN TO PLAY NOW!',
    qrCodeSize: 'md',
    qrCodePosition: 'center',
    flyerSize: 'medium',
    quantity: 100,
    paperType: 'standard',
    easelQuantity: 1,
    playButtonColor: '#FFC107'
  });

  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    country: '',
    deliveryMethod: 'standard',
    specialInstructions: ''
  });

  const [orderSummary, setOrderSummary] = useState<OrderSummary>({
    flyerQuantity: 100,
    flyerPrice: 29.99,
    deliveryPrice: 5.99,
    totalPrice: 35.98
  });

  const steps = [
    { number: 1, title: 'Design', icon: Palette },
    { number: 2, title: 'Delivery', icon: Truck },
    { number: 3, title: 'Payment', icon: CreditCard }
  ];

  // Color variants for the flyer
  const colorVariants = [
    { name: 'Purple', primary: '#C4BAD9', secondary: '#B8A8D1' },
    { name: 'Blue', primary: '#3B82F6', secondary: '#60A5FA' },
    { name: 'Green', primary: '#10B981', secondary: '#34D399' }
  ];

  // Validation functions
  const validateStep1 = () => {
    const newErrors: {[key: string]: string} = {};
    
    if (!flyerSettings.title.trim()) {
      newErrors.title = 'Title is required';
    }
    
    if (!flyerSettings.subtitle.trim()) {
      newErrors.subtitle = 'Subtitle is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: {[key: string]: string} = {};
    
    if (!deliveryInfo.firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }
    
    if (!deliveryInfo.lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    }
    
    if (!deliveryInfo.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(deliveryInfo.email)) {
      newErrors.email = 'Invalid email format';
    }
    
    if (!deliveryInfo.address.trim()) {
      newErrors.address = 'Address is required';
    }
    
    if (!deliveryInfo.city.trim()) {
      newErrors.city = 'City is required';
    }
    
    if (!deliveryInfo.postalCode.trim()) {
      newErrors.postalCode = 'Postal code is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Navigation functions
  const handleNext = () => {
    let isValid = true;
    
    if (currentStep === 1) {
      isValid = validateStep1();
    } else if (currentStep === 2) {
      isValid = validateStep2();
    }
    
    if (isValid && currentStep < 3) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleDownload = () => {
    // Generate and download flyer
    console.log('Downloading flyer with settings:', flyerSettings);
    // In real implementation, this would generate the actual flyer file
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      setFlyerSettings(prev => ({
        ...prev,
        customLogo: file,
        customLogoPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleTemplateSelect = (template: any) => {
    setFlyerSettings(prev => ({
      ...prev,
      template: template.id,
      primaryColor: template.primaryColor,
      secondaryColor: template.secondaryColor
    }));
  };

  // Generate QR Code SVG
  const generateQRCode = (size = 80) => {
    const modules = 21;
    const moduleSize = size / modules;
    
    const pattern = Array(modules).fill(null).map(() => 
      Array(modules).fill(null).map(() => Math.random() > 0.5)
    );
    
    return (
      <svg width={size} height={size} className="border border-gray-300 rounded">
        <rect width={size} height={size} fill="white" />
        {pattern.map((row, y) =>
          row.map((cell, x) => (
            cell && (
              <rect
                key={`${x}-${y}`}
                x={x * moduleSize}
                y={y * moduleSize}
                width={moduleSize}
                height={moduleSize}
                fill="black"
              />
            )
          ))
        )}
        <rect x="0" y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
      </svg>
    );
  };

  // Render flyer preview
  const renderFlyerPreview = () => {
    return (
      <div 
        className="w-full h-full rounded-lg border-2 border-gray-200 relative overflow-hidden flex flex-col p-6"
        style={{ backgroundColor: flyerSettings.backgroundColor }}
      >
        {/* Header with Logo */}
        <div className="flex justify-center mb-4">
          {flyerSettings.useCustomLogo && flyerSettings.customLogoPreview ? (
            <img 
              src={flyerSettings.customLogoPreview} 
              alt="Custom Logo" 
              className="h-12 w-auto object-contain"
            />
          ) : (
            <img 
              src="/revyulogo.png" 
              alt="Default Logo" 
              className="h-12 w-auto object-contain"
            />
          )}
        </div>

        {/* Title */}
        <h1 
          className="text-center font-bold mb-2"
          style={{ 
            fontFamily: flyerSettings.titleFont,
            fontSize: sizeOptions.find(s => s.value === flyerSettings.titleSize)?.pixels,
            color: flyerSettings.textColor
          }}
        >
          {flyerSettings.title}
        </h1>

        {/* Subtitle */}
        <p 
          className="text-center mb-4 text-sm"
          style={{ color: flyerSettings.textColor }}
        >
          {flyerSettings.subtitle}
        </p>

        {/* QR Code */}
        <div className="flex justify-center mb-4">
          {generateQRCode(flyerSettings.qrCodeSize === 'sm' ? 60 : flyerSettings.qrCodeSize === 'lg' ? 100 : 80)}
        </div>

        {/* Description */}
        <p 
          className="text-center text-xs mb-4"
          style={{ color: flyerSettings.textColor }}
        >
          {flyerSettings.description}
        </p>

        {/* Call to Action */}
        <div className="flex justify-center">
          <button 
            className="px-4 py-2 font-bold rounded-full text-sm"
            style={{ 
              backgroundColor: flyerSettings.primaryColor,
              color: '#FFFFFF'
            }}
          >
            {flyerSettings.callToAction}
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
              Flyer Designer
            </h2>
            <p className="text-[#6b7280] text-[14px] mt-1">
              Step {currentStep} of 3: {steps[currentStep - 1].title}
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
          {/* Step 1: Design */}
          {currentStep === 1 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Settings Panel */}
                <div className="space-y-6 overflow-y-auto">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-4">Flyer Design</h3>
                    
                    {/* Design Selection and Color Options - Same Line */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Design Selection
                        </label>
                        <select
                          value={flyerSettings.template}
                          onChange={(e) => {
                            const selectedTemplate = flyerTemplates.find(t => t.id === e.target.value);
                            if (selectedTemplate) {
                              handleTemplateSelect(selectedTemplate);
                            }
                          }}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        >
                          {flyerTemplates.map((template) => (
                            <option key={template.id} value={template.id}>
                              {template.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Déclinaisons de couleurs
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {colorVariants.map((variant, index) => (
                            <button
                              key={index}
                              onClick={() => setFlyerSettings(prev => ({ 
                                ...prev, 
                                primaryColor: variant.primary,
                                secondaryColor: variant.secondary 
                              }))}
                              className={`h-8 rounded border-2 transition-all duration-200 ${
                                flyerSettings.primaryColor === variant.primary
                                  ? 'border-[#C4BAD9] ring-2 ring-[#C4BAD9] ring-opacity-30'
                                  : 'border-gray-300 hover:border-gray-400'
                              }`}
                              style={{ 
                                background: `linear-gradient(45deg, ${variant.primary} 0%, ${variant.secondary} 100%)` 
                              }}
                              title={variant.name}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Cadeaux Section - Collapsible */}
                    <div className="mb-6">
                      <button
                        onClick={() => setShowPrizesSection(!showPrizesSection)}
                        className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-300 hover:border-gray-400 transition-colors"
                      >
                        <span className="text-[#2d2d2d] text-[16px] font-semibold">
                          Cadeaux (8 segments)
                        </span>
                        <ChevronRight className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${showPrizesSection ? 'rotate-90' : ''}`} />
                      </button>
                      
                      {showPrizesSection && (
                        <div className="mt-3 space-y-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                          <div className="grid grid-cols-2 gap-3">
                            {wheelSegments.map((segment, index) => (
                              <div key={index} className="space-y-1">
                                <label className="text-[#6b7280] text-[10px] font-medium block">
                                  Segment {index + 1}
                                </label>
                                <input
                                  type="text"
                                  value={segment}
                                  onChange={(e) => {
                                    const newSegments = [...wheelSegments];
                                    newSegments[index] = e.target.value;
                                    setWheelSegments(newSegments);
                                  }}
                                  className="w-full p-2 border border-gray-300 rounded text-[11px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                  placeholder={`Prize ${index + 1}`}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Contenu Textuel */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Contenu Textuel
                      </label>
                      <div className="space-y-4">
                        {/* Titre et Sous-titre - Same Line */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Titre *
                            </label>
                            <input
                              type="text"
                              value={flyerSettings.title}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, title: e.target.value }))}
                              className={`w-full p-2 border rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                                errors.title ? 'border-red-500' : 'border-gray-300'
                              }`}
                              placeholder="Titre du flyer"
                            />
                            {errors.title && (
                              <p className="text-red-600 text-[10px] mt-1">{errors.title}</p>
                            )}
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Sous-titre *
                            </label>
                            <input
                              type="text"
                              value={flyerSettings.subtitle}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, subtitle: e.target.value }))}
                              className={`w-full p-2 border rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                                errors.subtitle ? 'border-red-500' : 'border-gray-300'
                              }`}
                              placeholder="Sous-titre du flyer"
                            />
                            {errors.subtitle && (
                              <p className="text-red-600 text-[10px] mt-1">{errors.subtitle}</p>
                            )}
                          </div>
                        </div>
                        
                        {/* Button et Couleur du bouton - Same Line */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Button
                            </label>
                            <input
                              type="text"
                              value={flyerSettings.callToAction}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, callToAction: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Texte du bouton"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Couleur du bouton
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('buttonColorPicker')?.click()}>
                              <input
                                id="buttonColorPicker"
                                type="color"
                                value={flyerSettings.playButtonColor}
                                onChange={(e) => setFlyerSettings(prev => ({ ...prev, playButtonColor: e.target.value }))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-8 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: flyerSettings.playButtonColor }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Logo et Caractéristiques - Same Line */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Logo
                        </label>
                        <div className="space-y-3">
                          <div className="space-y-2">
                            <label className="flex items-center space-x-2 cursor-pointer">
                              <input
                                type="radio"
                                name="logoOption"
                                checked={!flyerSettings.useCustomLogo}
                                onChange={() => setFlyerSettings(prev => ({ ...prev, useCustomLogo: false }))}
                                className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                              />
                              <span className="text-[#2d2d2d] text-[12px]">Logo par défaut</span>
                            </label>
                            
                            <label className="flex items-center space-x-2 cursor-pointer">
                              <input
                                type="radio"
                                name="logoOption"
                                checked={flyerSettings.useCustomLogo}
                                onChange={() => setFlyerSettings(prev => ({ ...prev, useCustomLogo: true }))}
                                className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                              />
                              <span className="text-[#2d2d2d] text-[12px]">Logo personnalisé</span>
                            </label>
                          </div>

                          {flyerSettings.useCustomLogo && (
                            <div>
                              {flyerSettings.customLogoPreview ? (
                                <div className="space-y-2">
                                  <div className="p-2 bg-white rounded border border-gray-200">
                                    <img 
                                      src={flyerSettings.customLogoPreview} 
                                      alt="Custom Logo" 
                                      className="max-h-12 w-auto object-contain mx-auto"
                                    />
                                  </div>
                                  <div className="flex space-x-1">
                                    <Button
                                      onClick={() => logoInputRef.current?.click()}
                                      variant="outline"
                                      className="flex-1 text-[10px] py-1 rounded-[25px]"
                                    >
                                      Changer
                                    </Button>
                                    <Button
                                      onClick={() => setFlyerSettings(prev => ({ 
                                        ...prev, 
                                        customLogo: null, 
                                        customLogoPreview: '' 
                                      }))}
                                      variant="outline"
                                      className="flex-1 text-[10px] py-1 rounded-[25px]"
                                    >
                                      <RotateCcw className="w-3 h-3 mr-1" />
                                      Supprimer
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  onClick={() => logoInputRef.current?.click()}
                                  variant="outline"
                                  className="w-full text-[10px] py-2 rounded-[25px] border-dashed"
                                >
                                  <Upload className="w-3 h-3 mr-1" />
                                  Télécharger logo
                                </Button>
                              )}
                              <input
                                ref={logoInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleLogoUpload}
                                className="hidden"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Options
                        </label>
                        <div className="space-y-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Quantité
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                              {[
                                { value: 100, label: '100', price: '€15.00' },
                                { value: 200, label: '200', price: '€28.00' },
                                { value: 500, label: '500', price: '€65.00' }
                              ].map((option) => (
                                <button
                                  key={option.value}
                                  onClick={() => setFlyerSettings(prev => ({ ...prev, quantity: option.value }))}
                                  className={`p-3 rounded-lg border-2 transition-all duration-200 text-center ${
                                    flyerSettings.quantity === option.value
                                      ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                                      : 'border-gray-300 hover:border-gray-400'
                                  }`}
                                >
                                  <div className="text-[14px] font-semibold">{option.label}</div>
                                  <div className="text-[12px] opacity-80">{option.price}</div>
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Taille du flyer
                            </label>
                            <select
                              value={flyerSettings.flyerSize}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, flyerSize: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              <option value="small">S (7x10 cm)</option>
                              <option value="medium">M (10x15 cm)</option>
                              <option value="large">L (15x21 cm)</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Chevalet
                            </label>
                            <select
                              value={flyerSettings.easelQuantity || 1}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, easelQuantity: parseInt(e.target.value) }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              <option value="1">1 chevalet</option>
                              <option value="2">2 chevalets</option>
                              <option value="5">5 chevalets</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Preview Panel */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold">Aperçu</h3>
                    <Button
                      onClick={handleDownload}
                      className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-white px-4 py-2 rounded-[25px] text-[12px]"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Télécharger
                    </Button>
                  </div>
                  <div className="flex-1 bg-gray-50 rounded-lg p-4">
                    <div className="w-full h-full max-w-[300px] mx-auto">
                      {renderFlyerPreview()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Delivery */}
          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto space-y-6">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Informations de livraison</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Prénom *
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.firstName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, firstName: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.firstName ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Votre prénom"
                    />
                    {errors.firstName && (
                      <p className="text-red-600 text-[10px] mt-1">{errors.firstName}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Nom *
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.lastName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, lastName: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.lastName ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Votre nom"
                    />
                    {errors.lastName && (
                      <p className="text-red-600 text-[10px] mt-1">{errors.lastName}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={deliveryInfo.email}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, email: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.email ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="votre@email.com"
                    />
                    {errors.email && (
                      <p className="text-red-600 text-[10px] mt-1">{errors.email}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Téléphone
                    </label>
                    <input
                      type="tel"
                      value={deliveryInfo.phone}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="+33 1 23 45 67 89"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                    Adresse *
                  </label>
                  <input
                    type="text"
                    value={deliveryInfo.address}
                    onChange={(e) => setDeliveryInfo(prev => ({ ...prev, address: e.target.value }))}
                    className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                      errors.address ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="123 Rue de la Paix"
                  />
                  {errors.address && (
                    <p className="text-red-600 text-[10px] mt-1">{errors.address}</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Ville *
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.city}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, city: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.city ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Paris"
                    />
                    {errors.city && (
                      <p className="text-red-600 text-[10px] mt-1">{errors.city}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Code postal *
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.postalCode}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, postalCode: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.postalCode ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="75001"
                    />
                    {errors.postalCode && (
                      <p className="text-red-600 text-[10px] mt-1">{errors.postalCode}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Pays
                    </label>
                    <select
                      value={deliveryInfo.country}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, country: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    >
                      <option value="">Sélectionner</option>
                      <option value="FR">France</option>
                      <option value="BE">Belgique</option>
                      <option value="CH">Suisse</option>
                      <option value="CA">Canada</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                    Mode de livraison
                  </label>
                  <div className="space-y-3">
                    <label className="flex items-center space-x-3 p-3 border border-gray-300 rounded-lg cursor-pointer hover:border-[#C4BAD9] transition-colors">
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="standard"
                        checked={deliveryInfo.deliveryMethod === 'standard'}
                        onChange={(e) => setDeliveryInfo(prev => ({ ...prev, deliveryMethod: e.target.value as 'standard' | 'express' | 'pickup' }))}
                        className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                      />
                      <div className="flex-1">
                        <div className="flex justify-between items-center">
                          <span className="text-[#2d2d2d] text-[14px] font-medium">Livraison standard</span>
                          <span className="text-[#6b7280] text-[14px]">5,99 €</span>
                        </div>
                        <p className="text-[#6b7280] text-[12px] mt-1">5-7 jours ouvrés</p>
                      </div>
                    </label>
                    
                    <label className="flex items-center space-x-3 p-3 border border-gray-300 rounded-lg cursor-pointer hover:border-[#C4BAD9] transition-colors">
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="express"
                        checked={deliveryInfo.deliveryMethod === 'express'}
                        onChange={(e) => setDeliveryInfo(prev => ({ ...prev, deliveryMethod: e.target.value as 'standard' | 'express' | 'pickup' }))}
                        className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                      />
                      <div className="flex-1">
                        <div className="flex justify-between items-center">
                          <span className="text-[#2d2d2d] text-[14px] font-medium">Livraison express</span>
                          <span className="text-[#6b7280] text-[14px]">12,99 €</span>
                        </div>
                        <p className="text-[#6b7280] text-[12px] mt-1">2-3 jours ouvrés</p>
                      </div>
                    </label>
                    
                    <label className="flex items-center space-x-3 p-3 border border-gray-300 rounded-lg cursor-pointer hover:border-[#C4BAD9] transition-colors">
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="pickup"
                        checked={deliveryInfo.deliveryMethod === 'pickup'}
                        onChange={(e) => setDeliveryInfo(prev => ({ ...prev, deliveryMethod: e.target.value as 'standard' | 'express' | 'pickup' }))}
                        className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                      />
                      <div className="flex-1">
                        <div className="flex justify-between items-center">
                          <span className="text-[#2d2d2d] text-[14px] font-medium">Retrait en magasin</span>
                          <span className="text-[#6b7280] text-[14px]">Gratuit</span>
                        </div>
                        <p className="text-[#6b7280] text-[12px] mt-1">Disponible sous 24h</p>
                      </div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                    Instructions spéciales
                  </label>
                  <textarea
                    value={deliveryInfo.specialInstructions}
                    onChange={(e) => setDeliveryInfo(prev => ({ ...prev, specialInstructions: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    rows={3}
                    placeholder="Instructions particulières pour la livraison..."
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Payment */}
          {currentStep === 3 && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto space-y-6">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Récapitulatif et paiement</h3>
                
                {/* Order Summary */}
                <div className="bg-gray-50 rounded-lg p-6 space-y-4">
                  <h4 className="text-[#2d2d2d] text-[16px] font-semibold">Récapitulatif de commande</h4>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[#6b7280] text-[14px]">Flyers ({orderSummary.flyerQuantity} unités)</span>
                      <span className="text-[#2d2d2d] text-[14px] font-medium">{orderSummary.flyerPrice.toFixed(2)} €</span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-[#6b7280] text-[14px]">
                        Livraison ({deliveryInfo.deliveryMethod === 'standard' ? 'Standard' : 
                                   deliveryInfo.deliveryMethod === 'express' ? 'Express' : 'Retrait'})
                      </span>
                      <span className="text-[#2d2d2d] text-[14px] font-medium">
                        {deliveryInfo.deliveryMethod === 'pickup' ? 'Gratuit' : 
                         deliveryInfo.deliveryMethod === 'express' ? '12,99 €' : '5,99 €'}
                      </span>
                    </div>
                    
                    <div className="border-t border-gray-300 pt-3">
                      <div className="flex justify-between items-center">
                        <span className="text-[#2d2d2d] text-[16px] font-semibold">Total</span>
                        <span className="text-[#2d2d2d] text-[16px] font-semibold">{orderSummary.totalPrice.toFixed(2)} €</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Method */}
                <div className="space-y-4">
                  <h4 className="text-[#2d2d2d] text-[16px] font-semibold">Mode de paiement</h4>
                  
                  <div className="space-y-3">
                    <label className="flex items-center space-x-3 p-4 border border-gray-300 rounded-lg cursor-pointer hover:border-[#C4BAD9] transition-colors">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="card"
                        defaultChecked
                        className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                      />
                      <CreditCard className="w-5 h-5 text-[#6b7280]" />
                      <span className="text-[#2d2d2d] text-[14px] font-medium">Carte bancaire</span>
                    </label>
                  </div>
                </div>

                {/* Card Details */}
                <div className="space-y-4">
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Numéro de carte
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="1234 5678 9012 3456"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                        Date d'expiration
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        placeholder="MM/AA"
                      />
                    </div>
                    <div>
                      <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                        Code CVV
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        placeholder="123"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                      Nom sur la carte
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Jean Dupont"
                    />
                  </div>
                </div>

                {/* Terms */}
                <div className="flex items-start space-x-3">
                  <input
                    type="checkbox"
                    className="w-4 h-4 text-[#C4BAD9] border-gray-300 rounded focus:ring-[#C4BAD9] mt-0.5"
                  />
                  <span className="text-[#6b7280] text-[12px]">
                    J'accepte les <a href="#" className="text-[#C4BAD9] hover:underline">conditions générales de vente</a> et la <a href="#" className="text-[#C4BAD9] hover:underline">politique de confidentialité</a>
                  </span>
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
            {currentStep > 1 && (
              <Button
                onClick={handlePrevious}
                variant="outline"
                className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
              >
                Précédent
              </Button>
            )}
            {currentStep === 3 ? (
              <Button
                onClick={handleSave}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                Finaliser la Commande
              </Button>
            ) : (
              <Button
                onClick={handleNext}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                Suivant
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};