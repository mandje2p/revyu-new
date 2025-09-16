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
  const [selectedDesign, setSelectedDesign] = useState<number | null>(null);
  const [selectedColors, setSelectedColors] = useState({
    primary: "#C4BAD9",
    secondary: "#B8A8D1",
    accent: "#ffffff"
  });
  const [flyerText, setFlyerText] = useState({
    title: "Spin & Win!",
    subtitle: "Jouez à notre jeu et gagnez des prix incroyables",
    buttonText: "JOUER MAINTENANT"
  });
  const [quantity, setQuantity] = useState(100);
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
  const [downloadMessage, setDownloadMessage] = useState("");
  const [customization, setCustomization] = useState({
    buttonColor: "#FFD700"
  });
  const [flyerData, setFlyerData] = useState({
    primaryColor: "#C4BAD9",
    secondaryColor: "#B8A8D1",
    accentColor: "#ffffff"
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

  const calculatePrice = () => {
    return 15.00; // Prix de base fixe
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

  // Fonction pour générer l'aperçu du flyer
  const generateFlyerPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Dimensions du canvas
    canvas.width = 300;
    canvas.height = 400;
    
    // Fond dégradé
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, selectedColors.primary);
    gradient.addColorStop(1, selectedColors.secondary);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 300, 400);
    
    // Titre
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px Inter';
    ctx.textAlign = 'center';
    ctx.fillText(flyerText.title, 150, 60);
    
    // Sous-titre
    ctx.font = '16px Inter';
    const words = flyerText.subtitle.split(' ');
    let line = '';
    let y = 100;
    
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;
      if (testWidth > 250 && n > 0) {
        ctx.fillText(line, 150, y);
        line = words[n] + ' ';
        y += 25;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, 150, y);
    
    // Roue de jeu (placeholder)
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(150, 220, 60, 0, 2 * Math.PI);
    ctx.stroke();
    
    // Texte "ROUE"
    ctx.font = 'bold 14px Inter';
    ctx.fillText('🎯 ROUE 🎯', 150, 225);
    
    // Bouton
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(75, 320, 150, 40);
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 14px Inter';
    ctx.fillText(flyerText.buttonText, 150, 345);
  };

  // Generate enhanced flyer preview with real content
  const generateEnhancedFlyerPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedDesign) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size for optimal display
    canvas.width = 320;
    canvas.height = 450;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, selectedColors.primary);
    gradient.addColorStop(1, selectedColors.secondary);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Main title from form
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    
    // Split title into multiple lines if too long
    const titleWords = flyerText.title.split(' ');
    let titleLine = '';
    let titleY = 50;
    
    for (let i = 0; i < titleWords.length; i++) {
      const testLine = titleLine + titleWords[i] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > 280 && i > 0) {
        ctx.fillText(titleLine.trim(), canvas.width / 2, titleY);
        titleLine = titleWords[i] + ' ';
        titleY += 35;
      } else {
        titleLine = testLine;
      }
    }
    ctx.fillText(titleLine.trim(), canvas.width / 2, titleY);

    // Subtitle from form
    ctx.font = '16px Arial';
    ctx.shadowBlur = 2;
    const subtitleWords = flyerText.subtitle.split(' ');
    let subtitleLine = '';
    let subtitleY = titleY + 40;
    
    for (let i = 0; i < subtitleWords.length; i++) {
      const testLine = subtitleLine + subtitleWords[i] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > 280 && i > 0) {
        ctx.fillText(subtitleLine.trim(), canvas.width / 2, subtitleY);
        subtitleLine = subtitleWords[i] + ' ';
        subtitleY += 25;
      } else {
        subtitleLine = testLine;
      }
    }
    ctx.fillText(subtitleLine.trim(), canvas.width / 2, subtitleY);

    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Business name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.fillText(gameData?.name || 'Votre Entreprise', canvas.width / 2, subtitleY + 50);

    // Wheel representation (simplified)
    const wheelCenterY = subtitleY + 120;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, wheelCenterY, 80, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Wheel segments (6 segments)
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, wheelCenterY);
      ctx.lineTo(
        canvas.width / 2 + 80 * Math.cos(angle),
        wheelCenterY + 80 * Math.sin(angle)
      );
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center circle
    ctx.beginPath();
    ctx.arc(canvas.width / 2, wheelCenterY, 12, 0, 2 * Math.PI);
    ctx.fillStyle = '#FFD700';
    ctx.fill();

    // Call to action button with text from form
    const buttonY = wheelCenterY + 120;
    const buttonWidth = 200;
    const buttonHeight = 45;
    
    // Button background
    ctx.fillStyle = customization.buttonColor;
    ctx.fillRect(canvas.width / 2 - buttonWidth/2, buttonY - buttonHeight/2, buttonWidth, buttonHeight);
    
    // Button text from form
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(flyerText.buttonText, canvas.width / 2, buttonY + 5);

    // QR Code placeholder at bottom
    const qrY = buttonY + 60;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(canvas.width / 2 - 30, qrY - 30, 60, 60);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(canvas.width / 2 - 30, qrY - 30, 60, 60);
    
    // QR Code text
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 12px Arial';
    ctx.fillText('QR', canvas.width / 2, qrY);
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

  // Mettre à jour l'aperçu quand les textes ou couleurs changent
  useEffect(() => {
    if (selectedDesign) {
      generateEnhancedFlyerPreview();
    }
  }, [flyerText, selectedColors]);

  // Update preview when selections change
  useEffect(() => {
    if (selectedDesign) {
      setTimeout(generateEnhancedFlyerPreview, 100);
    }
  }, [selectedDesign, selectedColors, gameData]);

  const downloadFlyer = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `flyer-${gameData?.name || 'design'}.png`;
      link.href = canvas.toDataURL();
      link.click();
      setDownloadMessage("Flyer téléchargé avec succès !");
      setTimeout(() => setDownloadMessage(""), 3000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header with Step Progress */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-4">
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
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-6">
                    Choisissez votre design
                  </h3>
                  <div className="grid grid-cols-3 gap-6">
                    {designTemplates.map((template) => (
                      <div
                        key={template.id}
                        onClick={() => setSelectedDesign(template.id)}
                        className={`cursor-pointer transition-all duration-200 ${
                          selectedDesign === template.id
                            ? 'transform scale-105 shadow-xl'
                            : 'hover:transform hover:scale-102 hover:shadow-lg'
                        }`}
                      >
                        <Card className={`rounded-lg border-2 ${
                          selectedDesign === template.id
                            ? 'border-[#C4BAD9] bg-[#ECE8F3]'
                            : 'border-gray-200 hover:border-[#C4BAD9]'
                        }`}>
                          <CardContent className="p-4">
                            <img
                              src={template.preview}
                              alt={template.name}
                              className="w-full h-48 object-cover rounded-lg mb-3"
                            />
                            <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">
                              {template.name}
                            </h4>
                            <p className="text-[#6b7280] text-[12px] mb-3">
                              À partir de €{template.basePrice}/exemplaire
                            </p>
                            
                            {/* Color Options */}
                            <div className="flex space-x-2">
                              {template.colorOptions.map((color) => (
                                <button
                                  key={color}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedDesign(template.id);
                                    setSelectedColors({
                                      ...selectedColors,
                                      primary: color
                                    });
                                  }}
                                  className={`w-6 h-6 rounded-full border-2 transition-all ${
                                    selectedDesign === template.id && selectedColors.primary === color 
                                      ? 'border-gray-800 scale-110' 
                                      : 'border-gray-300 hover:border-gray-400'
                                  }`}
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                  {/* Couleurs Personnalisées - Déplacé en premier */}
                  <div>
                    <label className="text-[#6b7280] text-[11px] font-medium block mb-2">
                      Couleurs Personnalisées
                    </label>
                    <div className="grid grid-cols-6 gap-2">
                      <div>
                        <label className="text-[#6b7280] text-[9px] block mb-1">Principale</label>
                        <div className="flex items-center space-x-1">
                          <input
                            type="color"
                            value={flyerData.primaryColor}
                            onChange={(e) => setFlyerData({...flyerData, primaryColor: e.target.value})}
                            className="w-6 h-6 rounded border border-gray-300 cursor-pointer"
                          />
                          <span className="text-[#6b7280] text-[8px] font-mono">{flyerData.primaryColor}</span>
                        </div>
                      </div>
                      <div>
                        <label className="text-[#6b7280] text-[9px] block mb-1">Secondaire</label>
                        <div className="flex items-center space-x-1">
                          <input
                            type="color"
                            value={flyerData.secondaryColor}
                            onChange={(e) => setFlyerData({...flyerData, secondaryColor: e.target.value})}
                            className="w-6 h-6 rounded border border-gray-300 cursor-pointer"
                          />
                          <span className="text-[#6b7280] text-[8px] font-mono">{flyerData.secondaryColor}</span>
                        </div>
                      </div>
                      <div>
                        <label className="text-[#6b7280] text-[9px] block mb-1">Accent</label>
                        <div className="flex items-center space-x-1">
                          <input
                            type="color"
                            value={flyerData.accentColor}
                            onChange={(e) => setFlyerData({...flyerData, accentColor: e.target.value})}
                            className="w-6 h-6 rounded border border-gray-300 cursor-pointer"
                          />
                          <span className="text-[#6b7280] text-[8px] font-mono">{flyerData.accentColor}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Configuration Panel - 1 column */}
                <div className="col-span-1">
                  <Card className="bg-gray-50 rounded-lg border border-gray-200 h-full">
                    <CardContent className="p-4 h-full flex flex-col">
                      <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                        Options
                      </h3>
                      
                      {/* Quantity */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[14px] font-medium block mb-3">
                          Quantité
                        </label>
                        <select
                          value={quantity}
                          onChange={(e) => setQuantity(parseInt(e.target.value))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        >
                          <option value={50}>50 exemplaires</option>
                          <option value={100}>100 exemplaires</option>
                          <option value={250}>250 exemplaires</option>
                          <option value={500}>500 exemplaires</option>
                          <option value={1000}>1000 exemplaires</option>
                        </select>
                      </div>

                      {/* Size */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[14px] font-medium block mb-3">
                          Taille
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            onClick={() => setSelectedSize('M')}
                            className={`p-4 border-2 rounded-lg text-center transition-all duration-200 ${
                              selectedSize === 'M'
                                ? 'border-[#C4BAD9] bg-[#ECE8F3] text-[#2d2d2d]'
                                : 'border-gray-300 bg-white text-[#6b7280] hover:border-[#C4BAD9]'
                            }`}
                          >
                            <div className="text-[18px] font-bold">M</div>
                            <div className="text-[12px]">A5</div>
                          </button>
                          <button
                            onClick={() => setSelectedSize('L')}
                            className={`p-4 border-2 rounded-lg text-center transition-all duration-200 ${
                              selectedSize === 'L'
                                ? 'border-[#C4BAD9] bg-[#ECE8F3] text-[#2d2d2d]'
                                : 'border-gray-300 bg-white text-[#6b7280] hover:border-[#C4BAD9]'
                            }`}
                          >
                            <div className="text-[18px] font-bold">L</div>
                            <div className="text-[12px]">A4</div>
                          </button>
                        </div>
                      </div>

                      {/* Chevalets */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[14px] font-medium block mb-3">
                          Chevalets (2,50€/unité)
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                          {[0, 2, 5, 10].map((count) => (
                            <button
                              key={count}
                              onClick={() => setChevalet(count)}
                              className={`p-3 border-2 rounded-lg text-center transition-all duration-200 ${
                                chevalet === count
                                  ? 'border-[#C4BAD9] bg-[#ECE8F3] text-[#2d2d2d]'
                                  : 'border-gray-300 bg-white text-[#6b7280] hover:border-[#C4BAD9]'
                              }`}
                            >
                              <div className="text-[16px] font-bold">{count}</div>
                            </button>
                          ))}
                        </div>
                      </div>
              
                      {/* Price Summary */}
                      <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between">
                          <span className="text-[#6b7280] text-[14px]">Sous-total</span>
                          <span className="text-[#2d2d2d] text-[16px] font-bold">
                            {calculatePrice()}€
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
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Configuration Options */}
                <div className="space-y-6 overflow-y-auto">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                    Personnalisation du contenu
                  </h3>

                  {/* Selected Design Info */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                        Design sélectionné
                      </h4>
                      <div className="flex items-center space-x-3">
                        <img
                          src={designTemplates.find(t => t.id === selectedDesign)?.preview}
                          alt="Selected design"
                          className="w-16 h-16 object-cover rounded"
                        />
                        <div>
                          <p className="text-[#2d2d2d] text-[12px] font-medium">
                            {designTemplates.find(t => t.id === selectedDesign)?.name}
                          </p>
                          <p className="text-[#6b7280] text-[11px]">
                            {quantity} exemplaires
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Text Content */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <Type className="w-4 h-4 mr-2" />
                        Contenu du flyer
                      </h4>
                      
                      <div className="space-y-4">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Titre principal
                          </label>
                          <input
                            type="text"
                            value={flyerText.title}
                            onChange={(e) => {
                              setFlyerText({...flyerText, title: e.target.value});
                            }}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Titre accrocheur"
                          />
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Sous-titre
                          </label>
                          <textarea
                            value={flyerText.subtitle}
                            onChange={(e) => {
                              setFlyerText({...flyerText, subtitle: e.target.value});
                            }}
                            rows={3}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Description engageante de votre jeu"
                          />
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Texte du bouton
                          </label>
                          <input
                            type="text"
                            value={flyerText.buttonText}
                            onChange={(e) => {
                              setFlyerText({...flyerText, buttonText: e.target.value});
                            }}
                            className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            placeholder="Appel à l'action"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Materials Summary */}
                  {selectedMaterials.length > 0 && (
                    <Card className="bg-gray-50 rounded-lg border border-gray-200">
                      <CardContent className="p-4">
                        <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                          Matériaux sélectionnés
                        </h4>
                        <div className="space-y-2">
                          {selectedMaterials.map((materialId) => {
                            const material = supportMaterials.find(m => m.id === materialId);
                            return material ? (
                              <div key={materialId} className="flex justify-between items-center">
                                <span className="text-[#2d2d2d] text-[12px]">{material.name}</span>
                                <span className="text-[#6b7280] text-[11px]">+€{(material.price * quantity).toFixed(2)}</span>
                              </div>
                            ) : null;
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Preview Panel */}
                <div className="flex flex-col">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Aperçu du flyer
                  </h3>
                  <div className="flex-1 flex items-center justify-center bg-gray-100 rounded-lg p-4">
                    <canvas
                      ref={canvasRef}
                      className="max-w-full max-h-full border border-gray-300 rounded shadow-lg"
                      style={{ maxWidth: '320px', maxHeight: '480px' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Delivery */}
          {currentStep === 3 && (
            <div className="h-full p-6 overflow-hidden">
              <div className="max-w-4xl mx-auto">
                <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                  Options de livraison
                </h3>
                
                <div className="space-y-4 mt-6">
                  {/* Récapitulatif de livraison */}
                  <h4 className="text-[#2d2d2d] text-[16px] font-semibold">
                    Récapitulatif de livraison
                  </h4>

                  {/* Bloc unifié : Adresse de livraison et Mode de livraison */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <div className="grid grid-cols-2 gap-6">
                        {/* Colonne gauche : Adresse de livraison */}
                        <div>
                          <h5 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                            <MapPin className="w-4 h-4 mr-2" />
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-[12px] w-full max-w-6xl h-[85vh] flex flex-col shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
                Flyer Designer
              </h2>
              <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
                Create professional flyers for your game
              </p>
            </div>
            <Button 
              variant="outline" 
              onClick={onClose}
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {currentSlide === 1 && (
              <div className="h-full p-6">
                <div className="text-center mb-8">
                  <h3 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold mb-4">
                    Choose Your Flyer Template
                  </h3>
                  <p className="text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal">
                    Select a professional template for your game promotion
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-6 max-w-4xl mx-auto">
                  {flyerTemplates.map((template) => (
                    <div
                      key={template.id}
                      onClick={() => setSelectedTemplate(template.id)}
                      className={`cursor-pointer rounded-lg overflow-hidden transition-all duration-200 ${
                        selectedTemplate === template.id
                          ? 'ring-4 ring-[#C4BAD9] shadow-xl scale-105'
                          : 'hover:shadow-lg hover:scale-102'
                      }`}
                    >
                      <div className="aspect-[3/4] bg-gray-100 relative">
                        <img
                          src={template.preview}
                          alt={template.name}
                          className="w-full h-full object-cover"
                        />
                        {selectedTemplate === template.id && (
                          <div className="absolute inset-0 bg-[#C4BAD9] bg-opacity-20 flex items-center justify-center">
                            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center">
                              <Check className="w-6 h-6 text-[#C4BAD9]" />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="p-4 bg-white">
                        <h4 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-2">
                          {template.name}
                        </h4>
                        <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          {template.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentSlide === 2 && (
              <div className="h-full p-6">
                <div className="text-center mb-8">
                  <h3 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold mb-4">
                    Customize Your Flyer
                  </h3>
                  <p className="text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal">
                    Personalize your flyer with your business information
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-8 max-w-6xl mx-auto h-[calc(100%-120px)]">
                  {/* Left Column - Customization Options */}
                  <div className="space-y-6 overflow-y-auto pr-4">
                    <Card className="bg-gray-50 rounded-lg border border-gray-200">
                      <CardContent className="p-4">
                        <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                          Business Information
                        </h4>
                        
                        <div className="space-y-4">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Business Name
                            </label>
                            <input
                              type="text"
                              value={customization.businessName}
                              onChange={(e) => setCustomization(prev => ({
                                ...prev,
                                businessName: e.target.value
                              }))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Your Business Name"
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Game Title
                            </label>
                            <input
                              type="text"
                              value={customization.gameTitle}
                              onChange={(e) => setCustomization(prev => ({
                                ...prev,
                                gameTitle: e.target.value
                              }))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Your Game Title"
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Description
                            </label>
                            <textarea
                              value={customization.description}
                              onChange={(e) => setCustomization(prev => ({
                                ...prev,
                                description: e.target.value
                              }))}
                              rows={3}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Describe your game and prizes..."
                            />
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Contact Information
                            </label>
                            <input
                              type="text"
                              value={customization.contact}
                              onChange={(e) => setCustomization(prev => ({
                                ...prev,
                                contact: e.target.value
                              }))}
                              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                              placeholder="Phone, Email, or Address"
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gray-50 rounded-lg border border-gray-200">
                      <CardContent className="p-4">
                        <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                          Design Options
                        </h4>
                        
                        <div className="space-y-4">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Primary Color
                            </label>
                            <div className="flex items-center space-x-3">
                              <input
                                type="color"
                                value={customization.primaryColor}
                                onChange={(e) => setCustomization(prev => ({
                                  ...prev,
                                  primaryColor: e.target.value
                                }))}
                                className="w-12 h-10 rounded border border-gray-300 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={customization.primaryColor}
                                onChange={(e) => setCustomization(prev => ({
                                  ...prev,
                                  primaryColor: e.target.value
                                }))}
                                className="flex-1 p-2 border border-gray-300 rounded text-[12px] font-mono"
                                placeholder="#C4BAD9"
                              />
                            </div>
                          </div>
                          
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                              Text Color
                            </label>
                            <div className="flex items-center space-x-3">
                              <input
                                type="color"
                                value={customization.textColor}
                                onChange={(e) => setCustomization(prev => ({
                                  ...prev,
                                  textColor: e.target.value
                                }))}
                                className="w-12 h-10 rounded border border-gray-300 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={customization.textColor}
                                onChange={(e) => setCustomization(prev => ({
                                  ...prev,
                                  textColor: e.target.value
                                }))}
                                className="flex-1 p-2 border border-gray-300 rounded text-[12px] font-mono"
                                placeholder="#2d2d2d"
                              />
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Right Column - Live Preview */}
                  <div className="flex flex-col">
                    <h4 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
                      Live Preview
                    </h4>
                    
                    <div className="flex-1 bg-gray-100 rounded-lg p-4 flex items-center justify-center">
                      <div className="w-full max-w-sm aspect-[3/4] bg-white rounded-lg shadow-lg overflow-hidden">
                        {renderFlyerPreview()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {currentSlide === 3 && (
              <div className="h-full p-6">
                <div className="text-center mb-8">
                  <h3 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold mb-4">
                    Upgrade to Pro
                  </h3>
                  <p className="text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal">
                    Unlock premium flyer templates and advanced customization options
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-8 max-w-6xl mx-auto h-[calc(100%-120px)]">
                  {/* Left Column - Payment Information */}
                  <div className="space-y-6">
                    <Card className="bg-gradient-to-br from-[#C4BAD9] to-[#B8A8D1] rounded-lg border-0">
                      <CardContent className="p-6 text-center">
                        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
                          <Crown className="w-8 h-8 text-[#C4BAD9]" />
                        </div>
                        <h4 className="text-white text-[20px] font-bold mb-2">
                          Pro Plan
                        </h4>
                        <div className="text-white text-[32px] font-bold mb-4">
                          €29<span className="text-[16px] font-normal">/month</span>
                        </div>
                        <ul className="text-white text-[14px] space-y-2 text-left">
                          <li className="flex items-center">
                            <Check className="w-4 h-4 mr-2" />
                            Premium flyer templates
                          </li>
                          <li className="flex items-center">
                            <Check className="w-4 h-4 mr-2" />
                            Advanced customization
                          </li>
                          <li className="flex items-center">
                            <Check className="w-4 h-4 mr-2" />
                            High-resolution downloads
                          </li>
                          <li className="flex items-center">
                            <Check className="w-4 h-4 mr-2" />
                            Priority support
                          </li>
                        </ul>
                      </CardContent>
                    </Card>

                    <Card className="bg-white rounded-lg border border-gray-200">
                      <CardContent className="p-6">
                        <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                          Payment Method
                        </h4>
                        
                        <div className="space-y-4">
                          <Button className="w-full bg-[#635bff] hover:bg-[#5a54e6] text-white py-3 rounded-lg font-semibold">
                            <CreditCard className="w-5 h-5 mr-2" />
                            Pay with Stripe
                          </Button>
                          
                          <div className="text-center">
                            <span className="text-[#6b7280] text-[12px]">or</span>
                          </div>
                          
                          <Button variant="outline" className="w-full border-2 border-gray-300 py-3 rounded-lg font-semibold">
                            <Wallet className="w-5 h-5 mr-2" />
                            PayPal
                          </Button>
                        </div>
                        
                        <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                          <div className="flex items-center mb-2">
                            <Shield className="w-4 h-4 text-green-600 mr-2" />
                            <span className="text-green-800 text-[12px] font-semibold">
                              Secure Payment
                            </span>
                          </div>
                          <p className="text-green-700 text-[11px]">
                            Your payment information is encrypted and secure. Cancel anytime.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Right Column - Flyer Preview */}
                  <div className="flex flex-col">
                    <h4 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
                      Your Flyer Preview
                    </h4>
                    
                    <div className="flex-1 bg-gray-100 rounded-lg p-4 flex items-center justify-center">
                      <div className="w-full max-w-sm aspect-[3/4] bg-white rounded-lg shadow-lg overflow-hidden">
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
            <div className="text-[#6b7280] text-[14px]">
              Step {currentSlide} of 3
            </div>
            
            <div className="flex items-center space-x-3">
              {/* Download button on slide 1 and 2, Back button on slide 3 */}
              {currentSlide < 3 ? (
                <Button
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[25px] shadow-sm transition-all duration-200"
                >
                  {isDownloading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mr-2" />
                      Downloading...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  onClick={handlePrevious}
                  className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[25px] shadow-sm transition-all duration-200"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
              )}
              
              <Button
                onClick={currentSlide === 3 ? onClose : handleNext}
                disabled={currentSlide === 1 && !selectedTemplate}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-semibold transition-all duration-200 disabled:opacity-50"
              >
                {currentSlide === 3 ? 'Close' : 'Continue'}
              </Button>
            </div>
          </div>

          {/* Success Message */}
          {downloadSuccess && (
            <div className="fixed bottom-4 right-4 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in">
              <div className="flex items-center">
                <Check className="w-5 h-5 mr-2" />
                Flyer downloaded successfully!
              </div>
            </div>
          )}
        </div>
      </div>
    </>
    </div>
  );
};