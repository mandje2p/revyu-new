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
  { id: 'modern', name: 'Modern', primaryColor: '#C4BAD9', secondaryColor: '#B8A8D1' },
  { id: 'classic', name: 'Classic', primaryColor: '#DC2626', secondaryColor: '#EF4444' },
  { id: 'elegant', name: 'Elegant', primaryColor: '#1F2937', secondaryColor: '#374151' },
  { id: 'vibrant', name: 'Vibrant', primaryColor: '#F59E0B', secondaryColor: '#FBBF24' },
  { id: 'minimal', name: 'Minimal', primaryColor: '#6B7280', secondaryColor: '#9CA3AF' }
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
    country: 'France',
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
                          Flyer Colors
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Primary
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('primaryColorPicker')?.click()}>
                              <input
                                id="primaryColorPicker"
                                type="color"
                                value={flyerSettings.primaryColor}
                                onChange={(e) => setFlyerSettings(prev => ({ ...prev, primaryColor: e.target.value }))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-8 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: flyerSettings.primaryColor }}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Secondary
                            </label>
                            <div className="relative cursor-pointer" onClick={() => document.getElementById('secondaryColorPicker')?.click()}>
                              <input
                                id="secondaryColorPicker"
                                type="color"
                                value={flyerSettings.secondaryColor}
                                onChange={(e) => setFlyerSettings(prev => ({ ...prev, secondaryColor: e.target.value }))}
                                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                              />
                              <div 
                                className="w-full h-8 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: flyerSettings.secondaryColor }}
                              />
                            </div>
                          </div>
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
                          {wheelSegments.map((segment, index) => (
                            <div key={index} className="flex items-center space-x-3">
                              <span className="text-[#6b7280] text-[12px] font-medium w-16">
                                Segment {index + 1}
                              </span>
                              <input
                                type="text"
                                value={segment}
                                onChange={(e) => {
                                  const newSegments = [...wheelSegments];
                                  newSegments[index] = e.target.value;
                                  setWheelSegments(newSegments);
                                }}
                                className="flex-1 p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                placeholder={`Prize ${index + 1}`}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Titres principaux et Sous-titres - Same Line */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Titres principaux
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
                              Police
                            </label>
                            <select
                              value={flyerSettings.titleFont}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, titleFont: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              {fontOptions.map((font) => (
                                <option key={font} value={font}>{font}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Taille
                            </label>
                            <select
                              value={flyerSettings.titleSize}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, titleSize: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              {sizeOptions.map((size) => (
                                <option key={size.value} value={size.value}>{size.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Sous-titres
                        </label>
                        <div className="space-y-3">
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
                              Description
                            </label>
                            <textarea
                              value={flyerSettings.description}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, description: e.target.value }))}
                              rows={2}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent resize-none"
                              placeholder="Description du jeu"
                            />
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
                                      onClick={() => setFlyerSettings(prev => ({ ...prev, customLogoPreview: '', customLogo: null }))}
                                      variant="outline"
                                      className="text-red-600 border-red-300 hover:bg-red-50 text-[10px] py-1 rounded-[25px]"
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div
                                  className="border-2 border-dashed border-gray-300 rounded-lg p-3 text-center cursor-pointer hover:border-[#C4BAD9] transition-colors"
                                  onClick={() => logoInputRef.current?.click()}
                                >
                                  <Upload className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                                  <p className="text-[#6b7280] text-[10px]">
                                    Télécharger logo
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Caractéristiques
                        </label>
                        <div className="space-y-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Taille du Flyer
                            </label>
                            <select
                              value={flyerSettings.flyerSize}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, flyerSize: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              <option value="medium">Medium (A5)</option>
                              <option value="large">Large (A4)</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Quantité
                            </label>
                            <select
                              value={flyerSettings.quantity}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, quantity: parseInt(e.target.value) }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              <option value="50">50 flyers</option>
                              <option value="100">100 flyers</option>
                              <option value="250">250 flyers</option>
                              <option value="500">500 flyers</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Support
                            </label>
                            <select
                              value={flyerSettings.paperType}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, paperType: e.target.value }))}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            >
                              <option value="standard">Papier Standard</option>
                              <option value="premium">Papier Premium</option>
                              <option value="glossy">Papier Brillant</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Live Preview</h4>
                  <div className="flex-1 bg-gray-50 rounded-lg border-2 border-gray-200 flex flex-col items-center justify-center p-4">
                    <div className="w-64 h-80 bg-white shadow-lg rounded-lg overflow-hidden">
                      {renderFlyerPreview()}
                    </div>
                    
                    {/* Options Summary */}
                    <div className="mt-4 w-full max-w-sm">
                      <h5 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">Récapitulatif</h5>
                      <div className="bg-white rounded-lg p-3 border border-gray-200 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#6b7280]">Design:</span>
                          <span className="text-[#2d2d2d] font-medium">{flyerTemplates.find(t => t.id === flyerSettings.template)?.name}</span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#6b7280]">Taille:</span>
                          <span className="text-[#2d2d2d] font-medium">{flyerSettings.flyerSize === 'medium' ? 'Medium (A5)' : 'Large (A4)'}</span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#6b7280]">Quantité:</span>
                          <span className="text-[#2d2d2d] font-medium">{flyerSettings.quantity} flyers</span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#6b7280]">Support:</span>
                          <span className="text-[#2d2d2d] font-medium">
                            {flyerSettings.paperType === 'standard' ? 'Standard' : flyerSettings.paperType === 'premium' ? 'Premium' : 'Brillant'}
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#6b7280]">Logo:</span>
                          <span className="text-[#2d2d2d] font-medium">{flyerSettings.useCustomLogo ? 'Personnalisé' : 'Par défaut'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Delivery */}
          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="max-w-4xl mx-auto">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Delivery Information</h3>
                
                <div className="grid grid-cols-2 gap-8">
                  {/* Personal Information */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-6">
                      <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Personal Information</h4>
                      
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              First Name *
                            </label>
                            <input
                              type="text"
                              value={deliveryInfo.firstName}
                              onChange={(e) => setDeliveryInfo(prev => ({ ...prev, firstName: e.target.value }))}
                              className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                                errors.firstName ? 'border-red-500' : 'border-gray-300'
                              }`}
                              placeholder="First name"
                            />
                            {errors.firstName && (
                              <p className="text-red-600 text-[10px] mt-1">{errors.firstName}</p>
                            )}
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Last Name *
                            </label>
                            <input
                              type="text"
                              value={deliveryInfo.lastName}
                              onChange={(e) => setDeliveryInfo(prev => ({ ...prev, lastName: e.target.value }))}
                              className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                                errors.lastName ? 'border-red-500' : 'border-gray-300'
                              }`}
                              placeholder="Last name"
                            />
                            {errors.lastName && (
                              <p className="text-red-600 text-[10px] mt-1">{errors.lastName}</p>
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Email *
                          </label>
                          <input
                            type="email"
                            value={deliveryInfo.email}
                            onChange={(e) => setDeliveryInfo(prev => ({ ...prev, email: e.target.value }))}
                            className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                              errors.email ? 'border-red-500' : 'border-gray-300'
                            }`}
                            placeholder="your.email@example.com"
                          />
                          {errors.email && (
                            <p className="text-red-600 text-[10px] mt-1">{errors.email}</p>
                          )}
                        </div>

                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Phone
                          </label>
                          <input
                            type="tel"
                            value={deliveryInfo.phone}
                            onChange={(e) => setDeliveryInfo(prev => ({ ...prev, phone: e.target.value }))}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="+33 6 12 34 56 78"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Delivery Address */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-6">
                      <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Delivery Address</h4>
                      
                      <div className="space-y-4">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Address *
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

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              City *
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
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Postal Code *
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
                        </div>

                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Country
                          </label>
                          <select
                            value={deliveryInfo.country}
                            onChange={(e) => setDeliveryInfo(prev => ({ ...prev, country: e.target.value }))}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            <option value="France">France</option>
                            <option value="Belgium">Belgium</option>
                            <option value="Switzerland">Switzerland</option>
                            <option value="Luxembourg">Luxembourg</option>
                          </select>
                        </div>

                        {/* Delivery Method */}
                        <div>
                          <label className="text-[#2d2d2d] text-[14px] font-medium block mb-3">
                            Delivery Method
                          </label>
                          <div className="space-y-2">
                            {[
                              { id: 'standard', name: 'Standard (5-7 days)', price: '€5.99' },
                              { id: 'express', name: 'Express (2-3 days)', price: '€12.99' },
                              { id: 'pickup', name: 'Pickup (Free)', price: 'Free' }
                            ].map((method) => (
                              <label key={method.id} className="flex items-center space-x-3 p-3 border border-gray-300 rounded-lg cursor-pointer hover:border-[#C4BAD9] transition-colors">
                                <input
                                  type="radio"
                                  name="deliveryMethod"
                                  value={method.id}
                                  checked={deliveryInfo.deliveryMethod === method.id}
                                  onChange={(e) => setDeliveryInfo(prev => ({ ...prev, deliveryMethod: e.target.value as any }))}
                                  className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                                />
                                <div className="flex-1 flex items-center justify-between">
                                  <span className="text-[14px] font-medium">{method.name}</span>
                                  <span className="text-[12px] text-[#6b7280]">{method.price}</span>
                                </div>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Payment */}
          {currentStep === 3 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Order Summary */}
                <div className="space-y-6">
                  <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-4">Order Summary</h3>
                  
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-6">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[#2d2d2d] text-[14px] font-medium">Flyers (100 units)</span>
                          <span className="text-[#2d2d2d] text-[14px] font-semibold">€29.99</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#2d2d2d] text-[14px] font-medium">
                            Delivery ({deliveryInfo.deliveryMethod === 'standard' ? 'Standard' : deliveryInfo.deliveryMethod === 'express' ? 'Express' : 'Pickup'})
                          </span>
                          <span className="text-[#2d2d2d] text-[14px] font-semibold">
                            {deliveryInfo.deliveryMethod === 'pickup' ? 'Free' : deliveryInfo.deliveryMethod === 'express' ? '€12.99' : '€5.99'}
                          </span>
                        </div>
                        <div className="border-t border-gray-300 pt-4">
                          <div className="flex items-center justify-between">
                            <span className="text-[#2d2d2d] text-[16px] font-bold">Total</span>
                            <span className="text-[#2d2d2d] text-[16px] font-bold">
                              €{deliveryInfo.deliveryMethod === 'pickup' ? '29.99' : deliveryInfo.deliveryMethod === 'express' ? '42.98' : '35.98'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Payment Method */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-6">
                      <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Payment Method</h4>
                      
                      <div className="space-y-3">
                        <label className="flex items-center space-x-3 p-4 border-2 border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10 rounded-lg cursor-pointer">
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="stripe"
                            checked={true}
                            className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                          />
                          <div className="flex items-center space-x-3">
                            <CreditCard className="w-5 h-5 text-[#C4BAD9]" />
                            <span className="text-[14px] font-medium">Credit Card (Stripe)</span>
                          </div>
                        </label>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Live Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Final Preview</h4>
                  <div className="flex-1 bg-gray-50 rounded-lg border-2 border-gray-200 flex items-center justify-center">
                    <div className="w-64 h-80 bg-white shadow-lg rounded-lg overflow-hidden">
                      {renderFlyerPreview()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div>
            <Button
              onClick={onClose}
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              Cancel
            </Button>
          </div>
          
          <div className="flex items-center space-x-3">
            {/* Download button - visible on all steps */}
            <Button
              onClick={handleDownload}
              variant="outline"
              className="text-[#C4BAD9] border-[#C4BAD9] hover:bg-[#C4BAD9] hover:text-white"
            >
              <Download className="w-4 h-4 mr-2" />
              Télécharger
            </Button>
            
            {currentStep === 3 ? (
              <Button
                onClick={() => console.log('Process Stripe payment')}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                <CreditCard className="w-4 h-4 mr-2" />
                Payer avec Stripe
              </Button>
            ) : (
              <>
                <Button
                  onClick={handlePrevious}
                  disabled={currentStep === 1}
                  variant="outline"
                  className="text-[#6b7280] border-gray-300 hover:bg-gray-50 disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Précédent
                </Button>
                <Button
                  onClick={handleNext}
                  className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
                >
                  Suivant
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/svg+xml"
          onChange={handleLogoUpload}
          className="hidden"
        />
      </div>
    </div>
  );
};