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
                                  setSelectedColors({...selectedColors, primary: color});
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
                            onChange={(e) => setFlyerText({...flyerText, title: e.target.value})}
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
                            onChange={(e) => setFlyerText({...flyerText, subtitle: e.target.value})}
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
                            onChange={(e) => setFlyerText({...flyerText, buttonText: e.target.value})}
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
                              Adresse de livraison
                            </h5>
                            
                            <div className="space-y-3">
                              <div>
                                <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                                  Adresse complète
                                </label>
                                <input
                                  type="text"
                                  value={deliveryInfo.address}
                                  onChange={(e) => setDeliveryInfo({...deliveryInfo, address: e.target.value})}
                                  className="w-full p-2 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                  placeholder="123 Rue de la Paix"
                                />
                              </div>
                              
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                                    Ville
                                  </label>
                                  <input
                                    type="text"
                                    value={deliveryInfo.city}
                                    onChange={(e) => setDeliveryInfo({...deliveryInfo, city: e.target.value})}
                                    className="w-full p-2 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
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
                                    className="w-full p-2 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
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
                                  className="w-full p-2 border border-gray-300 rounded-lg text-[13px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                                >
                                  <option value="France">France</option>
                                  <option value="Belgique">Belgique</option>
                                  <option value="Suisse">Suisse</option>
                                  <option value="Luxembourg">Luxembourg</option>
                                </select>
                              </div>
                            </div>
                          </div>
                          
                          {/* Colonne droite : Mode de livraison */}
                          <div>
                            <h5 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                              <Truck className="w-4 h-4 mr-2" />
                              Mode de livraison
                            </h5>
                            
                            <div className="space-y-2">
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
                                    <span className="text-[#2d2d2d] text-[13px] font-medium">
                                      {option.name}
                                    </span>
                                    <span className="text-[#2d2d2d] text-[13px] font-semibold">
                                      €{option.price.toFixed(2)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#6b7280] text-[11px]">
                                      {option.description}
                                    </span>
                                    <span className="text-[#6b7280] text-[10px] flex items-center">
                                      <Calendar className="w-3 h-3 mr-1" />
                                      {option.duration}
                                    </span>
                                  </div>
                                </div>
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

                        {/* Chevalets */}
                        {chevalet > 0 && (
                          <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                            <div>
                              <p className="text-[#2d2d2d] text-[12px] font-medium">Chevalets de table</p>
                              <p className="text-[#6b7280] text-[11px]">
                                {chevalet} × €2.50
                              </p>
                            </div>
                            <span className="text-[#2d2d2d] text-[12px] font-medium">
                              €{(chevalet * 2.50).toFixed(2)}
                            </span>
                          </div>
                        )}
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

                        {/* TVA */}
                        <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                          <span className="text-[#6b7280] text-[12px]">TVA (20%)</span>
                          <span className="text-[#6b7280] text-[12px]">
                            €{(calculateTotal() * 0.2 / 1.2).toFixed(2)}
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

                  {/* Détails de livraison */}
                  <Card className="bg-blue-50 rounded-lg border border-blue-200">
                    <CardContent className="p-4">
                      <h4 className="text-blue-800 text-[14px] font-semibold mb-3 flex items-center">
                        <MapPin className="w-4 h-4 mr-2" />
                        Détails de livraison
                      </h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-blue-700 text-[12px] font-medium mb-1">Adresse :</p>
                          <div className="text-blue-600 text-[11px] space-y-1">
                            <p>{deliveryInfo.address || "Adresse non renseignée"}</p>
                            <p>{deliveryInfo.city} {deliveryInfo.postalCode}</p>
                            <p>{deliveryInfo.country}</p>
                          </div>
                        </div>
                        <div>
                          <p className="text-blue-700 text-[12px] font-medium mb-1">Livraison :</p>
                          <div className="text-blue-600 text-[11px]">
                            <p>{deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.name}</p>
                            <p>{deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.duration}</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}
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

        {/* Footer Navigation */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 4
          </div>
          
          <div className="flex items-center space-x-3">
            {/* Download Button - Only on Step 2, positioned first (left) */}
            {currentStep === 2 && (
              <Button
                onClick={downloadFlyer}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-3 rounded-[25px] font-medium transition-all duration-200"
              >
                <Download className="w-4 h-4 mr-2" />
                Télécharger
              </Button>
            )}

            {/* Previous Button */}
            {currentStep > 1 && (
              <Button
                onClick={handlePrevious}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-medium transition-all duration-200"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Précédent
              </Button>
            )}

            {/* Next/Finish Button */}
            {currentStep < 4 ? (
              <Button
                onClick={handleNext}
                disabled={currentStep === 1 && !selectedDesign}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continuer
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button
                onClick={() => {
                  // Handle final order confirmation
                  alert(`Commande confirmée !\n\nTotal: €${calculateTotal().toFixed(2)}\nLivraison: ${deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.duration}\n\nVos flyers seront imprimés et expédiés sous 24-48h.`);
                  onClose();
                }}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-[25px] font-bold transition-all duration-200"
              >
                <Zap className="w-4 h-4 mr-2" />
                Confirmer la commande
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};