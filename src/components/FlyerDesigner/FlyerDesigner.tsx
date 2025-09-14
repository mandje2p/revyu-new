import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Download, ArrowLeft, ArrowRight, Check, CreditCard, Palette, Type, Image as ImageIcon, Layout, Zap } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isAutoOpened?: boolean;
}

export const FlyerDesigner: React.FC<FlyerDesignerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  isAutoOpened = false
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedTemplate, setSelectedTemplate] = useState(1);
  const [selectedFormat, setSelectedFormat] = useState('A4');
  const [quantity, setQuantity] = useState(100);
  const [customizations, setCustomizations] = useState({
    title: gameData?.name || "Tournez la Roue et Gagnez !",
    subtitle: "Des prix incroyables vous attendent",
    businessName: "Votre Entreprise",
    address: "123 Rue de la Paix, 75001 Paris",
    phone: "+33 1 23 45 67 89",
    website: "www.votre-entreprise.fr",
    primaryColor: "#C4BAD9",
    secondaryColor: "#2d2d2d",
    backgroundColor: "#ffffff"
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const templates = [
    { id: 1, name: "Moderne", preview: "/Revyu-flyer-1-1.jpg" },
    { id: 2, name: "Classique", preview: "/Revyu-flyer-1-2.jpg" },
    { id: 3, name: "Élégant", preview: "/Revyu-flyer-2-1.jpg" },
    { id: 4, name: "Dynamique", preview: "/Revyu-flyer-2-2.jpg" },
    { id: 5, name: "Minimaliste", preview: "/Revyu-flyer-2-3.jpg" },
    { id: 6, name: "Créatif", preview: "/Revyu-flyer-3-1.jpg" }
  ];

  const formats = [
    { name: 'A4', size: '21 x 29.7 cm', price: 0.15 },
    { name: 'A5', size: '14.8 x 21 cm', price: 0.12 },
    { name: 'A6', size: '10.5 x 14.8 cm', price: 0.10 }
  ];

  const quantities = [50, 100, 250, 500, 1000];

  const getCurrentPrice = () => {
    const format = formats.find(f => f.name === selectedFormat);
    return format ? (format.price * quantity).toFixed(2) : '0.00';
  };

  const handleNext = () => {
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleDownload = () => {
    // Generate and download the flyer
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `flyer-${gameData?.name || 'design'}.png`;
      link.href = canvas.toDataURL();
      link.click();
    }
  };

  const generateFlyerPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = 400;
    canvas.height = 600;

    // Background
    ctx.fillStyle = customizations.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header background
    const gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, customizations.primaryColor);
    gradient.addColorStop(1, customizations.secondaryColor);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, 150);

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(customizations.title, canvas.width / 2, 50);

    // Subtitle
    ctx.font = '16px Arial';
    ctx.fillText(customizations.subtitle, canvas.width / 2, 80);

    // Business info
    ctx.fillStyle = customizations.secondaryColor;
    ctx.font = 'bold 20px Arial';
    ctx.fillText(customizations.businessName, canvas.width / 2, 200);

    ctx.font = '14px Arial';
    ctx.fillText(customizations.address, canvas.width / 2, 230);
    ctx.fillText(customizations.phone, canvas.width / 2, 250);
    ctx.fillText(customizations.website, canvas.width / 2, 270);

    // Wheel placeholder
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 400, 80, 0, 2 * Math.PI);
    ctx.fillStyle = customizations.primaryColor;
    ctx.fill();
    ctx.strokeStyle = customizations.secondaryColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Wheel text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial';
    ctx.fillText('ROUE', canvas.width / 2, 405);

    // Call to action
    ctx.fillStyle = customizations.secondaryColor;
    ctx.font = 'bold 18px Arial';
    ctx.fillText('Scannez le QR Code pour jouer !', canvas.width / 2, 520);
  };

  React.useEffect(() => {
    if (isOpen) {
      setTimeout(generateFlyerPreview, 100);
    }
  }, [isOpen, selectedTemplate, customizations]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              {[1, 2, 3].map((step) => (
                <div key={step} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                    currentStep >= step 
                      ? 'bg-[#C4BAD9] text-[#2d2d2d]' 
                      : 'bg-gray-200 text-gray-500'
                  }`}>
                    {step}
                  </div>
                  {step < 3 && <div className="w-8 h-px bg-gray-300 mx-2" />}
                </div>
              ))}
            </div>
            <div>
              <h2 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold">
                {currentStep === 1 && "Choisir un Design"}
                {currentStep === 2 && "Personnaliser"}
                {currentStep === 3 && "Finaliser la Commande"}
              </h2>
              <p className="text-[#6b7280] text-[14px] mt-1">
                {currentStep === 1 && "Sélectionnez un template pour votre flyer"}
                {currentStep === 2 && "Personnalisez votre design"}
                {currentStep === 3 && "Confirmez et payez votre commande"}
              </p>
            </div>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {currentStep === 1 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-4 gap-6 h-full">
                {/* Templates Grid - 3 columns */}
                <div className="col-span-3">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Templates Disponibles
                  </h3>
                  <div className="grid grid-cols-3 gap-4 h-[calc(100%-60px)] overflow-y-auto">
                    {templates.map((template) => (
                      <div
                        key={template.id}
                        onClick={() => setSelectedTemplate(template.id)}
                        className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all duration-200 hover:shadow-lg ${
                          selectedTemplate === template.id
                            ? 'border-[#C4BAD9] shadow-lg'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <img
                          src={template.preview}
                          alt={template.name}
                          className="w-full h-48 object-cover"
                        />
                        <div className="p-3 bg-white">
                          <h4 className="text-[#2d2d2d] text-[14px] font-medium">
                            {template.name}
                          </h4>
                        </div>
                        {selectedTemplate === template.id && (
                          <div className="absolute top-2 right-2 w-6 h-6 bg-[#C4BAD9] rounded-full flex items-center justify-center">
                            <Check className="w-4 h-4 text-[#2d2d2d]" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Order Summary - 1 column */}
                <div className="col-span-1">
                  <Card className="bg-gray-50 rounded-lg border border-gray-200 h-full">
                    <CardContent className="p-4 h-full flex flex-col">
                      <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                        Résumé de commande
                      </h3>
                      
                      {/* Format Selection */}
                      <div className="mb-4">
                        <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                          Format
                        </label>
                        <select
                          value={selectedFormat}
                          onChange={(e) => setSelectedFormat(e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        >
                          {formats.map((format) => (
                            <option key={format.name} value={format.name}>
                              {format.name} ({format.size}) - €{format.price}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Quantity Selection */}
                      <div className="mb-4">
                        <label className="text-[#6b7280] text-[12px] font-medium block mb-2">
                          Quantité
                        </label>
                        <select
                          value={quantity}
                          onChange={(e) => setQuantity(parseInt(e.target.value))}
                          className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        >
                          {quantities.map((qty) => (
                            <option key={qty} value={qty}>
                              {qty} exemplaires
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Price Summary */}
                      <div className="mt-auto pt-4 border-t border-gray-200">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[#6b7280] text-[12px]">Prix unitaire:</span>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">
                            €{formats.find(f => f.name === selectedFormat)?.price.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[#6b7280] text-[12px]">Quantité:</span>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">{quantity}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                          <span className="text-[#2d2d2d] text-[14px] font-semibold">Total:</span>
                          <span className="text-[#2d2d2d] text-[16px] font-bold">€{getCurrentPrice()}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Customization Panel */}
                <div className="space-y-6 overflow-y-auto">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                    Personnalisation
                  </h3>

                  {/* Text Customization */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <Type className="w-4 h-4 mr-2" />
                        Textes
                      </h4>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Titre principal
                          </label>
                          <input
                            type="text"
                            value={customizations.title}
                            onChange={(e) => setCustomizations({...customizations, title: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Sous-titre
                          </label>
                          <input
                            type="text"
                            value={customizations.subtitle}
                            onChange={(e) => setCustomizations({...customizations, subtitle: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Nom de l'entreprise
                          </label>
                          <input
                            type="text"
                            value={customizations.businessName}
                            onChange={(e) => setCustomizations({...customizations, businessName: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Color Customization */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                        <Palette className="w-4 h-4 mr-2" />
                        Couleurs
                      </h4>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Couleur principale
                          </label>
                          <div className="flex items-center space-x-2">
                            <input
                              type="color"
                              value={customizations.primaryColor}
                              onChange={(e) => setCustomizations({...customizations, primaryColor: e.target.value})}
                              className="w-8 h-8 rounded border border-gray-300 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={customizations.primaryColor}
                              onChange={(e) => setCustomizations({...customizations, primaryColor: e.target.value})}
                              className="flex-1 p-2 border border-gray-300 rounded-lg text-[12px] font-mono"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Couleur secondaire
                          </label>
                          <div className="flex items-center space-x-2">
                            <input
                              type="color"
                              value={customizations.secondaryColor}
                              onChange={(e) => setCustomizations({...customizations, secondaryColor: e.target.value})}
                              className="w-8 h-8 rounded border border-gray-300 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={customizations.secondaryColor}
                              onChange={(e) => setCustomizations({...customizations, secondaryColor: e.target.value})}
                              className="flex-1 p-2 border border-gray-300 rounded-lg text-[12px] font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Preview Panel */}
                <div className="flex flex-col">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Aperçu
                  </h3>
                  <div className="flex-1 flex items-center justify-center bg-gray-100 rounded-lg p-4">
                    <canvas
                      ref={canvasRef}
                      className="max-w-full max-h-full border border-gray-300 rounded shadow-lg"
                      style={{ maxWidth: '300px', maxHeight: '450px' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Order Summary and Payment */}
                <div className="space-y-6">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold">
                    Récapitulatif de commande
                  </h3>

                  {/* Order Details */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-[#6b7280] text-[12px]">Template:</span>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">
                            {templates.find(t => t.id === selectedTemplate)?.name}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#6b7280] text-[12px]">Format:</span>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">{selectedFormat}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#6b7280] text-[12px]">Quantité:</span>
                          <span className="text-[#2d2d2d] text-[12px] font-medium">{quantity}</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-gray-200">
                          <span className="text-[#2d2d2d] text-[14px] font-semibold">Total:</span>
                          <span className="text-[#2d2d2d] text-[16px] font-bold">€{getCurrentPrice()}</span>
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
                            placeholder="1234 5678 9012 3456"
                            className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              Expiration
                            </label>
                            <input
                              type="text"
                              placeholder="MM/YY"
                              className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                              CVC
                            </label>
                            <input
                              type="text"
                              placeholder="123"
                              className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                            />
                          </div>
                        </div>
                        
                        <div>
                          <label className="text-[#6b7280] text-[12px] font-medium block mb-1">
                            Nom sur la carte
                          </label>
                          <input
                            type="text"
                            placeholder="John Doe"
                            className="w-full p-2 border border-gray-300 rounded-lg text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Design Preview - Resized to fit properly */}
                <div className="flex flex-col">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
                    Aperçu final
                  </h3>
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

        {/* Footer with repositioned buttons */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 3
          </div>
          
          <div className="flex items-center space-x-3">
            {/* Download/Previous button - positioned to the left of Continue */}
            {currentStep === 1 && (
              <Button
                onClick={handleDownload}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-3 rounded-[25px] font-medium transition-all duration-200"
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
            )}
            
            {currentStep === 2 && (
              <Button
                onClick={handlePrevious}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-3 rounded-[25px] font-medium transition-all duration-200"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Previous
              </Button>
            )}
            
            {currentStep === 3 && (
              <Button
                onClick={handlePrevious}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-3 rounded-[25px] font-medium transition-all duration-200"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Previous
              </Button>
            )}

            {/* Continue/Finish button */}
            {currentStep < 3 ? (
              <Button
                onClick={handleNext}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-semibold transition-all duration-200"
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button
                onClick={() => {
                  // Handle payment processing here
                  alert('Commande confirmée ! Vos flyers seront imprimés et livrés sous 3-5 jours ouvrables.');
                  onClose();
                }}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-[25px] font-semibold transition-all duration-200"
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