import React, { useState, useRef } from 'react';
import { CasinoWheel } from './CasinoWheel';

interface SpinningWheelProps {
  size?: number;
  isInteractive?: boolean;
  onSpinComplete?: (result: string) => void;
  className?: string;
  variant?: 'default' | 'casino';
  customColors?: {
    primary: string;
    secondary: string;
    ledColor: string;
    rimColor: string;
    centerColor: string;
  };
  segments?: string[];
}

export const SpinningWheel: React.FC<SpinningWheelProps> = ({
  size = 300,
  isInteractive = true,
  onSpinComplete,
  className = '',
  variant = 'default',
  customColors,
  segments
}) => {
  // Use casino variant if specified
  if (variant === 'casino') {
    return (
      <CasinoWheel
        size={size}
        isInteractive={isInteractive}
        onSpinComplete={onSpinComplete}
        className={className}
        customColors={customColors}
        segments={segments}
      />
    );
  }

  // Original wheel implementation continues below...
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const wheelRef = useRef<HTMLDivElement>(null);

  // Default 8 segments with distinct colors
  const defaultSegments = [
    { label: segments?.[0] || 'Gain 1', color: '#FF6B6B', textColor: '#FFFFFF' },
    { label: segments?.[1] || 'Gain 2', color: '#4ECDC4', textColor: '#FFFFFF' },
    { label: segments?.[2] || 'Gain 3', color: '#45B7D1', textColor: '#FFFFFF' },
    { label: segments?.[3] || 'Gain 4', color: '#96CEB4', textColor: '#FFFFFF' },
    { label: segments?.[4] || 'Gain 5', color: '#FFEAA7', textColor: '#2D3436' },
    { label: segments?.[5] || 'Gain 6', color: '#DDA0DD', textColor: '#FFFFFF' },
    { label: segments?.[6] || 'Gain 7', color: '#98D8C8', textColor: '#2D3436' },
    { label: segments?.[7] || 'Gain 8', color: '#F7DC6F', textColor: '#2D3436' }
  ];

  const centerX = size / 2;
  const centerY = size / 2;
  const radius = (size / 2) - 20;
  const anglePerSegment = 360 / defaultSegments.length;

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
      const winningSegment = defaultSegments[winningIndex];
      
      setIsSpinning(false);
      onSpinComplete?.(winningSegment.label);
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
    const textRadius = radius * 0.7;
    const x = centerX + textRadius * Math.cos(angle);
    const y = centerY + textRadius * Math.sin(angle);
    const rotation = (index * anglePerSegment + anglePerSegment / 2) % 360;
    
    return { x, y, rotation };
  };

  return (
    <div className={`spinning-wheel-container ${className}`} style={{ width: size, height: size }}>
      <div 
        ref={wheelRef}
        className={`spinning-wheel ${isSpinning ? 'spinning' : ''} ${isInteractive ? 'interactive' : ''}`}
        style={{
          width: size,
          height: size,
          transform: `rotate(${rotation}deg)`,
          transition: isSpinning ? 'transform 4s cubic-bezier(0.25, 0.1, 0.25, 1)' : 'none'
        }}
        onClick={handleSpin}
      >
        <svg width={size} height={size} className="wheel-svg">
          {/* Outer ring */}
          <circle
            cx={centerX}
            cy={centerY}
            r={radius + 10}
            fill="#FFD700"
            stroke="#B8860B"
            strokeWidth="2"
          />
          
          {/* Segments */}
          {defaultSegments.map((segment, index) => (
            <g key={index}>
              <path
                d={createSegmentPath(index)}
                fill={segment.color}
                stroke="#FFFFFF"
                strokeWidth="2"
                className="wheel-segment"
              />
              <text
                x={getTextPosition(index).x}
                y={getTextPosition(index).y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={size > 200 ? "14" : "10"}
                fontWeight="bold"
                fill={segment.textColor}
                transform={`rotate(${getTextPosition(index).rotation}, ${getTextPosition(index).x}, ${getTextPosition(index).y})`}
                className="wheel-text"
              >
                {segment.label}
              </text>
            </g>
          ))}
          
          {/* Center circle */}
          <circle
            cx={centerX}
            cy={centerY}
            r="20"
            fill="#2D3436"
            stroke="#FFD700"
            strokeWidth="3"
          />
        </svg>
        
        {/* Pointer */}
        <div 
          className="wheel-pointer"
          style={{
            position: 'absolute',
            top: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '0',
            height: '0',
            borderLeft: '15px solid transparent',
            borderRight: '15px solid transparent',
            borderTop: '30px solid #FFD700',
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))',
            zIndex: 10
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
            bottom: '-60px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#FFD700',
            color: '#2D3436',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '25px',
            fontSize: '16px',
            fontWeight: 'bold',
            cursor: isSpinning ? 'not-allowed' : 'pointer',
            boxShadow: '0 4px 8px rgba(0,0,0,0.2)',
            transition: 'all 0.3s ease',
            opacity: isSpinning ? 0.7 : 1
          }}
        >
          {isSpinning ? 'SPINNING...' : 'SPIN!'}
        </button>
      )}
      
      <style jsx>{`
        .spinning-wheel-container {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .spinning-wheel {
          position: relative;
          border-radius: 50%;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        }
        
        .spinning-wheel.interactive {
          cursor: pointer;
        }
        
        .spinning-wheel.interactive:hover {
          transform: scale(1.02);
          transition: transform 0.3s ease;
        }
        
        .wheel-svg {
          border-radius: 50%;
        }
        
        .wheel-segment {
          transition: opacity 0.3s ease;
        }
        
        .spinning-wheel.interactive:hover .wheel-segment {
          opacity: 0.9;
        }
        
        .wheel-text {
          pointer-events: none;
          user-select: none;
        }
        
        .spin-button:hover:not(:disabled) {
          background-color: #F1C40F;
          transform: translateX(-50%) translateY(-2px);
          box-shadow: 0 6px 12px rgba(0,0,0,0.3);
        }
        
        @media (max-width: 768px) {
          .spinning-wheel-container {
            transform: scale(0.8);
          }
        }
      `}</style>
    </div>
  );
};