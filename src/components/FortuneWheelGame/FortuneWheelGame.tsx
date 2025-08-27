import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Star, Gift, Target, Mail, Phone, User, CheckCircle, ExternalLink } from "lucide-react";
import { SpinningWheel } from "../SpinningWheel/SpinningWheel";

interface FortuneWheelGameProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

interface UserFormData {
  firstName: string;
  phone: string;
  email: string;
}

export const FortuneWheelGame: React.FC<FortuneWheelGameProps> = ({ 
  isOpen, 
  onClose, 
  gameData 
}) => {
  const [showPopup, setShowPopup] = useState(true);
  const [gameState, setGameState] = useState<'welcome' | 'form' | 'spinning' | 'result'>('welcome');
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonPrize, setWonPrize] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [qrCodeGenerated, setQrCodeGenerated] = useState(false);
  
  const formRef = useRef<HTMLDivElement>(null);
  
  const [formData, setFormData] = useState<UserFormData>({
    firstName: '',
    phone: '',
    email: ''
  });
  
  const [formErrors, setFormErrors] = useState<Partial<UserFormData>>({});

  // Handle Google Review button click
  const handleGoogleReview = () => {
    window.open('https://g.page/r/YOUR_BUSINESS_ID/review', '_blank');
    setShowPopup(false);
  };

  // Handle Play button - scroll to form
  const handlePlayClick = () => {
    setTimeout(() => {
      formRef.current?.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
      });
    }, 100);
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Partial<UserFormData> = {};
    
    if (!formData.firstName.trim()) {
      errors.firstName = 'Le prénom est requis';
    }
    
    if (!formData.phone.trim()) {
      errors.phone = 'Le numéro de téléphone est requis';
    } else if (!/^[\+]?[0-9\s\-\(\)]{10,}$/.test(formData.phone)) {
      errors.phone = 'Numéro de téléphone invalide';
    }
    
    if (!formData.email.trim()) {
      errors.email = 'L\'email est requis';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Email invalide';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form input change
  const handleInputChange = (field: keyof UserFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  // Spin the wheel
  const handleSpinComplete = (result: string) => {
    setWonPrize(result);
    setGameState('result');
    
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 3000);
    
    setTimeout(() => {
      setQrCodeGenerated(true);
    }, 2000);
  };

  const startSpinning = () => {
    if (!validateForm()) return;
    
    setIsSpinning(true);
    setGameState('spinning');
  };

  // Generate QR Code SVG
  const generateQRCode = () => {
    const size = 120;
    const modules = 21;
    const moduleSize = size / modules;
    
    const pattern = Array(modules).fill(null).map(() => 
      Array(modules).fill(null).map(() => Math.random() > 0.5)
    );
    
    return (
      <svg width={size} height={size} className="border border-gray-300 rounded-lg">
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
        <rect x="0" y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
      </svg>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-4xl h-[90vh] rounded-[20px] shadow-2xl overflow-hidden relative">
        
        {/* Google Review Popup */}
        {showPopup && (
          <div className="absolute inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
            <Card className="bg-white rounded-[20px] shadow-2xl max-w-md mx-4 animate-fade-in">
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Star className="w-8 h-8 text-blue-600" />
                </div>
                
                <h2 className="text-[#2d2d2d] text-[24px] font-bold mb-6">
                  Avant de jouer...
                </h2>
                
                <div className="space-y-4 text-left mb-8">
                  <div className="flex items-start space-x-3">
                    <Target className="w-5 h-5 text-blue-600 mt-1 flex-shrink-0" />
                    <p className="text-[#2d2d2d] text-[16px]">
                      <strong>1/</strong> Cliquez sur le bouton "Laisser un avis" 🎯
                    </p>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Star className="w-5 h-5 text-yellow-500 mt-1 flex-shrink-0" />
                    <p className="text-[#2d2d2d] text-[16px]">
                      <strong>2/</strong> Laissez votre avis Google ⭐️
                    </p>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Gift className="w-5 h-5 text-green-600 mt-1 flex-shrink-0" />
                    <p className="text-[#2d2d2d] text-[16px]">
                      <strong>3/</strong> Revenez sur cette page et profitez de votre cadeau 🎁
                    </p>
                  </div>
                </div>
                
                <Button
                  onClick={handleGoogleReview}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-4 rounded-[25px] font-semibold text-[16px] transition-all duration-200"
                >
                  <ExternalLink className="w-5 h-5 mr-2" />
                  Laisser un avis
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Main Game Interface - Exact replica of the image */}
        <div className="h-full overflow-y-auto">
          {/* Red gradient background exactly like the image */}
          <div 
            className="min-h-full"
            style={{
              background: 'linear-gradient(135deg, #DC143C 0%, #8B0000 50%, #000000 100%)'
            }}
          >
            
            {/* Banner at the top */}
            <div className="w-full h-32 bg-gradient-to-r from-red-600 to-red-800 flex items-center justify-center relative overflow-hidden">
              <img 
                src="https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1200&h=300&fit=crop"
                alt="Game Banner"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 w-full h-full bg-black bg-opacity-40"></div>
            </div>
            
            {/* Authentic Revyu Logo */}
            <div className="text-center py-8">
              <img 
                src="/revyulogo.png" 
                alt="Revyu Logo" 
                className="h-16 w-auto mx-auto"
              />
            </div>
            
            {/* Main Title */}
            <div className="flex justify-center mb-6">
              <h1 className="text-white text-4xl font-bold text-center">
                Bienvenue au Jeu !
              </h1>
            </div>
            
            {/* Subtitle */}
            <div className="text-center mb-8">
              <p className="text-white text-xl">
                Tournez la roue et gagnez des prix incroyables !
              </p>
            </div>
            
            {/* Call-to-Action Button */}
            <div className="flex justify-center mb-8">
              <Button
                onClick={handlePlayClick}
                className="bg-yellow-400 hover:bg-yellow-500 text-black px-8 py-4 text-xl font-bold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                style={{ borderRadius: '25px' }}
              >
                JOUER MAINTENANT !
              </Button>
            </div>
            
            {/* The wheel - exactly like the image */}
            <div className="flex justify-center mb-12 relative">
              <SpinningWheel 
                size={600} 
                isInteractive={gameState === 'spinning'}
                onSpinComplete={handleSpinComplete}
                variant="casino"
                className="game-wheel"
              />
              
              {/* Confetti Animation */}
              {showConfetti && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  {[...Array(50)].map((_, i) => (
                    <div
                      key={i}
                      className="absolute w-2 h-2 confetti-particle"
                      style={{
                        left: `${Math.random() * 100}%`,
                        top: `${Math.random() * 100}%`,
                        backgroundColor: ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'][Math.floor(Math.random() * 5)],
                        animationDelay: `${Math.random() * 0.5}s`,
                        animationDuration: `${1.5 + Math.random() * 1}s`
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
            
            {/* Form Section */}
            <div ref={formRef} className="px-4 md:px-6 pb-8">
              <Card className="bg-white rounded-[20px] shadow-xl max-w-md w-full mx-auto">
                <CardContent className="p-6">
                  <h2 className="text-[#2d2d2d] text-[24px] font-bold mb-6 text-center">
                    Vos informations
                  </h2>
                  
                  <div className="space-y-4">
                    {/* First Name */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Prénom *
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                        <input
                          type="text"
                          value={formData.firstName}
                          onChange={(e) => handleInputChange('firstName', e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-[25px] text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-yellow-400 focus:border-transparent transition-all duration-200 ${
                            formErrors.firstName ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Votre prénom"
                          disabled={isSpinning}
                        />
                      </div>
                      {formErrors.firstName && (
                        <p className="text-red-600 text-[12px] mt-1">{formErrors.firstName}</p>
                      )}
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Numéro de téléphone *
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => handleInputChange('phone', e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-[25px] text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-yellow-400 focus:border-transparent transition-all duration-200 ${
                            formErrors.phone ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="+33 6 12 34 56 78"
                          disabled={isSpinning}
                        />
                      </div>
                      {formErrors.phone && (
                        <p className="text-red-600 text-[12px] mt-1">{formErrors.phone}</p>
                      )}
                    </div>

                    {/* Email */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Email *
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => handleInputChange('email', e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-[25px] text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-yellow-400 focus:border-transparent transition-all duration-200 ${
                            formErrors.email ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="votre.email@exemple.com"
                          disabled={isSpinning}
                        />
                      </div>
                      {formErrors.email && (
                        <p className="text-red-600 text-[12px] mt-1">{formErrors.email}</p>
                      )}
                    </div>
                  </div>

                  {/* Launch Game Button */}
                  <Button
                    onClick={startSpinning}
                    disabled={isSpinning}
                    className="w-full mt-6 bg-yellow-400 hover:bg-yellow-500 text-black px-6 py-4 text-[18px] font-bold rounded-[25px] shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 transform hover:scale-105"
                  >
                    {isSpinning ? '🎲 La roue tourne...' : '🚀 LANCER LE JEU !'}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Victory Modal */}
        {gameState === 'result' && (
          <div className="absolute inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
            <Card className="bg-white rounded-[20px] shadow-2xl max-w-lg mx-4 animate-fade-in">
              <CardContent className="p-8 text-center">
                <div className="text-6xl mb-6">🎉</div>
                
                <h2 className="text-[#2d2d2d] text-[32px] font-bold mb-4">
                  Félicitations !
                </h2>
                
                <p className="text-[#2d2d2d] text-[20px] font-semibold mb-6">
                  Vous avez gagné : <span className="text-green-600">{wonPrize}</span>
                </p>
                
                {qrCodeGenerated ? (
                  <div className="space-y-6">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center justify-center mb-3">
                        <CheckCircle className="w-6 h-6 text-green-600 mr-2" />
                        <span className="text-green-800 font-semibold text-[16px]">
                          QR Code envoyé !
                        </span>
                      </div>
                      <p className="text-green-700 text-[14px] mb-4">
                        Votre code QR a été envoyé à <strong>{formData.email}</strong>
                      </p>
                      
                      <div className="flex justify-center mb-4">
                        {generateQRCode()}
                      </div>
                      
                      <p className="text-green-600 text-[12px]">
                        Présentez ce code pour récupérer votre prix dans les 30 jours.
                      </p>
                    </div>
                    
                    <Button
                      onClick={onClose}
                      className="w-full bg-yellow-400 hover:bg-yellow-500 text-black px-6 py-3 text-[16px] font-semibold rounded-[25px] shadow-lg"
                    >
                      Fermer
                    </Button>
                  </div>
                ) : (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center justify-center mb-2">
                      <Mail className="w-5 h-5 text-blue-600 mr-2 animate-pulse" />
                      <span className="text-blue-800 font-semibold text-[16px]">
                        Génération du QR Code...
                      </span>
                    </div>
                    <p className="text-blue-700 text-[14px]">
                      Votre code QR est en cours de génération.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 bg-white bg-opacity-80 hover:bg-opacity-100 rounded-full flex items-center justify-center transition-all duration-200 z-40"
        >
          <span className="text-gray-600 text-lg">×</span>
        </button>
      </div>
    </div>
  );
};