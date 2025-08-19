import React, { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, AlertTriangle, Star, ExternalLink, Play, User, Mail, CheckCircle, Clock, Award } from "lucide-react";

interface GameDisclaimerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  onStartGame: () => void;
}

interface UserData {
  firstName: string;
  lastName: string;
  email: string;
}

export const GameDisclaimer: React.FC<GameDisclaimerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  onStartGame 
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [userData, setUserData] = useState<UserData>({
    firstName: '',
    lastName: '',
    email: ''
  });
  const [errors, setErrors] = useState<Partial<UserData>>({});
  const [reviewWindowClosed, setReviewWindowClosed] = useState(false);
  const [gameCompleted, setGameCompleted] = useState(false);

  if (!isOpen) return null;

  // Validate user data
  const validateUserData = (): boolean => {
    const newErrors: Partial<UserData> = {};
    
    if (!userData.firstName.trim()) {
      newErrors.firstName = 'Le prénom est requis';
    }
    
    if (!userData.lastName.trim()) {
      newErrors.lastName = 'Le nom est requis';
    }
    
    if (!userData.email.trim()) {
      newErrors.email = 'L\'email est requis';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userData.email)) {
      newErrors.email = 'Veuillez entrer un email valide';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (currentStep === 2 && !validateUserData()) {
      return;
    }
    
    if (currentStep === 3) {
      // Open Google review window
      window.open('https://g.page/r/YOUR_BUSINESS_ID/review', '_blank');
      setCurrentStep(4);
    } else if (currentStep === 4 && reviewWindowClosed) {
      // Launch the game
      onStartGame();
      onClose();
    } else if (currentStep < 3) {
      setCurrentStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
    }
  };

  const handleReviewWindowClosed = () => {
    setReviewWindowClosed(true);
  };

  const handleInputChange = (field: keyof UserData, value: string) => {
    setUserData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const renderStep1 = () => (
    <div className="text-center max-w-lg mx-auto">
      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <AlertTriangle className="w-8 h-8 text-blue-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[28px] font-montserrat font-semibold mb-6">
        Bienvenue au Jeu !
      </h2>
      
      <div className="space-y-4 text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal leading-relaxed text-left">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-2">🎯 Comment ça marche :</h3>
          <ul className="space-y-2 text-[14px]">
            <li>• Tournez la roue pour tenter de gagner des prix</li>
            <li>• Chaque participant a une chance de gagner</li>
            <li>• Les prix sont distribués selon les probabilités définies</li>
            <li>• Votre code QR de prix sera envoyé par email</li>
          </ul>
        </div>
        
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-2">✅ Règles importantes :</h3>
          <ul className="space-y-2 text-[14px]">
            <li>• Une seule participation par personne</li>
            <li>• Les prix doivent être réclamés dans les 30 jours</li>
            <li>• Aucun achat nécessaire pour participer</li>
          </ul>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="text-center max-w-md mx-auto">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <User className="w-8 h-8 text-green-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[28px] font-montserrat font-semibold mb-6">
        Vos Informations
      </h2>
      
      <p className="text-[#6b7280] text-[16px] mb-6">
        Nous avons besoin de quelques informations pour vous envoyer votre prix par email.
      </p>
      
      <div className="space-y-4">
        <div>
          <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2 text-left">
            Prénom *
          </label>
          <input
            type="text"
            value={userData.firstName}
            onChange={(e) => handleInputChange('firstName', e.target.value)}
            className={`w-full p-3 border rounded-lg text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
              errors.firstName ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="Votre prénom"
          />
          {errors.firstName && (
            <p className="text-red-600 text-[12px] mt-1 text-left">{errors.firstName}</p>
          )}
        </div>
        
        <div>
          <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2 text-left">
            Nom *
          </label>
          <input
            type="text"
            value={userData.lastName}
            onChange={(e) => handleInputChange('lastName', e.target.value)}
            className={`w-full p-3 border rounded-lg text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
              errors.lastName ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="Votre nom"
          />
          {errors.lastName && (
            <p className="text-red-600 text-[12px] mt-1 text-left">{errors.lastName}</p>
          )}
        </div>
        
        <div>
          <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2 text-left">
            Email *
          </label>
          <input
            type="email"
            value={userData.email}
            onChange={(e) => handleInputChange('email', e.target.value)}
            className={`w-full p-3 border rounded-lg text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
              errors.email ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="votre.email@exemple.com"
          />
          {errors.email && (
            <p className="text-red-600 text-[12px] mt-1 text-left">{errors.email}</p>
          )}
        </div>
      </div>
      
      <div className="mt-6 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-yellow-800 text-[12px]">
          📧 Votre code QR de prix sera envoyé à cette adresse email
        </p>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="text-center max-w-lg mx-auto">
      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <Star className="w-8 h-8 text-blue-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[28px] font-montserrat font-semibold mb-6">
        Laissez Votre Avis Google
      </h2>
      
      <div className="space-y-4 text-[#6b7280] text-[16px] leading-relaxed">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-3">📝 Étape Importante :</h3>
          <div className="text-left space-y-2 text-[14px]">
            <p>• Cliquez sur "Laisser un Avis" pour ouvrir Google</p>
            <p>• Rédigez votre avis honnête sur notre service</p>
            <p>• Fermez la fenêtre Google après avoir publié</p>
            <p>• Revenez ici pour jouer et gagner des prix !</p>
          </div>
        </div>
        
        <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-2">⭐ Pourquoi votre avis compte :</h3>
          <ul className="text-left space-y-1 text-[14px]">
            <li>• Aide d'autres clients à nous découvrir</li>
            <li>• Améliore notre service grâce à vos retours</li>
            <li>• Soutient notre entreprise locale</li>
          </ul>
        </div>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="text-center max-w-lg mx-auto">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <Play className="w-8 h-8 text-green-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[28px] font-montserrat font-semibold mb-6">
        Prêt à Jouer !
      </h2>
      
      <div className="space-y-4 text-[#6b7280] text-[16px] leading-relaxed">
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-3">🎮 Dernière Étape :</h3>
          <div className="text-left space-y-2 text-[14px]">
            <p>✅ Formulaire complété</p>
            <p>✅ Avis Google laissé</p>
            <p>🎯 Maintenant, jouez et gagnez !</p>
          </div>
        </div>
        
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-2">🏆 Après le jeu :</h3>
          <ul className="text-left space-y-1 text-[14px]">
            <li>• Votre code QR sera envoyé par email</li>
            <li>• Présentez le code pour récupérer votre prix</li>
            <li>• Valable 30 jours à partir d'aujourd'hui</li>
          </ul>
        </div>
        
        <div className="flex items-center justify-center space-x-4 mt-6">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="text-[14px] font-medium">Avis laissé</span>
          </div>
          {!reviewWindowClosed && (
            <Button
              onClick={handleReviewWindowClosed}
              variant="outline"
              className="text-[12px] px-3 py-1"
            >
              J'ai fermé la fenêtre Google
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="text-center max-w-lg mx-auto">
      <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="w-8 h-8 text-purple-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[28px] font-montserrat font-semibold mb-6">
        Prêt à Jouer !
      </h2>
      
      <div className="space-y-4 text-[#6b7280] text-[16px] leading-relaxed">
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-3">📋 Récapitulatif :</h3>
          <div className="text-left space-y-2 text-[14px]">
            <p><strong>Nom :</strong> {userData.firstName} {userData.lastName}</p>
            <p><strong>Email :</strong> {userData.email}</p>
            <p><strong>Jeu :</strong> {gameData?.name || "Roue de la Fortune"}</p>
          </div>
        </div>
        
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <h3 className="font-semibold text-[#2d2d2d] mb-2">🎁 Après le jeu :</h3>
          <ul className="text-left space-y-1 text-[14px]">
            <li>• Si vous gagnez, votre code QR sera envoyé par email</li>
            <li>• Présentez le code QR pour récupérer votre prix</li>
            <li>• Les prix sont valables 30 jours</li>
          </ul>
        </div>
        
        <p className="font-medium text-[#2d2d2d]">
          Cliquez sur "Commencer le Jeu" pour lancer la roue !
        </p>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-2xl shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <h3 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              <div className="flex items-center space-x-1">
                {[1, 2, 3, 4].map((step) => (
            <div className="flex items-center space-x-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${
                <div key={step} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                    currentStep >= step 
                      ? 'bg-[#C4BAD9] text-[#2d2d2d]' 
                      : 'bg-gray-200 text-gray-500'
                  }`}>
                    {step < 4 && <div className="w-4 h-px bg-gray-300 mx-1" />}
                  </div>
                  {step < 3 && <div className="w-6 h-px bg-gray-300 mx-2" />}
                </div>
              ))}
            </div>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-8 min-h-[400px] flex items-center">
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
          {currentStep === 4 && renderStep4()}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[14px]">
            Étape {currentStep} sur 4
          </div>
          
          <Button
            onClick={handleNext}
            disabled={currentStep === 4 && !reviewWindowClosed}
            className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-lg font-semibold text-[16px] transition-all duration-200"
          >
            {currentStep === 3 ? (
              <>
                <Star className="w-5 h-5 mr-2" />
                Laisser un Avis Google
              </>
            ) : currentStep === 4 ? (
              <>
                <Play className="w-5 h-5 mr-2" />
                Commencer le Jeu !
              </>
            ) : (
              'Continuer'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};