import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Upload, Palette, Eye, Save, RotateCcw } from "lucide-react";

interface BusinessCustomizationProps {
  isOpen: boolean;
  onClose: () => void;
  businessData?: any;
}

export const BusinessCustomization: React.FC<BusinessCustomizationProps> = ({ 
  isOpen, 
  onClose, 
  businessData 
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [useDefaultLogo, setUseDefaultLogo] = useState(true);
  const defaultLogoUrl = "/revyulogo.png"; // Default company logo
  const [customization, setCustomization] = useState({
    logo: null as File | null,
    logoPreview: "",
    banner: null as File | null,
    bannerPreview: "",
    backgroundColor: "#ffffff",
    textColor: "#2d2d2d",
    buttonColor: "#C4BAD9",
  });

  const [uploadError, setUploadError] = useState("");
  const [bannerUploadError, setBannerUploadError] = useState("");
  const [recentColors, setRecentColors] = useState([
    "#C4BAD9", "#ffffff", "#2d2d2d", "#4ECDC4", "#F093FB"
  ]);

  const bannerInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError("Veuillez télécharger un fichier image valide (PNG, JPG, SVG)");
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setUploadError("La taille du fichier doit être inférieure à 2MB");
      return;
    }

    setUploadError("");
    
    // Create preview URL
    const reader = new FileReader();
    reader.onload = (e) => {
      setCustomization(prev => ({
        ...prev,
        logo: file,
        logoPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setBannerUploadError("Veuillez télécharger un fichier image valide (PNG, JPG)");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setBannerUploadError("La taille du fichier doit être inférieure à 5MB");
      return;
    }

    setBannerUploadError("");
    
    // Create preview URL
    const reader = new FileReader();
    reader.onload = (e) => {
      setCustomization(prev => ({
        ...prev,
        banner: file,
        bannerPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setCustomization(prev => ({
      ...prev,
      logo: null,
      logoPreview: ""
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoveBanner = () => {
    setCustomization(prev => ({
      ...prev,
      banner: null,
      bannerPreview: ""
    }));
    if (bannerInputRef.current) {
      bannerInputRef.current.value = "";
    }
  };

  const handleResetToDefault = () => {
    setUseDefaultLogo(true);
    handleRemoveLogo();
    handleRemoveBanner();
  };

  const handleColorChange = (field: 'backgroundColor' | 'textColor' | 'buttonColor', color: string) => {
    setCustomization(prev => ({
      ...prev,
      [field]: color
    }));

    // Add to recent colors if not already present
    if (!recentColors.includes(color)) {
      setRecentColors(prev => [color, ...prev.slice(0, 4)]);
    }
  };

  const handleSaveCustomization = () => {
    console.log("Saving customization:", customization);
    onClose();
  };

  const handleResetCustomization = () => {
    setCustomization({
      logo: null,
      logoPreview: "",
      banner: null,
      bannerPreview: "",
      backgroundColor: "#ffffff",
      textColor: "#2d2d2d",
      buttonColor: "#C4BAD9",
    });
    setUseDefaultLogo(true);
    setUploadError("");
    setBannerUploadError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (bannerInputRef.current) {
      bannerInputRef.current.value = "";
    }
  };

  // Function to render wheel preview (same as in Games.tsx)
  const renderWheelPreview = () => {
    const centerX = 130;
    const centerY = 130;
    const radius = 110;
    const anglePerSegment = 360 / 6;
    const prizes = ["GAIN 1", "GAIN 2", "GAIN 3", "GAIN 4", "GAIN 5", "GAIN 6"];

    return (
      <div className="w-full h-full flex items-center justify-center">
        <svg width="260" height="260" className="drop-shadow-2xl">
          <defs>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <radialGradient id="bulbGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFD700" stopOpacity="1"/>
              <stop offset="50%" stopColor="#FFA500" stopOpacity="0.9"/>
              <stop offset="100%" stopColor="#FF8C00" stopOpacity="0.7"/>
            </radialGradient>
            <linearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFD700"/>
              <stop offset="50%" stopColor="#FFA500"/>
              <stop offset="100%" stopColor="#FF8C00"/>
            </linearGradient>
          </defs>

          {/* Outer golden ring */}
          <circle cx={centerX} cy={centerY} r={radius + 25} fill="url(#goldRing)" stroke="#B8860B" strokeWidth="3" />
          <circle cx={centerX} cy={centerY} r={radius + 12} fill="#8B4513" stroke="#654321" strokeWidth="2" />
          
          {/* Golden bulbs around the rim - 28 bulbs */}
          {[...Array(28)].map((_, i) => {
            const angle = (i * 12.86) * (Math.PI / 180); // 28 bulbs
            const circleRadius = radius + 18;
            const x = centerX + circleRadius * Math.cos(angle);
            const y = centerY + circleRadius * Math.sin(angle);
            return (
              <g key={i}>
                {/* Glow effect */}
                <circle
                  cx={x}
                  cy={y}
                  r="9"
                  fill="url(#bulbGradient)"
                  filter="url(#glow)"
                  opacity="0.9"
                />
                {/* Main bulb */}
                <circle
                  cx={x}
                  cy={y}
                  r="6"
                  fill="#FFD700"
                  stroke="#B8860B"
                  strokeWidth="1"
                />
                {/* Highlight */}
                <circle
                  cx={x - 1.5}
                  cy={y - 1.5}
                  r="2.5"
                  fill="#FFFFFF"
                  opacity="0.8"
                />
              </g>
            );
          })}
        
          {prizes.map((prize, index) => {
            const startAngle = (index * anglePerSegment) * (Math.PI / 180);
            const endAngle = ((index + 1) * anglePerSegment) * (Math.PI / 180);
            
            const x1 = centerX + radius * Math.cos(startAngle);
            const y1 = centerY + radius * Math.sin(startAngle);
            const x2 = centerX + radius * Math.cos(endAngle);
            const y2 = centerY + radius * Math.sin(endAngle);
            
            const largeArcFlag = anglePerSegment > 180 ? 1 : 0;
            
            const pathData = [
              `M ${centerX} ${centerY}`,
              `L ${x1} ${y1}`,
              `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
              'Z'
            ].join(' ');

            // Alternating colors: red and white like in the image
            const segmentColor = index % 2 === 0 ? '#DC143C' : '#FFFFFF';

            // Calculate text position
            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                  stroke="#000000"
                  strokeWidth="2"
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="12"
                  fill={segmentColor === '#FFFFFF' ? '#000000' : '#FFFFFF'}
                  fontWeight="bold"
                  fontFamily="Arial, sans-serif"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize}
                </text>
              </g>
            );
          })}
          
          {/* Center black circle */}
          <circle cx={centerX} cy={centerY} r="15" fill="#000000" />
          
          {/* Yellow pointer at top */}
          <g transform={`translate(${centerX}, ${centerY - radius - 18})`}>
            <polygon
              points="-10,0 10,0 0,18"
              fill="#FFD700"
              stroke="#B8860B"
              strokeWidth="1"
            />
          </g>
        </svg>
      </div>
    );
  };
                key={i}
                cx={x}
                cy={y}
                r="4"
                fill="#FFD700"
                stroke="#B8860B"
                strokeWidth="0.5"
              />
            );
          })}
        
          {prizes.map((prize, index) => {
            const startAngle = (index * anglePerSegment) * (Math.PI / 180);
            const endAngle = ((index + 1) * anglePerSegment) * (Math.PI / 180);
            
            const x1 = centerX + radius * Math.cos(startAngle);
            const y1 = centerY + radius * Math.sin(startAngle);
            const x2 = centerX + radius * Math.cos(endAngle);
            const y2 = centerY + radius * Math.sin(endAngle);
            
            const largeArcFlag = anglePerSegment > 180 ? 1 : 0;
            
            const pathData = [
              `M ${centerX} ${centerY}`,
              `L ${x1} ${y1}`,
              `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
              'Z'
            ].join(' ');

            const segmentColor = index % 2 === 0 ? customization.buttonColor : '#F5F5F5';

            // Calculate text position
            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="12"
                  fill={segmentColor === '#F5F5F5' ? customization.textColor : '#FFF'}
                  fontWeight="bold"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize}
                </text>
              </g>
            );
          })}
          
          {/* Center golden circle - detailed */}
          <circle cx={centerX} cy={centerY} r="20" fill="#FFD700" stroke="#B8860B" strokeWidth="1" />
          <circle cx={centerX} cy={centerY} r="15" fill="#FFA500" />
          <circle cx={centerX} cy={centerY} r="10" fill="#FFD700" />
          
          {/* Pointer */}
          {/* Pointer - Top position pointing down */}
          <g transform={`translate(${centerX}, ${centerY - radius - 15})`}>
            <polygon
              points="-12,0 12,0 0,20"
              fill="#FFFFFF"
              stroke="#B8860B"
              strokeWidth="1"
            />
            <polygon
              points="-10,2 10,2 0,16"
              fill="#DC2626"
            />
          </g>
        </svg>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[12px] w-full max-w-5xl h-[80vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              Business Customization
            </h2>
            <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
              Customize your game page appearance and branding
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
          <div className="grid grid-cols-2 gap-6 p-6 h-full">
            {/* Left Column - Settings */}
            <div className="space-y-4 overflow-y-auto pr-2">
              {/* Logo Upload Section */}
              <div className="grid grid-cols-2 gap-4">
                {/* Logo Upload */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-4">
                  <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                    <Upload className="w-4 h-4 mr-2" />
                    Logo
                  </h3>
                  
                  <div className="space-y-3">
                    {/* Radio Options */}
                    <div className="space-y-2">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name="logoOption"
                          checked={useDefaultLogo}
                          onChange={() => setUseDefaultLogo(true)}
                          className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                        />
                        <span className="text-[#2d2d2d] text-[12px]">Use default company logo</span>
                      </label>
                      
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name="logoOption"
                          checked={!useDefaultLogo}
                          onChange={() => setUseDefaultLogo(false)}
                          className="w-3 h-3 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                        />
                        <span className="text-[#2d2d2d] text-[12px]">Upload custom logo</span>
                        <span className="text-[#6b7280] text-[9px] ml-2">PNG/JPG/SVG, min. 200x200px, max 2MB</span>
                      </label>
                    </div>

                    {/* Default Logo Preview */}
                    {useDefaultLogo && (
                      <div className="p-3 bg-white rounded-lg border border-gray-200">
                        <div className="flex items-center justify-center">
                          <img 
                            src={defaultLogoUrl} 
                            alt="Default Logo" 
                            className="h-12 w-auto object-contain"
                          />
                        </div>
                      </div>
                    )}

                    {/* Custom Logo Upload */}
                    {!useDefaultLogo && (
                      <div className="space-y-3">
                        {customization.logoPreview ? (
                          <div className="space-y-3">
                            <div className="p-3 bg-white rounded-lg border-2 border-dashed border-gray-300">
                              <img 
                                src={customization.logoPreview} 
                                alt="Custom Logo Preview" 
                                className="max-h-16 w-auto object-contain mx-auto"
                              />
                            </div>
                            <div className="flex space-x-2">
                              <Button
                                onClick={() => fileInputRef.current?.click()}
                                variant="outline"
                                className="flex-1 text-[11px] py-2 rounded-[25px]"
                              >
                                Change Logo
                              </Button>
                              <Button
                                onClick={handleResetToDefault}
                                variant="outline"
                                className="text-[#C4BAD9] border-[#C4BAD9] hover:bg-[#C4BAD9] hover:text-[#2d2d2d] text-[11px] py-2 rounded-[25px]"
                              >
                                Reset to Default
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-[#C4BAD9] transition-colors"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                            <p className="text-[#6b7280] text-[12px] mb-1">
                              Click to upload or drag & drop
                            </p>
                            <Button
                              variant="outline"
                              className="text-[11px] py-1 px-3 rounded-[25px]"
                            >
                              Upload
                            </Button>
                          </div>
                        )}
                        
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                        
                        {uploadError && (
                          <p className="text-red-600 text-[10px]">{uploadError}</p>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
                </Card>

                {/* Background Settings */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-3">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                      <Palette className="w-4 h-4 mr-2" />
                      Background
                    </h3>
                    
                    <div className="space-y-3">
                      {/* Color Picker */}
                      <div>
                        <label className="text-[#6b7280] text-[11px] block mb-1">Background Color</label>
                        <input
                          type="color"
                          value={customization.backgroundColor}
                          onChange={(e) => handleColorChange('backgroundColor', e.target.value)}
                          className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                        />
                      </div>
                      
                      {/* Hex Input */}
                      <div>
                        <label className="text-[#6b7280] text-[11px] block mb-1">Hex Code</label>
                        <input
                          type="text"
                          value={customization.backgroundColor}
                          onChange={(e) => {
                            const hex = e.target.value;
                            if (/^#([0-9A-F]{6}|[0-9A-F]{8})$/i.test(hex) || hex === '' || hex === '#') {
                              handleColorChange('backgroundColor', hex);
                            }
                          }}
                          className="w-full p-2 border border-gray-300 rounded text-[11px] font-mono"
                          placeholder="#FFFFFF"
                        />
                      </div>
                      
                      {/* Recent Colors */}
                      <div>
                        <label className="text-[#6b7280] text-[11px] block mb-2">Recent Colors</label>
                        <div className="flex space-x-1">
                          {recentColors.map((color, index) => (
                            <button
                              key={index}
                              onClick={() => handleColorChange('backgroundColor', color)}
                              className="w-6 h-6 rounded border-2 border-gray-300 hover:border-gray-400 transition-colors"
                              style={{ backgroundColor: color }}
                              title={color}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Color Settings */}
              <div className="grid grid-cols-2 gap-4">
                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-4 h-full">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                      Text Color
                    </h3>
                    
                    <div className="space-y-3 flex-1 flex flex-col">
                      <input
                        type="color"
                        value={customization.textColor}
                        onChange={(e) => handleColorChange('textColor', e.target.value)}
                        className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={customization.textColor}
                        onChange={(e) => {
                          const hex = e.target.value;
                          if (/^#([0-9A-F]{6}|[0-9A-F]{8})$/i.test(hex) || hex === '' || hex === '#') {
                            handleColorChange('textColor', hex);
                          }
                        }}
                        className="w-full p-2 border border-gray-300 rounded text-[11px] font-mono"
                        placeholder="#2d2d2d"
                      />
                      {/* Text Preview */}
                      <div className="flex items-center justify-center p-3 bg-white rounded border mt-auto">
                        <span 
                          className="text-[14px] font-medium"
                          style={{ color: customization.textColor }}
                        >
                          Aa
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gray-50 rounded-lg border border-gray-200">
                  <CardContent className="p-4 h-full">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                      Button Color
                    </h3>
                    
                    <div className="space-y-3 flex-1 flex flex-col">
                      <input
                        type="color"
                        value={customization.buttonColor}
                        onChange={(e) => handleColorChange('buttonColor', e.target.value)}
                        className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={customization.buttonColor}
                        onChange={(e) => {
                          const hex = e.target.value;
                          if (/^#([0-9A-F]{6}|[0-9A-F]{8})$/i.test(hex) || hex === '' || hex === '#') {
                            handleColorChange('buttonColor', hex);
                          }
                        }}
                        className="w-full p-2 border border-gray-300 rounded text-[11px] font-mono"
                        placeholder="#C4BAD9"
                      />
                      {/* Button Preview */}
                      <div className="flex items-center justify-center mt-auto">
                        <button 
                          className="px-4 py-2 rounded-[25px] text-[12px] font-medium text-white"
                          style={{ backgroundColor: customization.buttonColor }}
                        >
                          Button
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Right Column - Preview */}
            <div className="flex flex-col h-full">
              <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
                <Eye className="w-5 h-5 mr-2" />
                Live Preview
              </h3>
              
              {/* Wheel Preview with Custom Background */}
              <div 
                className="flex-1 flex items-center justify-center rounded-lg border-2 border-gray-200 relative overflow-hidden"
                style={{ backgroundColor: customization.backgroundColor }}
              >
                {/* Centered Wheel */}
                <div className="flex flex-col items-center">
                 {/* Logo Display - Centered Above Wheel */}
                 {(useDefaultLogo || customization.logoPreview) && (
                   <div className="mb-4">
                     <img 
                       src={useDefaultLogo ? defaultLogoUrl : customization.logoPreview} 
                       alt="Logo" 
                        className="h-8 w-auto object-contain opacity-90"
                     />
                   </div>
                 )}
                 
                  {/* Banner Display - Above Logo */}
                  {customization.bannerPreview && (
                    <div className="w-full h-20 mb-3 rounded-lg overflow-hidden">
                      <img 
                        src={customization.bannerPreview} 
                        alt="Business Banner" 
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  
                  {renderWheelPreview()}
                  
                  {/* Sample Game Elements */}
                  <div className="mt-4 text-center">
                    <h4 
                      className="text-sm font-bold mb-2"
                      style={{ color: customization.textColor }}
                    >
                      {businessData?.name || "Your Business"}
                    </h4>
                    <p 
                      className="text-xs mb-3"
                      style={{ color: customization.textColor }}
                    >
                      Spin & Win Amazing Prizes!
                    </p>
                    <button 
                      className="px-4 py-1 rounded-[25px] font-medium text-white shadow-lg text-xs"
                      style={{ backgroundColor: customization.buttonColor }}
                    >
                      SPIN NOW!
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button
            onClick={handleResetCustomization}
            variant="outline"
           className="text-[#6b7280] border-gray-300 hover:bg-gray-50 rounded-[25px]"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset to Default
          </Button>
          
          <div className="flex items-center space-x-3">
            <Button
              onClick={onClose}
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50 rounded-[25px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveCustomization}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 rounded-[25px]"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Customization
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};