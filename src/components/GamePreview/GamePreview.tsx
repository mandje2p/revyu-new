import React, { useState, useEffect } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, RotateCcw, Star, ExternalLink } from "lucide-react";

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
      
      // Show review prompt if not "Try Again"
      if (!randomPrize.includes("Try Again")) {
        setTimeout(() => setShowReviewPrompt(true), 2000);
      }
    }, 3000);
  };

  const handleGoogleReview = () => {
    // Open Google review link in new tab
    window.open("https://www.google.com/search?q=restaurant+le+gourmet+paris+reviews", "_blank");
    setShowReviewPrompt(false);
  };

  const renderWheel = () => {
    const centerX = 150;
    const centerY = 150;
    const radius = 120;
    const anglePerSegment = 360 / 6;

    return (
      <div className="flex justify-center mb-6 relative">
        <div className="relative">
          <svg 
            width="300" 
            height="300" 
            className={`transition-transform duration-[4000ms] ease-out ${hasSpun ? '' : 'animate-none'}`}
            style={{ transform: `rotate(${rotation}deg)` }}
          >
            {/* Outer golden ring */}
            <circle cx={centerX} cy={centerY} r={radius + 8} fill="#FFD700" />
            <circle cx={centerX} cy={centerY} r={radius + 5} fill="#FFA500" />
            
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

              const segmentColor = index % 2 === 0 ? '#DC2626' : '#FFFFFF';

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
            
            {/* Center golden circle */}
            <circle cx={centerX} cy={centerY} r="15" fill="#FFD700" />
            <circle cx={centerX} cy={centerY} r="10" fill="#FFA500" />
          </svg>
          
          {/* Pointer */}
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-10">
            <div className="w-0 h-0 border-l-[15px] border-r-[15px] border-b-[30px] border-l-transparent border-r-transparent border-b-red-600 drop-shadow-lg"></div>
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
          {!showReviewPrompt ? (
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
            <Card className="bg-white rounded-[12px] border border-gray-200 p-8 text-center max-w-md shadow-lg animate-fade-in">
              <CardContent className="p-0">
                <div className="text-6xl mb-4">🎉</div>
                <h3 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-bold mb-4">
                  Congratulations!
                </h3>
                <p className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-medium mb-4">
                  You won: {wonPrize}
                </p>
                <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mb-6">
                  Please leave us a Google review to claim your prize!
                </p>
                
                <div className="space-y-3">
                  <Button
                    onClick={handleGoogleReview}
                    className="w-full bg-[#4285F4] hover:bg-[#3367D6] text-white px-6 py-3 rounded-lg"
                  >
                    <Star className="w-4 h-4 mr-2" />
                    Leave Google Review
                    <ExternalLink className="w-4 h-4 ml-2" />
                  </Button>
                  
                  <Button
                    onClick={() => setShowReviewPrompt(false)}
                    variant="outline"
                    className="w-full border-gray-300 text-[#6b7280] px-6 py-2 hover:bg-gray-50"
                  >
                    Maybe Later
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center p-6 border-t border-gray-200">
          <Button
            onClick={onClose}
            className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-2 rounded-lg"
          >
            Close Preview
          </Button>
        </div>
      </div>
    </div>
  );
};