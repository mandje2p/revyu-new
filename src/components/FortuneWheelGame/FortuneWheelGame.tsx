import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Star, Gift, Target, Mail, Phone, User, CheckCircle, ExternalLink } from "lucide-react";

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
  const wheelRef = useRef<HTMLDivElement>(null);
  
  const [formData, setFormData] = useState<UserFormData>({
    firstName: '',
    phone: '',
    email: ''
  });
  
  const [formErrors, setFormErrors] = useState<Partial<UserFormData>>({});

  const prizes = [
    "10% de réduction",
    "Café gratuit", 
    "5% de réduction",
    "Essayez encore",
    "20% de réduction",
    "Dessert gratuit"
  ];

  const backgroundColor = "#ECE8F3";
  const textColor = "#2d2d2d";
  const buttonColor = "#C4BAD9";

  // Handle Google Review button click
  const handleGoogleReview = () => {
    // Open Google My Business review page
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
    // Clear error when user starts typing
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  // Spin the wheel
  const spinWheel = () => {
    if (!validateForm()) return;
    
    setIsSpinning(true);
    setGameState('spinning');
    
    // First scroll to wheel section
    setTimeout(() => {
      wheelRef.current?.scrollIntoView({ 
        behavior: 'smooth',
        block: 'center'
      });
    }, 200);
    
    // Then start spinning after scroll completes
    setTimeout(() => {
      // Calculate random rotation
      const spins = 5 + Math.random() * 5;
      const finalRotation = rotation + (spins * 360) + Math.random() * 360;
      setRotation(finalRotation);
      
      // Determine winning prize
      setTimeout(() => {
        const normalizedRotation = finalRotation % 360;
        const segmentAngle = 360 / prizes.length;
        const winningIndex = Math.floor((360 - normalizedRotation + segmentAngle/2) / segmentAngle) % prizes.length;
        const prize = prizes[winningIndex];
        
        setWonPrize(prize);
        setIsSpinning(false);
        setGameState('result');
        
        // Show confetti
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3000);
        
        // Generate QR code after 2 seconds
        setTimeout(() => {
          setQrCodeGenerated(true);
        }, 2000);
      }, 4000);
    }, 800);
  };

  // Render wheel with glowing bulbs
  const renderWheel = () => {
    const centerX = 200;
    const centerY = 200;
    const radius = 160;
    const anglePerSegment = 360 / prizes.length;

    return (
      <div className="relative" ref={wheelRef}>
        <svg 
          width="400" 
          height="400" 
          className={`transition-transform duration-[4000ms] ease-out ${isSpinning ? '' : 'animate-none'}`}
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {/* Glowing effect definitions */}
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
              <stop offset="70%" stopColor="#FFA500" stopOpacity="0.8"/>
              <stop offset="100%" stopColor="#FF8C00" stopOpacity="0.6"/>
            </radialGradient>
          </defs>

          {/* Outer decorative ring with enhanced golden circles */}
          <circle cx={centerX} cy={centerY} r={radius + 20} fill="#DC143C" stroke="#B8860B" strokeWidth="3" />
          
          {/* Glowing bulbs around the rim */}
          {[...Array(24)].map((_, i) => {
            const angle = (i * 15) * (Math.PI / 180);
            const circleRadius = radius + 15;
            const x = centerX + circleRadius * Math.cos(angle);
            const y = centerY + circleRadius * Math.sin(angle);
            return (
              <g key={i}>
                {/* Glow effect */}
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill="url(#bulbGradient)"
                  filter="url(#glow)"
                  opacity="0.8"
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
                  cx={x - 1}
                  cy={y - 1}
                  r="2"
                  fill="#FFFFFF"
                  opacity="0.7"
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

            const segmentColor = index % 2 === 0 ? buttonColor : '#F5F5F5';

            // Calculate text position
            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.75;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="14"
                  fill={segmentColor === '#F5F5F5' ? textColor : '#FFF'}
                  fontWeight="bold"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize.length > 12 ? prize.substring(0, 12) + '...' : prize}
                </text>
              </g>
            );
          })}
          
          {/* Center golden circle - enhanced */}
          <circle cx={centerX} cy={centerY} r="25" fill="url(#bulbGradient)" filter="url(#glow)" />
          <circle cx={centerX} cy={centerY} r="18" fill="#FFA500" />
          <circle cx={centerX} cy={centerY} r="12" fill="#FFD700" />
        </svg>
        
        {/* Enhanced Pointer */}
        <div className="absolute top-6 left-1/2 transform -translate-x-1/2 z-10">
          <div className="relative">
            <div className="w-0 h-0 border-l-[20px] border-r-[20px] border-t-[40px] border-l-transparent border-r-transparent border-t-white drop-shadow-2xl"></div>
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[15px] border-r-[15px] border-t-[30px] border-l-transparent border-r-transparent border-t-red-600"></div>
            {/* Pointer glow */}
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[18px] border-r-[18px] border-t-[36px] border-l-transparent border-r-transparent border-t-red-400 opacity-50 blur-sm"></div>
          </div>
        </div>
        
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
    );
  };

  // Generate QR Code SVG
  const generateQRCode = () => {
    const size = 120;
    const modules = 21;
    const moduleSize = size / modules;
    
    // Simple QR pattern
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
        {/* Finder patterns */}
        <rect x="0" y="0" width={moduleSize * 7} height={moduleSize * 7} fill="black" />
        <rect x={moduleSize} y={moduleSize} width={moduleSize * 5} height={moduleSize * 5} fill="white" />
        <rect x={moduleSize * 2} y={moduleSize * 2} width={moduleSize * 3} height={moduleSize * 3} fill="black" />
      </svg>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div 
        className="w-full max-w-4xl h-[90vh] rounded-[20px] shadow-2xl overflow-hidden relative"
        style={{ backgroundColor }}
      >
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

        {/* Main Game Interface */}
        <div className="h-full overflow-y-auto">
          <div className="relative">
            {/* Banner Section - Full Width */}
            <div className="w-full h-56 bg-gradient-to-r from-blue-400 to-purple-500 overflow-hidden relative">
              <img 
                src="https://images.pexels.com/photos/260922/pexels-photo-260922.jpeg?auto=compress&cs=tinysrgb&w=800" 
                alt="Business Banner" 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black bg-opacity-30"></div>
            </div>
            
            {/* Main Content Section */}
            <div className="relative -mt-20 z-10 px-4 md:px-8">
              {/* Logo */}
              <div className="text-center mb-6">
                <img 
                  src="/revyulogo.png" 
                  alt="Revyu Logo" 
                  className="h-16 md:h-20 w-auto object-contain mx-auto opacity-95 drop-shadow-lg"
                />
              </div>

              {/* Title in rounded rectangle */}
              <div className="text-center mb-4">
                <div 
                  className="inline-block px-8 py-4 rounded-[25px] shadow-lg backdrop-blur-sm"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }}
                >
                  <h1 
                    className="text-[28px] md:text-[36px] font-bold"
                    style={{ color: textColor }}
                  >
                    Bienvenue au Jeu !
                  </h1>
                </div>
              </div>

              {/* Subtitle */}
              <div className="text-center mb-8">
                <p 
                  className="text-[16px] md:text-[20px] max-w-2xl mx-auto"
                  style={{ color: textColor }}
                >
                  Tournez la roue et gagnez des prix incroyables ! Chaque tour vous donne une chance de remporter des récompenses exclusives.
                </p>
              </div>
              
              {/* Play Now Button */}
              <div className="text-center mb-8">
                <Button
                  onClick={handlePlayClick}
                  className="px-12 py-4 text-[18px] font-bold text-white rounded-[25px] shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:scale-105"
                  style={{ backgroundColor: buttonColor }}
                >
                  🎮 JOUER MAINTENANT !
                </Button>
              </div>
              
              {/* Wheel Section */}
              <div className="flex justify-center mb-6">
                {renderWheel()}
              </div>
            </div>
            
            {/* Form Section - Reduced spacing */}
            <div ref={formRef} className="px-4 md:px-6 pb-8 -mt-4">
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
                          className={`w-full pl-10 pr-4 py-3 border rounded-[25px] text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[${buttonColor}] focus:border-transparent transition-all duration-200 ${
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
                          className={`w-full pl-10 pr-4 py-3 border rounded-[25px] text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[${buttonColor}] focus:border-transparent transition-all duration-200 ${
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
                          className={`w-full pl-10 pr-4 py-3 border rounded-[25px] text-[#2d2d2d] text-[16px] focus:ring-2 focus:ring-[${buttonColor}] focus:border-transparent transition-all duration-200 ${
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
                    onClick={spinWheel}
                    disabled={isSpinning}
                    className="w-full mt-6 px-6 py-4 text-[18px] font-bold text-white rounded-[25px] shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 transform hover:scale-105"
                    style={{ backgroundColor: buttonColor }}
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
                      className="w-full px-6 py-3 text-[16px] font-semibold text-white rounded-[25px] shadow-lg"
                      style={{ backgroundColor: buttonColor }}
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