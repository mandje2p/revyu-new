import React from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, FileText, Users, TrendingUp, Gift, Sparkles } from "lucide-react";

interface FlyerInvitationProps {
  isOpen: boolean;
  onAccept: () => void;
  onDecline: () => void;
  gameData?: any;
}

export const FlyerInvitation: React.FC<FlyerInvitationProps> = ({ 
  isOpen, 
  onAccept, 
  onDecline, 
  gameData 
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-[20px] w-full max-w-2xl shadow-2xl animate-fade-in transform transition-all duration-300 scale-100">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-gradient-to-br from-[#C4BAD9] to-[#B8A8D1] rounded-full flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold">
                Créer un Flyer Promotionnel
              </h2>
              <p className="text-[#6b7280] text-[14px] mt-1">
                Maximisez l'impact de votre jeu "{gameData?.name}"
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            onClick={onDecline} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5 text-gray-500" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-8">
          {/* Hero Message */}
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-10 h-10 text-[#7C3AED]" />
            </div>
            <h3 className="text-[#2d2d2d] text-[28px] [font-family:'Inter',Helvetica] font-bold mb-4">
              Boostez Votre Visibilité !
            </h3>
            <p className="text-[#6b7280] text-[18px] leading-relaxed max-w-lg mx-auto">
              Créez un flyer professionnel en quelques clics pour promouvoir votre jeu et attirer plus de clients.
            </p>
          </div>

          {/* Benefits Grid */}
          <div className="grid grid-cols-3 gap-6 mb-8">
            <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200">
              <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6 text-white" />
              </div>
              <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
                Plus de Participants
              </h4>
              <p className="text-[#6b7280] text-[12px] leading-relaxed">
                Attirez jusqu'à 300% plus de joueurs avec un flyer accrocheur
              </p>
            </div>

            <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200">
              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
                Meilleure Conversion
              </h4>
              <p className="text-[#6b7280] text-[12px] leading-relaxed">
                Transformez plus de visiteurs en participants actifs
              </p>
            </div>

            <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200">
              <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center mx-auto mb-3">
                <Gift className="w-6 h-6 text-white" />
              </div>
              <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-2">
                Image Professionnelle
              </h4>
              <p className="text-[#6b7280] text-[12px] leading-relaxed">
                Renforcez la crédibilité de votre entreprise
              </p>
            </div>
          </div>

          {/* Call to Action */}
          <div className="bg-gradient-to-r from-[#ECE8F3] to-[#C4BAD9] rounded-xl p-6 mb-8">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-[#2d2d2d] text-[20px] font-bold mb-2">
                  🚀 Prêt en 2 Minutes !
                </h4>
                <p className="text-[#6b7280] text-[14px]">
                  Notre outil intelligent génère automatiquement un flyer personnalisé pour votre jeu.
                </p>
              </div>
              <div className="text-right">
                <div className="text-[#7C3AED] text-[24px] font-bold">GRATUIT</div>
                <div className="text-[#6b7280] text-[12px]">Inclus dans votre plan</div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-center space-x-4">
            <Button
              onClick={onDecline}
              variant="outline"
              className="px-8 py-3 text-[#6b7280] border-2 border-gray-300 hover:bg-gray-50 rounded-[25px] font-semibold text-[16px] transition-all duration-200"
            >
              Plus Tard
            </Button>
            <Button
              onClick={onAccept}
              className="px-8 py-3 bg-gradient-to-r from-[#C4BAD9] to-[#B8A8D1] hover:from-[#B8A8D1] hover:to-[#A89BC7] text-[#2d2d2d] rounded-[25px] font-bold text-[16px] shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
            >
              🎨 Créer Mon Flyer
            </Button>
          </div>

          {/* Footer Note */}
          <div className="text-center mt-6">
            <p className="text-[#9ca3af] text-[12px]">
              💡 Vous pourrez toujours créer un flyer plus tard depuis la page de gestion des jeux
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};