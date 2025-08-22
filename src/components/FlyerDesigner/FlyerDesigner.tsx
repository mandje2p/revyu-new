import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, CreditCard, Eye, Upload } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

export const FlyerDesigner: React.FC<FlyerDesignerProps> = ({ 
  isOpen, 
  onClose, 
  gameData 
}) => {
  const [selectedDesign, setSelectedDesign] = useState(0);
  const [selectedColor, setSelectedColor] = useState(0);
  const [selectedSize, setSelectedSize] = useState('M');
  const [quantity, setQuantity] = useState(100);
  const [step, setStep] = useState(1);
  const [useDefaultLogo, setUseDefaultLogo] = useState(true);
  const [customization, setCustomization] = useState({ logoPreview: null });
  const [includeStand, setIncludeStand] = useState(false);
  const [expandedDesign, setExpandedDesign] = useState(null);
  const defaultLogoUrl = "/revyulogo.png"; // Default company logo
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string>('');

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        setUploadError('Le fichier est trop volumineux (max 5MB)');
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (e) => {
        setCustomization({
          ...customization,
          logoPreview: e.target?.result as string
        });
        setUploadError('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setCustomization({
      ...customization,
      logoPreview: null
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Generate QR Code SVG from game URL
  const generateQRCodeSVG = (url: string, size = 32) => {
    const modules = 21;
    const moduleSize = size / modules;
    
    // Simple QR pattern generator based on URL
    const urlHash = url.split('').reduce((hash, char) => {
      return ((hash << 5) - hash + char.charCodeAt(0)) & 0xffffffff;
    }, 0);
    
    const pattern = Array(modules).fill(null).map((_, y) => 
      Array(modules).fill(null).map((_, x) => {
        // Create a deterministic pattern based on URL hash and position
        const seed = urlHash + (y * modules + x);
        return (seed % 3) !== 0;
      })
    );
    
    return (
      <svg width={size} height={size} className="rounded border border-gray-300">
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
        {/* Finder patterns (corners) */}
        <rect x="0" y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
        
        <rect x={size - moduleSize * 7} y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={size - moduleSize * 6} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={size - moduleSize * 5} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
        
        <rect x="0" y={size - moduleSize * 7} width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={size - moduleSize * 6} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={size - moduleSize * 5} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
      </svg>
    );
  };

  const designs = [
    { 
      id: 0, 
      name: "Modern Minimal", 
      description: "Clean and professional design",
      style: "minimal",
      colors: [
        { name: "Purple", primary: "#C4BAD9", secondary: "#B8A8D1" },
        { name: "Blue", primary: "#2196F3", secondary: "#1976D2" },
        { name: "Green", primary: "#4CAF50", secondary: "#388E3C" }
      ]
    },
    { 
      id: 1, 
      name: "Festive Fun", 
      description: "Colorful and engaging",
      style: "festive",
      colors: [
        { name: "Orange", primary: "#FF9800", secondary: "#F57C00" },
        { name: "Red", primary: "#F44336", secondary: "#D32F2F" },
        { name: "Pink", primary: "#E91E63", secondary: "#C2185B" }
      ]
    },
    { 
      id: 2, 
      name: "Elegant Classic", 
      description: "Sophisticated and timeless",
      style: "elegant",
      colors: [
        { name: "Gold", primary: "#FFD700", secondary: "#FFA000" },
        { name: "Silver", primary: "#9E9E9E", secondary: "#616161" },
        { name: "Black", primary: "#212121", secondary: "#424242" }
      ]
    },
    { 
      id: 3, 
      name: "Bold Impact", 
      description: "Eye-catching and dynamic",
      style: "bold",
      colors: [
        { name: "Electric", primary: "#00BCD4", secondary: "#0097A7" },
        { name: "Neon", primary: "#CDDC39", secondary: "#AFB42B" },
        { name: "Magenta", primary: "#E91E63", secondary: "#AD1457" }
      ]
    },
    { 
      id: 4, 
      name: "Vintage Style", 
      description: "Retro carnival theme",
      style: "vintage",
      colors: [
        { name: "Sepia", primary: "#8D6E63", secondary: "#5D4037" },
        { name: "Rust", primary: "#FF5722", secondary: "#D84315" },
        { name: "Olive", primary: "#689F38", secondary: "#558B2F" }
      ]
    }
  ];

  const sizes = [
    { size: 'M', name: 'Medium', dimensions: '10x15cm', price: 0.50, width: 80, height: 120 },
    { size: 'L', name: 'Large', dimensions: '15x21cm', price: 0.75, width: 120, height: 180 }
  ];

  const quantities = [50, 100, 250, 500, 1000];

  const [deliveryInfo, setDeliveryInfo] = useState({
   firstName: '',
   lastName: '',
    address: '',
   email: '',
   phone: '',
    city: '',
    postalCode: '',
    country: 'France'
  });

  const calculateTotal = () => {
    const sizePrice = sizes.find(s => s.size === selectedSize)?.price || 0;
    const standPrice = includeStand ? 2.99 : 0;
    const subtotal = (quantity * sizePrice) + standPrice;
    const shipping = subtotal > 50 ? 0 : 5.99;
    return { subtotal, shipping, total: subtotal + shipping };
  };

  const renderFlyerPreview = () => {
    const design = designs[selectedDesign];
    const colors = design.colors[selectedColor] || design.colors[0];
    const sizeInfo = sizes.find(s => s.size === selectedSize);
    
    const getDesignElements = () => {
      switch (design.style) {
        case 'minimal':
          return (
            <div className="h-full flex flex-col items-center justify-center p-4 text-center">
              {/* Logo Display */}
              {(useDefaultLogo || customization.logoPreview) && (
                <div className="absolute top-2 left-2">
                  <img 
                    src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                    alt="Logo" 
                    className="h-8 w-auto object-contain"
                  />
                </div>
              )}
              <div className="text-white font-bold text-lg mb-2">
                {gameData?.name || "Your Game"}
              </div>
              <div className="text-white text-sm mb-4">
                Spin & Win Amazing Prizes!
              </div>
              <div className="w-16 h-16 bg-white rounded flex items-center justify-center p-1">
                {generateQRCodeSVG(gameData?.gameLink || gameLink, 56)}
              </div>
              <div className="text-white text-sm mt-2">
                Scan to Play
              </div>
            </div>
          );
        case 'festive':
          return (
            <div className="h-full flex flex-col items-center justify-center p-2 text-center relative overflow-hidden">
              <div className="absolute top-1 left-1 text-yellow-300 text-[8px]">★</div>
              <div className="absolute top-2 right-1 text-yellow-300 text-[8px]">★</div>
              <div className="absolute bottom-1 left-2 text-yellow-300 text-[8px]">★</div>
              {/* Logo Display */}
              {(useDefaultLogo || customization.logoPreview) && (
                <div className="absolute top-1 left-1/2 transform -translate-x-1/2">
                  <img 
                    src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                    alt="Logo" 
                    className="h-6 w-auto object-contain"
                  />
                </div>
              )}
              <div className="text-white font-bold text-xs mb-1">
                {gameData?.name || "Your Game"}
              </div>
              <div className="text-white text-[10px] mb-2">
                Spin & Win Amazing Prizes!
              </div>
              <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center border border-yellow-300 p-0.5">
                {generateQRCodeSVG(gameData?.gameLink || gameLink, 28)}
              </div>
              <div className="text-white text-[8px] mt-1 font-bold">
                SCAN TO PLAY!
              </div>
            </div>
          );
        case 'elegant':
          return (
            <div className="h-full flex flex-col items-center justify-center p-2 text-center bg-gradient-to-b from-transparent to-black/20">
              {/* Logo Display */}
              {(useDefaultLogo || customization.logoPreview) && (
                <div className="absolute top-2 left-2">
                  <img 
                    src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                    alt="Logo" 
                    className="h-6 w-auto object-contain opacity-90"
                  />
                </div>
              )}
              <div className="border-t border-b border-white/50 py-1 mb-2">
                <div className="text-white font-serif text-xs">
                  {gameData?.name || "Your Game"}
                </div>
              </div>
              <div className="text-white/90 text-[10px] mb-2 italic">
                Exclusive Gaming Experience
              </div>
              <div className="w-8 h-8 bg-white/90 rounded flex items-center justify-center border border-white p-0.5">
                {generateQRCodeSVG(gameData?.gameLink || gameLink, 28)}
              </div>
              <div className="text-white/90 text-[8px] mt-1">
                Scan to Begin
              </div>
            </div>
          );
        case 'bold':
          return (
            <div className="h-full flex flex-col items-center justify-center p-2 text-center relative">
              <div className="absolute inset-0 bg-gradient-to-br from-transparent via-white/10 to-transparent"></div>
              {/* Logo Display */}
              {(useDefaultLogo || customization.logoPreview) && (
                <div className="absolute top-1 right-1">
                  <img 
                    src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                    alt="Logo" 
                    className="h-6 w-auto object-contain"
                  />
                </div>
              )}
              <div className="text-white font-black text-xs mb-1 transform -rotate-2">
                {gameData?.name || "YOUR GAME"}
              </div>
              <div className="text-yellow-300 text-[10px] mb-2 font-bold">
                WIN BIG PRIZES!
              </div>
              <div className="w-8 h-8 bg-yellow-300 rounded flex items-center justify-center transform rotate-12 border border-white p-0.5">
                {generateQRCodeSVG(gameData?.gameLink || gameLink, 28)}
              </div>
              <div className="text-white text-[8px] mt-1 font-bold">
                SCAN NOW!
              </div>
            </div>
          );
        case 'vintage':
          return (
            <div className="h-full flex flex-col items-center justify-center p-2 text-center relative">
              <div className="absolute inset-1 border border-dashed border-white/60 rounded"></div>
              {/* Logo Display */}
              {(useDefaultLogo || customization.logoPreview) && (
                <div className="absolute top-2 left-2">
                  <img 
                    src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                    alt="Logo" 
                    className="h-5 w-auto object-contain"
                  />
                </div>
              )}
              <div className="text-white font-bold text-xs mb-1" style={{ fontFamily: 'serif' }}>
                {gameData?.name || "Your Game"}
              </div>
              <div className="text-white text-[10px] mb-2">
                Step Right Up & Win!
              </div>
              <div className="w-8 h-8 bg-white rounded border-2 border-red-600 flex items-center justify-center p-0.5">
                {generateQRCodeSVG(gameData?.gameLink || gameLink, 28)}
              </div>
              <div className="text-white text-[8px] mt-1">
                Scan to Play
              </div>
            </div>
          );
        default:
          return null;
      }
    };
    
    return (
      <div className="flex justify-center">
        <div 
          className="mx-auto rounded shadow-lg overflow-hidden border border-gray-200 transition-all duration-300 transform scale-150" 
          style={{ 
            backgroundColor: colors.primary,
            width: `${(sizeInfo?.width || 80) * 1.5}px`,
            height: `${(sizeInfo?.height || 120) * 1.5}px`
          }}
        >
          {getDesignElements()}
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-7xl h-[95vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-semibold">
              Flyer Designer
            </h2>
            <p className="text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal mt-1">
              Create custom flyers with QR codes for {gameData?.name}
            </p>
          </div>
          <Button 
            variant="outline" 
            onClick={onClose}
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 rounded-lg"
          >
            Close
          </Button>
        </div>

        {/* Steps Indicator */}
        <div className="flex items-center justify-center p-4 border-b border-gray-200">
          <div className="flex items-center space-x-6">
            {[
              { num: 1, label: "Design" },
              { num: 2, label: "Delivery" },
              { num: 3, label: "Payment" }
            ].map((stepItem) => (
              <div key={stepItem.num} className="flex items-center">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${
                  step >= stepItem.num 
                    ? 'bg-[#C4BAD9] text-[#2d2d2d]' 
                    : 'bg-gray-200 text-gray-500'
                }`}>
                  {stepItem.num}
                </div>
                <span className={`ml-3 text-sm transition-colors ${
                  step >= stepItem.num ? 'text-[#2d2d2d]' : 'text-[#6b7280]'
                }`}>
                  {stepItem.label}
                </span>
                {stepItem.num < 3 && <div className="w-8 h-px bg-gray-300 mx-4" />}
              </div>
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="flex-1 overflow-hidden p-6">
            <div className="grid grid-cols-2 gap-8 h-full">
            {/* Left Column - Settings */}
            <div className="space-y-4 overflow-y-auto pr-2">
              {/* Design Selection */}
              <div>
                <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                  Choose Design & Colors
                </h3>
                <div className="space-y-3">
                  {designs.map((design, index) => (
                    <Card 
                      key={index}
                      className={`cursor-pointer transition-all rounded-lg ${
                        selectedDesign === index 
                          ? 'border-[#C4BAD9] bg-[#C4BAD9]/10' 
                          : 'border-gray-200 hover:border-[#C4BAD9]/50'
                      }`}
                    >
                      <CardContent className="p-3">
                        <div 
                          className="flex items-center justify-between"
                          onClick={() => {
                            setSelectedDesign(index);
                            setSelectedColor(0);
                            setExpandedDesign(expandedDesign === index ? null : index);
                          }}
                        >
                          <div className="flex items-center space-x-3">
                            <div className={`w-3 h-3 rounded-full transition-colors ${
                              selectedDesign === index ? 'bg-[#C4BAD9]' : 'bg-gray-400'
                            }`}></div>
                            <div>
                              <div className="text-[#2d2d2d] text-[13px] font-medium">{design.name}</div>
                              <div className="text-[#6b7280] text-[11px]">{design.description}</div>
                            </div>
                          </div>
                          <span className="text-[#6b7280] text-[12px]">
                            {expandedDesign === index ? '−' : '+'}
                          </span>
                        </div>
                        
                        {/* Color Options - Horizontal Layout */}
                        {selectedDesign === index && expandedDesign === index && (
                          <div className="mt-3 pt-3 border-t border-gray-200">
                            <div className="flex space-x-2">
                              {design.colors.map((color, colorIndex) => (
                                <button
                                  key={colorIndex}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedColor(colorIndex);
                                  }}
                                  className={`w-8 h-8 rounded-full border-2 transition-all ${
                                    selectedColor === colorIndex ? 'border-[#2d2d2d] scale-110' : 'border-gray-300 hover:border-gray-400'
                                  }`}
                                  style={{ backgroundColor: color.primary }}
                                  title={color.name}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
              
              {/* Logo Options */}
              {/* Logo and Flyer Size Section */}
              <div className="grid grid-cols-2 gap-4 mt-auto">
                {/* Left - Logo Container */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-2">
                    <h4 className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                      Logo
                    </h4>
                    <div className="space-y-2">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name="logoOption"
                          checked={useDefaultLogo}
                          onChange={() => setUseDefaultLogo(true)}
                          className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                        />
                        <span className="text-[#2d2d2d] text-[12px]">Logo par défaut</span>
                      </label>
                      <div className="space-y-1">
                        <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name="logoOption"
                          checked={!useDefaultLogo}
                          onChange={() => setUseDefaultLogo(false)}
                          className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                        />
                        <span className="text-[#2d2d2d] text-[12px]">Logo personnalisé</span>
                        </label>
                        <div className="text-[#6b7280] text-[9px] ml-5">
                          PNG recommandé, min. 200x200px
                        </div>
                      </div>
                      {useDefaultLogo && (
                        <div className="ml-5 p-1.5 bg-white rounded">
                          <div className="flex items-center space-x-2">
                            <img 
                              src={defaultLogoUrl} 
                              alt="Logo par défaut" 
                              className="h-5 w-auto object-contain"
                            />
                            <span className="text-[#6b7280] text-[10px]">Logo entreprise</span>
                          </div>
                        </div>
                      )}
                      {!useDefaultLogo && (
                        <div className="ml-5 space-y-2">
                          {customization.logoPreview ? (
                            <div className="space-y-2">
                              <div className="p-1.5 bg-white rounded border border-gray-200">
                                <img 
                                  src={customization.logoPreview} 
                                  alt="Logo personnalisé" 
                                  className="h-8 w-auto object-contain mx-auto"
                                />
                              </div>
                              <div className="flex space-x-1">
                                <Button
                                  onClick={() => fileInputRef.current?.click()}
                                  variant="outline"
                                  className="flex-1 text-[10px] py-1 px-2 h-auto"
                                >
                                  Changer
                                </Button>
                                <Button
                                  onClick={handleRemoveLogo}
                                  variant="outline"
                                  className="text-red-600 border-red-300 hover:bg-red-50 text-[10px] py-1 px-2 h-auto"
                                >
                                  Supprimer
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <Button
                              onClick={() => fileInputRef.current?.click()}
                              variant="outline"
                              className="w-full text-[11px] py-2 border-dashed border-gray-300 hover:border-[#C4BAD9]"
                            >
                              <Upload className="w-3 h-3 mr-1" />
                              Télécharger logo
                            </Button>
                          )}
                          
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                          
                          {uploadError && (
                            <p className="text-red-600 text-[9px]">{uploadError}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Right - Caractéristiques Container */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-2">
                    <h4 className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                      Caractéristiques
                    </h4>
                    <div className="space-y-1">
                      {/* Size Dropdown */}
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[#2d2d2d] text-[12px] font-medium">
                            Taille
                          </label>
                          <select
                            value={selectedSize}
                            onChange={(e) => setSelectedSize(e.target.value)}
                            className="flex-1 ml-2 p-1.5 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            {sizes.map((size) => (
                              <option key={size.size} value={size.size}>
                                {size.name} ({size.dimensions}) - €{size.price}/unité
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      
                      {/* Quantity Dropdown */}
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[#2d2d2d] text-[12px] font-medium">
                            Quantité
                          </label>
                          <span className="text-[#6b7280] text-[10px] bg-gray-100 px-2 py-1 rounded">
                            Papier mat 300g
                          </span>
                        </div>
                        <div className="flex items-center mt-1">
                          <select
                            value={quantity}
                            onChange={(e) => setQuantity(parseInt(e.target.value))}
                            className="w-full p-1.5 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            {quantities.map((qty) => (
                              <option key={qty} value={qty}>
                                {qty} unités
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Support Chevalet */}
                      <div className="pt-2 border-t border-gray-200">
                        <div className="flex items-center justify-between">
                          <label className="text-[#2d2d2d] text-[12px] font-medium">
                            Support chevalet
                          </label>
                          <select
                            value={includeStand ? 1 : 0}
                            onChange={(e) => setIncludeStand(parseInt(e.target.value) > 0)}
                            className="flex-1 ml-2 p-1.5 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            {[...Array(11)].map((_, i) => (
                              <option key={i} value={i}>
                                {i} unité{i > 1 ? 's' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[#6b7280] text-[9px] mt-1">Pour maintenir le flyer debout</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
              
            </div>

            {/* Right Column - Preview and Summary */}
            <div className="flex flex-col h-full">
              <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold">
                Aperçu & Résumé
              </h3>
              
              {/* Preview */}
              <div className="flex-1 flex items-center justify-center">
                <div className="bg-gray-50 rounded-lg p-3 flex justify-center items-center" style={{ minHeight: '200px', maxHeight: '200px' }}>
                {renderFlyerPreview()}
                </div>
              </div>
              
              {/* Combined Price Summary and Order Details */}
              <Card className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-[#2d2d2d] text-[14px] font-medium">Résumé de commande</h4>
                    <div className="text-right">
                      <div className="text-[#2d2d2d] text-[16px] font-bold">
                        €{calculateTotal().total.toFixed(2)}
                      </div>
                      <div className="text-[#6b7280] text-[9px]">
                        {calculateTotal().shipping === 0 ? 'Livraison gratuite' : `Livraison: €${calculateTotal().shipping.toFixed(2)}`}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span>Design: {designs[selectedDesign].name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Couleur: {designs[selectedDesign].colors[selectedColor]?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Taille: {sizes.find(s => s.size === selectedSize)?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Quantité: {quantity} unités</span>
                      <span>€{(quantity * (sizes.find(s => s.size === selectedSize)?.price || 0)).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Papier: Mat 300g</span>
                    </div>
                    {includeStand && (
                      <div className="flex justify-between">
                        <span>Support/Chevalet</span>
                        <span>€2,99</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Livraison</span>
                      <span>€{calculateTotal().shipping.toFixed(2)}</span>
                    </div>
                    <div className="border-t pt-1 mt-1">
                      <div className="flex justify-between font-medium">
                        <span>Total</span>
                        <span>€{calculateTotal().total.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-md mx-auto">
              <h3 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                Informations de Livraison
              </h3>
              
              <div className="space-y-4">
               <div className="grid grid-cols-2 gap-3">
                 <div>
                   <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Prénom *</label>
                   <input
                     type="text"
                     value={deliveryInfo.firstName || ''}
                     onChange={(e) => setDeliveryInfo({...deliveryInfo, firstName: e.target.value})}
                     className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                     placeholder="Votre prénom"
                   />
                 </div>
                 <div>
                   <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Nom *</label>
                   <input
                     type="text"
                     value={deliveryInfo.lastName || ''}
                     onChange={(e) => setDeliveryInfo({...deliveryInfo, lastName: e.target.value})}
                     className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                     placeholder="Votre nom"
                   />
                 </div>
               </div>
               
                <div>
                 <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Adresse *</label>
                  <input
                    type="text"
                   value={deliveryInfo.address}
                   onChange={(e) => setDeliveryInfo({...deliveryInfo, address: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                   placeholder="Numéro et nom de rue"
                  />
                </div>
                
               <div className="grid grid-cols-2 gap-3">
                 <div>
                   <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Code Postal *</label>
                   <input
                     type="text"
                     value={deliveryInfo.postalCode}
                     onChange={(e) => setDeliveryInfo({...deliveryInfo, postalCode: e.target.value})}
                     className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                     placeholder="75001"
                   />
                 </div>
                 <div>
                   <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Ville *</label>
                   <input
                     type="text"
                     value={deliveryInfo.city}
                     onChange={(e) => setDeliveryInfo({...deliveryInfo, city: e.target.value})}
                     className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                     placeholder="Paris"
                   />
                 </div>
               </div>
               
                <div>
                 <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Email *</label>
                  <input
                   type="email"
                   value={deliveryInfo.email || ''}
                   onChange={(e) => setDeliveryInfo({...deliveryInfo, email: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                   placeholder="votre.email@exemple.com"
                  />
                </div>
                
               <div>
                 <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Téléphone *</label>
                 <input
                   type="tel"
                   value={deliveryInfo.phone || ''}
                   onChange={(e) => setDeliveryInfo({...deliveryInfo, phone: e.target.value})}
                   className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                   placeholder="+33 6 12 34 56 78"
                 />
                </div>
               
               <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                 <p className="text-blue-800 text-[11px] font-medium mb-1">📦 Informations de livraison</p>
                 <p className="text-blue-700 text-[10px]">
                   • Livraison sous 3-5 jours ouvrés<br/>
                   • Suivi de commande par email<br/>
                   • Livraison gratuite dès 50€
                 </p>
               </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex-1 overflow-y-auto p-6">
           <div className="max-w-4xl mx-auto">
              <h3 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                Paiement
              </h3>
              
             <div className="grid grid-cols-2 gap-8">
               {/* Left Column - Order Summary with Preview */}
               <div className="space-y-6">
                 <Card className="bg-white rounded-lg border border-gray-200 shadow-sm">
                   <CardContent className="p-6">
                     <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4 flex items-center">
                       <Eye className="w-5 h-5 mr-2" />
                       Aperçu de votre flyer
                     </h4>
                     <div className="bg-gray-50 rounded-lg p-4 flex justify-center items-center mb-4">
                       {renderFlyerPreview()}
                     </div>
                     <div className="text-center">
                       <p className="text-[#6b7280] text-[12px]">
                         Design: {designs[selectedDesign].name} - {designs[selectedDesign].colors[selectedColor]?.name}
                       </p>
                       <p className="text-[#6b7280] text-[12px]">
                         Taille: {sizes.find(s => s.size === selectedSize)?.name} ({sizes.find(s => s.size === selectedSize)?.dimensions})
                       </p>
                      </div>
                   </CardContent>
                 </Card>
                 
                 {/* Delivery Information */}
                 <Card className="bg-white rounded-lg border border-gray-200 shadow-sm">
                   <CardContent className="p-6">
                     <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Adresse de livraison</h4>
                     <div className="space-y-2 text-[13px]">
                       <p className="font-medium">{deliveryInfo.firstName} {deliveryInfo.lastName}</p>
                       <p>{deliveryInfo.address}</p>
                       <p>{deliveryInfo.postalCode} {deliveryInfo.city}</p>
                       <p>{deliveryInfo.email}</p>
                       <p>{deliveryInfo.phone}</p>
                     </div>
                   </CardContent>
                 </Card>
               </div>
               
               {/* Right Column - Payment */}
               <div className="space-y-6">
                 <Card className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg border border-gray-200 shadow-sm">
                   <CardContent className="p-6">
                     <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Résumé de commande</h4>
                     <div className="space-y-3 text-[13px]">
                       <div className="flex justify-between">
                         <span>Design: {designs[selectedDesign].name}</span>
                       </div>
                       <div className="flex justify-between">
                         <span>Couleur: {designs[selectedDesign].colors[selectedColor]?.name}</span>
                       </div>
                       <div className="flex justify-between">
                         <span>Taille: {sizes.find(s => s.size === selectedSize)?.name}</span>
                       </div>
                       <div className="flex justify-between">
                         <span>Quantité: {quantity} unités</span>
                         <span>€{(quantity * (sizes.find(s => s.size === selectedSize)?.price || 0)).toFixed(2)}</span>
                       </div>
                       <div className="flex justify-between">
                         <span>Papier: Mat 300g</span>
                       </div>
                       {includeStand && (
                         <div className="flex justify-between">
                           <span>Support/Chevalet</span>
                           <span>€2,99</span>
                         </div>
                       )}
                       <div className="border-t pt-3 mt-3">
                         <div className="flex justify-between">
                           <span>Sous-total</span>
                           <span>€{calculateTotal().subtotal.toFixed(2)}</span>
                         </div>
                         <div className="flex justify-between">
                           <span>Livraison</span>
                           <span className={calculateTotal().shipping === 0 ? 'text-green-600 font-medium' : ''}>
                             {calculateTotal().shipping === 0 ? 'Gratuite' : `€${calculateTotal().shipping.toFixed(2)}`}
                           </span>
                         </div>
                       </div>
                       <div className="border-t pt-3 mt-3 bg-white rounded-lg p-3 -mx-3">
                         <div className="flex justify-between text-[16px] font-bold">
                           <span>Total</span>
                           <span className="text-[#C4BAD9]">€{calculateTotal().total.toFixed(2)}</span>
                         </div>
                       </div>
                     </div>
                   </CardContent>
                 </Card>
                 
                 {/* Payment Button */}
                 <Card className="bg-white rounded-lg border border-gray-200 shadow-sm">
                   <CardContent className="p-6">
                     <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Paiement sécurisé</h4>
                     <Button className="w-full bg-[#635BFF] hover:bg-[#5A52E8] text-white py-4 text-[16px] font-semibold rounded-lg shadow-lg hover:shadow-xl transition-all duration-200">
                       <CreditCard className="w-5 h-5 mr-3" />
                       Payer €{calculateTotal().total.toFixed(2)} avec Stripe
                     </Button>
                     
                     <div className="mt-4 flex items-center justify-center space-x-4 text-[11px] text-[#6b7280]">
                       <div className="flex items-center">
                         <div className="w-3 h-3 bg-green-500 rounded-full mr-1"></div>
                         <span>Paiement sécurisé</span>
                       </div>
                       <div className="flex items-center">
                         <div className="w-3 h-3 bg-blue-500 rounded-full mr-1"></div>
                         <span>SSL 256-bit</span>
                       </div>
                     </div>
                     
                     <p className="text-[#6b7280] text-[11px] text-center mt-3">
                       Vos informations de paiement sont protégées par le cryptage SSL
                     </p>
                   </CardContent>
                 </Card>
               </div>
             </div>
              
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button 
            variant="outline"
            onClick={() => setStep(Math.max(1, step - 1))}
            disabled={step === 1}
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 px-6 py-3 rounded-[25px] text-sm"
          >
            Back
          </Button>
          
          {step < 3 ? (
            <Button 
              onClick={() => setStep(step + 1)}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-[25px] font-medium text-sm"
            >
              Continue
            </Button>
          ) : (
            <div className="text-[#6b7280] text-[12px]">
              Secure payment powered by Stripe
            </div>
          )}
        </div>
      </div>
    </div>
  );
};