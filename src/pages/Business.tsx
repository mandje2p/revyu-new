import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { Building2, Phone, Mail, Globe, MapPin, Edit3, Save, X, Check, AlertCircle, Upload, Link, Image } from 'lucide-react';

export default function Business() {
  const { t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [uploadError, setUploadError] = useState('');
  const [businessInfo, setBusinessInfo] = useState({
    name: 'Mon Entreprise',
    category: 'Restaurant',
    phone: '+33 1 23 45 67 89',
    address: '123 Rue de la Paix, 75001 Paris',
    website: 'https://monentreprise.fr',
    email: 'contact@monentreprise.fr',
    description: 'Description de votre entreprise...'
  });

  const handleSave = () => {
    setIsEditing(false);
    // Here you would typically save to backend
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset to original values if needed
  };

  const handleGMBConnection = async () => {
    setIsConnecting(true);
    try {
      // Simulate GMB connection process
      await new Promise(resolve => setTimeout(resolve, 2000));
      setIsConnected(!isConnected);
    } catch (error) {
      console.error('GMB connection failed:', error);
    } finally {
      setIsConnecting(false);
    }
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

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    setUploadError('');
  };

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] rounded-[25px] shadow-xl p-6">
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
            <div className="flex items-center space-x-3">
              <button
                onClick={handleGMBConnection}
                disabled={isConnecting}
                className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center space-x-2"
              >
                <Link className="w-4 h-4" />
                <span>
                  {isConnecting ? 'Connexion...' : isConnected ? 'Déconnecter GMB' : 'Connecter GMB'}
                </span>
              </button>
            </div>
          </div>
        </header>

        <div className="space-y-6">
          {/* Company Logo Upload Section */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                <Image className="w-5 h-5 mr-2" />
                Logo de l'Entreprise
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Logo Upload Area */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Télécharger le Logo
                </label>
                
                {logoPreview ? (
                  <div className="space-y-3">
                    <div className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                      <img 
                        src={logoPreview} 
                        alt="Logo Preview" 
                        className="max-h-28 max-w-full object-contain"
                      />
                    </div>
                    <div className="flex space-x-2">
                      <label className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg cursor-pointer text-center transition-colors">
                        <Upload className="w-4 h-4 inline mr-2" />
                        Changer le Logo
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                      <button
                        onClick={removeLogo}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="w-full h-32 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 transition-colors">
                    <Upload className="w-8 h-8 text-gray-400 mb-2" />
                    <span className="text-sm text-gray-600">Cliquez pour télécharger</span>
                    <span className="text-xs text-gray-400">PNG, JPG, SVG (max 5MB)</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                )}
                
                {uploadError && (
                  <p className="text-red-600 text-sm mt-2 flex items-center">
                    <AlertCircle className="w-4 h-4 mr-1" />
                    {uploadError}
                  </p>
                )}
              </div>

              {/* Logo Information */}
              <div className="space-y-4">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <h4 className="font-semibold text-blue-800 mb-2">Utilisation du Logo</h4>
                  <ul className="text-sm text-blue-700 space-y-1">
                    <li>• Affiché sur tous les flyers générés</li>
                    <li>• Utilisé dans les jeux personnalisés</li>
                    <li>• Intégré aux pages de jeu</li>
                    <li>• Synchronisé avec Google My Business</li>
                  </ul>
                </div>
                
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-800 mb-2">Recommandations</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• Format carré recommandé (1:1)</li>
                    <li>• Résolution minimale: 200x200px</li>
                    <li>• Fond transparent pour SVG/PNG</li>
                    <li>• Contraste élevé pour lisibilité</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Basic Information Block */}
          <div className="bg-white rounded-lg shadow-md p-6 relative">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold text-gray-800">Informations de Base</h2>
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  Modifier
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    Sauvegarder
                  </button>
                  <button
                    onClick={handleCancel}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    <X className="w-4 h-4" />
                    Annuler
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Building2 className="w-4 h-4 inline mr-2" />
                  Nom de l'entreprise
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={businessInfo.name}
                    onChange={(e) => setBusinessInfo({...businessInfo, name: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                ) : (
                  <p className="text-gray-800 font-medium">{businessInfo.name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Catégorie
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={businessInfo.category}
                    onChange={(e) => setBusinessInfo({...businessInfo, category: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                ) : (
                  <p className="text-gray-800">{businessInfo.category}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Phone className="w-4 h-4 inline mr-2" />
                  Téléphone
                </label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={businessInfo.phone}
                    onChange={(e) => setBusinessInfo({...businessInfo, phone: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                ) : (
                  <p className="text-gray-800">{businessInfo.phone}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <MapPin className="w-4 h-4 inline mr-2" />
                  Adresse
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={businessInfo.address}
                    onChange={(e) => setBusinessInfo({...businessInfo, address: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                ) : (
                  <p className="text-gray-800">{businessInfo.address}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Globe className="w-4 h-4 inline mr-2" />
                  Site web
                </label>
                {isEditing ? (
                  <input
                    type="url"
                    value={businessInfo.website}
                    onChange={(e) => setBusinessInfo({...businessInfo, website: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                ) : (
                  <a href={businessInfo.website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                    {businessInfo.website}
                  </a>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Mail className="w-4 h-4 inline mr-2" />
                  Email
                </label>
                {isEditing ? (
                  <input
                    type="email"
                    value={businessInfo.email}
                    onChange={(e) => setBusinessInfo({...businessInfo, email: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                ) : (
                  <p className="text-gray-800">{businessInfo.email}</p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              {isEditing ? (
                <textarea
                  value={businessInfo.description}
                  onChange={(e) => setBusinessInfo({...businessInfo, description: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              ) : (
                <p className="text-gray-800">{businessInfo.description}</p>
              )}
            </div>

            {/* Connection Status Button */}
            <button
              onClick={handleGMBConnection}
              disabled={isConnecting}
              className={`absolute bottom-4 right-4 flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                isConnected
                  ? 'bg-green-100 text-green-800 hover:bg-green-200'
                  : 'bg-orange-100 text-orange-800 hover:bg-orange-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-orange-500'}`} />
              {isConnecting ? 'Connexion...' : isConnected ? 'Connecté' : 'Non connecté'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}