import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Download, Share2, Palette, Eye, Save, RotateCcw, Upload, Image, Trash2, FileText, Printer, CreditCard, Plus, Minus } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";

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
  const { currentTheme } = useTheme();
  const [selectedDesign, setSelectedDesign] = useState(0);
  const [selectedColor, setSelectedColor] = useState(0);
  const [selectedSize, setSelectedSize] = useState('M');
  const [quantity, setQuantity] = useState(100);
  const [step, setStep] = useState(1);
  const [useDefaultLogo, setUseDefaultLogo] = useState(true);
  const [customization, setCustomization] = useState({ logoPreview: null });
  const [includeStand, setIncludeStand] = useState(false);
  const [shippingCalculated, setShippingCalculated] = useState(false);
  const defaultLogoUrl = "/revyulogo.png";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string>('');

  // New state for gifts accordion and text customization
  const [isGiftsExpanded, setIsGiftsExpanded] = useState(false);
  const [gifts, setGifts] = useState([
    "Gift 1", "Gift 2", "Gift 3", "Gift 4", 
    "Gift 5", "Gift 6", "Gift 7", "Gift 8"
  ]);
  const [flyerTitle, setFlyerTitle] = useState("Spin & Win!");
  const [flyerSubtitle, setFlyerSubtitle] = useState("Amazing prizes await you");

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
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

  const generateQRCodeSVG = (url: string, size = 32) => {
    const modules = 21;
    const moduleSize = size / modules;
    
    const urlHash = url.split('').reduce((hash, char) => {
      return ((hash << 5) - hash + char.charCodeAt(0)) & 0xffffffff;
    }, 0);
    
    const pattern = Array(modules).fill(null).map((_, y) => 
      Array(modules).fill(null).map((_, x) => {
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
      </svg>
    );
  };

  const handleDownloadPDF = () => {
    // Create a canvas to render the flyer
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return;
    
    // Set canvas size (A4 proportions)
    canvas.width = 595;
    canvas.height = 842;
    
    // Fill background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Add business name
    ctx.fillStyle = '#2d2d2d';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(formData.businessName || 'Votre Entreprise', canvas.width / 2, 100);
    
    // Add game title
    ctx.font = '18px Arial';
    ctx.fillText(gameData?.name || 'Jeu Interactif', canvas.width / 2, 140);
    
    // Add promotional text
    ctx.font = '16px Arial';
    ctx.fillText('Jouez et Gagnez des Prix !', canvas.width / 2, 180);
    
    // Convert to blob and download
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `flyer-${formData.businessName?.toLowerCase().replace(/\s+/g, '-') || 'entreprise'}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    }, 'image/png');
  };

  const handlePrint = () => {
    // Create a print-friendly version
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const selectedTemplateData = templates.find(t => t.id === selectedTemplate);
      
      printWindow.document.write(`
        <html>
          <head>
            <title>Flyer - ${customization.businessName}</title>
            <style>
              @media print {
                body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
                .flyer { width: 210mm; height: 297mm; margin: 0 auto; position: relative; }
                .header { background: ${customization.primaryColor}; color: white; padding: 40px; text-align: center; }
                .business-name { font-size: 32px; font-weight: bold; margin-bottom: 10px; }
                .content { padding: 40px; text-align: center; }
                .game-title { font-size: 28px; font-weight: bold; color: ${customization.secondaryColor}; margin-bottom: 20px; }
                .description { font-size: 18px; margin-bottom: 30px; }
                .contact { font-size: 16px; margin-bottom: 10px; }
                .qr-placeholder { width: 150px; height: 150px; border: 2px solid ${customization.secondaryColor}; margin: 30px auto; display: flex; align-items: center; justify-content: center; }
                .cta { background: ${customization.primaryColor}; color: white; padding: 20px; margin-top: 40px; font-size: 24px; font-weight: bold; }
              }
            </style>
          </head>
          <body>
            <div class="flyer">
              <div class="header">
                <div class="business-name">${customization.businessName}</div>
              </div>
              <div class="content">
                <div class="game-title">${customization.gameTitle}</div>
                <div class="description">${customization.description}</div>
                <div class="contact">${customization.contactInfo}</div>
                <div class="contact">${customization.website}</div>
                <div class="qr-placeholder">QR CODE</div>
                <div class="cta">SCANNEZ ET JOUEZ !</div>
              </div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const designs = [
    { 
      id: 0, 
      name: "Design Professionnel", 
      description: "Design professionnel avec logo et QR code",
      style: "revyu-1",
      colors: [
        { name: "Violet Élégant", primary: "#C4BAD9", secondary: "#B8A8D1", image: "/Revyu-flyer-1-1.jpg" },
        { name: "Bleu Moderne", primary: "#2196F3", secondary: "#1976D2", image: "/Revyu-flyer-1-2.jpg" },
        { name: "Vert Nature", primary: "#4CAF50", secondary: "#388E3C", image: "/Revyu-flyer-1-3.jpg" }
      ]
    },
    { 
      id: 1, 
      name: "Design Épuré", 
      description: "Design épuré et moderne",
      style: "revyu-2",
      colors: [
        { name: "Bleu Ciel", primary: "#2196F3", secondary: "#1976D2", image: "/Revyu-flyer-2-1.jpg" },
        { name: "Vert Menthe", primary: "#4CAF50", secondary: "#388E3C", image: "/Revyu-flyer-2-2.jpg" },
        { name: "Orange Soleil", primary: "#FF9800", secondary: "#F57C00", image: "/Revyu-flyer-2-3.jpg" }
      ]
    },
    { 
      id: 2, 
      name: "Design Vibrant", 
      description: "Design vibrant et accrocheur",
      style: "revyu-3",
      colors: [
        { name: "Rouge Passion", primary: "#F44336", secondary: "#D32F2F", image: "/Revyu-flyer-3-1.jpg" },
        { name: "Rose Dynamique", primary: "#E91E63", secondary: "#C2185B", image: "/Revyu-flyer-3-2.jpg" },
        { name: "Violet Royal", primary: "#9C27B0", secondary: "#7B1FA2", image: "/Revyu-flyer-3-3.jpg" }
      ]
    },
    { 
      id: 3, 
      name: "Design Festif", 
      description: "Design festif pour événements spéciaux",
      style: "revyu-4",
      colors: [
        { name: "Or Festif", primary: "#FFD700", secondary: "#FFA500", image: null },
        { name: "Rouge Noël", primary: "#DC143C", secondary: "#B22222", image: null },
        { name: "Vert Sapin", primary: "#228B22", secondary: "#006400", image: null }
      ]
    },
    { 
      id: 4, 
      name: "Design Minimaliste", 
      description: "Design minimaliste et élégant",
      style: "revyu-5",
      colors: [
        { name: "Noir Élégant", primary: "#2D2D2D", secondary: "#1A1A1A", image: null },
        { name: "Gris Sophistiqué", primary: "#6B7280", secondary: "#4B5563", image: null },
        { name: "Bleu Marine", primary: "#1E3A8A", secondary: "#1E40AF", image: null }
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
    
    let shipping = 0;
    if (shippingCalculated && deliveryInfo.address && deliveryInfo.city && deliveryInfo.postalCode) {
      shipping = subtotal > 50 ? 0 : 5.99;
    }
    
    return { subtotal, shipping, total: subtotal + shipping };
  };

  const handleAddressChange = (field: string, value: string) => {
    const updatedInfo = { ...deliveryInfo, [field]: value };
    setDeliveryInfo(updatedInfo);
    
    if (updatedInfo.address && updatedInfo.city && updatedInfo.postalCode) {
      setShippingCalculated(true);
    } else {
      setShippingCalculated(false);
    }
  };

  const handleGiftChange = (index: number, value: string) => {
    const updatedGifts = [...gifts];
    updatedGifts[index] = value;
    setGifts(updatedGifts);
  };

  const handleTitleChange = (value: string) => {
    if (value.length <= 20) {
      setFlyerTitle(value);
    }
  };

  const handleSubtitleChange = (value: string) => {
    if (value.length <= 28) {
      setFlyerSubtitle(value);
    }
  };

  const renderFlyerPreview = () => {
    const design = designs[selectedDesign];
    const colors = design.colors[selectedColor] || design.colors[0];
    const sizeInfo = sizes.find(s => s.size === selectedSize);
    
    const getDesignElements = () => {
      if (colors.image) {
        return (
          <div className="h-full w-full relative">
            <img 
              src={colors.image} 
              alt={`${design.name} - ${colors.name}`}
              className="w-full h-full object-cover rounded"
            />
            {/* Overlay with custom text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
              {(useDefaultLogo || customization.logoPreview) && (
                <div className="absolute top-1 left-1">
                  <img 
                    src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                    alt="Logo" 
                    className="h-4 w-auto object-contain opacity-90"
                  />
                </div>
              )}
              <div className="text-white font-bold text-[8px] mb-1 drop-shadow-lg">
                {flyerTitle}
              </div>
              <div className="text-white text-[6px] mb-2 drop-shadow-lg">
                {flyerSubtitle}
              </div>
              <div className="w-6 h-6 bg-white rounded flex items-center justify-center p-0.5">
                {generateQRCodeSVG(gameData?.gameLink || "test", 20)}
              </div>
            </div>
          </div>
        );
      }
      
      return (
        <div className="h-full flex flex-col items-center justify-center p-2 text-center">
          {(useDefaultLogo || customization.logoPreview) && (
            <div className="absolute top-1 left-1">
              <img 
                src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                alt="Logo" 
                className="h-4 w-auto object-contain"
              />
            </div>
          )}
          <div className="text-white font-bold text-[8px] mb-1">
            {flyerTitle}
          </div>
          <div className="text-white text-[6px] mb-2">
            {flyerSubtitle}
          </div>
          <div className="w-6 h-6 bg-white rounded flex items-center justify-center p-0.5">
            {generateQRCodeSVG(gameData?.gameLink || "test", 20)}
          </div>
        </div>
      );
    };
    
    return (
      <div className="flex justify-center">
        <div 
          className="mx-auto rounded shadow-lg overflow-hidden border border-gray-200 transition-all duration-300 transform scale-150 bg-white relative" 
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

  const handleDownloadPDF = () => {
    // Create a canvas to render the flyer
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return;
    
    // Set canvas size (A4 proportions)
    canvas.width = 595;
    canvas.height = 842;
    
    // Fill background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Add flyer content (simplified version)
    ctx.fillStyle = '#2d2d2d';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(flyerData.businessName || 'Mon Entreprise', canvas.width / 2, 100);
    
    ctx.font = '18px Arial';
    ctx.fillText('Flyer Promotionnel', canvas.width / 2, 140);
    
    // Convert to image and download
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `flyer-${flyerData.businessName?.replace(/\s+/g, '-').toLowerCase() || 'entreprise'}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handlePrint = () => {
    // Create a print-friendly version
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const selectedTemplateData = templates.find(t => t.id === selectedTemplate);
      
      printWindow.document.write(`
        <html>
          <head>
            <title>Flyer - ${flyerData.businessName}</title>
            <style>
              @page { size: A4; margin: 20mm; }
              body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
              .header { background: ${selectedTemplateData?.primaryColor || '#C4BAD9'}; color: white; padding: 20px; text-align: center; margin-bottom: 20px; }
              .content { text-align: center; }
              h1 { margin: 0; font-size: 24px; }
              h2 { color: #666; font-size: 18px; margin: 10px 0; }
              .qr-placeholder { width: 100px; height: 100px; border: 2px solid #333; margin: 20px auto; display: flex; align-items: center; justify-content: center; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>${flyerData.businessName || 'Mon Entreprise'}</h1>
            </div>
            <div class="content">
              <h2>${flyerData.title || 'Titre du Flyer'}</h2>
              <p>${flyerData.description || 'Description du flyer...'}</p>
              <div class="qr-placeholder">QR CODE</div>
              <p><strong>Offre spéciale :</strong> ${flyerData.offer || 'Offre promotionnelle'}</p>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-7xl h-[95vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-semibold">
              {isAutoOpened ? "Créer des Flyers pour votre Nouveau Jeu" : "Flyer Designer"}
            </h2>
            <p className="text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal mt-1">
              {isAutoOpened 
                ? `Félicitations ! Votre jeu "${gameData?.name}" a été créé. Créez maintenant des flyers pour le promouvoir.`
                : `Create custom flyers with QR codes for ${gameData?.name}`
              }
            </p>
          </div>
          <Button 
            variant="outline" 
            onClick={onClose}
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 rounded-[25px]"
          >
            {isAutoOpened ? 'Passer cette étape' : 'Close'}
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
              {/* Left Column - Customization Settings */}
              <div className="flex flex-col space-y-6 overflow-y-auto pr-2">
                
                {/* Top Section: Design Selection (Left) + Color Variants (Right) */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Left Block: Design Selection Dropdown */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                        Sélection du Design
                      </h3>
                      <div className="space-y-3">
                        <select
                          value={selectedDesign}
                          onChange={(e) => {
                            setSelectedDesign(parseInt(e.target.value));
                            setSelectedColor(0); // Reset color when design changes
                          }}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
                        >
                          {designs.map((design, index) => (
                            <option key={index} value={index}>
                              {design.name}
                            </option>
                          ))}
                        </select>
                        <p className="text-[#6b7280] text-[12px] leading-relaxed">
                          {designs[selectedDesign].description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Right Block: Color Variant Selector */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                        Variantes de Couleur
                      </h3>
                      <div className="space-y-3">
                        {designs[selectedDesign].colors.map((color, index) => (
                          <label key={index} className="flex items-center space-x-3 cursor-pointer group">
                            <input
                              type="radio"
                              name="colorVariant"
                              checked={selectedColor === index}
                              onChange={() => setSelectedColor(index)}
                              className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                            />
                            <div className="flex items-center space-x-2 flex-1">
                              <div 
                                className="w-6 h-6 rounded-full border-2 border-gray-300 group-hover:border-gray-400 transition-colors"
                                style={{ backgroundColor: color.primary }}
                              />
                              <span className="text-[#2d2d2d] text-[13px] font-medium">
                                {color.name}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Gifts Accordion Section */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-4">
                    <button
                      onClick={() => setIsGiftsExpanded(!isGiftsExpanded)}
                      className="w-full flex items-center justify-between text-left focus:outline-none focus:ring-2 focus:ring-[#C4BAD9] rounded-lg p-2 hover:bg-gray-100 transition-colors"
                      aria-expanded={isGiftsExpanded}
                      aria-controls="gifts-content"
                    >
                      <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold flex items-center">
                        Cadeaux
                        <span className="ml-2 text-[#6b7280] text-[12px] font-normal">
                          (8 segments de roue)
                        </span>
                      </h3>
                      <div className="flex items-center space-x-2">
                        {isGiftsExpanded ? (
                          <Minus className="w-5 h-5 text-[#6b7280]" />
                        ) : (
                          <Plus className="w-5 h-5 text-[#6b7280]" />
                        )}
                      </div>
                    </button>
                    
                    {/* Expandable Content */}
                    <div 
                      id="gifts-content"
                      className={`transition-all duration-300 ease-in-out overflow-hidden ${
                        isGiftsExpanded ? 'max-h-96 opacity-100 mt-4' : 'max-h-0 opacity-0'
                      }`}
                    >
                      <div className="grid grid-cols-2 gap-3">
                        {gifts.map((gift, index) => (
                          <div key={index}>
                            <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                              Segment {index + 1}
                            </label>
                            <input
                              type="text"
                              value={gift}
                              onChange={(e) => handleGiftChange(index, e.target.value)}
                              className="w-full p-2 border border-gray-300 rounded-lg text-[#2d2d2d] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
                              placeholder={`Gift ${index + 1}`}
                              maxLength={15}
                            />
                          </div>
                        ))}
                      </div>
                      <p className="text-[#6b7280] text-[10px] mt-3 italic">
                        💡 Conseil : Utilisez des noms courts et attractifs pour vos cadeaux
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Text Customization Section */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Title Field */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h3 className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                        Titre Principal
                      </h3>
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={flyerTitle}
                          onChange={(e) => handleTitleChange(e.target.value)}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
                          placeholder="Titre du flyer"
                          maxLength={20}
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[#6b7280] text-[10px]">
                            Titre principal du flyer
                          </span>
                          <span className={`text-[10px] font-medium ${
                            flyerTitle.length >= 18 ? 'text-orange-600' : 
                            flyerTitle.length >= 20 ? 'text-red-600' : 'text-[#6b7280]'
                          }`}>
                            {flyerTitle.length}/20
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Subtitle Field */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h3 className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                        Sous-titre
                      </h3>
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={flyerSubtitle}
                          onChange={(e) => handleSubtitleChange(e.target.value)}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200"
                          placeholder="Sous-titre du flyer"
                          maxLength={28}
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[#6b7280] text-[10px]">
                            Description courte
                          </span>
                          <span className={`text-[10px] font-medium ${
                            flyerSubtitle.length >= 25 ? 'text-orange-600' : 
                            flyerSubtitle.length >= 28 ? 'text-red-600' : 'text-[#6b7280]'
                          }`}>
                            {flyerSubtitle.length}/28
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Logo and Flyer Size Section */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Logo Container */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                        Logo
                      </h4>
                      <div className="space-y-3">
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

                  {/* Right Block: Flyer Characteristics */}
                  <Card className="bg-gray-50 rounded-lg border border-gray-200">
                    <CardContent className="p-4">
                      <h4 className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-3">
                        Caractéristiques
                      </h4>
                      <div className="space-y-3">
                        {/* Size Dropdown */}
                        <div>
                          <label className="text-[#6b7280] text-[11px] font-medium block mb-1">
                            Taille
                          </label>
                          <select
                            value={selectedSize}
                            onChange={(e) => setSelectedSize(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[#2d2d2d] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            {sizes.map((size) => (
                              <option key={size.size} value={size.size}>
                                {size.name} ({size.dimensions}) - €{size.price}/unité
                              </option>
                            ))}
                          </select>
                        </div>
                        
                        {/* Quantity Dropdown */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[#6b7280] text-[11px] font-medium">
                              Quantité
                            </label>
                            <span className="text-[#6b7280] text-[9px] bg-gray-100 px-2 py-1 rounded">
                              Papier mat 300g
                            </span>
                          </div>
                          <select
                            value={quantity}
                            onChange={(e) => setQuantity(parseInt(e.target.value))}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[#2d2d2d] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            {quantities.map((qty) => (
                              <option key={qty} value={qty}>
                                {qty} unités
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Support Chevalet */}
                        <div className="pt-2 border-t border-gray-200">
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[#6b7280] text-[11px] font-medium">
                              Support chevalet
                            </label>
                          </div>
                          <select
                            value={includeStand ? 1 : 0}
                            onChange={(e) => setIncludeStand(parseInt(e.target.value) > 0)}
                            className="w-full p-2 border border-gray-300 rounded-lg text-[#2d2d2d] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                          >
                            {[...Array(11)].map((_, i) => (
                              <option key={i} value={i}>
                                {i} unité{i > 1 ? 's' : ''}
                              </option>
                            ))}
                          </select>
                          <p className="text-[#6b7280] text-[9px] mt-1">Pour maintenir le flyer debout</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                
                {/* Order Summary */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200 flex-shrink-0">
                  <CardContent className="p-4">
                    <h4 className="text-[#2d2d2d] text-[14px] font-medium mb-3">Résumé de commande</h4>
                    <div className="space-y-2 text-[12px]">
                      <div className="flex justify-between">
                        <span>Quantité: {quantity} unités</span>
                        <span>€{(quantity * (sizes.find(s => s.size === selectedSize)?.price || 0)).toFixed(2)}</span>
                      </div>
                      {includeStand && (
                        <div className="flex justify-between">
                          <span>Support/Chevalet</span>
                          <span>€2,99</span>
                        </div>
                      )}
                      <div className="border-t pt-2 mt-2">
                        <div className="flex justify-between font-medium">
                          <span>Sous-total</span>
                          <span>€{calculateTotal().subtotal.toFixed(2)}</span>
                        </div>
                        {shippingCalculated && (
                          <div className="flex justify-between text-[11px] text-gray-600 mt-1">
                            <span>Livraison</span>
                            <span className={calculateTotal().shipping === 0 ? 'text-green-600' : ''}>
                              {calculateTotal().shipping === 0 ? 'Gratuite' : `€${calculateTotal().shipping.toFixed(2)}`}
                            </span>
                          </div>
                        )}
                        {!shippingCalculated && (
                          <div className="text-[11px] text-gray-500 mt-1">
                            Frais de livraison calculés après saisie de l'adresse
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Live Preview */}
              <div className="flex flex-col h-full">
                <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
                  <Eye className="w-5 h-5 mr-2" />
                  Aperçu en Temps Réel
                </h3>
                
                {/* Preview Container */}
                <div className="flex-1 flex items-center justify-center mb-4">
                  <div className="bg-gray-50 rounded-lg p-6 flex justify-center items-center shadow-inner" style={{ minHeight: '400px', maxHeight: '400px' }}>
                    {renderFlyerPreview()}
                  </div>
                </div>

                {/* Preview Info */}
                <div className="bg-white rounded-lg p-4 border border-gray-200">
                  <h4 className="text-[#2d2d2d] text-[14px] font-semibold mb-2">Détails du Design</h4>
                  <div className="space-y-1 text-[12px] text-[#6b7280]">
                    <p><strong>Design:</strong> {designs[selectedDesign].name}</p>
                    <p><strong>Couleur:</strong> {designs[selectedDesign].colors[selectedColor]?.name}</p>
                    <p><strong>Taille:</strong> {sizes.find(s => s.size === selectedSize)?.dimensions}</p>
                    <p><strong>Titre:</strong> "{flyerTitle}" ({flyerTitle.length}/20)</p>
                    <p><strong>Sous-titre:</strong> "{flyerSubtitle}" ({flyerSubtitle.length}/28)</p>
                  </div>
                </div>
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
                      onChange={(e) => handleAddressChange('firstName', e.target.value)}
                      className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Votre prénom"
                    />
                  </div>
                  <div>
                    <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Nom *</label>
                    <input
                      type="text"
                      value={deliveryInfo.lastName || ''}
                      onChange={(e) => handleAddressChange('lastName', e.target.value)}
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
                    onChange={(e) => handleAddressChange('address', e.target.value)}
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
                      onChange={(e) => handleAddressChange('postalCode', e.target.value)}
                      className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="75001"
                    />
                  </div>
                  <div>
                    <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Ville *</label>
                    <input
                      type="text"
                      value={deliveryInfo.city}
                      onChange={(e) => handleAddressChange('city', e.target.value)}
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
                    onChange={(e) => handleAddressChange('email', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    placeholder="votre.email@exemple.com"
                  />
                </div>
                
                <div>
                  <label className="text-[#2d2d2d] text-[12px] font-medium block mb-1">Téléphone *</label>
                  <input
                    type="tel"
                    value={deliveryInfo.phone || ''}
                    onChange={(e) => handleAddressChange('phone', e.target.value)}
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
                        Résumé de commande
                      </h4>
                      
                      <div className="space-y-3 text-[13px] mb-6">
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
                        <div className="border-t pt-3 mt-3 bg-gray-50 rounded-lg p-3 -mx-3">
                          <div className="flex justify-between text-[16px] font-bold">
                            <span>Total</span>
                            <span className="text-[#C4BAD9]">€{calculateTotal().total.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="border-t pt-4">
                        <h5 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">Adresse de livraison</h5>
                        <div className="space-y-2 text-[13px]">
                          <p className="font-medium">{deliveryInfo.firstName} {deliveryInfo.lastName}</p>
                          <p>{deliveryInfo.address}</p>
                          <p>{deliveryInfo.postalCode} {deliveryInfo.city}</p>
                          <p>{deliveryInfo.email}</p>
                          <p>{deliveryInfo.phone}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                
                {/* Right Column - Flyer Preview */}
                <div className="space-y-6">
                  <Card className="bg-white rounded-lg border border-gray-200 shadow-sm">
                    <CardContent className="p-6">
                      <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-4 flex items-center">
                        <Eye className="w-5 h-5 mr-2" />
                        Aperçu de votre flyer
                      </h4>
                      <div className="bg-gray-50 rounded-lg p-8 flex justify-center items-center mb-4 min-h-[400px]">
                        <div className="transform scale-[2.5]">
                          {renderFlyerPreview()}
                        </div>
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
            onClick={handleDownloadPDF}
            className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-[25px] font-semibold text-[16px] shadow-lg hover:shadow-xl transition-all duration-200 flex items-center"
          >
            <FileText className="w-5 h-5 mr-2" />
            Télécharger
          </Button>
          
          <Button
            onClick={handlePrint}
            className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] px-8 py-3 rounded-[25px] font-semibold text-[16px] shadow-lg hover:shadow-xl transition-all duration-200 flex items-center"
          >
            <Printer className="w-5 h-5 mr-2" />
            Imprimer
          </Button>
          
          {step < 3 ? (
            <Button
              onClick={() => setStep(step + 1)}
              className="px-8 py-3 rounded-[25px] font-medium text-sm text-[#2d2d2d] transition-colors"
              style={{ 
                backgroundColor: currentTheme.colors.primary,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = currentTheme.colors.primaryHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = currentTheme.colors.primary;
              }}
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