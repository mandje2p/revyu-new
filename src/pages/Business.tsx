import React, { useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { useLanguage } from "../contexts/LanguageContext";
import { BuildingIcon, MapPinIcon, PhoneIcon, GlobeIcon, EditIcon, Upload, X, CheckCircle } from "lucide-react";

export const Business = (): JSX.Element => {
  const { t } = useLanguage();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [uploadError, setUploadError] = useState("");
  const [isGMBConnected, setIsGMBConnected] = useState(false);
  const [gmb, setGMB] = useState({
    connected: false,
    businessName: "",
    address: "",
    phone: "",
    website: "",
    autoLogo: false
  });
  
  const [businessInfo, setBusinessInfo] = useState({
    name: "Restaurant Le Gourmet",
    address: "123 Rue de la Paix, 75001 Paris, France",
    phone: "+33 1 42 86 87 88",
    website: "www.legourmet-paris.com",
    email: "contact@legourmet-paris.com",
    description: "Authentic French cuisine in the heart of Paris. Experience fine dining with traditional recipes passed down through generations.",
    category: "Restaurant",
    defaultLogo: "/revyulogo.png",
    hours: {
      monday: "12:00 - 14:30, 19:00 - 22:30",
      tuesday: "12:00 - 14:30, 19:00 - 22:30",
      wednesday: "12:00 - 14:30, 19:00 - 22:30",
      thursday: "12:00 - 14:30, 19:00 - 22:30",
      friday: "12:00 - 14:30, 19:00 - 23:00",
      saturday: "12:00 - 14:30, 19:00 - 23:00",
      sunday: "Closed",
    },
  });

  const [isEditing, setIsEditing] = useState(false);

  // Handle logo upload
  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError("Veuillez télécharger un fichier image valide (JPEG, PNG, SVG, ou WebP)");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("La taille du fichier doit être inférieure à 5MB");
      return;
    }

    setUploadError("");
    setLogoFile(file);
    
    // Create preview URL
    const reader = new FileReader();
    reader.onload = (e) => {
      setLogoPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle GMB connection
  const handleGMBConnect = () => {
    // Simulate GMB connection
    setIsGMBConnected(true);
    setGMB({
      connected: true,
      businessName: "Restaurant Le Gourmet",
      address: "123 Rue de la Paix, 75001 Paris, France",
      phone: "+33 1 42 86 87 88",
      website: "www.legourmet-paris.com",
      autoLogo: true
    });
    
    // Update business info with GMB data
    setBusinessInfo(prev => ({
      ...prev,
      name: "Restaurant Le Gourmet",
      address: "123 Rue de la Paix, 75001 Paris, France",
      phone: "+33 1 42 86 87 88",
      website: "www.legourmet-paris.com"
    }));
  };

  // Handle logo removal
  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview("");
    setUploadError("");
  };

  // Get current logo to display
  const getCurrentLogo = () => {
    if (logoPreview) return logoPreview;
    if (gmb.connected && gmb.autoLogo) return businessInfo.defaultLogo;
    return businessInfo.defaultLogo;
  };

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] rounded-[25px] shadow-xl p-6">
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
              {t('business.title')}
            </h1>
            <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
              {t('business.subtitle')}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm">
              Connect to GMB
            </Button>
            <Button 
              onClick={() => setIsEditing(!isEditing)}
              className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm"
            >
              <EditIcon className="w-4 h-4 mr-2" />
              Edit
            </Button>
        </div>
      </div>
    </header>

      <div className="grid grid-cols-2 gap-6 mb-8 h-[280px]">
        {/* Logo Upload Section */}
        <Card className="bg-white rounded-[15px] border-0">
          <CardContent className="p-6 h-full overflow-y-auto">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
              <Upload className="w-5 h-5 mr-2" />
              Logo de l'entreprise
            </h3>
            
            {/* Current Logo Display */}
            <div className="mb-4">
              <div className="w-full h-32 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center">
                {getCurrentLogo() ? (
                  <img 
                    src={getCurrentLogo()} 
                    alt="Logo de l'entreprise" 
                    className="max-h-24 w-auto object-contain"
                  />
                ) : (
                  <div className="text-center">
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-500 text-[12px]">Aucun logo</p>
                  </div>
                )}
              </div>
            </div>

            {/* Upload Controls */}
            <div className="space-y-3">
              <div className="flex space-x-2">
                <label className="flex-1">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/svg+xml,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <Button
                    as="span"
                    variant="outline"
                    className="w-full cursor-pointer border-gray-300 hover:bg-gray-50"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {logoPreview ? 'Changer' : 'Télécharger'}
                  </Button>
                </label>
                
                {logoPreview && (
                  <Button
                    onClick={handleRemoveLogo}
                    variant="outline"
                    className="text-red-600 border-red-300 hover:bg-red-50"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
              
              {uploadError && (
                <p className="text-red-600 text-[12px]">{uploadError}</p>
              )}
              
              <p className="text-[#6b7280] text-[11px]">
                Formats acceptés: JPEG, PNG, SVG, WebP (max 5MB)
              </p>
              
              {gmb.connected && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 text-blue-600" />
                    <span className="text-blue-800 text-[12px] font-medium">
                      GMB connecté - Logo modifiable manuellement
                    </span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white rounded-[15px] border-0">
          <CardContent className="p-6 h-full overflow-y-auto">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
              <BuildingIcon className="w-5 h-5 mr-2" />
              Basic Information
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                  Business Name
                </label>
                {isEditing ? (
                  <input 
                    type="text" 
                    value={businessInfo.name}
                    className="w-full p-3 border border-[#e0e0e0] rounded-lg text-[#595959] text-[14px] focus:ring-2 focus:ring-[#ffac00] focus:border-transparent"
                    onChange={(e) => setBusinessInfo({...businessInfo, name: e.target.value})}
                  />
                ) : (
                  <div className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-medium">
                    {businessInfo.name}
                  </div>
                )}
              </div>
              
              <div>
                <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                  Category
                </label>
                {isEditing ? (
                  <input 
                    type="text" 
                    value={businessInfo.category}
                    className="w-full p-3 border border-[#e0e0e0] rounded-lg text-[#595959] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    onChange={(e) => setBusinessInfo({...businessInfo, category: e.target.value})}
                  />
                ) : (
                  <div className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-medium">
                    {businessInfo.category}
                  </div>
                )}
              </div>
              
              <div>
                <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                  Description
                </label>
                {isEditing ? (
                  <textarea 
                    value={businessInfo.description}
                    rows={3}
                    className="w-full p-3 border border-[#e0e0e0] rounded-lg text-[#595959] text-[14px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    onChange={(e) => setBusinessInfo({...businessInfo, description: e.target.value})}
                  />
                ) : (
                  <div className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                    {businessInfo.description}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white rounded-[15px] border-0 col-span-2">
          <CardContent className="p-6 h-full overflow-y-auto">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
              <MapPinIcon className="w-5 h-5 mr-2" />
              Contact Information
            </h3>
            
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center space-x-3">
                <MapPinIcon className="w-4 h-4 text-[#aeafae]" />
                {isEditing ? (
                  <input 
                    type="text" 
                    value={businessInfo.address}
                    className="flex-1 p-2 border border-[#e0e0e0] rounded text-[#595959] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    onChange={(e) => setBusinessInfo({...businessInfo, address: e.target.value})}
                  />
                ) : (
                  <div className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                    {businessInfo.address}
                  </div>
                )}
              </div>
              
              <div className="flex items-center space-x-3">
                <PhoneIcon className="w-4 h-4 text-[#aeafae]" />
                {isEditing ? (
                  <input 
                    type="text" 
                    value={businessInfo.phone}
                    className="flex-1 p-2 border border-[#e0e0e0] rounded text-[#595959] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    onChange={(e) => setBusinessInfo({...businessInfo, phone: e.target.value})}
                  />
                ) : (
                  <div className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                    {businessInfo.phone}
                  </div>
                )}
              </div>
              
              <div className="flex items-center space-x-3">
                <GlobeIcon className="w-4 h-4 text-[#aeafae]" />
                {isEditing ? (
                  <input 
                    type="text" 
                    value={businessInfo.website}
                    className="flex-1 p-2 border border-[#e0e0e0] rounded text-[#595959] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    onChange={(e) => setBusinessInfo({...businessInfo, website: e.target.value})}
                  />
                ) : (
                  <div className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                    {businessInfo.website}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      

      <Card className="bg-white rounded-[22px] h-[120px] mb-8 border-0">
        <CardContent className="p-6">
          <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
            Google My Business Integration
          </h3>
          
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-1">
                Statut de connexion
              </p>
              <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                {isGMBConnected 
                  ? "Connecté - Informations synchronisées automatiquement"
                  : "Connectez-vous pour synchroniser automatiquement les informations"
                }
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${isGMBConnected ? 'bg-green-500' : 'bg-orange-500'}`} />
              <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-medium">
                {isGMBConnected ? 'Connecté' : 'Non connecté'}
              </span>
              {!isGMBConnected && (
                <Button
                  onClick={handleGMBConnect}
                  className="ml-4 bg-[#4285F4] hover:bg-[#3367D6] text-white px-4 py-2 rounded-lg text-[12px]"
                >
                  Connecter GMB
                </Button>
              )}
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-[#D8BFD8]">
            {isGMBConnected ? (
              <div className="flex items-center justify-between">
                <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                  ✅ Informations synchronisées avec Google My Business. Le logo peut être modifié manuellement.
                </p>
                <Button
                  onClick={() => setIsGMBConnected(false)}
                  variant="outline"
                  className="text-red-600 border-red-300 hover:bg-red-50 text-[12px] px-3 py-1"
                >
                  Déconnecter
                </Button>
              </div>
            ) : (
              <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                Cliquez sur "Connecter GMB" pour synchroniser automatiquement vos informations avec Google My Business.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
};