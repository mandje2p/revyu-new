import React from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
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

  const [selectedPeriod, setSelectedPeriod] = React.useState('Week');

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
      'Week': [
        { label: 'Mon', plays: 85, reviews: 65 },
        { label: 'Tue', plays: 92, reviews: 78 },
        { label: 'Wed', plays: 78, reviews: 82 },
        { label: 'Thu', plays: 105, reviews: 90 },
        { label: 'Fri', plays: 88, reviews: 75 },
        { label: 'Sat', plays: 115, reviews: 88 },
        { label: 'Sun', plays: 95, reviews: 95 }
      ],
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

  const prizeDistribution = [
    { prize: '10% Discount', won: 156, percentage: 25 },
    { prize: 'Free Coffee', won: 124, percentage: 20 },
    { prize: '5% Discount', won: 187, percentage: 30 },
    { prize: 'Try Again', won: 218, percentage: 35 },
    { prize: '20% Discount', won: 62, percentage: 10 },
    { prize: 'Free Dessert', won: 31, percentage: 5 },
  ];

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
            className="text-[#6b7280] border-gray-300 hover:bg-gray-50 rounded-[25px]"
          >
            Close
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Charts Section - Restructured */}
          <div className="grid grid-cols-2 gap-8">
            {/* Daily Performance */}
            <Card className="bg-gray-50 rounded-lg border border-gray-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-[#2d2d2d] text-[18px] font-semibold">Performance Analytics</h3>
                  
                  {/* Period Selector */}
                  <div className="flex items-center space-x-3">
                    <label className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-medium">
                      Period:
                    </label>
                    <select
                      value={selectedPeriod}
                      onChange={(e) => setSelectedPeriod(e.target.value)}
                      className="bg-gray-100 border border-gray-300 rounded-[25px] px-4 py-2 text-[12px] [font-family:'Inter',Helvetica] font-medium text-[#595959] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 hover:bg-gray-50"
                    >
                      <option value="Day">Day</option>
                      <option value="Week">Week</option>
                      <option value="Month">Month</option>
                      <option value="Year">Year</option>
                    </select>
                  </div>
                </div>
                
                <div className="h-64 flex items-end justify-between space-x-2">
                  {currentChartData.map((data, index) => (
                    <div key={index} className="flex flex-col items-center space-y-2 flex-1">
                      <div className="flex space-x-1 items-end">
                        <div 
                          className="bg-[#C4BAD9] rounded-t w-4"
                          style={{ height: `${(data.plays / maxValue) * 200}px` }}
                        />
                        <div 
                          className="bg-[#ffac00] rounded-t w-4"
                          style={{ height: `${(data.reviews / maxValue) * 200}px` }}
                        />
                      </div>
                      <span className="text-[#6b7280] text-[10px]">
                        {data.label}
                      </span>
                    </div>
                  ))}
                </div>
                
                <div className="flex items-center justify-center space-x-4 mt-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#C4BAD9] rounded" />
                    <span className="text-[#6b7280] text-[12px]">Plays</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#ffac00] rounded" />
                    <span className="text-[#6b7280] text-[12px]">Reviews</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Prize Distribution */}
            <Card className="bg-gray-50 rounded-lg border border-gray-200">
              <CardContent className="p-6">
                <h3 className="text-[#2d2d2d] text-[18px] font-semibold mb-6">Prize Distribution</h3>
                <div className="space-y-4">
                  {prizeDistribution.map((prize, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[#2d2d2d] text-[12px] font-medium">{prize.prize}</span>
                          <span className="text-[#6b7280] text-[11px]">{prize.won} wins</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-[#ffac00] h-2 rounded-full transition-all duration-300"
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

          {/* Recent Activity */}
          <Card className="bg-gray-50 rounded-lg border border-gray-200">
            <CardContent className="p-6">
              <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Recent Activity</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2 border-b border-gray-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    <span className="text-[#2d2d2d] text-[12px]">Marie D. won "10% Discount" and left a 5-star review</span>
                  </div>
                  <span className="text-[#6b7280] text-[11px]">2 min ago</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-gray-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full" />
                    <span className="text-[#2d2d2d] text-[12px]">Pierre M. played the game and won "Free Coffee"</span>
                  </div>
                  <span className="text-[#6b7280] text-[11px]">5 min ago</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-gray-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-orange-500 rounded-full" />
                    <span className="text-[#2d2d2d] text-[12px]">Sophie B. redeemed "Free Dessert" prize</span>
                  </div>
                  <span className="text-[#6b7280] text-[11px]">12 min ago</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-purple-500 rounded-full" />
                    <span className="text-[#2d2d2d] text-[12px]">Lucas P. got "Try Again" and played again</span>
                  </div>
                  <span className="text-[#6b7280] text-[11px]">18 min ago</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};