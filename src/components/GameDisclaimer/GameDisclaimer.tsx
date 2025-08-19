import React, { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, AlertTriangle, Star, ExternalLink, Play } from "lucide-react";

interface GameDisclaimerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  onStartGame: () => void;
}

export const GameDisclaimer: React.FC<GameDisclaimerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  onStartGame 
}) => {
  const [currentStep, setCurrentStep] = useState<'disclaimer' | 'review' | 'play'>('disclaimer');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleReviewClick = () => {
    // Open Google review link in new tab
    window.open("https://www.google.com/search?q=restaurant+le+gourmet+paris+reviews", "_blank");
    setCurrentStep('review');
  };

  const handleReviewClose = () => {
    setReviewSubmitted(true);
    setCurrentStep('play');
  };

  const handlePlayGame = () => {
    onStartGame();
    onClose();
  };

  const renderDisclaimerStep = () => (
    <div className="text-center max-w-md mx-auto">
      <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <AlertTriangle className="w-8 h-8 text-orange-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-4">
        Avis Important
      </h2>
      
      <div className="space-y-4 text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal leading-relaxed">
        <p>
          Avant de commencer le jeu, nous vous invitons à partager votre expérience 
          en laissant un avis sur Google My Business.
        </p>
        <p>
          Votre avis nous aide à améliorer nos services et aide d'autres clients 
          à découvrir notre établissement.
        </p>
        <p className="font-medium text-[#2d2d2d]">
          Merci de votre participation !
        </p>
      </div>

      <div className="mt-8 space-y-3">
        <Button
          onClick={handleReviewClick}
          className="w-full bg-[#4285F4] hover:bg-[#3367D6] text-white px-6 py-3 rounded-lg font-medium"
        >
          <Star className="w-4 h-4 mr-2" />
          Cliquez et laissez votre avis
          <ExternalLink className="w-4 h-4 ml-2" />
        </Button>
        
        <Button
          onClick={() => setCurrentStep('play')}
          variant="outline"
          className="w-full border-gray-300 text-[#6b7280] px-6 py-2 hover:bg-gray-50"
        >
          Passer et jouer directement
        </Button>
      </div>
    </div>
  );

  const renderReviewStep = () => (
    <div className="text-center max-w-md mx-auto">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <Star className="w-8 h-8 text-green-600" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-4">
        Merci pour votre avis !
      </h2>
      
      <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal leading-relaxed mb-6">
        Votre avis a été soumis avec succès. Vous pouvez maintenant fermer cette fenêtre 
        et commencer à jouer !
      </p>

      <Button
        onClick={handleReviewClose}
        className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-lg font-medium"
      >
        Fermer et continuer
      </Button>
    </div>
  );

  const renderPlayStep = () => (
    <div className="text-center max-w-md mx-auto">
      <div className="w-16 h-16 bg-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-4">
        <Play className="w-8 h-8 text-[#2d2d2d]" />
      </div>
      
      <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-4">
        Prêt à jouer !
      </h2>
      
      <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal leading-relaxed mb-6">
        Tournez la roue et tentez de gagner des prix fantastiques !
      </p>

      <div className="space-y-3">
        <Button
          onClick={handlePlayGame}
          className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-4 rounded-lg font-bold text-[18px]"
        >
          <Play className="w-5 h-5 mr-2" />
          Jouer !
        </Button>
        
        <Button
          onClick={onClose}
          variant="outline"
          className="w-full border-gray-300 text-[#6b7280] px-6 py-2 hover:bg-gray-50"
        >
          Annuler
        </Button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-lg shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold">
            {gameData?.name || "Jeu"}
          </h3>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-8">
          {currentStep === 'disclaimer' && renderDisclaimerStep()}
          {currentStep === 'review' && renderReviewStep()}
          {currentStep === 'play' && renderPlayStep()}
        </div>
      </div>
    </div>
  );
};