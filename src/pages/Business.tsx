import React, { useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { useLanguage } from "../contexts/LanguageContext";
import { BuildingIcon, MapPinIcon, PhoneIcon, GlobeIcon, EditIcon, Palette } from "lucide-react";

export const Business = (): JSX.Element => {
  const { t } = useLanguage();
  const [businessInfo, setBusinessInfo] = useState({
    name: "Restaurant Le Gourmet",
    address: "123 Rue de la Paix, 75001 Paris, France",
    phone: "+33 1 42 86 87 88",
    website: "www.legourmet-paris.com",
    email: "contact@legourmet-paris.com",
    description: "Authentic French cuisine in the heart of Paris. Experience fine dining with traditional recipes passed down through generations.",
    category: "Restaurant",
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

        <Card className="bg-white rounded-[15px] border-0">
          <CardContent className="p-6 h-full overflow-y-auto">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
              <MapPinIcon className="w-5 h-5 mr-2" />
              Contact Information
            </h3>
            
            <div className="space-y-4">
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
                Connection Status
              </p>
              <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                Connect to sync your business information automatically
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-orange-500 rounded-full" />
              <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-medium">
                Not Connected
              </span>
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-[#D8BFD8]">
            <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
              Click "Connect to GMB" above to automatically sync your business information with Google My Business.
            </p>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
};