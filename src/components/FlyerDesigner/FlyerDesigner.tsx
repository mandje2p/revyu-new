import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, ChevronLeft, ChevronRight, Upload, Download, Mail, CreditCard, Check, Palette, Truck, Settings, Plus } from "lucide-react";
import { ChevronDown } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isAutoOpened?: boolean;
}

interface FlyerSettings {
  template: string;
  colorVariant: number;
  size: string;
  quantity: number;
  logoOption: 'default' | 'custom';
  customLogo: File | null;
  customLogoPreview: string;
  easelQuantity: number;
  mainTitle: string;
  subtitle: string;
}

interface DeliveryInfo {
  firstName: string;
  lastName: string;
  company: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
  email: string;
}

interface PaymentInfo {
  cardNumber: string;
  expiryDate: string;
  cvv: string;
  cardholderName: string;
}

export const FlyerDesigner: React.FC<FlyerDesignerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  isAutoOpened = false
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [showPrizesSection, setShowPrizesSection] = useState(false);
  const [flyerPrizes, setFlyerPrizes] = useState([
    '10% de réduction',
    'Café gratuit', 
    '5% de réduction',
    'Essayez encore',
    '20% de réduction',
    'Dessert gratuit',
    'Boisson gratuite',
    'Menu gratuit'
  ]);
  const [flyerSettings, setFlyerSettings] = useState<FlyerSettings>({
    template: 'professional',
    colorVariant: 1,
    size: 'M',
    quantity: 100,
    logoOption: 'default',
    customLogo: null,
    customLogoPreview: '',
    easelQuantity: 0,
    mainTitle: 'Spin & Win!',
    subtitle: 'Amazing prizes await you'
  });

  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo>({
    firstName: '',
    lastName: '',
    company: '',
    address: '',
    city: '',
    postalCode: '',
    country: 'France',
    phone: '',
    email: ''
  });

  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardholderName: ''
  });

  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const [orderComplete, setOrderComplete] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const templates = [
    { id: 'professional', name: 'Design Professionnel' },
    { id: 'modern', name: 'Design Moderne' },
    { id: 'elegant', name: 'Design Élégant' },
    { id: 'creative', name: 'Design Créatif' }
  ];

  const colorVariants = [
    { id: 1, name: 'Rouge', color: '#DC2626', image: '/Revyu-00.jpg' },
    { id: 2, name: 'Bleu', color: '#3498DB', image: '/Revyu-flyer-1-2.jpg' },
    { id: 3, name: 'Vert', color: '#27AE60', image: '/Revyu-flyer-1-3.jpg' },
    { id: 4, name: 'Orange', color: '#E67E22', image: '/Revyu-flyer-1-4.jpg' },
    { id: 5, name: 'Gris', color: '#95A5A6', image: '/Revyu-flyer-1-5.jpg' }
  ];

  const sizeOptions = [
    { value: 'M', label: 'Medium (10x15cm) - €0.5/unité' },
    { value: 'L', label: 'Large (15x21cm) - €0.8/unité' }
  ];

  const quantityOptions = [
    { value: 50, label: '50 unités' },
    { value: 100, label: '100 unités' },
    { value: 250, label: '250 unités' },
    { value: 500, label: '500 unités' },
    { value: 1000, label: '1000 unités' }
  ];

  const easelOptions = [
    { value: 0, label: '0 unité' },
    { value: 1, label: '1 unité' },
    { value: 2, label: '2 unités' },
    { value: 5, label: '5 unités' }
  ];

  const steps = [
    { number: 1, title: 'Design', icon: Palette },
    { number: 2, title: 'Delivery', icon: Truck },
    { number: 3, title: 'Payment', icon: CreditCard }
  ];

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

  const validateStep3 = (): boolean => {
    const newErrors: {[key: string]: string} = {};
    
    if (!paymentInfo.cardNumber.trim()) {
      newErrors.cardNumber = 'Card number is required';
    }
    
    if (!paymentInfo.expiryDate.trim()) {
      newErrors.expiryDate = 'Expiry date is required';
    }
    
    if (!paymentInfo.cvv.trim()) {
      newErrors.cvv = 'CVV is required';
    }
    
    if (!paymentInfo.cardholderName.trim()) {
      newErrors.cardholderName = 'Cardholder name is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    let isValid = true;
    
    if (currentStep === 3) {
      isValid = validateStep3();
      if (isValid) {
        setOrderComplete(true);
        return;
      }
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

  const calculateTotal = () => {
    const sizePrice = flyerSettings.size === 'M' ? 0.5 : 0.8;
    const quantityPrice = sizePrice * flyerSettings.quantity;
    const easelPrice = flyerSettings.easelQuantity * 15; // €15 per easel
    return (quantityPrice + easelPrice).toFixed(2);
  };

  const renderFlyerPreview = () => {
    const selectedColorVariant = colorVariants.find(c => c.id === flyerSettings.colorVariant);
    
    const flyerImage = selectedColorVariant?.image || '/Revyu-00.jpg';
    
    return (
      <div className="relative w-full h-full bg-white rounded-lg shadow-lg overflow-hidden border-2 border-gray-200 font-montserrat">
        <img 
          src={flyerImage} 
          alt={`Flyer Preview - ${selectedColorVariant?.name || 'Rouge'}`}
          className="w-full h-full object-cover"
          onError={(e) => {
            console.log('Image failed to load:', flyerImage);
            console.log('Trying fallback image...');
            e.currentTarget.src = '/Revyu-00.jpg'; // Fallback image
          }}
        />
        
        {/* Title and Subtitle Overlay on Yellow Rectangle */}
        <div className="absolute top-[20%] left-1/2 transform -translate-x-1/2 text-center z-20 w-[80%]">
          <h1 
            className="font-montserrat font-bold text-black mb-1 leading-tight"
            style={{ 
              fontSize: 'clamp(16px, 3vw, 22px)',
              textShadow: '1px 1px 2px rgba(0,0,0,0.1)'
            }}
          >
            {flyerSettings.mainTitle.toUpperCase()}
          </h1>
          <p 
            className="font-montserrat font-medium text-black leading-tight"
            style={{ 
              fontSize: 'clamp(12px, 2vw, 16px)',
              textShadow: '1px 1px 2px rgba(0,0,0,0.1)'
            }}
          >
            {flyerSettings.subtitle.toUpperCase()}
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
              Flyer Designer
            </h2>
            <p className="text-[#6b7280] text-[14px] mt-1">
              Create professional flyers for "{gameData?.name}"
            </p>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Progress Bar with Icons */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center">
            {steps.map((step, index) => (
              <React.Fragment key={step.number}>
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-200 ${
                  currentStep >= step.number || orderComplete
                    ? 'bg-[#C4BAD9] border-[#C4BAD9] text-white' 
                    : 'border-gray-300 text-gray-400'
                }`}>
                  {(currentStep > step.number || orderComplete) ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <step.icon className="w-5 h-5" />
                  )}
                </div>
                <span className={`ml-2 text-sm font-medium ${
                  currentStep >= step.number || orderComplete ? 'text-[#2d2d2d]' : 'text-gray-400'
                }`}>
                  {step.title}
                </span>
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-4 ${
                    currentStep > step.number || orderComplete ? 'bg-[#C4BAD9]' : 'bg-gray-300'
                  }`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {/* Step 1: Design */}
          {currentStep === 1 && (
            <div className="h-full p-4">
              <div className="grid grid-cols-2 gap-6 h-full">
                {/* Left Panel - Settings */}
                <div className="space-y-4 overflow-y-auto">
                  {/* Ligne 1: Sélection du Design + Variantes de Couleur */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Sélection du Design */}
                    <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                      <CardContent className="p-4">
                        <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                          Sélection du Design
                        </h3>
                        
                        <div className="space-y-3">
                          <select
                            value={flyerSettings.template}
                            onChange={(e) => setFlyerSettings(prev => ({ ...prev, template: e.target.value }))}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white"
                          >
                            {templates.map((template) => (
                              <option key={template.id} value={template.id}>
                                {template.name}
                              </option>
                            ))}
                          </select>
                          
                          {/* Red Badge with Preview Image for Professional Design */}
                          {flyerSettings.template === 'professional' && (
                            <div className="relative">
                              <div className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-bold px-2 py-1 rounded-full z-10 shadow-lg">
                                Design Professionnel
                              </div>
                              <div className="w-full h-32 rounded-lg overflow-hidden border-2 border-gray-200 bg-white">
                                <img 
                                  src="/Revyu-00 copy.jpg" 
                                  alt="Design Professionnel Preview"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    console.log('Failed to load preview image:', '/Revyu-00 copy.jpg');
                                    e.currentTarget.src = '/Revyu-00.jpg'; // Fallback
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Variantes de Couleur */}
                    <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                      <CardContent className="p-4">
                        <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                          Variantes de Couleur
                        </h3>
                        
                        <div className="flex items-center justify-center space-x-2">
                          {colorVariants.map((variant) => (
                            <button
                              key={variant.id}
                              onClick={() => setFlyerSettings(prev => ({ ...prev, colorVariant: variant.id }))}
                              className={`focus:outline-none focus:ring-2 focus:ring-[#C4BAD9] rounded-full transition-all duration-200 ${
                                flyerSettings.colorVariant === variant.id 
                                  ? 'ring-2 ring-gray-800 scale-110' 
                                  : 'hover:scale-105'
                              }`}
                              title={variant.name}
                            >
                              <div 
                                className={`w-6 h-6 rounded-full border-2 transition-all duration-200 cursor-pointer ${
                                  flyerSettings.colorVariant === variant.id 
                                    ? 'border-white shadow-lg' 
                                    : 'border-gray-300 hover:border-gray-400'
                                }`}
                                style={{ backgroundColor: variant.color }}
                              />
                            </button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Cadeaux - Section dépliante */}
                  <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                    <CardContent className="p-4">
                      <button
                        onClick={() => setShowPrizesSection(!showPrizesSection)}
                        className="w-full flex items-center justify-between mb-2"
                      >
                        <div className="flex items-center space-x-2">
                          <h3 className="text-[#2d2d2d] text-[14px] font-semibold">
                            Cadeaux
                          </h3>
                          <span className="text-[#6b7280] text-[12px]">
                            (8 segments de roue)
                          </span>
                        </div>
                        <Plus className={`w-4 h-4 text-[#6b7280] transition-transform duration-200 ${showPrizesSection ? 'rotate-45' : ''}`} />
                      </button>
                      
                      {showPrizesSection && (
                        <div className="grid grid-cols-2 gap-2">
                          {flyerPrizes.map((prize, index) => (
                            <div key={index} className="flex items-center space-x-1">
                              <span className="text-[#6b7280] text-[9px] w-3 flex-shrink-0">#{index + 1}</span>
                              <input
                                type="text"
                                value={prize}
                                onChange={(e) => {
                                  const newPrizes = [...flyerPrizes];
                                  newPrizes[index] = e.target.value;
                                  setFlyerPrizes(newPrizes);
                                }}
                                className="flex-1 p-1 border border-gray-300 rounded text-[9px] focus:ring-1 focus:ring-[#C4BAD9] focus:border-transparent"
                                placeholder={`Cadeau ${index + 1}`}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Ligne 2: Titre Principal + Sous-titre */}
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                      <CardContent className="p-4">
                        <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                          Titre Principal
                        </h3>
                        
                        <input
                          type="text"
                          value={flyerSettings.mainTitle}
                          onChange={(e) => setFlyerSettings(prev => ({ ...prev, mainTitle: e.target.value }))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white mb-2"
                          placeholder="Spin & Win!"
                        />
                        
                        <div className="flex items-center justify-between">
                          <span className="text-[#6b7280] text-[11px]">
                            Titre principal du flyer
                          </span>
                          <span className="text-[#6b7280] text-[11px]">
                            {flyerSettings.mainTitle.length}/20
                          </span>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                      <CardContent className="p-4">
                        <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                          Sous-titre
                        </h3>
                        
                        <input
                          type="text"
                          value={flyerSettings.subtitle}
                          onChange={(e) => setFlyerSettings(prev => ({ ...prev, subtitle: e.target.value }))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white mb-2"
                          placeholder="Amazing prizes await you"
                        />
                        
                        <div className="flex items-center justify-between">
                          <span className="text-[#6b7280] text-[11px]">
                            Description courte
                          </span>
                          <span className="text-[#6b7280] text-[11px]">
                            {flyerSettings.subtitle.length}/28
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Ligne 3: Logo + Caractéristiques */}
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                      <CardContent className="p-4">
                        <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                          Logo
                        </h3>
                        
                        <div className="space-y-3">
                          <label className="flex items-center space-x-2 cursor-pointer">
                            <input
                              type="radio"
                              name="logoOption"
                              checked={flyerSettings.logoOption === 'default'}
                              onChange={() => setFlyerSettings(prev => ({ ...prev, logoOption: 'default' }))}
                              className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                            />
                            <span className="text-[#2d2d2d] text-[13px] font-medium">
                              Logo par défaut
                            </span>
                          </label>
                          
                          <label className="flex items-center space-x-2 cursor-pointer">
                            <input
                              type="radio"
                              name="logoOption"
                              checked={flyerSettings.logoOption === 'custom'}
                              onChange={() => setFlyerSettings(prev => ({ ...prev, logoOption: 'custom' }))}
                              className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                            />
                            <span className="text-[#2d2d2d] text-[13px] font-medium">
                              Logo personnalisé
                            </span>
                          </label>
                          
                          <p className="text-[#6b7280] text-[11px]">
                            PNG recommandé, min. 200x200px
                          </p>
                          
                          {flyerSettings.logoOption === 'default' && (
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 bg-[#C4BAD9] rounded flex items-center justify-center">
                                <span className="text-white font-bold text-[8px]">R</span>
                              </div>
                              <span className="text-[#2d2d2d] text-[10px]">Logo entreprise</span>
                            </div>
                          )}
                          
                          {flyerSettings.logoOption === 'custom' && (
                            <div className="space-y-3">
                              {flyerSettings.customLogoPreview ? (
                                <div className="space-y-2">
                                  <div className="w-full h-16 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                                    <img 
                                      src={flyerSettings.customLogoPreview} 
                                      alt="Logo Preview" 
                                      className="max-h-12 max-w-full object-contain"
                                    />
                                  </div>
                                  <div className="flex space-x-2">
                                    <Button
                                      onClick={() => logoInputRef.current?.click()}
                                      variant="outline"
                                      className="flex-1 text-[10px] py-1 rounded-[25px]"
                                    >
                                      Changer
                                    </Button>
                                    <Button
                                      onClick={() => setFlyerSettings(prev => ({ ...prev, customLogo: null, customLogoPreview: '' }))}
                                      variant="outline"
                                      className="px-2 py-1 text-[10px] rounded-[25px] text-red-600 border-red-300 hover:bg-red-50"
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  onClick={() => logoInputRef.current?.click()}
                                  variant="outline"
                                  className="w-full border-2 border-dashed border-gray-300 hover:border-[#C4BAD9] py-3 rounded-lg transition-colors"
                                >
                                  <Upload className="w-4 h-4 mr-2" />
                                  Télécharger logo
                                </Button>
                              )}
                              
                              <input
                                ref={logoInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                                onChange={handleLogoUpload}
                                className="hidden"
                              />
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gray-50 rounded-[15px] border border-gray-200">
                      <CardContent className="p-4">
                        <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                          Caractéristiques
                        </h3>
                        
                        <div className="space-y-3">
                          {/* Taille */}
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Taille
                            </label>
                            <select
                              value={flyerSettings.size}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, size: e.target.value }))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white"
                            >
                              <option value="M">Medium (10x15cm) - €0.5/unité</option>
                              <option value="L">Large (15x21cm) - €0.8/unité</option>
                            </select>
                          </div>

                          {/* Quantité */}
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[#6b7280] text-[11px] font-medium">
                                Quantité
                              </label>
                              <span className="text-[#6b7280] text-[9px]">
                                Papier mat 300g
                              </span>
                            </div>
                            <select
                              value={flyerSettings.quantity}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, quantity: parseInt(e.target.value) }))}
                              className="w-full p-2 border border-gray-300 rounded-lg text-[11px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white"
                            >
                              <option value={100}>100 unités</option>
                              <option value={250}>250 unités</option>
                              <option value={500}>500 unités</option>
                              <option value={1000}>1000 unités</option>
                            </select>
                          </div>

                          {/* Support chevalet */}
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Support chevalet
                            </label>
                            <select
                              value={flyerSettings.easelQuantity}
                              onChange={(e) => setFlyerSettings(prev => ({ ...prev, easelQuantity: parseInt(e.target.value) }))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent bg-white"
                            >
                              <option value={0}>0 unité</option>
                              <option value={1}>1 unité</option>
                              <option value={2}>2 unités</option>
                              <option value={5}>5 unités</option>
                            </select>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Right Panel - Preview */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between mb-6">
                    <h4 className="text-[#2d2d2d] text-[18px] font-semibold">Preview</h4>
                    <Button
                      onClick={() => {
                        // Generate high-res flyer for download
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        canvas.width = 800;
                        canvas.height = 1200;
                        
                        if (ctx) {
                          // Create downloadable flyer
                          const img = new Image();
                          img.onload = () => {
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                            
                            // Add title and subtitle overlay
                            ctx.font = 'bold 36px Montserrat, Arial, sans-serif';
                            ctx.fillStyle = '#000000';
                            ctx.textAlign = 'center';
                            ctx.fillText(flyerSettings.mainTitle.toUpperCase(), canvas.width / 2, 200);
                            
                            ctx.font = '24px Montserrat, Arial, sans-serif';
                            ctx.fillText(flyerSettings.subtitle.toUpperCase(), canvas.width / 2, 240);
                            
                            // Download
                            const link = document.createElement('a');
                            link.download = `${gameData?.name || 'flyer'}-design-professionnel.png`;
                            link.href = canvas.toDataURL('image/png');
                            link.click();
                          };
                          img.src = colorVariants.find(c => c.id === flyerSettings.colorVariant)?.image || '/Revyu-00.jpg';
                        }
                      }}
                      className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-4 py-2 rounded-[25px] text-[12px] font-medium transition-colors"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Télécharger
                    </Button>
                  </div>
                  <div className="flex-1 bg-gray-100 rounded-lg border-2 border-gray-200 p-4">
                    {renderFlyerPreview()}
                  </div>
                </div>
              </div>
              </div>
          )}

          {/* Step 2: Delivery */}
          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Delivery Information</h3>
                
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      First Name
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.firstName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, firstName: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Your first name"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.lastName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, lastName: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Your last name"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Company
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.company}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, company: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Company name (optional)"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Address
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.address}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, address: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Street address"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      City
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.city}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, city: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="City"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.postalCode}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, postalCode: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Postal code"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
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

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Email
                    </label>
                    <input
                      type="email"
                      value={deliveryInfo.email}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="your.email@example.com"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Payment */}
          {currentStep === 3 && !orderComplete && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Payment Information</h3>
                
                {/* Order Summary */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200 mb-6">
                  <CardContent className="p-4">
                    <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-3">Order Summary</h4>
                    <div className="space-y-2 text-[14px]">
                      <div className="flex justify-between">
                        <span>Template: {templates.find(t => t.id === flyerSettings.template)?.name}</span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-[#f0f0f0]">
                        <span className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          Color: {colorVariants.find(c => c.id === flyerSettings.colorVariant)?.name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Size: {flyerSettings.size}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Quantity: {flyerSettings.quantity} units</span>
                        <span>€{(flyerSettings.quantity * (flyerSettings.size === 'M' ? 0.5 : 0.8)).toFixed(2)}</span>
                      </div>
                      {flyerSettings.easelQuantity > 0 && (
                        <div className="flex justify-between">
                          <span>Easel: {flyerSettings.easelQuantity} units</span>
                          <span>€{(flyerSettings.easelQuantity * 15).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="border-t border-gray-300 pt-2 flex justify-between font-semibold">
                        <span>Total:</span>
                        <span>€{calculateTotal()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Payment Form */}
                <div className="space-y-4">
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Card Number *
                    </label>
                    <input
                      type="text"
                      value={paymentInfo.cardNumber}
                      onChange={(e) => setPaymentInfo(prev => ({ ...prev, cardNumber: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.cardNumber ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="1234 5678 9012 3456"
                    />
                    {errors.cardNumber && (
                      <p className="text-red-600 text-[12px] mt-1">{errors.cardNumber}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Expiry Date *
                      </label>
                      <input
                        type="text"
                        value={paymentInfo.expiryDate}
                        onChange={(e) => setPaymentInfo(prev => ({ ...prev, expiryDate: e.target.value }))}
                        className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                          errors.expiryDate ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="MM/YY"
                      />
                      {errors.expiryDate && (
                        <p className="text-red-600 text-[12px] mt-1">{errors.expiryDate}</p>
                      )}
                    </div>

                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        CVV *
                      </label>
                      <input
                        type="text"
                        value={paymentInfo.cvv}
                        onChange={(e) => setPaymentInfo(prev => ({ ...prev, cvv: e.target.value }))}
                        className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                          errors.cvv ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="123"
                      />
                      {errors.cvv && (
                        <p className="text-red-600 text-[12px] mt-1">{errors.cvv}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Cardholder Name *
                    </label>
                    <input
                      type="text"
                      value={paymentInfo.cardholderName}
                      onChange={(e) => setPaymentInfo(prev => ({ ...prev, cardholderName: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.cardholderName ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="John Doe"
                    />
                    {errors.cardholderName && (
                      <p className="text-red-600 text-[12px] mt-1">{errors.cardholderName}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Order Complete */}
          {orderComplete && (
            <div className="h-full p-6 flex items-center justify-center">
              <div className="text-center max-w-md">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Check className="w-8 h-8 text-green-600" />
                </div>
                
                <h3 className="text-[#2d2d2d] text-[24px] font-bold mb-4">
                  Order Confirmed!
                </h3>
                
                <p className="text-[#6b7280] text-[16px] mb-6">
                  Your flyers will be printed and delivered within 3-5 business days.
                </p>
                
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                  <p className="text-green-800 text-[14px] font-medium">
                    Order #FL-{Date.now().toString().slice(-6)}
                  </p>
                  <p className="text-green-700 text-[12px] mt-1">
                    Confirmation email sent to {deliveryInfo.email || 'your email'}
                  </p>
                </div>
                
                <Button
                  onClick={onClose}
                  className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-lg font-semibold"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {!orderComplete && (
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
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Précédent
                </Button>
              )}
              <Button
                onClick={handleNext}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                {currentStep === 3 ? 'Complete Order' : 'Suivant'}
                {currentStep < 3 && <ChevronRight className="w-4 h-4 ml-2" />}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};