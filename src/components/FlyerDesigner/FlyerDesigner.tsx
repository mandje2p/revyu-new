import React, { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Download, Palette, Image, Package, Truck } from "lucide-react";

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
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [selectedColor, setSelectedColor] = useState('#C4BAD9');
  const [selectedSize, setSelectedSize] = useState('A4');
  const [selectedPaper, setSelectedPaper] = useState('standard');
  const [quantity, setQuantity] = useState(50);
  const [includeStand, setIncludeStand] = useState(false);
  const [customLogo, setCustomLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');

  const designs = [
    {
      id: 1,
      name: "Design 1",
      style: "revyu-1",
      variants: [
        { name: "Variant 1", image: "/Revyu-flyer-1-1.jpg" },
        { name: "Variant 2", image: "/Revyu-flyer-1-2.jpg" },
        { name: "Variant 3", image: "/Revyu-flyer-1-3.jpg" }
      ]
    },
    {
      id: 2,
      name: "Design 2",
      style: "revyu-2",
      variants: [
        { name: "Variant 1", image: "/Revyu-flyer-2-1.jpg" },
        { name: "Variant 2", image: "/Revyu-flyer-2-2.jpg" },
        { name: "Variant 3", image: "/Revyu-flyer-2-3.jpg" }
      ]
    },
    {
      id: 3,
      name: "Design 3",
      style: "revyu-3",
      variants: [
        { name: "Variant 1", image: "/Revyu-flyer-3-1.jpg" },
        { name: "Variant 2", image: "/Revyu-flyer-3-2.jpg" },
        { name: "Variant 3", image: "/Revyu-flyer-3-3.jpg" }
      ]
    }
  ];

  const colors = [
    { name: 'Purple', value: '#C4BAD9' },
    { name: 'Blue', value: '#4ECDC4' },
    { name: 'Green', value: '#96CEB4' },
    { name: 'Orange', value: '#FFEAA7' },
    { name: 'Pink', value: '#FD79A8' },
    { name: 'Red', value: '#E17055' }
  ];

  const sizes = [
    { name: 'A4', price: 0 },
    { name: 'A3', price: 2 },
    { name: 'A2', price: 5 }
  ];

  const papers = [
    { name: 'Standard (80g)', value: 'standard', price: 0 },
    { name: 'Premium (120g)', value: 'premium', price: 1 },
    { name: 'Luxury (200g)', value: 'luxury', price: 2 }
  ];

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setCustomLogo(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogoPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const calculatePrice = () => {
    const basePrice = 0.15; // Prix de base par flyer
    const sizePrice = sizes.find(s => s.name === selectedSize)?.price || 0;
    const paperPrice = papers.find(p => p.value === selectedPaper)?.price || 0;
    const standPrice = includeStand ? 15 : 0;
    
    return ((basePrice + sizePrice + paperPrice) * quantity) + standPrice;
  };

  const getDesignElements = (designStyle: string) => {
    const currentDesign = designs[selectedDesign];
    const currentVariant = currentDesign.variants[selectedVariant];
    
    switch (designStyle) {
      case 'revyu-1':
      case 'revyu-2':
      case 'revyu-3':
        return (
          <div className="w-full h-full bg-white rounded-lg overflow-hidden shadow-lg">
            <img 
              src={currentVariant.image} 
              alt={`${currentDesign.name} - ${currentVariant.name}`}
              className="w-full h-full object-cover"
            />
          </div>
        );
      default:
        return (
          <div className="w-full h-full bg-gradient-to-br from-purple-400 to-pink-400 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold">Preview</span>
          </div>
        );
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              Flyer Designer
            </h2>
            <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
              Créez et personnalisez vos flyers pour {gameData?.name}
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
          <div className="grid grid-cols-3 gap-6 p-6 h-full">
            {/* Left Column - Design Options */}
            <div className="space-y-6 overflow-y-auto">
              {/* Design Selection */}
              <Card className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-4">
                  <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4 flex items-center">
                    <Palette className="w-5 h-5 mr-2" />
                    Choisir un Design
                  </h3>
                  
                  <div className="grid grid-cols-1 gap-3">
                    {designs.map((design, index) => (
                      <div key={design.id} className="space-y-2">
                        <button
                          onClick={() => {
                            setSelectedDesign(index);
                            setSelectedVariant(0);
                          }}
                          className={`w-full p-3 rounded-lg border-2 transition-colors text-left ${
                            selectedDesign === index
                              ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                              : 'border-gray-300 hover:border-[#C4BAD9]'
                          }`}
                        >
                          <div className="font-medium text-[14px]">{design.name}</div>
                        </button>
                        
                        {selectedDesign === index && (
                          <div className="ml-4 space-y-2">
                            <div className="text-[12px] text-[#6b7280] font-medium">Variantes:</div>
                            <div className="grid grid-cols-3 gap-2">
                              {design.variants.map((variant, variantIndex) => (
                                <button
                                  key={variantIndex}
                                  onClick={() => setSelectedVariant(variantIndex)}
                                  className={`p-2 rounded border text-[11px] transition-colors ${
                                    selectedVariant === variantIndex
                                      ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                                      : 'border-gray-300 hover:border-[#C4BAD9]'
                                  }`}
                                >
                                  {variant.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Logo & Caractéristiques */}
              <Card className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-4">
                  <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4 flex items-center">
                    <Image className="w-5 h-5 mr-2" />
                    Logo & Caractéristiques
                  </h3>
                  
                  <div className="space-y-4">
                    {/* Logo Upload */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Logo personnalisé
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="w-full p-2 border border-gray-300 rounded text-[12px]"
                      />
                      {logoPreview && (
                        <div className="mt-2 p-2 border border-gray-200 rounded">
                          <img src={logoPreview} alt="Logo preview" className="h-12 w-auto" />
                        </div>
                      )}
                    </div>

                    {/* Size Selection */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Taille
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {sizes.map((size) => (
                          <button
                            key={size.name}
                            onClick={() => setSelectedSize(size.name)}
                            className={`p-2 rounded border text-[12px] transition-colors ${
                              selectedSize === size.name
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] text-white'
                                : 'border-gray-300 hover:border-[#C4BAD9]'
                            }`}
                          >
                            {size.name}
                            {size.price > 0 && <div className="text-[10px]">+{size.price}€</div>}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Paper Selection */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Type de papier
                      </label>
                      <div className="space-y-2">
                        {papers.map((paper) => (
                          <button
                            key={paper.value}
                            onClick={() => setSelectedPaper(paper.value)}
                            className={`w-full p-2 rounded border text-left text-[12px] transition-colors ${
                              selectedPaper === paper.value
                                ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                                : 'border-gray-300 hover:border-[#C4BAD9]'
                            }`}
                          >
                            {paper.name}
                            {paper.price > 0 && <span className="float-right">+{paper.price}€</span>}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Quantity */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Quantité
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        value={quantity}
                        onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                        className="w-full p-2 border border-gray-300 rounded text-[14px]"
                      />
                    </div>

                    {/* Stand Option */}
                    <div>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeStand}
                          onChange={(e) => setIncludeStand(e.target.checked)}
                          className="w-4 h-4 text-[#C4BAD9] border-gray-300 rounded focus:ring-[#C4BAD9]"
                        />
                        <span className="text-[#2d2d2d] text-[14px]">
                          Support chevalet (+15€)
                        </span>
                      </label>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Résumé de commande */}
              <Card className="bg-white rounded-lg border border-gray-200">
                <CardContent className="p-2">
                  <h3 className="text-[#2d2d2d] text-[12px] font-semibold mb-2 flex items-center">
                    <Package className="w-3 h-3 mr-1" />
                    Résumé de commande
                  </h3>
                  
                  <div className="space-y-0.5 text-[9px] text-[#6b7280]">
                    <div className="flex justify-between">
                      <span>{quantity} flyers {selectedSize}</span>
                      <span>{((0.15 + (sizes.find(s => s.name === selectedSize)?.price || 0) + (papers.find(p => p.value === selectedPaper)?.price || 0)) * quantity).toFixed(2)}€</span>
                    </div>
                    {includeStand && (
                      <div className="flex justify-between">
                        <span>Support chevalet</span>
                        <span>15.00€</span>
                      </div>
                    )}
                    <div className="border-t border-gray-200 pt-1 mt-1">
                      <div className="flex justify-between font-semibold text-[#2d2d2d]">
                        <span>Total</span>
                        <span>{calculatePrice().toFixed(2)}€</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Middle Column - Color Customization */}
            <div className="space-y-6 overflow-y-auto">
              <Card className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-4">
                  <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">
                    Personnalisation des couleurs
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Couleur principale
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {colors.map((color) => (
                          <button
                            key={color.value}
                            onClick={() => setSelectedColor(color.value)}
                            className={`w-full h-10 rounded border-2 transition-all ${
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
                    
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Couleur personnalisée
                      </label>
                      <input
                        type="color"
                        value={selectedColor}
                        onChange={(e) => setSelectedColor(e.target.value)}
                        className="w-full h-10 rounded border border-gray-300"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Preview */}
            <div className="flex flex-col">
              <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
                Aperçu
              </h3>
              
              <div className="flex-1 bg-gray-100 rounded-lg p-4 flex items-center justify-center">
                <div className="w-full max-w-[300px] aspect-[210/297]">
                  {getDesignElements(designs[selectedDesign].style)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Prix total: <span className="font-semibold text-[#2d2d2d]">{calculatePrice().toFixed(2)}€</span>
          </div>
          
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              <Download className="w-4 h-4 mr-2" />
              Télécharger PDF
            </Button>
            <Button
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6"
            >
              Commander maintenant
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};