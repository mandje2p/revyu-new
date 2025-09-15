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

  // Generate flyer preview
  const generateFlyerPreview2 = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedDesign) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size for better quality
    canvas.width = 400;
    canvas.height = 600;

    // Background
    ctx.fillStyle = selectedColors.accent;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header with gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, selectedColors.primary);
    gradient.addColorStop(1, selectedColors.secondary);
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
    ctx.fillStyle = selectedColors.secondary;
    ctx.font = 'bold 24px Arial';
    ctx.fillText(gameData?.name || 'Votre Entreprise', canvas.width / 2, 200);

    // Wheel representation
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 350, 100, 0, 2 * Math.PI);
    ctx.fillStyle = selectedColors.primary;
    ctx.fill();
    ctx.strokeStyle = selectedColors.secondary;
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
      ctx.strokeStyle = selectedColors.secondary;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center circle
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 350, 15, 0, 2 * Math.PI);
    ctx.fillStyle = selectedColors.secondary;
    ctx.fill();

    // Call to action
    ctx.fillStyle = selectedColors.secondary;
    ctx.font = 'bold 20px Arial';
    ctx.fillText('Scannez le QR Code', canvas.width / 2, 500);
    ctx.fillText('pour jouer maintenant !', canvas.width / 2, 525);

    // QR Code placeholder
    ctx.fillStyle = selectedColors.secondary;
    ctx.fillRect(canvas.width / 2 - 40, 540, 80, 80);
    ctx.fillStyle = selectedColors.accent;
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

  // Mettre à jour l'aperçu quand les textes ou couleurs changent
  useEffect(() => {
    generateFlyerPreview();
  }, [flyerText, selectedColors]);

  // Update preview when selections change
  useEffect(() => {
    if (selectedDesign) {
      setTimeout(generateFlyerPreview2, 100);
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
                        Résumé de commande
                      </h3>
                      
                      {/* Quantity Selection */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                          Quantité
                        </label>
                        <select
                          value={quantity}
                          onChange={(e) => setQuantity(parseInt(e.target.value))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        >
                          {quantities.map((qty) => (
                            <option key={qty} value={qty}>
                              {qty} exemplaires
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Size Selection */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                          Taille
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => setSelectedSize('M')}
                            className={`p-3 border-2 rounded-lg text-center transition-all ${
                              selectedSize === 'M'
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10 text-[#2d2d2d]'
                                : 'border-gray-200 hover:border-gray-300 text-[#6b7280]'
                            }`}
                          >
                            <div className="text-[14px] font-medium">M</div>
                            <div className="text-[10px]">A5</div>
                          </button>
                          <button
                            onClick={() => setSelectedSize('L')}
                            className={`p-3 border-2 rounded-lg text-center transition-all ${
                              selectedSize === 'L'
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10 text-[#2d2d2d]'
                                : 'border-gray-200 hover:border-gray-300 text-[#6b7280]'
                            }`}
                          >
                            <div className="text-[14px] font-medium">L</div>
                            <div className="text-[10px]">A4</div>
                          </button>
                        </div>
                      </div>

                      {/* Chevalets */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                          Chevalets (2,50€/unité)
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                          {[0, 2, 5, 10].map((qty) => (
                            <button
                              key={qty}
                              onClick={() => setChevalet(qty)}
                              className={`p-2 border-2 rounded-lg text-center transition-all ${
                                chevalet === qty
                                  ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10 text-[#2d2d2d]'
                                  : 'border-gray-200 hover:border-gray-300 text-[#6b7280]'
                              }`}
                            >
                              <div className="text-[12px] font-medium">{qty}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Support Materials */}
                      <div className="mb-6">
                        <label className="text-[#6b7280] text-[12px] font-medium block mb-3">
                          Options supplémentaires
                        </label>
                        <div className="space-y-3">
                          {supportMaterials.slice(0, 2).map((material) => (
                            <div key={material.id} className="flex items-start space-x-3">
                              <input
                                type="checkbox"
                                id={material.id}
                                checked={selectedMaterials.includes(material.id)}
                                onChange={() => toggleMaterial(material.id)}
                                className="mt-1 w-4 h-4 text-[#C4BAD9] border-gray-300 rounded focus:ring-[#C4BAD9]"
                              />
                              <div className="flex-1">
                                <label htmlFor={material.id} className="text-[#2d2d2d] text-[12px] font-medium cursor-pointer">
                                  {material.name}
                                </label>
                                <p className="text-[#2d2d2d] text-[11px] font-medium">
                                  +€{material.price}/unité
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Price Preview */}
                      {selectedDesign && (
                        <div className="mt-auto pt-4 border-t border-gray-200">
                          <div className="space-y-2">
                            <div className="flex justify-between text-[12px]">
                              <span className="text-[#6b7280]">Design de base:</span>
                              <span className="text-[#2d2d2d] font-medium">
                                €{(designTemplates.find(t => t.id === selectedDesign)?.basePrice! * quantity * (selectedSize === 'L' ? 1.3 : 1)).toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-[12px]">
                              <span className="text-[#6b7280]">Taille {selectedSize}:</span>
                              <span className="text-[#2d2d2d] font-medium">
                                {selectedSize === 'L' ? '+30%' : 'Inclus'}
                              </span>
                            </div>
                            {chevalet > 0 && (
                              <div className="flex justify-between text-[12px]">
                                <span className="text-[#6b7280]">Chevalets ({chevalet}):</span>
                                <span className="text-[#2d2d2d] font-medium">
                                  €{(chevalet * 2.50).toFixed(2)}
                                </span>
                              </div>
                            )}
                            {selectedMaterials.length > 0 && (
                              <div className="flex justify-between text-[12px]">
                                <span className="text-[#6b7280]">Matériaux:</span>
                                <span className="text-[#2d2d2d] font-medium">
                                  €{selectedMaterials.reduce((total, materialId) => {
                                    const material = supportMaterials.find(m => m.id === materialId);
                                    return total + (material ? material.price * quantity : 0);
                                  }, 0).toFixed(2)}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between text-[14px] font-semibold pt-2 border-t border-gray-200">
                              <span className="text-[#2d2d2d]">Sous-total:</span>
                              <span className="text-[#2d2d2d]">€{(calculateTotal() - (deliveryOptions.find(d => d.id === deliveryInfo.selectedDelivery)?.price || 0)).toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      )}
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
                    Aperçu et ajustements finaux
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

                  {/* Color Adjustments */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <Palette className="w-4 h-4 mr-2" />
                        Ajuster les couleurs
                      </h4>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Couleur principale
                          </label>
                          <div className="flex items-center space-x-2">
                            <input
                              type="color"
                              value={selectedColors.primary}
                              onChange={(e) => setSelectedColors({...selectedColors, primary: e.target.value})}
                              className="w-8 h-8 rounded border border-gray-300 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={selectedColors.primary}
                              onChange={(e) => setSelectedColors({...selectedColors, primary: e.target.value})}
                              className="flex-1 p-2 border border-gray-300 rounded-lg text-[12px] font-mono"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                            Couleur du texte
                          </label>
                          <div className="flex items-center space-x-2">
                            <input
                              type="color"
                              value={selectedColors.secondary}
                              onChange={(e) => setSelectedColors({...selectedColors, secondary: e.target.value})}
                              className="w-8 h-8 rounded border border-gray-300 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={selectedColors.secondary}
                              onChange={(e) => setSelectedColors({...selectedColors, secondary: e.target.value})}
                              className="flex-1 p-2 border border-gray-300 rounded-lg text-[12px] font-mono"
                            />
                          </div>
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
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                      Aperçu du flyer
                    </h3>
                    <Button
                      onClick={handleDownload}
                      className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-4 py-2 rounded-[25px] font-medium transition-all duration-200"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Télécharger
                    </Button>
                  </div>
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

        {/* Footer Navigation */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 4
          </div>
          
          <div className="flex items-center space-x-3">
            {/* Previous Button */}
            {currentStep > 1 && (
              <Button
                onClick={handlePrevious}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-3 rounded-[25px] font-medium transition-all duration-200"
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