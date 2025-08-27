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

  // Exact prizes from the image
  const prizes = [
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
        const prize = prizes[winningIndex];
        
        setWonPrize(prize);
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
          <circle cx={centerX} cy={centerY} r={radius + 30} fill="url(#goldRing)" stroke="#B8860B" strokeWidth="4" />
          <circle cx={centerX} cy={centerY} r={radius + 15} fill="#8B4513" stroke="#654321" strokeWidth="2" />
          
          {/* Golden bulbs around the rim - 32 bulbs like in the image */}
          {[...Array(32)].map((_, i) => {
            const angle = (i * 11.25) * (Math.PI / 180); // 32 bulbs, 11.25 degrees apart
            const circleRadius = radius + 22;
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
                  fontSize="18"
                  fill={segmentColor === '#FFFFFF' ? '#000000' : '#FFFFFF'}
                  fontWeight="bold"
                  fontFamily="Arial, sans-serif"
                  transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                >
                  {prize}
                </text>
              </g>
            );
          })}
          
          {/* Center black circle - exactly like the image */}
          <circle cx={centerX} cy={centerY} r="20" fill="#000000" />
        </svg>
        
        {/* Yellow pointer - exactly like the image */}
        <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-10">
          <div className="relative">
            <div className="w-0 h-0 border-l-[25px] border-r-[25px] border-t-[50px] border-l-transparent border-r-transparent border-t-yellow-400"></div>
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
    <>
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
          {/* Main Game Interface */}
          <div className="h-full overflow-y-auto">
            {gameState === 'welcome' && (
              <div className="min-h-full bg-gray-50">
                
                {/* Banner Image at the top */}
                <div className="w-full h-56 bg-gradient-to-r from-blue-600 to-purple-600 relative overflow-hidden">
                  <img 
                    src="https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=1200" 
                    alt="Game Banner" 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black bg-opacity-30"></div>
                </div>
                
                {/* Content Section */}
                <div className="bg-white">
                  {/* Real Revyu Logo */}
                  <div className="text-center py-8">
                    <img 
                      src="/revyulogo.png" 
                      alt="Revyu Logo" 
                      className="h-16 w-auto mx-auto"
                    />
                  </div>
                  
                  {/* Title without bubble */}
                  <div className="text-center mb-4">
                    <h1 className="text-[#2d2d2d] text-4xl md:text-5xl font-bold">
                      Bienvenue au Jeu !
                    </h1>
                  </div>
                  
                  {/* Subtitle in smaller text */}
                  <div className="text-center mb-8">
                    <p className="text-[#6b7280] text-xl md:text-2xl font-normal max-w-2xl mx-auto px-4">
                      Tournez la roue et gagnez des prix incroyables !
                    </p>
                  </div>
                  
                  {/* Yellow JOUER MAINTENANT Button */}
                  <div className="text-center mb-12">
                    <Button
                      onClick={handlePlayClick}
                      className="bg-yellow-400 hover:bg-yellow-500 text-black px-12 py-4 text-xl font-bold rounded-[25px] shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                    >
                      🎮 JOUER MAINTENANT !
                    </Button>
                  </div>
                  
                  {/* Preview Wheel - smaller for preview */}
                  <div className="flex justify-center mb-12">
                    <div className="transform scale-75">
                      {renderWheel()}
                    </div>
                  </div>
                </div>
              </div>
            )}
            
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
                          placeholder="votre@email.com"
                          disabled={isSpinning}
                        />
                      </div>
                      {formErrors.email && (
                        <p className="text-red-600 text-[12px] mt-1">{formErrors.email}</p>
                      )}
                    </div>

                    {/* Spin Button */}
                    <Button
                      onClick={spinWheel}
                      disabled={isSpinning}
                      className="w-full bg-yellow-400 hover:bg-yellow-500 text-black px-6 py-4 text-[18px] font-bold rounded-[25px] shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {isSpinning ? '🎲 La roue tourne...' : '🚀 LANCER LE JEU !'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Spinning State */}
            {gameState === 'spinning' && (
              <div className="px-4 md:px-6 pb-8">
                <div className="text-center mb-8">
                  <h2 className="text-[#2d2d2d] text-[32px] font-bold mb-4">
                    🎲 La roue tourne...
                  </h2>
                  <p className="text-[#6b7280] text-[18px]">
                    Bonne chance !
                  </p>
                </div>
                {renderWheel()}
              </div>
            )}

            {/* Form Section */}
            {gameState === 'form' && (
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
                            placeholder="votre@email.com"
                            disabled={isSpinning}
                          />
                        </div>
                        {formErrors.email && (
                          <p className="text-red-600 text-[12px] mt-1">{formErrors.email}</p>
                        )}
                      </div>

                      {/* Spin Button */}
                      <Button
                        onClick={spinWheel}
                        disabled={isSpinning}
                        className="w-full bg-yellow-400 hover:bg-yellow-500 text-black px-6 py-4 text-[18px] font-bold rounded-[25px] shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                      >
                        {isSpinning ? '🎲 La roue tourne...' : '🚀 LANCER LE JEU !'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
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
    </>
  );
};