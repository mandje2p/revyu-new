import React, { useState, useRef } from 'react';

interface CasinoWheelProps {
  size?: number;
  isInteractive?: boolean;
  onSpinComplete?: (result: string) => void;
  className?: string;
  customColors?: {
    primary: string;
    secondary: string;
    ledColor: string;
    rimColor: string;
    centerColor: string;
  };
  segments?: string[];
}

export const CasinoWheel: React.FC<CasinoWheelProps> = ({
  size = 400,
  isInteractive = true,
  onSpinComplete,
  className = '',
  customColors,
  segments: customSegments
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const wheelRef = useRef<HTMLDivElement>(null);

  // Default segments matching the reference image
  const defaultSegments = [
    'GAIN 1', 'GAIN 2', 'GAIN 3', 'GAIN 4', 
    'GAIN 5', 'GAIN 6', 'GAIN 7', 'GAIN 8'
  ];
  
  const segments = customSegments || defaultSegments;

  // Color scheme matching the reference with customization support
  const colors = {
    primary: customColors?.primary || '#DC143C',      // Deep red
    secondary: customColors?.secondary || '#FFFFFF',   // Pure white
    ledColor: customColors?.ledColor || '#FFD700',     // Golden LED
    rimColor: customColors?.rimColor || '#B8860B',     // Dark gold rim
    centerColor: customColors?.centerColor || '#000000' // Black center
  };

  const centerX = size / 2;
  const centerY = size / 2;
  const radius = (size / 2) - 40; // Account for LED ring
  const anglePerSegment = 360 / segments.length;
  const ledRadius = radius + 25;
  const numLeds = 32; // Matching reference image

  const handleSpin = () => {
    if (!isInteractive || isSpinning) return;

    setIsSpinning(true);
    
    // Generate random rotation (5-10 full rotations + random position)
    const spins = 5 + Math.random() * 5;
    const finalRotation = rotation + (spins * 360) + Math.random() * 360;
    setRotation(finalRotation);

    // Determine winning segment
    setTimeout(() => {
      const normalizedRotation = finalRotation % 360;
      const adjustedRotation = (360 - normalizedRotation + (anglePerSegment / 2)) % 360;
      const winningIndex = Math.floor(adjustedRotation / anglePerSegment);
      const winningSegment = segments[winningIndex];
      
      setIsSpinning(false);
      onSpinComplete?.(winningSegment);
    }, 4000);
  };

  const createSegmentPath = (index: number) => {
    const startAngle = (index * anglePerSegment - 90) * (Math.PI / 180);
    const endAngle = ((index + 1) * anglePerSegment - 90) * (Math.PI / 180);
    
    const x1 = centerX + radius * Math.cos(startAngle);
    const y1 = centerY + radius * Math.sin(startAngle);
    const x2 = centerX + radius * Math.cos(endAngle);
    const y2 = centerY + radius * Math.sin(endAngle);
    
    const largeArcFlag = anglePerSegment > 180 ? 1 : 0;
    
    return [
      `M ${centerX} ${centerY}`,
      `L ${x1} ${y1}`,
      `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
      'Z'
    ].join(' ');
  };

  const getTextPosition = (index: number) => {
    const angle = (index * anglePerSegment + anglePerSegment / 2 - 90) * (Math.PI / 180);
    const textRadius = radius * 0.65;
    const x = centerX + textRadius * Math.cos(angle);
    const y = centerY + textRadius * Math.sin(angle);
    const rotation = (index * anglePerSegment + anglePerSegment / 2) % 360;
    
    return { x, y, rotation };
  };

  return (
    <div className={`casino-wheel-container ${className}`} style={{ width: size, height: size }}>
      <div 
        ref={wheelRef}
        className={`casino-wheel ${isSpinning ? 'spinning' : ''} ${isInteractive ? 'interactive' : ''}`}
        style={{
          width: size,
          height: size,
          transform: `rotate(${rotation}deg)`,
          transition: isSpinning ? 'transform 4s cubic-bezier(0.25, 0.1, 0.25, 1)' : 'none'
        }}
        onClick={handleSpin}
      >
        <svg width={size} height={size} className="wheel-svg">
          {/* Definitions for gradients and filters */}
          <defs>
            {/* Golden rim gradient */}
            <radialGradient id="rimGradient" cx="50%" cy="30%">
              <stop offset="0%" stopColor="#FFD700" />
              <stop offset="50%" stopColor="#FFA500" />
              <stop offset="100%" stopColor={colors.rimColor} />
            </radialGradient>
            
            {/* LED glow effect */}
            <filter id="ledGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge> 
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            
            {/* Segment shadow */}
            <filter id="segmentShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3"/>
            </filter>
            
            {/* Center shadow */}
            <filter id="centerShadow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodOpacity="0.5"/>
            </filter>
          </defs>

          {/* Outer LED ring background */}
          <circle
            cx={centerX}
            cy={centerY}
            r={ledRadius + 15}
            fill="url(#rimGradient)"
            stroke={colors.rimColor}
            strokeWidth="3"
            filter="url(#segmentShadow)"
          />
          
          {/* LED lights around the rim */}
          {[...Array(numLeds)].map((_, i) => {
            const angle = (i * (360 / numLeds)) * (Math.PI / 180);
            const x = centerX + ledRadius * Math.cos(angle);
            const y = centerY + ledRadius * Math.sin(angle);
            
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="6"
                fill={colors.ledColor}
                stroke="#B8860B"
                strokeWidth="1"
                filter="url(#ledGlow)"
                className="led-light"
              />
            );
          })}
          
          {/* Inner rim */}
          <circle
            cx={centerX}
            cy={centerY}
            r={radius + 8}
            fill="url(#rimGradient)"
            stroke={colors.rimColor}
            strokeWidth="2"
          />
          
          {/* Wheel segments */}
          {segments.map((segment, index) => {
            const segmentColor = index % 2 === 0 ? colors.primary : colors.secondary;
            const textColor = index % 2 === 0 ? '#FFFFFF' : '#000000';
            
            return (
              <g key={index}>
                <path
                  d={createSegmentPath(index)}
                  fill={segmentColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  filter="url(#segmentShadow)"
                  className="wheel-segment"
                />
                <text
                  x={getTextPosition(index).x}
                  y={getTextPosition(index).y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={size > 300 ? "18" : "14"}
                  fontWeight="900"
                  fontFamily="Arial, sans-serif"
                  fill={textColor}
                  transform={`rotate(${getTextPosition(index).rotation}, ${getTextPosition(index).x}, ${getTextPosition(index).y})`}
                  className="wheel-text"
                  style={{
                    textShadow: index % 2 === 0 ? '1px 1px 2px rgba(0,0,0,0.5)' : '1px 1px 2px rgba(0,0,0,0.2)',
                    letterSpacing: '1px'
                  }}
                >
                  {segment}
                </text>
              </g>
            );
          })}
          
          {/* Center hub with depth */}
          <circle
            cx={centerX}
            cy={centerY}
            r="25"
            fill={colors.centerColor}
            stroke={colors.rimColor}
            strokeWidth="3"
            filter="url(#centerShadow)"
          />
          
          {/* Center highlight */}
          <circle
            cx={centerX}
            cy={centerY}
            r="15"
            fill="radial-gradient(circle at 30% 30%, rgba(255,255,255,0.3), transparent 70%)"
          />
        </svg>
        
        {/* Pointer - positioned at top */}
        <div 
          className="wheel-pointer"
          style={{
            position: 'absolute',
            top: '15px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '0',
            height: '0',
            borderLeft: '20px solid transparent',
            borderRight: '20px solid transparent',
            borderTop: '35px solid #FFD700',
            filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.4))',
            zIndex: 10
          }}
        />
        
        {/* Inner pointer detail */}
        <div 
          style={{
            position: 'absolute',
            top: '18px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '0',
            height: '0',
            borderLeft: '15px solid transparent',
            borderRight: '15px solid transparent',
            borderTop: '28px solid #FFA500',
            zIndex: 11
          }}
        />
      </div>
      
      {isInteractive && (
        <button
          className="spin-button"
          onClick={handleSpin}
          disabled={isSpinning}
          style={{
            position: 'absolute',
            bottom: '-80px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#FFD700',
            color: '#2D3436',
            border: 'none',
            padding: '16px 32px',
            borderRadius: '25px',
            fontSize: '18px',
            fontWeight: 'bold',
            cursor: isSpinning ? 'not-allowed' : 'pointer',
            boxShadow: '0 6px 20px rgba(255, 215, 0, 0.4)',
            transition: 'all 0.3s ease',
            opacity: isSpinning ? 0.7 : 1,
            textTransform: 'uppercase',
            letterSpacing: '1px'
          }}
          onMouseEnter={(e) => {
            if (!isSpinning) {
              e.currentTarget.style.backgroundColor = '#F1C40F';
              e.currentTarget.style.transform = 'translateX(-50%) translateY(-3px)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(255, 215, 0, 0.6)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isSpinning) {
              e.currentTarget.style.backgroundColor = '#FFD700';
              e.currentTarget.style.transform = 'translateX(-50%) translateY(0px)';
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(255, 215, 0, 0.4)';
            }
          }}
        >
          {isSpinning ? 'SPINNING...' : 'SPIN!'}
        </button>
      )}
      
      <style jsx>{`
        .casino-wheel-container {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .casino-wheel {
          position: relative;
          border-radius: 50%;
          box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
        }
        
        .casino-wheel.interactive {
          cursor: pointer;
        }
        
        .casino-wheel.interactive:hover {
          transform: scale(1.02);
          transition: transform 0.3s ease;
        }
        
        .wheel-svg {
          border-radius: 50%;
          overflow: visible;
        }
        
        .wheel-segment {
          transition: opacity 0.3s ease;
        }
        
        .casino-wheel.interactive:hover .wheel-segment {
          opacity: 0.95;
        }
        
        .wheel-text {
          pointer-events: none;
          user-select: none;
        }
        
        .led-light {
          animation: ledPulse 2s ease-in-out infinite alternate;
        }
        
        @keyframes ledPulse {
          0% { opacity: 0.8; }
          100% { opacity: 1; }
        }
        
        .casino-wheel.spinning .led-light {
          animation: ledPulse 0.1s ease-in-out infinite alternate;
        }
        
        @media (max-width: 768px) {
          .casino-wheel-container {
            transform: scale(0.8);
          }
        }
      `}</style>
    </div>
  );
};