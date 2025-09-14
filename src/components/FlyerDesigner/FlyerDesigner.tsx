import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Download, ArrowLeft, ArrowRight, Check, CreditCard, Palette, Type, Image as ImageIcon, Layout, Zap, Truck, MapPin, Calendar, Package, Star, Shield } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isAutoOpened?: boolean;
}

interface DesignTemplate {
  id: number;
  name: string;
  preview: string;
  basePrice: number;
  colorOptions: string[];
}

interface SupportMaterial {
  id: string;
  name: string;
  price: number;
  description: string;
}

interface DeliveryOption {
  id: string;
  name: string;
  price: number;
  duration: string;
  description: string;
}

export const FlyerDesigner: React.FC<FlyerDesignerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  isAutoOpened = false
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedDesign, setSelectedDesign] = useState(0);
  const [selectedColor, setSelectedColor] = useState('#C4BAD9');
  const [customTexts, setCustomTexts] = useState({
    title: 'Votre Titre Ici',
    subtitle: 'Votre sous-titre ici',
    buttonText: 'JOUER MAINTENANT'
  });
  const [orderData, setOrderData] = useState({
    quantity: 100,
    size: 'M', // M = A5, L = A4
    easels: 0,
  });
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [selectedSize, setSelectedSize] = useState<'M' | 'L'>('M');
  const [chevalet, setChevalet] = useState(0);
  const [deliveryInfo, setDeliveryInfo] = useState({
    address: "",
    city: "",
    postalCode: "",
    country: "France",
    selectedDelivery: "standard"
  });
  const [paymentInfo, setPaymentInfo] = useState({
    cardNumber: "",
    expiryDate: "",
    cvc: "",
    cardName: ""
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Design templates with different styles
  const designTemplates: DesignTemplate[] = [
    {
      id: 1,
      name: "Moderne Élégant",
      preview: "/Revyu-flyer-1-1.jpg",
      basePrice: 0.15,
      colorOptions: ["#C4BAD9", "#4ECDC4", "#FF6B6B", "#45B7D1", "#96CEB4"]
    },
    {
      id: 2,
      name: "Classique Professionnel",
      preview: "/Revyu-flyer-1-2.jpg",
      basePrice: 0.12,
      colorOptions: ["#2C3E50", "#E74C3C", "#3498DB", "#27AE60", "#F39C12"]
    },
    {
      id: 3,
      name: "Créatif Dynamique",
      preview: "/Revyu-flyer-2-1.jpg",
      basePrice: 0.18,
      colorOptions: ["#9B59B6", "#E67E22", "#1ABC9C", "#F1C40F", "#E91E63"]
    },
    {
      id: 4,
      name: "Minimaliste Chic",
      preview: "/Revyu-flyer-2-2.jpg",
      basePrice: 0.14,
      colorOptions: ["#34495E", "#95A5A6", "#BDC3C7", "#7F8C8D", "#ECF0F1"]
    },
    {
      id: 5,
      name: "Vibrant Moderne",
      preview: "/Revyu-flyer-2-3.jpg",
      basePrice: 0.16,
      colorOptions: ["#FF5722", "#673AB7", "#009688", "#FF9800", "#795548"]
    }
  ];

  // Support materials options
  const supportMaterials: SupportMaterial[] = [
    {
      id: "qr-stickers",
      name: "Autocollants QR Code",
      price: 0.05,
      description: "Autocollants avec QR code pour faciliter l'accès au jeu"
    },
    {
      id: "table-tents",
      name: "Chevalets de table",
      price: 0.25,
      description: "Support de table pliable pour présentation"
    },
    {
      id: "poster-frame",
      name: "Cadre d'affichage",
      price: 15.00,
      description: "Cadre professionnel pour affichage mural"
    },
    {
      id: "lamination",
      name: "Plastification",
      price: 0.08,
      description: "Protection plastique pour durabilité"
    }
  ];

  // Delivery options
  const deliveryOptions: DeliveryOption[] = [
    {
      id: "standard",
      name: "Livraison Standard",
      price: 5.99,
      duration: "5-7 jours ouvrables",
      description: "Livraison par La Poste"
    },
    {
      id: "express",
      name: "Livraison Express",
      price: 12.99,
      duration: "2-3 jours ouvrables",
      description: "Livraison rapide par transporteur"
    },
    {
      id: "premium",
      name: "Livraison Premium",
      price: 19.99,
      duration: "24-48 heures",
      description: "Livraison express avec suivi prioritaire"
    }
  ];

  const quantities = [50, 100, 250, 500, 1000, 2000];
  const quantity = orderData.quantity;

  const calculatePrice = () => {
    const basePrice = 0.15;
    let total = orderData.quantity * basePrice;
    
    // Size multiplier
    if (orderData.size === 'L') {
      total *= 1.3; // +30% for A4
    }
    
    // Easels
    total += orderData.easels * 2.50;
    
    return total;
  };

  // Calculate total price
  const calculateTotal = () => {
    if (!selectedDesign) return 0;
    
    const template = designTemplates.find(t => t.id === selectedDesign);
    if (!template) return 0;

    const sizeMultiplier = selectedSize === 'L' ? 1.3 : 1;
    const basePrice = template.basePrice * quantity * sizeMultiplier;
    const materialsPrice = selectedMaterials.reduce((total, materialId) => {
      const material = supportMaterials.find(m => m.id === materialId);
      return total + (material ? material.price * quantity : 0);
    }, 0);
    const chevaletPrice = chevalet * 2.50; // 2.50€ par chevalet
    const deliveryPrice = deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.price || 0;

    return basePrice + materialsPrice + chevaletPrice + deliveryPrice;
  };

  // Generate flyer preview
  const generateFlyerPreview = () => {
    const canvas = canvasRef.current;
    if (!selectedDesign || !canvasRef.current) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size for better quality
    canvas.width = 400;
    canvas.height = 600;

    // Define current flyer colors based on selected color
    const currentFlyerColors = {
      primary: selectedColor,
      secondary: selectedColor,
      accent: '#ffffff'
    };

    // Background
    ctx.fillStyle = currentFlyerColors.accent;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header with gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, currentFlyerColors.primary);
    gradient.addColorStop(1, currentFlyerColors.secondary);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, 150);

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('TOURNEZ LA ROUE', canvas.width / 2, 50);
    ctx.fillText('ET GAGNEZ !', canvas.width / 2, 85);

    // Subtitle
    ctx.font = '16px Arial';
    ctx.fillText('Des prix incroyables vous attendent', canvas.width / 2, 110);

    // Business info
    ctx.fillStyle = selectedColor;
    ctx.font = 'bold 24px Arial';
    ctx.fillText(gameData?.name || 'Votre Entreprise', canvas.width / 2, 200);

    // Wheel representation
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 350, 100, 0, 2 * Math.PI);
    ctx.fillStyle = currentFlyerColors.primary;
    ctx.fill();
    ctx.strokeStyle = currentFlyerColors.secondary;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Wheel segments
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 350);
      ctx.lineTo(
        canvas.width / 2 + 100 * Math.cos(angle),
        350 + 100 * Math.sin(angle)
      );
      ctx.strokeStyle = currentFlyerColors.secondary;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center circle
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 350, 15, 0, 2 * Math.PI);
    ctx.fillStyle = currentFlyerColors.secondary;
    ctx.fill();

    // Call to action
    ctx.fillStyle = currentFlyerColors.secondary;
    ctx.font = 'bold 20px Arial';
    ctx.fillText('Scannez le QR Code', canvas.width / 2, 500);
    ctx.fillText('pour jouer maintenant !', canvas.width / 2, 525);

    // QR Code placeholder
    ctx.fillStyle = currentFlyerColors.secondary;
    ctx.fillRect(canvas.width / 2 - 40, 540, 80, 80);
    ctx.fillStyle = currentFlyerColors.accent;
    ctx.font = '12px Arial';
    ctx.fillText('QR', canvas.width / 2, 585);
  };

  // Handle material selection
  const toggleMaterial = (materialId: string) => {
    setSelectedMaterials(prev => 
      prev.includes(materialId) 
        ? prev.filter(id => id !== materialId)
        : [...prev, materialId]
    );
  };

  // Navigation handlers
  const handleNext = () => {
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `flyer-${gameData?.name || 'design'}.png`;
      link.href = canvas.toDataURL();
      link.click();
    }
  };

  const downloadFlyer = () => {
    // Create a canvas for download
    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      // Clear canvas
      ctx.clearRect(0, 0, 280, 400);
      
      // Background
      ctx.fillStyle = selectedColor;
      ctx.fillRect(0, 0, 280, 400);
      
      // Gradient overlay
      const gradient = ctx.createLinearGradient(0, 0, 280, 400);
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 280, 400);
      
      // Title
      ctx.fillStyle = 'white';
      ctx.font = 'bold 18px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(customTexts.title, 140, 80);
      
      // Subtitle
      ctx.font = '14px Arial';
      ctx.fillText(customTexts.subtitle, 140, 140);
      
      // Button
      ctx.fillStyle = 'white';
      ctx.fillRect(90, 320, 100, 40);
      ctx.fillStyle = '#2d2d2d';
      ctx.font = 'bold 10px Arial';
      ctx.fillText(customTexts.buttonText, 140, 342);
      
      // Download
      const link = document.createElement('a');
      link.download = 'flyer-design.png';
      link.href = canvas.toDataURL();
      link.click();
    }
  };

  // Update preview when selections change
  useEffect(() => {
    if (selectedDesign) {
      setTimeout(generateFlyerPreview, 100);
    }
  }, [selectedDesign, selectedColor, customTexts]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header with Step Progress */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            {/* Step Progress Indicator */}
            <div className="flex items-center space-x-2">
              {[1, 2, 3, 4].map((step) => (
                <div key={step} className="flex items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                    currentStep >= step 
                      ? 'bg-[#C4BAD9] text-[#2d2d2d]' 
                      : 'bg-gray-200 text-gray-500'
                  }`}>
                    {currentStep > step ? <Check className="w-5 h-5" /> : step}
                  </div>
                  {step < 4 && <div className="w-8 h-px bg-gray-300 mx-2" />}
                </div>
              ))}
            </div>
            
            {/* Step Title */}
            <div>
              <h2 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold">
                {currentStep === 1 && "Sélection du Design"}
                {currentStep === 2 && "Aperçu et Personnalisation"}
                {currentStep === 3 && "Options de Livraison"}
                {currentStep === 4 && "Paiement et Confirmation"}
              </h2>
              <p className="text-[#6b7280] text-[14px] mt-1">
                {currentStep === 1 && "Choisissez votre design et personnalisez-le"}
                {currentStep === 2 && "Vérifiez votre design et téléchargez si nécessaire"}
                {currentStep === 3 && "Configurez vos options de livraison"}
                {currentStep === 4 && "Finalisez votre commande"}
              </p>
            </div>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden">
          {/* Step 1: Design Selection */}
          {currentStep === 1 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-4 gap-6 h-full">
                {/* Design Templates - 3 columns */}
                <div className="col-span-3">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Choisissez votre design
                  </h3>
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    {designTemplates.map((template) => (
                      <div key={template.id} className="space-y-3">
                        <div
                          onClick={() => setSelectedDesign(template.id)}
                          className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all duration-200 hover:shadow-lg ${
                            selectedDesign === template.id
                              ? 'border-[#C4BAD9] shadow-lg'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <img
                            src={template.preview}
                            alt={template.name}
                            className="w-full h-64 object-contain bg-gray-50"
                          />
                          <div className="p-3 bg-white">
                            <h4 className="text-[#2d2d2d] text-[14px] font-medium text-center">
                              {template.name}
                            </h4>
                          </div>
                          {selectedDesign === template.id && (
                            <div className="absolute top-2 right-2 w-6 h-6 bg-[#C4BAD9] rounded-full flex items-center justify-center">
                              <Check className="w-4 h-4 text-[#2d2d2d]" />
                            </div>
                          )}
                        </div>
                        
                        {/* Color Options sous chaque design */}
                        <div className="space-y-2">
                          <label className="text-[#6b7280] text-[12px] font-medium block">
                            Couleurs disponibles
                          </label>
                          <div className="flex items-center justify-center space-x-2">
                            {template.colorOptions.map((color) => (
                              <button
                                key={color}
                                onClick={() => {
                                  setSelectedDesign(template.id);
                                  setSelectedColor(color);
                                }}
                                className={`w-6 h-6 rounded-full border-2 transition-all ${
                                  selectedDesign === template.id && selectedColor === color 
                                    ? 'border-gray-800 scale-110' 
                                    : 'border-gray-300 hover:border-gray-400'
                                }`}
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Configuration Panel - 1 column */}
                <div className="col-span-1">
                  <Card className="bg-gray-50 rounded-lg border border-gray-200 h-full">
                    <CardContent className="p-4 h-full flex flex-col">
                      <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                        Résumé de commande
                      </h3>
                      
                      <div className="space-y-4">
                        {/* Quantity */}
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Quantité
                          </label>
                          <select
                            value={orderData.quantity}
                            onChange={(e) => setOrderData({...orderData, quantity: parseInt(e.target.value)})}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            <option value={50}>50 unités</option>
                            <option value={100}>100 unités</option>
                            <option value={250}>250 unités</option>
                            <option value={500}>500 unités</option>
                            <option value={1000}>1000 unités</option>
                            <option value={2000}>2000 unités</option>
                          </select>
                        </div>

                        {/* Size */}
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Taille
                          </label>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => setOrderData({...orderData, size: 'M'})}
                              className={`flex-1 p-2 rounded-lg text-[12px] font-medium transition-colors ${
                                orderData.size === 'M'
                                  ? 'bg-[#C4BAD9] text-[#2d2d2d]'
                                  : 'bg-white border border-gray-300 text-[#6b7280] hover:bg-gray-50'
                              }`}
                            >
                              M (A5)
                            </button>
                            <button
                              onClick={() => setOrderData({...orderData, size: 'L'})}
                              className={`flex-1 p-2 rounded-lg text-[12px] font-medium transition-colors ${
                                orderData.size === 'L'
                                  ? 'bg-[#C4BAD9] text-[#2d2d2d]'
                                  : 'bg-white border border-gray-300 text-[#6b7280] hover:bg-gray-50'
                              }`}
                            >
                              L (A4) +30%
                            </button>
                          </div>
                        </div>

                        {/* Easels */}
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Chevalets (2,50€/unité)
                          </label>
                          <div className="grid grid-cols-4 gap-2">
                            {[0, 2, 5, 10].map((count) => (
                              <button
                                key={count}
                                onClick={() => setOrderData({...orderData, easels: count})}
                                className={`p-2 rounded-lg text-[12px] font-medium transition-colors ${
                                  orderData.easels === count
                                    ? 'bg-[#C4BAD9] text-[#2d2d2d]'
                                    : 'bg-white border border-gray-300 text-[#6b7280] hover:bg-gray-50'
                                }`}
                              >
                                {count}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      
                      {/* Price Summary - Moved to bottom */}
                      <div className="mt-auto pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between">
                          <span className="text-[#2d2d2d] text-[16px] font-bold">
                            Sous-total
                          </span>
                          <span className="text-[#2d2d2d] text-[16px] font-bold">
                            €{calculatePrice().toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Preview */}
          {currentStep === 2 && (
            <div className="grid grid-cols-4 gap-6 h-full">
              {/* Left Column - Text Customization */}
              <div className="col-span-2 space-y-4">
                <div>
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                    Titre principal
                  </label>
                  <input
                    type="text"
                    value={customTexts.title}
                    onChange={(e) => setCustomTexts({...customTexts, title: e.target.value})}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder="Entrez le titre principal"
                  />
                </div>
                
                <div>
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                    Sous-titre
                  </label>
                  <input
                    type="text"
                    value={customTexts.subtitle}
                    onChange={(e) => setCustomTexts({...customTexts, subtitle: e.target.value})}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder="Entrez le sous-titre"
                  />
                </div>
                
                <div>
                  <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                    Texte du bouton
                  </label>
                  <input
                    type="text"
                    value={customTexts.buttonText}
                    onChange={(e) => setCustomTexts({...customTexts, buttonText: e.target.value})}
                    className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder="Entrez le texte du bouton"
                  />
                </div>
              </div>

              {/* Right Column - Preview */}
              <div className="col-span-2 space-y-6">
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-4">
                    <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                      Aperçu du design
                    </h3>
                    
                    <div className="bg-white rounded-lg p-4 flex items-center justify-center">
                      <canvas
                        width="280"
                        height="400"
                        className="border border-gray-200 rounded-lg shadow-sm"
                        ref={(canvas) => {
                          if (canvas) {
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                              // Clear canvas
                              ctx.clearRect(0, 0, 280, 400);
                              
                              // Background
                              ctx.fillStyle = selectedColor;
                              ctx.fillRect(0, 0, 280, 400);
                              
                              // Gradient overlay
                              const gradient = ctx.createLinearGradient(0, 0, 280, 400);
                              gradient.addColorStop(0, 'rgba(0,0,0,0)');
                              gradient.addColorStop(1, 'rgba(0,0,0,0.2)');
                              ctx.fillStyle = gradient;
                              ctx.fillRect(0, 0, 280, 400);
                              
                              // Title
                              ctx.fillStyle = 'white';
                              ctx.font = 'bold 18px Arial';
                              ctx.textAlign = 'center';
                              ctx.fillText(customTexts.title, 140, 80);
                              
                              // Subtitle
                              ctx.font = '14px Arial';
                              ctx.fillText(customTexts.subtitle, 140, 140);
                              
                              // Button
                              ctx.fillStyle = 'white';
                              ctx.fillRect(90, 320, 100, 40);
                              ctx.fillStyle = '#2d2d2d';
                              ctx.font = 'bold 10px Arial';
                              ctx.fillText(customTexts.buttonText, 140, 342);
                            }
                          }
                        }}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Order Summary */}
                <Card className="bg-gray-100 rounded-lg border border-gray-200">
                  <CardContent className="p-4">
                    <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                      Résumé de commande
                    </h3>
                    
                    <div className="space-y-2 text-[12px]">
                      <div className="flex justify-between">
                        <span className="text-[#6b7280]">Design sélectionné:</span>
                        <span className="text-[#2d2d2d] font-medium">Design {selectedDesign}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6b7280]">Quantité:</span>
                        <span className="text-[#2d2d2d] font-medium">{orderData.quantity} unités</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6b7280]">Taille:</span>
                        <span className="text-[#2d2d2d] font-medium">{orderData.size === 'M' ? 'M (A5)' : 'L (A4)'}</span>
                      </div>
                      {orderData.easels > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#6b7280]">Chevalets:</span>
                          <span className="text-[#2d2d2d] font-medium">{orderData.easels} unités</span>
                        </div>
                      )}
                      <div className="border-t border-gray-300 pt-2 mt-2">
                        <div className="flex justify-between font-bold">
                          <span className="text-[#2d2d2d]">Total:</span>
                          <span className="text-[#2d2d2d]">€{calculatePrice().toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Step 3: Delivery */}
          {currentStep === 3 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Delivery Configuration */}
                <div className="space-y-6 overflow-y-auto">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                    Options de livraison
                  </h3>

                  {/* Delivery Address */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <MapPin className="w-4 h-4 mr-2" />
                        Adresse de livraison
                      </h4>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Adresse complète
                          </label>
                          <input
                            type="text"
                            value={deliveryInfo.address}
                            onChange={(e) => setDeliveryInfo({...deliveryInfo, address: e.target.value})}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="123 Rue de la Paix"
                          />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Ville
                            </label>
                            <input
                              type="text"
                              value={deliveryInfo.city}
                              onChange={(e) => setDeliveryInfo({...deliveryInfo, city: e.target.value})}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Paris"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Code postal
                            </label>
                            <input
                              type="text"
                              value={deliveryInfo.postalCode}
                              onChange={(e) => setDeliveryInfo({...deliveryInfo, postalCode: e.target.value})}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="75001"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Pays
                          </label>
                          <select
                            value={deliveryInfo.country}
                            onChange={(e) => setDeliveryInfo({...deliveryInfo, country: e.target.value})}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            <option value="France">France</option>
                            <option value="Belgique">Belgique</option>
                            <option value="Suisse">Suisse</option>
                            <option value="Luxembourg">Luxembourg</option>
                          </select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Delivery Options */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <Truck className="w-4 h-4 mr-2" />
                        Mode de livraison
                      </h4>
                      
                      <div className="space-y-3">
                        {deliveryOptions.map((option) => (
                          <div
                            key={option.id}
                            onClick={() => setDeliveryInfo({...deliveryInfo, selectedDelivery: option.id})}
                            className={`p-3 border-2 rounded-lg cursor-pointer transition-all ${
                              deliveryInfo.selectedDelivery === option.id
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[#2d2d2d] text-[14px] font-medium">
                                {option.name}
                              </span>
                              <span className="text-[#2d2d2d] text-[14px] font-semibold">
                                €{option.price.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[#6b7280] text-[12px]">
                                {option.description}
                              </span>
                              <span className="text-[#6b7280] text-[11px] flex items-center">
                                <Calendar className="w-3 h-3 mr-1" />
                                {option.duration}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
                </div>

                {/* Preview with Delivery Summary */}
                <div className="flex flex-col">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Récapitulatif de livraison
                  </h3>
                  
                  <div className="space-y-4 mb-6">
                    <Card className="bg-gray-50 rounded-lg border border-gray-200">
                      <CardContent className="p-4">
                        <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                          Adresse de livraison
                        </h4>
                        <div className="text-[#6b7280] text-[12px] space-y-1">
                          <p>{deliveryInfo.address || "Adresse non renseignée"}</p>
                          <p>{deliveryInfo.city} {deliveryInfo.postalCode}</p>
                          <p>{deliveryInfo.country}</p>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gray-50 rounded-lg border border-gray-200">
                      <CardContent className="p-4">
                        <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                          Mode de livraison
                        </h4>
                        {(() => {
                          const selectedOption = deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery);
                          return selectedOption ? (
                            <div>
                              <p className="text-[#2d2d2d] text-[12px] font-medium">{selectedOption.name}</p>
                              <p className="text-[#6b7280] text-[11px]">{selectedOption.description}</p>
                              <p className="text-[#6b7280] text-[11px] flex items-center mt-1">
                                <Calendar className="w-3 h-3 mr-1" />
                                {selectedOption.duration}
                              </p>
                            </div>
                          ) : null;
                        })()}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Mini Preview */}
                  <div className="flex-1 flex items-center justify-center bg-gray-100 rounded-lg p-4">
                    <canvas
                      ref={canvasRef}
                      className="max-w-full max-h-full border border-gray-300 rounded shadow-lg"
                      style={{ maxWidth: '240px', maxHeight: '360px' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Payment & Summary */}
          {currentStep === 4 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Order Summary and Payment */}
                <div className="space-y-6 overflow-y-auto">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                    Récapitulatif et paiement
                  </h3>

                  {/* Complete Order Summary */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <Package className="w-4 h-4 mr-2" />
                        Récapitulatif de commande
                      </h4>
                      
                      <div className="space-y-3">
                        {/* Design */}
                        <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                          <div>
                            <p className="text-[#2d2d2d] text-[12px] font-medium">
                              {designTemplates.find(t => t.id === selectedDesign)?.name}
                            </p>
                            <p className="text-[#6b7280] text-[11px]">
                              {quantity} exemplaires × €{designTemplates.find(t => t.id === selectedDesign)?.basePrice}
                            </p>
                          </div>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">
                            €{selectedDesign ? (designTemplates.find(t => t.id === selectedDesign)!.basePrice * quantity).toFixed(2) : '0.00'}
                          </span>
                        </div>

                        {/* Materials */}
                        {selectedMaterials.map((materialId) => {
                          const material = supportMaterials.find(m => m.id === materialId);
                          return material ? (
                            <div key={materialId} className="flex justify-between items-center pb-2 border-b border-gray-200">
                              <div>
                                <p className="text-[#2d2d2d] text-[12px] font-medium">{material.name}</p>
                                <p className="text-[#6b7280] text-[11px]">
                                  {quantity} × €{material.price}
                                </p>
                              </div>
                              <span className="text-[#2d2d2d] text-[12px] font-medium">
                                €{(material.price * quantity).toFixed(2)}
                              </span>
                            </div>
                          ) : null;
                        })}

                        {/* Delivery */}
                        <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                          <div>
                            <p className="text-[#2d2d2d] text-[12px] font-medium">
                              {deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.name}
                            </p>
                            <p className="text-[#6b7280] text-[11px]">
                              {deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.duration}
                            </p>
                          </div>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">
                            €{deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.price.toFixed(2)}
                          </span>
                        </div>

                        {/* Total */}
                        <div className="flex justify-between items-center pt-2 border-t-2 border-gray-300">
                          <span className="text-[#2d2d2d] text-[16px] font-bold">Total</span>
                          <span className="text-[#2d2d2d] text-[18px] font-bold">€{calculateTotal().toFixed(2)}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Payment Section */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <CreditCard className="w-4 h-4 mr-2" />
                        Paiement sécurisé
                      </h4>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Numéro de carte
                          </label>
                          <input
                            type="text"
                            value={paymentInfo.cardNumber}
                            onChange={(e) => setPaymentInfo({...paymentInfo, cardNumber: e.target.value})}
                            placeholder="1234 5678 9012 3456"
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Expiration
                            </label>
                            <input
                              type="text"
                              value={paymentInfo.expiryDate}
                              onChange={(e) => setPaymentInfo({...paymentInfo, expiryDate: e.target.value})}
                              placeholder="MM/YY"
                              className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              CVC
                            </label>
                            <input
                              type="text"
                              value={paymentInfo.cvc}
                              onChange={(e) => setPaymentInfo({...paymentInfo, cvc: e.target.value})}
                              placeholder="123"
                              className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Nom sur la carte
                          </label>
                          <input
                            type="text"
                            value={paymentInfo.cardName}
                            onChange={(e) => setPaymentInfo({...paymentInfo, cardName: e.target.value})}
                            placeholder="John Doe"
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                      </div>

                      {/* Security Notice */}
                      <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <Shield className="w-4 h-4 text-green-600" />
                          <span className="text-green-800 text-[12px] font-medium">
                            Paiement 100% sécurisé avec chiffrement SSL
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Final Preview and Confirmation */}
                <div className="flex flex-col">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Aperçu final
                  </h3>
                  
                  {/* Delivery Address Summary */}
                  <Card className="bg-blue-50 rounded-lg border border-blue-200 mb-4">
                    <CardContent className="p-3">
                      <h4 className="text-blue-800 text-[12px] font-semibold mb-2 flex items-center">
                        <MapPin className="w-3 h-3 mr-1" />
                        Livraison à:
                      </h4>
                      <div className="text-blue-700 text-[11px]">
                        <p>{deliveryInfo.address}</p>
                        <p>{deliveryInfo.city} {deliveryInfo.postalCode}, {deliveryInfo.country}</p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Final Design Preview */}
                  <div className="flex-1 flex items-center justify-center bg-gray-100 rounded-lg p-4 overflow-hidden">
                    <canvas
                      ref={canvasRef}
                      className="max-w-full max-h-full border border-gray-300 rounded shadow-lg"
                      style={{ maxWidth: '280px', maxHeight: '420px' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 4
          </div>
          
          <div className="flex items-center space-x-3">
            {currentStep > 1 && (
              <Button
                onClick={() => setCurrentStep(currentStep - 1)}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-medium"
              >
                Précédent
              </Button>
            )}
            
            {currentStep === 2 && (
              <Button
                onClick={downloadFlyer}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-3 rounded-[25px] font-medium"
              >
                <Download className="w-4 h-4 mr-2" />
                Télécharger
              </Button>
            )}
            
            {currentStep < 4 && (
              <Button
                onClick={() => setCurrentStep(currentStep + 1)}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-medium"
              >
                Continuer
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};