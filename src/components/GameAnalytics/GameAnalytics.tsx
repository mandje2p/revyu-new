import React, { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X } from "lucide-react";

interface GameAnalyticsProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

export const GameAnalytics: React.FC<GameAnalyticsProps> = ({ 
  isOpen, 
  onClose, 
  gameData 
}) => {
  if (!isOpen) return null;
  const [selectedPeriod, setSelectedPeriod] = useState('Week');

  const analyticsData = {
    dailyPlays: [
      { date: '2024-01-15', plays: 45, reviews: 32 },
      { date: '2024-01-16', plays: 67, reviews: 48 },
      { date: '2024-01-17', plays: 52, reviews: 37 },
      { date: '2024-01-18', plays: 78, reviews: 55 },
      { date: '2024-01-19', plays: 89, reviews: 63 },
      { date: '2024-01-20', plays: 94, reviews: 67 },
      { date: '2024-01-21', plays: 102, reviews: 73 },
    ],
    prizeDistribution: [
      { prize: '10% Discount', won: 156, percentage: 25 },
      { prize: 'Free Coffee', won: 124, percentage: 20 },
      { prize: '5% Discount', won: 187, percentage: 30 },
      { prize: 'Try Again', won: 218, percentage: 35 },
      { prize: '20% Discount', won: 62, percentage: 10 },
      { prize: 'Free Dessert', won: 31, percentage: 5 },
    ]
  };

  // Get chart data based on selected period
  const getChartData = (period: string) => {
    const chartDataMap = {
      'Day': [
        { label: '00h', plays: 8, reviews: 6 },
        { label: '04h', plays: 12, reviews: 9 },
        { label: '08h', plays: 25, reviews: 18 },
        { label: '12h', plays: 35, reviews: 25 },
        { label: '16h', plays: 42, reviews: 30 },
        { label: '20h', plays: 28, reviews: 20 }
      ],
      'Week': analyticsData.dailyPlays.map(d => ({ label: new Date(d.date).toLocaleDateString('fr-FR', { weekday: 'short' }), plays: d.plays, reviews: d.reviews })),
      'Month': [
        { label: 'W1', plays: 420, reviews: 315 },
        { label: 'W2', plays: 380, reviews: 290 },
        { label: 'W3', plays: 450, reviews: 340 },
        { label: 'W4', plays: 520, reviews: 395 }
      ],
      'Year': [
        { label: 'Jan', plays: 1200, reviews: 890 },
        { label: 'Feb', plays: 1350, reviews: 980 },
        { label: 'Mar', plays: 1180, reviews: 850 },
        { label: 'Apr', plays: 1420, reviews: 1050 },
        { label: 'May', plays: 1380, reviews: 1020 },
        { label: 'Jun', plays: 1580, reviews: 1180 }
      ]
    };
    return chartDataMap[period] || chartDataMap['Week'];
  };

  const currentChartData = getChartData(selectedPeriod);
  const maxValue = Math.max(...currentChartData.map(d => Math.max(d.plays, d.reviews)));

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-6xl h-[85vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              Game Analytics
            </h2>
            <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
              {gameData?.name} - Detailed performance metrics
            </p>
          </div>
          <Button 
            variant="outline" 
            onClick={onClose}
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
          >
            Close
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">

          {/* Charts Section */}
          <div className="grid grid-cols-2 gap-8">
            {/* Daily Performance */}
            <Card className="bg-gray-50 rounded-lg border border-gray-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-1">Performance Analytics</h3>
                    <p className="text-[#6b7280] text-[14px]">Track plays and reviews over time</p>
                  </div>
                  
                  {/* Period Selector */}
                  <div className="flex items-center space-x-3">
                    <label className="text-[#595959] text-[14px] font-medium">Period:</label>
                    <select
                      value={selectedPeriod}
                      onChange={(e) => setSelectedPeriod(e.target.value)}
                      className="bg-gray-100 border border-gray-300 rounded-[25px] px-4 py-2 text-[12px] font-medium text-[#595959] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    >
                      <option value="Day">Day</option>
                      <option value="Week">Week</option>
                      <option value="Month">Month</option>
                      <option value="Year">Year</option>
                    </select>
                  </div>
                </div>
                
                <div className="h-64 relative overflow-hidden">
                  <svg width="100%" height="100%" viewBox="0 0 400 250" className="absolute inset-0">
                    <defs>
                      <linearGradient id="analyticsGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#C4BAD9" stopOpacity="0.3"/>
                        <stop offset="100%" stopColor="#C4BAD9" stopOpacity="0.1"/>
                      </linearGradient>
                    </defs>
                    
                    {/* Generate path for line chart */}
                    {(() => {
                      const maxPlays = Math.max(...currentChartData.map(d => d.plays));
                      const points = currentChartData.map((data, index) => {
                        const x = (index / (currentChartData.length - 1)) * 350 + 25;
                        const y = 220 - ((data.plays / maxPlays) * 180);
                        return `${x},${y}`;
                      }).join(' ');
                      
                      const areaPoints = `25,220 ${points} ${25 + (currentChartData.length - 1) * (350 / (currentChartData.length - 1))},220`;
                      
                      return (
                        <>
                          {/* Area under curve */}
                          <polygon
                            points={areaPoints}
                            fill="url(#analyticsGradient)"
                          />
                          {/* Line */}
                          <polyline
                            points={points}
                            fill="none"
                            stroke="#C4BAD9"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {/* Data points */}
                          {currentChartData.map((data, index) => {
                            const x = (index / (currentChartData.length - 1)) * 350 + 25;
                            const y = 220 - ((data.plays / maxPlays) * 180);
                            return (
                              <circle
                                key={index}
                                cx={x}
                                cy={y}
                                r="4"
                                fill="#C4BAD9"
                                stroke="white"
                                strokeWidth="2"
                              />
                            );
                          })}
                        </>
                      );
                    })()}
                  </svg>
                  
                  {/* X-axis labels */}
                  <div className="absolute bottom-0 left-0 right-0 flex justify-between px-6">
                    {currentChartData.map((data, index) => (
                      <span key={index} className="text-[#6b7280] text-[10px]">
                        {data.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-center space-x-4 mt-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#C4BAD9] rounded" />
                    <span className="text-[#6b7280] text-[12px]">Games Played</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Prize Distribution */}
            <Card className="bg-gray-50 rounded-lg border border-gray-200">
              <CardContent className="p-6">
                <div className="mb-6">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-1">Prize Distribution</h3>
                  <p className="text-[#6b7280] text-[14px]">Breakdown of prizes won by players</p>
                </div>
                <div className="space-y-3">
                  {currentChartData.map((data, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[#2d2d2d] text-[12px] font-medium">{prize.prize}</span>
                          <span className="text-[#6b7280] text-[11px]">{prize.won} wins</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-[#ffac00] h-3 rounded-full transition-all duration-500"
                            style={{ width: `${prize.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

            {/* Prize Distribution */}
            <Card className="bg-gray-50 rounded-lg border border-gray-200">
              <CardContent className="p-6">
                <div className="mb-6">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-1">Prize Distribution</h3>
                  <p className="text-[#6b7280] text-[14px]">Breakdown of prizes won by players</p>
                </div>
                <div className="space-y-3">
                  {analyticsData.prizeDistribution.map((prize, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[#2d2d2d] text-[12px] font-medium">{prize.prize}</span>
                          <span className="text-[#6b7280] text-[11px]">{prize.won} wins</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-3">
                          <div 
                            className="bg-[#ffac00] h-3 rounded-full transition-all duration-500"
                            style={{ width: `${prize.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

        </div>
      </div>
    </div>
  );
};