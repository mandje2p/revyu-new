import React, { useState, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, RotateCcw, Star, ExternalLink, Mail, CheckCircle } from "lucide-react";

interface GamePreviewProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

export const GamePreview: React.FC<GamePreviewProps> = ({ 
  isOpen, 
  onClose, 
  gameData 
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);
  const [wonPrize, setWonPrize] = useState("");
  const [rotation, setRotation] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [hasSpun, setHasSpun] = useState(false);
  const [showWinMessage, setShowWinMessage] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const prizes = [
    "10% Discount",
    "Free Coffee", 
    "5% Discount",
    "Try Again",
    "20% Discount",
    "Free Dessert"
  ];

  const spinWheel = () => {
    if (isSpinning) return;
    
    setHasSpun(true);
    setIsSpinning(true);
    
    // Calculate random rotation (multiple full rotations + random position)
    const spins = 5 + Math.random() * 5; // 5-10 full rotations
    const finalRotation = rotation + (spins * 360) + Math.random() * 360;
    setRotation(finalRotation);
    
    // Determine winning prize based on final position
    setTimeout(() => {
      const normalizedRotation = finalRotation % 360;
      const segmentAngle = 360 / prizes.length;
      const winningIndex = Math.floor((360 - normalizedRotation + segmentAngle/2) / segmentAngle) % prizes.length;
      const randomPrize = prizes[winningIndex];
      
      setWonPrize(randomPrize);
      setIsSpinning(false);
      
      // Show confetti animation
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2000);
      
      // Show win message if not "Try Again"
      if (!randomPrize.includes("Try Again")) {
        setTimeout(() => setShowWinMessage(true), 2000);
        // Simulate QR code email sending
        setTimeout(() => {
          setEmailSent(true);
        }, 3000);
      }
    }, 3000);
  };


  const renderWheel = () => {
    const centerX = 150;
    const centerY = 150;
    const radius = 130;
    const anglePerSegment = 360 / 6;
    const prizes = ["GAIN 1", "GAIN 2", "GAIN 3", "GAIN 4", "GAIN 5", "GAIN 6"];

    return (
      <div className="flex justify-center mb-6 relative">
        <div className="relative">
          <svg 
            width="320" 
            height="320" 
            className={`transition-transform duration-[4000ms] ease-out ${hasSpun ? '' : 'animate-none'}`}
            style={{ transform: `rotate(${rotation}deg)` }}
          >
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

            {/* Outer golden ring */}
            <circle cx={centerX} cy={centerY} r={radius + 25} fill="url(#goldRing)" stroke="#B8860B" strokeWidth="3" />
            <circle cx={centerX} cy={centerY} r={radius + 12} fill="#8B4513" stroke="#654321" strokeWidth="2" />
            
            {/* Golden bulbs around the rim - 30 bulbs */}
            {[...Array(30)].map((_, i) => {
              const angle = (i * 12) * (Math.PI / 180); // 30 bulbs, 12 degrees apart
              const circleRadius = radius + 18;
              const x = centerX + circleRadius * Math.cos(angle);
              const y = centerY + circleRadius * Math.sin(angle);
              return (
                <g key={i}>
                  {/* Glow effect */}
                  <circle
                    cx={x}
                    cy={y}
                    r="10"
                    fill="url(#bulbGradient)"
                    filter="url(#glow)"
                    opacity="0.9"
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
                    cx={x - 1.5}
                    cy={y - 1.5}
                    r="2.5"
                    fill="#FFFFFF"
                    opacity="0.8"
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

              // Alternating colors: red and white like in the image
              const segmentColor = index % 2 === 0 ? '#DC143C' : '#FFFFFF';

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
                    stroke="#FFD700"
                    strokeWidth="2"
                  />
                  <text
                    x={textX}
                    y={textY}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="11"
                    fill={segmentColor === '#FFFFFF' ? '#333' : '#FFF'}
                    fontWeight="bold"
                    transform={`rotate(${(startAngle + endAngle) / 2 * 180 / Math.PI}, ${textX}, ${textY})`}
                  >
                    {prize}
                  </text>
                </g>
              );
            })}
            
            {/* Center black circle */}
            <circle cx={centerX} cy={centerY} r="18" fill="#000000" />
          </svg>
          
          {/* Yellow pointer at top */}
          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 z-10">
            <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-b-[25px] border-l-transparent border-r-transparent border-b-yellow-400 drop-shadow-lg"></div>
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
                  stroke="#000000"
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-2xl h-[80vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
            Game Preview: {gameData?.name}
          </h2>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Game Content */}
        <div className="flex-1 p-6 flex flex-col items-center justify-center bg-gray-50">
          {!showWinMessage ? (
            <>
              <h3 className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-6 text-center">
                Spin the Wheel to Win Amazing Prizes!
              </h3>
              
              {renderWheel()}
              
              <Button
                onClick={spinWheel}
                disabled={isSpinning}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-4 text-[16px] font-semibold rounded-lg disabled:opacity-50"
              >
                <RotateCcw className={`w-5 h-5 mr-2 ${isSpinning ? 'animate-spin' : ''}`} />
                {isSpinning ? 'Spinning...' : 'SPIN THE WHEEL!'}
              </Button>
              
              {wonPrize && !isSpinning && (
                <div className="mt-6 text-center animate-bounce">
                  <div className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold mb-2">
                    🎉 Congratulations!
                  </div>
                  <div className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-medium">
                    You won: {wonPrize}
                  </div>
                </div>
              )}
            </>
          ) : (
            <Card className="bg-white rounded-[12px] border border-gray-200 p-8 text-center max-w-lg shadow-lg animate-fade-in">
              <CardContent className="p-0">
                <div className="text-6xl mb-4">🎉</div>
                <h3 className="text-[#2d2d2d] text-[24px] [font-family:'Inter',Helvetica] font-bold mb-4">
                  Félicitations !
                </h3>
                <p className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-4">
                  Vous avez gagné : {wonPrize}
                </p>
                
                {emailSent ? (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                    <div className="flex items-center justify-center mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      <span className="text-green-800 font-semibold text-[16px]">
                        Code QR envoyé !
                      </span>
                    </div>
                    <p className="text-green-700 text-[14px]">
                      Votre code QR a été envoyé à votre adresse email.
                    </p>
                    <p className="text-green-600 text-[12px] mt-2">
                      Présentez ce code pour récupérer votre prix dans les 30 jours.
                    </p>
                  </div>
                ) : (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                    <div className="flex items-center justify-center mb-2">
                      <Mail className="w-5 h-5 text-blue-600 mr-2 animate-pulse" />
                      <span className="text-blue-800 font-semibold text-[16px]">
                        Envoi en cours...
                      </span>
                    </div>
                    <p className="text-blue-700 text-[14px]">
                      Votre code QR est en cours d'envoi par email.
                    </p>
                  </div>
                )}
                
                <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mb-6">
                  Merci d'avoir participé à notre jeu !
                </p>
                  fontSize="14"
                <Button
                  onClick={onClose}
                  fontFamily="Arial, sans-serif"
                  className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-3 rounded-lg font-semibold"
                >
                  Fermer
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center p-6 border-t border-gray-200">
          {!showWinMessage && (
            <Button
              onClick={onClose}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-2 rounded-lg"
            >
              Fermer l'aperçu
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};