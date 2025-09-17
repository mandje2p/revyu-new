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
    paperType: 'standard'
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
                      <div className="space-y-3">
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
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Call to Action
                          </label>
                          <input
                            type="text"
                            value={flyerSettings.callToAction}
                            onChange={(e) => setFlyerSettings(prev => ({ ...prev, callToAction: e.target.value }))}
                            className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Texte du bouton"
                          />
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