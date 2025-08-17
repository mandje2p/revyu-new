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
  const [customization, setCustomization] = useState({
    logo: null as File | null,
    logoPreview: "",
    backgroundColor: "#ffffff",
    gradientEnabled: true,
    gradientColor1: "#C4BAD9",
    gradientColor2: "#8BC34A",
    gradientDirection: "to-b",
    textColor: "#2d2d2d",
    accentColor: "#C4BAD9",
  });

  const [uploadError, setUploadError] = useState("");
  const [previewMode, setPreviewMode] = useState(false);

  const gradientDirections = [
    { value: "to-b", label: "Top to Bottom", preview: "↓" },
    { value: "to-t", label: "Bottom to Top", preview: "↑" },
    { value: "to-r", label: "Left to Right", preview: "→" },
    { value: "to-l", label: "Right to Left", preview: "←" },
    { value: "to-br", label: "Top-Left to Bottom-Right", preview: "↘" },
    { value: "to-bl", label: "Top-Right to Bottom-Left", preview: "↙" },
    { value: "to-tr", label: "Bottom-Left to Top-Right", preview: "↗" },
    { value: "to-tl", label: "Bottom-Right to Top-Left", preview: "↖" },
  ];


  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError("Please upload a valid image file (JPEG, PNG, SVG, or WebP)");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("File size must be less than 5MB");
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

  const handleSaveCustomization = () => {
    // In a real application, this would save to backend
    console.log("Saving customization:", customization);
    // Show success message or close modal
    onClose();
  };

  const handleResetCustomization = () => {
    setCustomization({
      logo: null,
      logoPreview: "",
      backgroundColor: "#ffffff",
      gradientEnabled: false,
      gradientColor1: "#C0FF3C",
      gradientColor2: "#8BC34A",
      gradientDirection: "to-br",
      textColor: "#2d2d2d",
      accentColor: "#C0FF3C",
    });
    setUploadError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getBackgroundStyle = () => {
    if (customization.gradientEnabled) {
      return {
        background: `linear-gradient(${customization.gradientDirection}, ${customization.gradientColor1}, ${customization.gradientColor2})`
      };
    }
    return {
      backgroundColor: customization.backgroundColor
    };
  };

  const renderPreview = () => {
    return (
      <div 
        className="w-full h-64 rounded-lg border-2 border-gray-200 flex flex-col items-center justify-center relative overflow-hidden"
        style={getBackgroundStyle()}
      >
        {/* Logo */}
        {customization.logoPreview && (
          <div className="absolute top-4 left-4">
            <img 
              src={customization.logoPreview} 
              alt="Logo" 
              className="h-12 w-auto object-contain"
            />
          </div>
        )}
        
        {/* Sample Game Content */}
        <div className="text-center">
          <h3 
            className="text-2xl font-bold mb-2"
            style={{ color: customization.textColor }}
          >
            {businessData?.name || "Your Business"}
          </h3>
          <p 
            className="text-lg mb-4"
            style={{ color: customization.textColor }}
          >
            Spin & Win Amazing Prizes!
          </p>
          
          {/* Sample Wheel */}
          <div className="w-24 h-24 rounded-full border-4 mx-auto mb-4 flex items-center justify-center"
               style={{ borderColor: customization.accentColor, backgroundColor: 'white' }}>
            <div className="text-sm font-bold" style={{ color: customization.textColor }}>
              WHEEL
            </div>
          </div>
          
          {/* Sample Button */}
          <button 
            className="px-6 py-2 rounded-lg font-medium text-white"
            style={{ backgroundColor: customization.accentColor }}
          >
            SPIN NOW!
          </button>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[12px] w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl">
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
          <div className="flex items-center space-x-3">
            <Button
              onClick={() => setPreviewMode(!previewMode)}
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              <Eye className="w-4 h-4 mr-2" />
              {previewMode ? 'Edit' : 'Preview'}
            </Button>
            <Button 
              variant="outline" 
              onClick={onClose}
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              Close
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden max-h-[calc(90vh-140px)]">
          {previewMode ? (
            /* Full Preview Mode */
            <div className="h-full p-4">
              <div className="h-full" style={getBackgroundStyle()}>
                <div className="h-full flex flex-col items-center justify-center relative">
                  {customization.logoPreview && (
                    <div className="absolute top-6 left-6">
                      <img 
                        src={customization.logoPreview} 
                        alt="Logo" 
                        className="h-12 w-auto object-contain"
                      />
                    </div>
                  )}
                  
                  <div className="text-center">
                    <h1 
                      className="text-3xl font-bold mb-3"
                      style={{ color: customization.textColor }}
                    >
                      {/* Logo Preview Above Company Name */}
                      {customization.logoPreview && (
                        <div className="mb-4">
                          <img 
                            src={customization.logoPreview} 
                            alt="Logo Preview" 
                            className="h-16 w-auto object-contain mx-auto"
                          />
                        </div>
                      )}
                      {businessData?.name || "Your Business"}
                    </h1>
                    <p 
                      className="text-lg mb-6"
                      style={{ color: customization.textColor }}
                    >
                      Spin the Wheel & Win Amazing Prizes!
                    </p>
                    
                    {/* Large Sample Wheel */}
                    <div className="w-32 h-32 rounded-full border-6 mx-auto mb-6 flex items-center justify-center bg-white shadow-xl"
                         style={{ borderColor: customization.accentColor }}>
                      <div className="text-lg font-bold" style={{ color: customization.textColor }}>
                        SPIN WHEEL
                      </div>
                    </div>
                    
                    <button 
                      className="px-8 py-3 rounded-lg font-bold text-lg text-white shadow-lg hover:shadow-xl transition-shadow"
                      style={{ backgroundColor: customization.accentColor }}
                    >
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C4BAD9]"></div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Edit Mode */
            <div className="grid grid-cols-2 gap-6 p-4 h-full overflow-y-auto">
              {/* Left Column - Settings */}
              <div className="space-y-4">
                {/* Logo Upload */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200 h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                      <Upload className="w-5 h-5 mr-2" />
                      Logo Upload
                    </h3>
                    
                    {customization.logoPreview ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center p-3 bg-white rounded-lg border-2 border-dashed border-gray-300">
                          <img 
                            src={customization.logoPreview} 
                            alt="Logo Preview" 
                            className="max-h-16 w-auto object-contain"
                          />
                        </div>
                        <div className="flex space-x-2">
                          <Button
                            onClick={() => fileInputRef.current?.click()}
                            variant="outline"
                            className="flex-1"
                          >
                            Change Logo
                          </Button>
                          <Button
                            onClick={handleRemoveLogo}
                            variant="outline"
                            className="text-red-600 border-red-300 hover:bg-red-50"
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-[#C4BAD9] transition-colors"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                        <p className="text-[#6b7280] text-[14px] mb-2">
                          Click to upload your logo
                        </p>
                        <p className="text-[#aeafae] text-[12px]">
                          JPEG, PNG, SVG, WebP (max 5MB)
                        </p>
                      </div>
                    )}
                    
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/svg+xml,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    
                    {uploadError && (
                      <p className="text-red-600 text-[12px] mt-2">{uploadError}</p>
                    )}
                  </CardContent>
                </Card>

                {/* Background Settings */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200 h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                      <Palette className="w-5 h-5 mr-2" />
                      Background Settings
                    </h3>
                    
                    {/* Gradient Toggle */}
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-[#2d2d2d] text-[14px] font-medium">
                        Enable Gradient
                      </label>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={customization.gradientEnabled}
                          className="sr-only peer"
                          onChange={(e) => setCustomization(prev => ({
                            ...prev,
                            gradientEnabled: e.target.checked
                          }))}
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C0FF3C]"></div>
                      </label>
                    </div>
                    
                    {customization.gradientEnabled ? (
                      <div className="space-y-3">
                        {/* Gradient Colors */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[#6b7280] text-[12px] block mb-2">Color 1</label>
                            <input
                              type="color"
                              value={customization.gradientColor1}
                              onChange={(e) => setCustomization(prev => ({
                                ...prev,
                                gradientColor1: e.target.value
                              }))}
                              className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="text-[#6b7280] text-[12px] block mb-2">Color 2</label>
                            <input
                              type="color"
                              value={customization.gradientColor2}
                              onChange={(e) => setCustomization(prev => ({
                                ...prev,
                                gradientColor2: e.target.value
                              }))}
                              className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                            />
                          </div>
                        </div>
                        
                        {/* Gradient Direction */}
                        <div>
                          <label className="text-[#6b7280] text-[12px] block mb-2">Direction</label>
                          <div className="grid grid-cols-4 gap-1">
                            {gradientDirections.map((direction) => (
                              <button
                                key={direction.value}
                                onClick={() => setCustomization(prev => ({
                                  ...prev,
                                  gradientDirection: direction.value
                                }))}
                                className={`p-1 rounded border text-center text-xs transition-colors ${
                                  customization.gradientDirection === direction.value
                                    ? 'border-[#C4BAD9] bg-[#C4BAD9] text-[#2d2d2d]'
                                    : 'border-gray-300 hover:border-[#C0FF3C]'
                                }`}
                                title={direction.label}
                              >
                                {direction.preview}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[#6b7280] text-[12px] block mb-2">Background Color</label>
                        <div className="space-y-2">
                          <input
                            type="color"
                            value={customization.backgroundColor}
                            onChange={(e) => setCustomization(prev => ({
                              ...prev,
                              backgroundColor: e.target.value
                            }))}
                            className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                          />
                          
                          {/* Hex Input Field */}
                          <div>
                            <label className="text-[#6b7280] text-[11px] block mb-1">Hex Code</label>
                            <input
                              type="text"
                              value={customization.backgroundColor}
                              onChange={(e) => {
                                const hex = e.target.value;
                                if (/^#[0-9A-F]{6}$/i.test(hex) || hex === '') {
                                  setCustomization(prev => ({
                                    ...prev,
                                    backgroundColor: hex
                                  }));
                                }
                              }}
                              className="w-full p-2 border border-gray-300 rounded text-[12px] font-mono"
                              placeholder="#FFFFFF"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Color Settings */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200 h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3">
                      Color Settings
                    </h3>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[#6b7280] text-[12px] block mb-2">Text Color</label>
                        <div className="space-y-2">
                          <input
                            type="color"
                            value={customization.textColor}
                            onChange={(e) => setCustomization(prev => ({
                              ...prev,
                              textColor: e.target.value
                            }))}
                            className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={customization.textColor}
                            onChange={(e) => {
                              const hex = e.target.value;
                              if (/^#[0-9A-F]{6}$/i.test(hex) || hex === '') {
                                setCustomization(prev => ({
                                  ...prev,
                                  textColor: hex
                                }));
                              }
                            }}
                            className="w-full p-1 border border-gray-300 rounded text-[10px] font-mono"
                            placeholder="#2d2d2d"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[#6b7280] text-[12px] block mb-2">Accent Color</label>
                        <div className="space-y-2">
                          <input
                            type="color"
                            value={customization.accentColor}
                            onChange={(e) => setCustomization(prev => ({
                              ...prev,
                              accentColor: e.target.value
                            }))}
                            className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={customization.accentColor}
                            onChange={(e) => {
                              const hex = e.target.value;
                              if (/^#[0-9A-F]{6}$/i.test(hex) || hex === '') {
                                setCustomization(prev => ({
                                  ...prev,
                                  accentColor: hex
                                }));
                              }
                            }}
                            className="w-full p-1 border border-gray-300 rounded text-[10px] font-mono"
                            placeholder="#C4BAD9"
                          />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Preview */}
              <div className="space-y-4">
                <Card className="bg-gray-50 rounded-lg border border-gray-200 h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#2d2d2d] text-[14px] font-semibold mb-3 flex items-center">
                      <Eye className="w-5 h-5 mr-2" />
                      Live Preview
                    </h3>
                    {renderPreview()}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <Button
            onClick={handleResetCustomization}
            variant="outline"
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset to Default
          </Button>
          
          <div className="flex items-center space-x-3">
            <Button
              onClick={onClose}
              variant="outline"
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveCustomization}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6"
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