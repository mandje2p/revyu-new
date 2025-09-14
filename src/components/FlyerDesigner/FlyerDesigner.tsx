import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Download, Palette, Eye, ChevronLeft, ChevronRight } from "lucide-react";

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [orderData, setOrderData] = useState({
    design: 1,
    quantity: 100,
    size: "A5",
    stands: 0,
  });

  const [customTexts, setCustomTexts] = useState({
    title: "Tournez la Roue",
    subtitle: "Gagnez des Prix Incroyables!",
    buttonText: "JOUER MAINTENANT"
  });

  const [selectedColor, setSelectedColor] = useState("#C4BAD9");

  const flyerDesigns = [
    { id: 1, name: "Design Moderne", preview: "/Revyu-flyer-1-1.jpg" },
    { id: 2, name: "Design Classique", preview: "/Revyu-flyer-1-2.jpg" },
    { id: 3, name: "Design Élégant", preview: "/Revyu-flyer-2-1.jpg" },
  ];

  const colorOptions = [
    { name: "Violet", value: "#C4BAD9" },
    { name: "Bleu", value: "#93C5FD" },
    { name: "Vert", value: "#86EFAC" },
    { name: "Rouge", value: "#FCA5A5" },
  ];

  const calculatePrice = () => {
    const basePrice = 15;
    const quantityMultiplier = orderData.quantity / 100;
    const standsPrice = orderData.stands * 5;
    return (basePrice * quantityMultiplier + standsPrice).toFixed(2);
  };

  const generateFlyerPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, selectedColor);
    gradient.addColorStop(1, '#ffffff');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Title
    ctx.fillStyle = '#2d2d2d';
    ctx.font = 'bold 18px Inter';
    ctx.textAlign = 'center';
    ctx.fillText(customTexts.title, canvas.width / 2, canvas.height * 0.2);

    // Subtitle
    ctx.font = '14px Inter';
    ctx.fillText(customTexts.subtitle, canvas.width / 2, canvas.height * 0.35);

    // Button
    const buttonY = canvas.height * 0.8;
    const buttonWidth = 120;
    const buttonHeight = 35;
    const buttonX = (canvas.width - buttonWidth) / 2;

    ctx.fillStyle = selectedColor;
    ctx.fillRect(buttonX, buttonY - buttonHeight/2, buttonWidth, buttonHeight);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Inter';
    ctx.fillText(customTexts.buttonText, canvas.width / 2, buttonY + 4);
  };

  useEffect(() => {
    if (currentStep === 2) {
      generateFlyerPreview();
    }
  }, [currentStep, customTexts, selectedColor]);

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
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `flyer-${gameData?.name || 'game'}.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  const renderStep1 = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
          Choisissez votre design
        </h3>
        <div className="grid grid-cols-3 gap-4">
          {flyerDesigns.map((design) => (
            <div
              key={design.id}
              onClick={() => setOrderData({...orderData, design: design.id})}
              className={`cursor-pointer rounded-lg border-2 transition-all duration-200 ${
                orderData.design === design.id
                  ? 'border-[#C4BAD9] shadow-lg'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <img
                src={design.preview}
                alt={design.name}
                className="w-full h-32 object-cover rounded-t-lg"
              />
              <div className="p-3 text-center">
                <span className="text-[#2d2d2d] text-[14px] font-medium">
                  {design.name}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
            Quantité
          </label>
          <select
            value={orderData.quantity}
            onChange={(e) => setOrderData({...orderData, quantity: parseInt(e.target.value)})}
            className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
          >
            <option value={50}>50 flyers</option>
            <option value={100}>100 flyers</option>
            <option value={250}>250 flyers</option>
            <option value={500}>500 flyers</option>
          </select>
        </div>

        <div>
          <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
            Taille
          </label>
          <select
            value={orderData.size}
            onChange={(e) => setOrderData({...orderData, size: e.target.value})}
            className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
          >
            <option value="A6">A6 (10.5 x 14.8 cm)</option>
            <option value="A5">A5 (14.8 x 21 cm)</option>
            <option value="A4">A4 (21 x 29.7 cm)</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
          Chevalets de table (optionnel)
        </label>
        <select
          value={orderData.stands}
          onChange={(e) => setOrderData({...orderData, stands: parseInt(e.target.value)})}
          className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
        >
          <option value={0}>Aucun chevalet</option>
          <option value={5}>5 chevalets (+25€)</option>
          <option value={10}>10 chevalets (+50€)</option>
          <option value={20}>20 chevalets (+100€)</option>
        </select>
      </div>

      <div className="mt-auto pt-6 border-t border-gray-200">
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[#6b7280] text-[14px]">Design sélectionné:</span>
            <span className="text-[#2d2d2d] text-[14px] font-medium">
              {flyerDesigns.find(d => d.id === orderData.design)?.name}
            </span>
          </div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-[#6b7280] text-[14px]">Quantité:</span>
            <span className="text-[#2d2d2d] text-[14px] font-medium">{orderData.quantity} flyers</span>
          </div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-[#6b7280] text-[14px]">Taille:</span>
            <span className="text-[#2d2d2d] text-[14px] font-medium">{orderData.size}</span>
          </div>
          {orderData.stands > 0 && (
            <div className="flex justify-between items-center mb-2">
              <span className="text-[#6b7280] text-[14px]">Chevalets:</span>
              <span className="text-[#2d2d2d] text-[14px] font-medium">{orderData.stands} pièces</span>
            </div>
          )}
          <div className="border-t border-gray-300 pt-2 mt-2">
            <div className="flex justify-between items-center">
              <span className="text-[#2d2d2d] text-[16px] font-bold">Total:</span>
              <span className="text-[#2d2d2d] text-[16px] font-bold">{calculatePrice()}€</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="grid grid-cols-2 gap-8 h-full">
      {/* Left Column - Text Customization */}
      <div className="space-y-6">
        <div>
          <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">
            Personnalisez votre flyer
          </h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
              Titre principal
            </label>
            <input
              type="text"
              value={customTexts.title}
              onChange={(e) => setCustomTexts({...customTexts, title: e.target.value})}
              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
              placeholder="Titre de votre flyer"
            />
          </div>

          <div>
            <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
              Sous-titre
            </label>
            <input
              type="text"
              value={customTexts.subtitle}
              onChange={(e) => setCustomTexts({...customTexts, subtitle: e.target.value})}
              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
              placeholder="Sous-titre de votre flyer"
            />
          </div>

          <div>
            <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
              Texte du bouton
            </label>
            <input
              type="text"
              value={customTexts.buttonText}
              onChange={(e) => setCustomTexts({...customTexts, buttonText: e.target.value})}
              className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
              placeholder="Texte du bouton"
            />
          </div>

          <div>
            <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
              Couleur principale
            </label>
            <div className="grid grid-cols-4 gap-2">
              {colorOptions.map((color) => (
                <button
                  key={color.value}
                  onClick={() => setSelectedColor(color.value)}
                  className={`w-full h-12 rounded-lg border-2 transition-all duration-200 ${
                    selectedColor === color.value
                      ? 'border-gray-800 scale-105'
                      : 'border-gray-300 hover:border-gray-400'
                  }`}
                  style={{ backgroundColor: color.value }}
                  title={color.name}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="mt-auto">
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-3">Résumé de commande</h4>
            <div className="space-y-2 text-[14px]">
              <div className="flex justify-between">
                <span className="text-[#6b7280]">Design:</span>
                <span className="text-[#2d2d2d] font-medium">
                  {flyerDesigns.find(d => d.id === orderData.design)?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6b7280]">Quantité:</span>
                <span className="text-[#2d2d2d] font-medium">{orderData.quantity} flyers</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6b7280]">Taille:</span>
                <span className="text-[#2d2d2d] font-medium">{orderData.size}</span>
              </div>
              {orderData.stands > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6b7280]">Chevalets:</span>
                  <span className="text-[#2d2d2d] font-medium">{orderData.stands} pièces</span>
                </div>
              )}
              <div className="border-t border-gray-300 pt-2 mt-3">
                <div className="flex justify-between">
                  <span className="text-[#2d2d2d] font-bold">Total:</span>
                  <span className="text-[#2d2d2d] font-bold">{calculatePrice()}€</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column - Preview */}
      <div className="flex flex-col">
        <div className="mb-4">
          <h4 className="text-[#2d2d2d] text-[16px] font-semibold flex items-center">
            <Eye className="w-5 h-5 mr-2" />
            Aperçu en temps réel
          </h4>
        </div>
        
        <div className="flex-1 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-gray-200">
          <canvas
            ref={canvasRef}
            width={280}
            height={400}
            className="border border-gray-300 rounded-lg shadow-lg bg-white"
          />
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="text-center space-y-6">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
        <Download className="w-8 h-8 text-green-600" />
      </div>
      
      <div>
        <h3 className="text-[#2d2d2d] text-[24px] font-bold mb-4">
          Votre flyer est prêt !
        </h3>
        <p className="text-[#6b7280] text-[16px] mb-6">
          Votre flyer personnalisé a été généré avec succès. Vous pouvez maintenant le télécharger et l'utiliser pour promouvoir votre jeu.
        </p>
      </div>

      <div className="bg-gray-50 rounded-lg p-6 max-w-md mx-auto">
        <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Résumé final</h4>
        <div className="space-y-2 text-[14px] text-left">
          <div className="flex justify-between">
            <span className="text-[#6b7280]">Design:</span>
            <span className="text-[#2d2d2d] font-medium">
              {flyerDesigns.find(d => d.id === orderData.design)?.name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6b7280]">Quantité:</span>
            <span className="text-[#2d2d2d] font-medium">{orderData.quantity} flyers</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6b7280]">Taille:</span>
            <span className="text-[#2d2d2d] font-medium">{orderData.size}</span>
          </div>
          {orderData.stands > 0 && (
            <div className="flex justify-between">
              <span className="text-[#6b7280]">Chevalets:</span>
              <span className="text-[#2d2d2d] font-medium">{orderData.stands} pièces</span>
            </div>
          )}
          <div className="border-t border-gray-300 pt-2 mt-3">
            <div className="flex justify-between">
              <span className="text-[#2d2d2d] font-bold">Total:</span>
              <span className="text-[#2d2d2d] font-bold">{calculatePrice()}€</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-6xl h-[85vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              Créateur de Flyer
            </h2>
            <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
              Étape {currentStep} sur 3 - {gameData?.name}
            </p>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Progress Bar */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                  currentStep >= step 
                    ? 'bg-[#C4BAD9] text-[#2d2d2d]' 
                    : 'bg-gray-200 text-gray-500'
                }`}>
                  {step}
                </div>
                {step < 3 && <div className="w-12 h-px bg-gray-300 mx-2" />}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 3
          </div>
          
          <div className="flex items-center space-x-3">
            {currentStep > 1 && (
              <Button
                onClick={handlePrevious}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-2 rounded-[25px] font-medium"
              >
                <ChevronLeft className="w-4 h-4 mr-2" />
                Précédent
              </Button>
            )}
            
            {currentStep === 2 && (
              <Button
                onClick={handleDownload}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-6 py-2 rounded-[25px] font-medium"
              >
                <Download className="w-4 h-4 mr-2" />
                Télécharger
              </Button>
            )}
            
            {currentStep < 3 && (
              <Button
                onClick={handleNext}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-2 rounded-[25px] font-medium"
              >
                Continuer
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};