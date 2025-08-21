import React from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, TrendingUp, Users, Star, Eye, Calendar, Award } from "lucide-react";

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

  const analyticsData = {
    totalPlays: 1247,
    uniquePlayers: 892,
    conversionRate: 71.2,
    avgRating: 4.8,
    totalReviews: 634,
    prizeRedemption: 87,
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
          {/* Key Metrics */}
          <div className="grid grid-cols-6 gap-4 mb-8">
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
              <CardContent className="p-4 text-center">
                <Users className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                <div className="text-[#2d2d2d] text-[20px] font-bold">{analyticsData.totalPlays}</div>
                <div className="text-[#6b7280] text-[12px]">Total Plays</div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
              <CardContent className="p-4 text-center">
                <Eye className="w-6 h-6 text-green-600 mx-auto mb-2" />
                <div className="text-[#2d2d2d] text-[20px] font-bold">{analyticsData.uniquePlayers}</div>
                <div className="text-[#6b7280] text-[12px]">Unique Players</div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
              <CardContent className="p-4 text-center">
                <TrendingUp className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                <div className="text-[#2d2d2d] text-[20px] font-bold">{analyticsData.conversionRate}%</div>
                <div className="text-[#6b7280] text-[12px]">Conversion Rate</div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200">
              <CardContent className="p-4 text-center">
                <Star className="w-6 h-6 text-yellow-600 mx-auto mb-2" />
                <div className="text-[#2d2d2d] text-[20px] font-bold">{analyticsData.avgRating}</div>
                <div className="text-[#6b7280] text-[12px]">Avg Rating</div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
              <CardContent className="p-4 text-center">
                <Calendar className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                <div className="text-[#2d2d2d] text-[20px] font-bold">{analyticsData.totalReviews}</div>
                <div className="text-[#6b7280] text-[12px]">Total Reviews</div>
              </CardContent>
            </Card>
            
            <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200">
              <CardContent className="p-4 text-center">
                <Award className="w-6 h-6 text-red-600 mx-auto mb-2" />
                <div className="text-[#2d2d2d] text-[20px] font-bold">{analyticsData.prizeRedemption}%</div>
                <div className="text-[#6b7280] text-[12px]">Prize Redemption</div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-2 gap-6 mb-8">
            {/* Daily Performance */}
            <Card className="bg-gray-50 rounded-lg border border-gray-200">
              <CardContent className="p-6">
                <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Daily Performance (Last 7 days)</h3>
                <div className="h-48 flex items-end justify-between space-x-2">
                  {analyticsData.dailyPlays.map((data, index) => (
                    <div key={index} className="flex flex-col items-center space-y-2 flex-1">
                      <div className="flex space-x-1 items-end">
                        <div 
                          className="bg-[#C0FF3C] rounded-t w-4"
                          style={{ height: `${(data.plays / 120) * 160}px` }}
                        />
                        <div 
                          className="bg-[#ffac00] rounded-t w-4"
                          style={{ height: `${(data.reviews / 120) * 160}px` }}
                        />
                      </div>
                      <span className="text-[#6b7280] text-[10px] transform rotate-45">
                        {new Date(data.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-center space-x-4 mt-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#C0FF3C] rounded" />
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
                <h3 className="text-[#2d2d2d] text-[16px] font-semibold mb-4">Prize Distribution</h3>
                <div className="space-y-3">
                  {analyticsData.prizeDistribution.map((prize, index) => (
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