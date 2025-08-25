import React from 'react';

interface WheelComponentProps {
  size?: number;
  prizes?: string[];
  rotation?: number;
  className?: string;
}

export const WheelComponent: React.FC<WheelComponentProps> = ({
  size = 300,
  prizes = [
    "1 BOISSON",
    "1 BURGER",
    "1 DESSERT",
    "-50% COMMANDE",
    "-10% COMMANDE",
    "1 BURGER",
    "1 BOISSON",
    "-10% COMMANDE",
    "1 DESSERT",
    "-10% COMMANDE"
  ],
  rotation = 0,
  className = ""
}) => {
  const centerX = size / 2;
  const centerY = size / 2;
  const outerRadius = size / 2 - 10;
  const innerRadius = size / 2 - 40;
  const anglePerSegment = 360 / prizes.length;

  return (
    <div className={`relative ${className}`}>
      <svg 
        width={size} 
        height={size} 
        className="drop-shadow-lg"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        {/* Outer golden border with decorative circles */}
        <circle 
          cx={centerX} 
          cy={centerY} 
          r={outerRadius + 5} 
          fill="#FFD700" 
          stroke="#B8860B" 
          strokeWidth="2" 
        />
        
        {/* Decorative golden circles around the rim */}
        {[...Array(24)].map((_, i) => {
          const angle = (i * 15) * (Math.PI / 180);
          const circleRadius = outerRadius;
          const x = centerX + circleRadius * Math.cos(angle);
          const y = centerY + circleRadius * Math.sin(angle);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="4"
              fill="#FFD700"
              stroke="#B8860B"
              strokeWidth="0.5"
            />
          );
        })}
        
        {/* Main wheel segments */}
        {prizes.map((prize, index) => {
          const startAngle = (index * anglePerSegment - 90) * (Math.PI / 180); // -90 to start from top
          const endAngle = ((index + 1) * anglePerSegment - 90) * (Math.PI / 180);
          
          const x1 = centerX + outerRadius * Math.cos(startAngle);
          const y1 = centerY + outerRadius * Math.sin(startAngle);
          const x2 = centerX + outerRadius * Math.cos(endAngle);
          const y2 = centerY + outerRadius * Math.sin(endAngle);
          
          const largeArcFlag = anglePerSegment > 180 ? 1 : 0;
          
          const pathData = [
            `M ${centerX} ${centerY}`,
            `L ${x1} ${y1}`,
            `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
            'Z'
          ].join(' ');

          // Alternating colors: red and white
          const segmentColor = index % 2 === 0 ? '#DC2626' : '#FFFFFF';
          const textColor = index % 2 === 0 ? '#FFFFFF' : '#000000';

          // Calculate text position
          const textAngle = startAngle + (anglePerSegment * Math.PI / 180) / 2;
          const textRadius = outerRadius * 0.7;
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
                fontSize={size > 200 ? "12" : "8"}
                fill={textColor}
                fontWeight="bold"
                fontFamily="Arial, sans-serif"
                transform={`rotate(${(textAngle * 180 / Math.PI)}, ${textX}, ${textY})`}
              >
                {prize}
              </text>
            </g>
          );
        })}
        
        {/* Inner red circle */}
        <circle 
          cx={centerX} 
          cy={centerY} 
          r="25" 
          fill="#DC2626" 
          stroke="#FFD700" 
          strokeWidth="3" 
        />
        
        {/* Center golden circle */}
        <circle 
          cx={centerX} 
          cy={centerY} 
          r="15" 
          fill="#FFD700" 
        />
      </svg>
      
      {/* Pointer/Arrow at top */}
      <div 
        className="absolute z-10"
        style={{
          top: '5px',
          left: '50%',
          transform: 'translateX(-50%)'
        }}
      >
        <div className="relative">
          {/* Outer white triangle */}
          <div 
            className="w-0 h-0 border-l-[15px] border-r-[15px] border-b-[30px] border-l-transparent border-r-transparent border-b-white"
            style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}
          />
          {/* Inner red triangle */}
          <div 
            className="absolute top-[2px] left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[12px] border-r-[12px] border-b-[24px] border-l-transparent border-r-transparent border-b-red-600"
          />
        </div>
      </div>
    </div>
  );
};