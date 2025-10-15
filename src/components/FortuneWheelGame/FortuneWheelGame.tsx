import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Star, Gift, Target, Mail, Phone, User, CheckCircle, ExternalLink } from "lucide-react";
import { LanguageSwitcher } from "../LanguageSwitcher/LanguageSwitcher";
import { useLanguage } from "../../contexts/LanguageContext";

interface FortuneWheelGameProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

interface UserFormData {
  firstName: string;
  phone: string;
  email: string;
  acceptsMarketing: boolean;
  confirmationEmailLanguage: 'fr' | 'en' | 'es';
}

export const FortuneWheelGame: React.FC<FortuneWheelGameProps> = ({
  isOpen,
  onClose,
  gameData
}) => {
  const { t, language } = useLanguage();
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
    email: '',
    acceptsMarketing: false,
    confirmationEmailLanguage: 'fr'
  });
  
  const [formErrors, setFormErrors] = useState<Partial<UserFormData>>({});

  // Exact prizes from the image - translatable
  const prizes = [
    "🎁",
    t('game.wheel.lost'),
    "🎁",
    t('game.wheel.lost'),
    "🎁",
    t('game.wheel.lost')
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
    const centerX = 200;
    const centerY = 200;
    const radius = 160;
    const anglePerSegment = 360 / 6; // Fixed 6 segments exactly like GameEditor

    return (
      <div className="relative flex justify-center" ref={wheelRef}>
        <svg 
          width="400" 
          height="400" 
          className={`transition-transform duration-[4000ms] ease-out ${isSpinning ? '' : 'animate-none'}`}
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {/* Definitions for effects */}
          <defs>
            <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="8" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <radialGradient id="bulbGradient" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#FFFF99" stopOpacity="1"/>
              <stop offset="50%" stopColor="#FFD700" stopOpacity="0.8"/>
              <stop offset="100%" stopColor="#FFA500" stopOpacity="0.2"/>
            </radialGradient>
            <linearGradient id="wheelGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#DC2626" stopOpacity="1"/>
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0.7"/>
            </linearGradient>
          </defs>

          {/* Ring Color with external and internal yellow borders - enlarged */}
          <circle cx={centerX} cy={centerY} r={radius + 20} fill="none" stroke="#ffca4f" strokeWidth="3" />
          <circle cx={centerX} cy={centerY} r={radius + 17} fill="#FFD700" />
          <circle cx={centerX} cy={centerY} r={radius} fill="none" stroke="#ffca4f" strokeWidth="7" />
          
          {/* Scintillating bulbs inside the ring - larger and more diffuse */}
          {[...Array(24)].map((_, i) => {
            const angle = (i * 15) * (Math.PI / 180); // 24 bulbs, 15 degrees apart
            const circleRadius = radius + 8; // Inside the ring border
            const x = centerX + circleRadius * Math.cos(angle);
            const y = centerY + circleRadius * Math.sin(angle);
            return (
              <g key={i}>
                {/* Yellow bulb glow effect like real bulbs */}
                <circle
                  cx={x}
                  cy={y}
                  r="18"
                  fill="url(#bulbGradient)"
                  filter="url(#glow)"
                  opacity="0.35"
                />
                {/* Main bulb */}
                <circle
                  cx={x}
                  cy={y}
                  r="5"
                  fill="#FFFF99"
                />
                {/* Subtle highlight */}
              </g>
            );
          })}
          
          {/* Yellow cursor pointing down from top - positioned above bulbs */}
          <g transform={`translate(${centerX}, ${centerY - radius + 15})`} style={{ zIndex: 10 }}>
            <polygon
              points="-15,0 15,0 0,25"
              fill="#f4c040"
            />
          </g>
          
          {/* Wheel segments */}
          {prizes.map((prize, index) => {
            const segmentAngle = 360 / 6;
            const startAngle = (index * segmentAngle) * (Math.PI / 180);
            const endAngle = ((index + 1) * segmentAngle) * (Math.PI / 180);
            
            const x1 = centerX + radius * Math.cos(startAngle);
            const y1 = centerY + radius * Math.sin(startAngle);
            const x2 = centerX + radius * Math.cos(endAngle);
            const y2 = centerY + radius * Math.sin(endAngle);
            
            const largeArcFlag = segmentAngle > 180 ? 1 : 0;
            
            const pathData = [
              `M ${centerX} ${centerY}`,
              `L ${x1} ${y1}`,
              `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
              'Z'
            ].join(' ');

            // Alternating pattern: white and wheel color with gradient
            const segmentColor = index % 2 === 0 ? '#FFFFFF' : '#DC2626';

            // Calculate text position
            const textAngle = startAngle + (segmentAngle * Math.PI / 180) / 2;
            const textRadius = radius * 0.7;
            const textX = centerX + textRadius * Math.cos(textAngle);
            const textY = centerY + textRadius * Math.sin(textAngle);

            return (
              <g key={index}>
                <path
                  d={pathData}
                  fill={segmentColor}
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
                  {index % 2 === 0 ? "🎁" : "PERDU"}
                </text>
              </g>
            );
          })}
          
          {/* Smaller center circle (Ring Color) */}
          <circle cx={centerX} cy={centerY} r="12" fill="#FFD700" />
          
          {/* Golden triangle cursor pointing down from top - above segments */}
          <g transform={`translate(${centerX}, ${centerY - radius})`}>
            <polygon
              points="-15,0 15,0 0,25"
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
                  {t('game.popup.beforePlaying')}
                </h2>

                <div className="space-y-4 text-left mb-8">
                  <div className="flex items-start space-x-3">
                    <Target className="w-5 h-5 text-blue-600 mt-1 flex-shrink-0" />
                    <p className="text-[#2d2d2d] text-[16px]">
                      <strong>1/</strong> {t('game.popup.step1')} 🎯
                    </p>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Star className="w-5 h-5 text-yellow-500 mt-1 flex-shrink-0" />
                    <p className="text-[#2d2d2d] text-[16px]">
                      <strong>2/</strong> {t('game.popup.step2')} ⭐️
                    </p>
                  </div>
                  <div className="flex items-start space-x-3">
                    <Gift className="w-5 h-5 text-green-600 mt-1 flex-shrink-0" />
                    <p className="text-[#2d2d2d] text-[16px]">
                      <strong>3/</strong> {t('game.popup.step3')} 🎁
                    </p>
                  </div>
                </div>

                <Button
                  onClick={handleGoogleReview}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-4 rounded-[25px] font-semibold text-[16px] transition-all duration-200"
                >
                  <ExternalLink className="w-5 h-5 mr-2" />
                  {t('game.popup.leaveReview')}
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
                {t('game.welcome.title')}
              </h1>
            </div>

            {/* Subtitle */}
            <div className="text-center mb-8">
              <p className="text-white text-xl">
                {t('game.welcome.subtitle')}
              </p>
            </div>

            {/* Call-to-Action Button */}
            <div className="flex justify-center mb-8">
              <Button
                onClick={handlePlayClick}
                className="pulse-button bg-yellow-400 hover:bg-yellow-500 text-black px-8 py-4 text-xl font-bold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 animate-vibrate"
              >
                {t('game.welcome.playNow')}
              </Button>
            </div>
            
            {/* The wheel - exactly like the image */}
            <div className="flex justify-center mb-12">
              {renderWheel()}
            </div>
            
            {/* Form Section */}
            <div ref={formRef} className="px-4 md:px-6 pb-8">
              <Card className="bg-white rounded-[20px] shadow-xl max-w-md w-full mx-auto">
                <CardContent className="p-6">
                  <h2 className="text-[#2d2d2d] text-[24px] font-bold mb-6 text-center">
                    {t('game.welcome.infoTitle')}
                  </h2>
                  
                  <div className="space-y-4">
                    {/* First Name */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        {t('game.form.firstName')} *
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
                          placeholder={t('game.form.firstNamePlaceholder')}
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
                        {t('game.form.phone')} *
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
                          placeholder={t('game.form.phonePlaceholder')}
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
                        {t('game.form.email')} *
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
                          placeholder={t('game.form.emailPlaceholder')}
                          disabled={isSpinning}
                        />
                      </div>
                      {formErrors.email && (
                        <p className="text-red-600 text-[12px] mt-1">{formErrors.email}</p>
                      )}
                    </div>

                    {/* Marketing Consent - Radio buttons */}
                    <div className="pt-2">
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-3">
                        {t('game.form.marketingConsent')}
                      </label>
                      <div className="flex space-x-6">
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="radio"
                            name="marketing-consent"
                            checked={formData.acceptsMarketing === true}
                            onChange={() => setFormData(prev => ({ ...prev, acceptsMarketing: true }))}
                            className="w-4 h-4 text-yellow-400 bg-gray-100 border-gray-300 focus:ring-yellow-400 focus:ring-2"
                            disabled={isSpinning}
                          />
                          <span className="text-[#2d2d2d] text-[14px] font-medium">Oui</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="radio"
                            name="marketing-consent"
                            checked={formData.acceptsMarketing === false}
                            onChange={() => setFormData(prev => ({ ...prev, acceptsMarketing: false }))}
                            className="w-4 h-4 text-yellow-400 bg-gray-100 border-gray-300 focus:ring-yellow-400 focus:ring-2"
                            disabled={isSpinning}
                          />
                          <span className="text-[#2d2d2d] text-[14px] font-medium">Non</span>
                        </label>
                      </div>
                    </div>

                    {/* Confirmation Email Language */}
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        {t('game.form.emailLanguage')}
                      </label>
                      <div className="flex space-x-4">
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, confirmationEmailLanguage: 'fr' }))}
                          disabled={isSpinning}
                          className={`flex-1 py-3 px-4 border rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 ${
                            formData.confirmationEmailLanguage === 'fr'
                              ? 'border-yellow-400 bg-yellow-50'
                              : 'border-gray-300 hover:border-yellow-400'
                          }`}
                        >
                          <span className="text-2xl">🇫🇷</span>
                          <span className="text-[14px] font-medium">Français</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, confirmationEmailLanguage: 'en' }))}
                          disabled={isSpinning}
                          className={`flex-1 py-3 px-4 border rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 ${
                            formData.confirmationEmailLanguage === 'en'
                              ? 'border-yellow-400 bg-yellow-50'
                              : 'border-gray-300 hover:border-yellow-400'
                          }`}
                        >
                          <span className="text-2xl">🇬🇧</span>
                          <span className="text-[14px] font-medium">English</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, confirmationEmailLanguage: 'es' }))}
                          disabled={isSpinning}
                          className={`flex-1 py-3 px-4 border rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 ${
                            formData.confirmationEmailLanguage === 'es'
                              ? 'border-yellow-400 bg-yellow-50'
                              : 'border-gray-300 hover:border-yellow-400'
                          }`}
                        >
                          <span className="text-2xl">🇪🇸</span>
                          <span className="text-[14px] font-medium">Español</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Launch Game Button */}
                  <Button
                    onClick={spinWheel}
                    disabled={isSpinning}
                    className="w-auto mx-auto mt-6 bg-yellow-400 hover:bg-yellow-500 text-black px-8 py-4 text-[18px] font-bold rounded-[25px] shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 transform hover:scale-105 block text-center flex items-center justify-center"
                  >
                    {isSpinning ? `🎲 ${t('game.form.spinning')}` : `${t('game.form.launchGame')} 🚀`}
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
                  {t('game.result.congrats')}
                </h2>

                <p className="text-[#2d2d2d] text-[20px] font-semibold mb-6">
                  {t('game.result.youWon')} <span className="text-green-600">{wonPrize}</span>
                </p>
                
                {qrCodeGenerated ? (
                  <div className="space-y-6">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center justify-center mb-3">
                        <CheckCircle className="w-6 h-6 text-green-600 mr-2" />
                        <span className="text-green-800 font-semibold text-[16px]">
                          {t('game.result.qrSent')}
                        </span>
                      </div>
                      <p className="text-green-700 text-[14px] mb-4">
                        {t('game.result.qrSentTo')} <strong>{formData.email}</strong>
                      </p>

                      <div className="flex justify-center mb-4">
                        {generateQRCode()}
                      </div>

                      <p className="text-green-600 text-[12px]">
                        {t('game.result.presentCode')}
                      </p>
                    </div>
                    
                    <Button
                      onClick={onClose}
                      className="w-full bg-yellow-400 hover:bg-yellow-500 text-black px-6 py-3 text-[16px] font-semibold rounded-[25px] shadow-lg"
                    >
                      {t('game.result.close')}
                    </Button>
                  </div>
                ) : (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center justify-center mb-2">
                      <Mail className="w-5 h-5 text-blue-600 mr-2 animate-pulse" />
                      <span className="text-blue-800 font-semibold text-[16px]">
                        {t('game.result.generating')}
                      </span>
                    </div>
                    <p className="text-blue-700 text-[14px]">
                      {t('game.result.generatingDesc')}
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
        
        {/* Language Switcher - Fixed top left */}
        <div className="fixed top-4 left-4 z-50">
          <LanguageSwitcher
            position="inline"
            size="sm"
            showText={true}
          />
        </div>
      </div>
    </div>
  );
};