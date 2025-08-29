import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Star, Gift, Target, Mail, Phone, User, CheckCircle, ExternalLink } from "lucide-react";
import { LanguageSwitcher } from "../LanguageSwitcher/LanguageSwitcher";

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

  // Exact prizes from the image
  const prizes = [
    "🎁",
    "PERDU",
    "🎁",
    "PERDU",
    "🎁",
    "PERDU"
  ];

  // Actual prizes (hidden from wheel display)
  const actualPrizes = [
    "10% COMMANDE",
    "1 BOISSON", 
    "1 BURGER",
    "NO GAIN",
    "10% COMMANDE",
    "1 DESSERT",
    "-50% COMMANDE",
    "10% COMMANDE"
  ];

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
  const spinWheel = () => {
    if (!validateForm()) return;
    
    setIsSpinning(true);
    setGameState('spinning');
    
    setTimeout(() => {
      wheelRef.current?.scrollIntoView({ 
        behavior: 'smooth',
        block: 'center'
      });
    }, 200);
    
    setTimeout(() => {
      const spins = 5 + Math.random() * 5;
      const finalRotation = rotation + (spins * 360) + Math.random() * 360;
      setRotation(finalRotation);
      
      setTimeout(() => {
        const normalizedRotation = finalRotation % 360;
        const segmentAngle = 360 / prizes.length;
        const winningIndex = Math.floor((360 - normalizedRotation + segmentAngle/2) / segmentAngle) % prizes.length;
        const actualPrize = actualPrizes[winningIndex];
        
        setWonPrize(actualPrize);
        setIsSpinning(false);
        setGameState('result');
        
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3000);
        
        setTimeout(() => {
          setQrCodeGenerated(true);
        }, 2000);
      }, 4000);
    }, 800);
  };

  // Render wheel exactly like the image
  const renderWheel = () => {
    const centerX = 300;
    const centerY = 300;
    const radius = 250;
    const anglePerSegment = 360 / prizes.length;

    return (
      <div className="relative flex justify-center" ref={wheelRef}>
        <svg 
          width="600" 
          height="600" 
          className={`transition-transform duration-[4000ms] ease-out ${isSpinning ? '' : 'animate-none'}`}
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {/* Definitions for effects */}
          <defs>
            <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <radialGradient id="bulbGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFD700" stopOpacity="1"/>
              <stop offset="50%" stopColor="#FFA500" stopOpacity="0.9"/>
              <stop offset="100%" stopColor="#FF8C00" stopOpacity="0.7"/>
            </radialGradient>
            <linearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFD700"/>
              <stop offset="50%" stopColor="#FFA500"/>
              <stop offset="100%" stopColor="#FF8C00"/>
            </linearGradient>
          </defs>

          {/* Outer golden ring - exactly like the image */}
          <circle cx={centerX} cy={centerY} r={radius + 20} fill="url(#goldRing)" />
          <circle cx={centerX} cy={centerY} r={radius + 17} fill="#8B4513" />
          
          {/* Golden bulbs around the rim - 32 bulbs like in the image */}
          {[...Array(32)].map((_, i) => {
            const angle = (i * 11.25) * (Math.PI / 180); // 32 bulbs, 11.25 degrees apart
            const circleRadius = radius + 18;
            const x = centerX + circleRadius * Math.cos(angle);
            const y = centerY + circleRadius * Math.sin(angle);
            return (
              <g key={i}>
                {/* Glow effect */}
                <circle
                  cx={x}
                  cy={y}
                  r="12"
                  fill="url(#bulbGradient)"
                  filter="url(#glow)"
                  opacity="0.9"
                />
                {/* Main bulb */}
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill="#FFD700"
                  stroke="#B8860B"
                  strokeWidth="1"
                />
                {/* Highlight */}
                <circle
                  cx={x - 2}
                  cy={y - 2}
                  r="3"
                  fill="#FFFFFF"
                  opacity="0.8"
                />
              </g>
            );
          })}
          
          {/* Wheel segments - exactly like the image */}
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

            // Alternating colors like in the image
            const segmentColor = index % 2 === 0 ? '#8B4513' : '#FFFFFF';

            // Calculate text position
            const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
                  stroke="#000000"
                  strokeWidth="2"
                />
                <text
                  x={textX}
                  y={textY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={index % 2 === 0 ? "28" : "18"}
                  fill={index % 2 === 0 ? '#000000' : '#FFFFFF'}
                  fontWeight="bold"
                  fontFamily="Arial, sans-serif"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  <tspan className={index % 2 === 0 ? "animate-pulse" : ""}>
                    {index % 2 === 0 ? "🎁" : "PERDU"}
                  </tspan>
                </text>
              </g>
            );
          })}
          
          {/* Center black circle - exactly like the image */}
          <circle cx={centerX} cy={centerY} r="20" fill="#000000" />
          
          {/* Golden triangle cursor pointing down from top - above segments */}
          <g transform={`translate(${centerX}, ${centerY - radius - 10})`}>
            <polygon
              points="-15,10 15,10 0,35"
              fill="#FFD700"
            />
          </g>
        </svg>
        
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
                className="pulse-button bg-yellow-400 hover:bg-yellow-500 text-black px-8 py-4 text-xl font-bold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 animate-vibrate"
              >
                JOUER MAINTENANT !
              </Button>
            </div>
            
            {/* The wheel - exactly like the image */}
            <div className="flex justify-center mb-12">
              {renderWheel()}
            </div>
            
            {/* Form Section */}
            <div ref={formRef} className="px-4 md:px-6 pb-8">
              <Card className="bg-white rounded-[20px] shadow-lg max-w-md mx-auto">
                <CardContent className="p-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-4 text-center">
                    Remplissez vos informations
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Prénom *
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                          type="text"
                          value={formData.firstName}
                          onChange={(e) => handleInputChange('firstName', e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                            formErrors.firstName ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Votre prénom"
                        />
                      </div>
                      {formErrors.firstName && (
                        <p className="text-red-500 text-sm mt-1">{formErrors.firstName}</p>
                      )}
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Téléphone *
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => handleInputChange('phone', e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                            formErrors.phone ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Votre numéro de téléphone"
                        />
                      </div>
                      {formErrors.phone && (
                        <p className="text-red-500 text-sm mt-1">{formErrors.phone}</p>
                      )}
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email *
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => handleInputChange('email', e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                            formErrors.email ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Votre adresse email"
                        />
                      </div>
                      {formErrors.email && (
                        <p className="text-red-500 text-sm mt-1">{formErrors.email}</p>
                      )}
                    </div>
                    
                    <Button
                      onClick={spinWheel}
                      disabled={isSpinning}
                      className="w-full bg-gradient-to-r from-yellow-400 to-yellow-500 hover:from-yellow-500 hover:to-yellow-600 text-black font-bold py-4 rounded-lg text-lg transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSpinning ? 'Tournage en cours...' : 'TOURNER LA ROUE !'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            {/* Result Section */}
            {gameState === 'result' && (
              <div className="px-4 md:px-6 pb-8">
                <Card className="bg-white rounded-[20px] shadow-lg max-w-md mx-auto">
                  <CardContent className="p-6 text-center">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle className="w-8 h-8 text-green-600" />
                    </div>
                    
                    <h3 className="text-2xl font-bold text-gray-800 mb-2">
                      Félicitations !
                    </h3>
                    
                    <p className="text-lg text-gray-600 mb-4">
                      Vous avez gagné :
                    </p>
                    
                    <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4 mb-6">
                      <p className="text-xl font-bold text-yellow-800">
                        {wonPrize}
                      </p>
                    </div>
                    
                    {qrCodeGenerated && (
                      <div className="mb-6">
                        <p className="text-sm text-gray-600 mb-3">
                          Scannez ce QR code pour récupérer votre prix :
                        </p>
                        <div className="flex justify-center">
                          {generateQRCode()}
                        </div>
                      </div>
                    )}
                    
                    <Button
                      onClick={onClose}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg"
                    >
                      Fermer
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};