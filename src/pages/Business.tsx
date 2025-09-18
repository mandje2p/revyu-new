import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { Building2, Phone, Mail, Globe, MapPin, Edit3, Save, X, Check, AlertCircle, Upload, Link, Image, Palette, Trash2 } from 'lucide-react';
import { BusinessCustomization } from '../components/BusinessCustomization/BusinessCustomization';

export default function Business() {
  const { t } = useLanguage();
  const { availableLanguages } = useLanguage();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string>('');
  const [uploadError, setUploadError] = useState('');
  const [bannerUploadError, setBannerUploadError] = useState('');
  const [businessInfo, setBusinessInfo] = useState({
    name: 'Mon Entreprise',
    category: 'Restaurant',
    phone: '+33 1 23 45 67 89',
    address: '123 Rue de la Paix, 75001 Paris',
    website: 'https://monentreprise.fr',
    email: 'contact@monentreprise.fr',
    description: 'Description de votre entreprise...',
    directReviewLink: '',
    defaultLanguage: 'fr' as 'en' | 'fr' | 'es'
  });

  const handleSave = () => {
    setIsEditing(false);
    // Here you would typically save to backend
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset to original values if needed
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Veuillez télécharger un fichier image valide (PNG, JPG, SVG)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('La taille du fichier doit être inférieure à 5MB');
      return;
    }

    setUploadError('');
    setLogoFile(file);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setLogoPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      setBannerUploadError('Veuillez télécharger un fichier image valide (PNG, JPG)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setBannerUploadError('La taille du fichier doit être inférieure à 5MB');
      return;
    }

    setBannerUploadError('');
    setBannerFile(file);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setBannerPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    setUploadError('');
  };

  const removeBanner = () => {
    setBannerFile(null);
    setBannerPreview('');
    setBannerUploadError('');
  };

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-theme-gradient rounded-[25px] shadow-xl p-6">
        {/* Header */}
        <header className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
                {t('business.title')}
              </h1>
              <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                {t('business.subtitle')}
              </p>
            </div>
            <div className="flex items-center justify-end">
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm flex items-center space-x-2"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Modifier</span>
                </button>
              ) : (
                <div className="flex items-center space-x-3">
                  <button
                    onClick={handleSave}
                    className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm flex items-center space-x-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Sauvegarder</span>
                  </button>
                  <button
                    onClick={handleCancel}
                    className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm flex items-center space-x-2"
                  >
                    <X className="w-4 h-4" />
                    <span>Annuler</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="space-y-6">



          {/* Company Information Block */}
          <div className="bg-white rounded-[15px] border border-[#e0e0e0] h-fit">
            <div className="p-6">
              <h2 className="text-[#595959] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-6 flex items-center">
                <Building2 className="w-5 h-5 mr-2" />
                Informations de l'Entreprise
              </h2>
              
              <div className="space-y-4">
                {/* Company Name */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Nom de l'Entreprise
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={businessInfo.name}
                      onChange={(e) => setBusinessInfo({...businessInfo, name: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Nom de votre entreprise"
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px]">
                      {businessInfo.name}
                    </div>
                  )}
                </div>

                {/* Company Address */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Adresse de l'Entreprise
                  </label>
                  {isEditing ? (
                    <textarea
                      value={businessInfo.address}
                      onChange={(e) => setBusinessInfo({...businessInfo, address: e.target.value})}
                      rows={2}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Adresse complète de votre entreprise"
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px]">
                      {businessInfo.address}
                    </div>
                  )}
                </div>
                {/* Phone Number */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Numéro de Téléphone
                  </label>
                  {isEditing ? (
                    <input
                      type="tel"
                      value={businessInfo.phone}
                      onChange={(e) => setBusinessInfo({...businessInfo, phone: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="+33 1 23 45 67 89"
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px] flex items-center">
                      <Phone className="w-4 h-4 mr-2 text-[#6b7280]" />
                      {businessInfo.phone}
                    </div>
                  )}
                </div>

                {/* Company Logo */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    {t('business.logoRequirements')}
                  </label>
                  
                  {/* Logo Requirements Notice */}
                  <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-blue-700 text-[11px] font-medium flex items-center">
                      <Image className="w-3 h-3 mr-1" />
                      {t('business.logoRequirementsDesc')}
                    </p>
                    <p className="text-blue-600 text-[10px] mt-1">
                      {t('business.logoFormatNote')}
                    </p>
                  </div>
                  
                  {isEditing ? (
                    <div>
                      {logoPreview ? (
                        <div className="space-y-3">
                          <div className="w-full h-24 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                            <img 
                              src={logoPreview} 
                              alt="Logo Preview" 
                              className="max-h-20 max-w-full object-contain"
                            />
                          </div>
                          <div className="flex space-x-2">
                            <label className="flex-1 bg-theme-primary hover:bg-theme-primary-hover text-theme-text px-3 py-2 rounded-lg cursor-pointer text-center transition-colors text-[12px] font-medium">
                              <Upload className="w-3 h-3 inline mr-1" />
                              Changer
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                                onChange={handleLogoUpload}
                                className="hidden"
                              />
                            </label>
                            <button
                              onClick={removeLogo}
                              className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-[12px] font-medium"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="w-full h-24 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#C4BAD9] transition-colors">
                          <Upload className="w-6 h-6 text-gray-400 mb-1" />
                          <span className="text-[12px] text-gray-600">Télécharger logo</span>
                          <span className="text-[10px] text-gray-400">PNG avec fond transparent (450x450px)</span>
                          <span className="text-[9px] text-gray-400">PNG, JPG, SVG (max 5MB)</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                      
                      {uploadError && (
                        <p className="text-red-600 text-[11px] mt-1 flex items-center">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          {uploadError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg">
                      {logoPreview ? (
                        <img 
                          src={logoPreview} 
                          alt="Company Logo" 
                          className="h-16 w-auto object-contain"
                        />
                      ) : (
                        <div className="flex items-center text-[#6b7280] text-[14px]">
                          <Image className="w-4 h-4 mr-2" />
                          Aucun logo téléchargé
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Company Banner */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Bannière de Jeu
                  </label>
                  
                  {/* Banner Requirements Notice */}
                  <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                    <p className="text-purple-700 text-[11px] font-medium flex items-center">
                      <Image className="w-3 h-3 mr-1" />
                      Bannière affichée en haut du jeu (optionnel)
                    </p>
                    <p className="text-purple-600 text-[10px] mt-1">
                      Format recommandé : 1200x300px, JPG/PNG (max 5MB)
                    </p>
                  </div>
                  
                  {isEditing ? (
                    <div>
                      {bannerPreview ? (
                        <div className="space-y-3">
                          <div className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center overflow-hidden">
                            <img 
                              src={bannerPreview} 
                              alt="Banner Preview" 
                              className="max-h-full max-w-full object-cover"
                            />
                          </div>
                          <div className="flex space-x-2">
                            <label className="flex-1 bg-theme-primary hover:bg-theme-primary-hover text-theme-text px-3 py-2 rounded-lg cursor-pointer text-center transition-colors text-[12px] font-medium">
                              <Upload className="w-3 h-3 inline mr-1" />
                              Changer
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/jpg"
                                onChange={handleBannerUpload}
                                className="hidden"
                              />
                            </label>
                            <button
                              onClick={removeBanner}
                              className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-[12px] font-medium"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#C4BAD9] transition-colors">
                          <Upload className="w-6 h-6 text-gray-400 mb-1" />
                          <span className="text-[12px] text-gray-600">Télécharger bannière</span>
                          <span className="text-[10px] text-gray-400">Format recommandé : 1200x300px</span>
                          <span className="text-[9px] text-gray-400">PNG, JPG (max 5MB)</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/jpg"
                            onChange={handleBannerUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                      
                      {bannerUploadError && (
                        <p className="text-red-600 text-[11px] mt-1 flex items-center">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          {bannerUploadError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg">
                      {bannerPreview ? (
                        <img 
                          src={bannerPreview} 
                          alt="Company Banner" 
                          className="h-20 w-full object-cover rounded"
                        />
                      ) : (
                        <div className="flex items-center text-[#6b7280] text-[14px]">
                          <Image className="w-4 h-4 mr-2" />
                          Aucune bannière téléchargée
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {/* Default Language Setting */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    {t('business.defaultLanguage')}
                  </label>
                  <p className="text-[#9ca3af] text-[10px] mb-3">
                    {t('business.defaultLanguageDesc')}
                  </p>
                  {isEditing ? (
                    <select
                      value={businessInfo.defaultLanguage}
                      onChange={(e) => setBusinessInfo({...businessInfo, defaultLanguage: e.target.value as 'en' | 'fr' | 'es'})}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    >
                      {availableLanguages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.flag} {lang.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px] flex items-center">
                      <span className="mr-2">
                        {availableLanguages.find(lang => lang.code === businessInfo.defaultLanguage)?.flag}
                      </span>
                      {availableLanguages.find(lang => lang.code === businessInfo.defaultLanguage)?.name}
                    </div>
                  )}
                </div>

                {/* Direct Review Link */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Lien Direct pour Avis
                  </label>
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="url"
                        value={businessInfo.directReviewLink}
                        onChange={(e) => setBusinessInfo({...businessInfo, directReviewLink: e.target.value})}
                        className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        placeholder="https://g.page/r/YOUR_BUSINESS_ID/review"
                      />
                      <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 relative">
                        <h4 className="font-semibold text-blue-800 mb-2 text-[12px]">Comment obtenir votre lien d'avis :</h4>
                        <button
                          onClick={() => navigate('/faq')}
                          className="absolute top-2 right-2 bg-theme-primary hover:bg-theme-primary-hover text-theme-text text-[10px] px-2 py-1 rounded-[25px] font-medium transition-colors"
                        >
                          voir vidéo tutorial
                        </button>
                        <ol className="text-[11px] text-blue-700 space-y-1 list-decimal list-inside">
                          <li>Allez sur Google My Business</li>
                          <li>Sélectionnez votre entreprise</li>
                          <li>Cliquez sur "Obtenir plus d'avis"</li>
                          <li>Copiez le lien de partage</li>
                        </ol>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg">
                      {businessInfo.directReviewLink ? (
                        <div className="flex items-center text-[#2d2d2d] text-[14px]">
                          <Link className="w-4 h-4 mr-2 text-[#6b7280]" />
                          <span className="truncate">{businessInfo.directReviewLink}</span>
                        </div>
                      ) : (
                        <div className="flex items-center text-[#6b7280] text-[14px]">
                          <Link className="w-4 h-4 mr-2" />
                          Aucun lien configuré
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}