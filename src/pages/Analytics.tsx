import React from "react";
import { Card, CardContent } from "../components/ui/card";
import { TrendingUpIcon, TrendingDownIcon, UsersIcon, StarIcon } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

export const Analytics = (): JSX.Element => {
  const { t } = useLanguage();
  const analyticsCards = [
    {
      title: "Total Scans",
      value: "1,250",
      change: "+12.5%",
      trend: "up",
      icon: UsersIcon,
      color: "text-[#ffac00]",
    },
    {
      title: "Reviews Generated",
      value: "890",
      change: "+8.3%",
      trend: "up",
      icon: StarIcon,
      color: "text-[#ffac00]",
    },
    {
      title: "Conversion Rate",
      value: "71.2%",
      change: "-2.1%",
      trend: "down",
      icon: TrendingUpIcon,
      color: "text-[#ffac00]",
    },
    {
      title: "Avg. Rating",
      value: "4.8",
      change: "+0.2",
      trend: "up",
      icon: StarIcon,
      color: "text-[#ffac00]",
    },
  ];

  const monthlyData = [
    { month: "Jan", scans: 120, reviews: 85 },
    { month: "Feb", scans: 150, reviews: 110 },
    { month: "Mar", scans: 180, reviews: 125 },
    { month: "Apr", scans: 220, reviews: 165 },
    { month: "May", scans: 280, reviews: 210 },
    { month: "Jun", scans: 300, reviews: 195 },
  ];

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] rounded-[25px] shadow-xl p-6">
      <header className="mb-8">
        <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
         {t('analytics.title')}
        </h1>
        <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
         {t('analytics.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {analyticsCards.map((card, index) => (
          <Card key={index} className="bg-white rounded-[15px] border-0">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <card.icon className="w-5 h-5 text-[#ffac00]" />
                <div className="flex items-center space-x-1">
                  {card.trend === "up" ? (
                    <TrendingUpIcon className="w-3 h-3 text-green-500" />
                  ) : (
                    <TrendingDownIcon className="w-3 h-3 text-red-500" />
                  )}
                  <span className={`text-[8px] [font-family:'Inter',Helvetica] font-medium ${
                    card.trend === "up" ? "text-green-500" : "text-red-500"
                  }`}>
                    {card.change}
                  </span>
                </div>
              </div>
              <div className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-bold mb-1">
                {card.value}
              </div>
              <div className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                {card.title}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6 mb-8 h-[250px]">
        <Card className="bg-[#F4F4F4] rounded-[22px] border-0">
          <CardContent className="p-6">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
              Monthly Performance
            </h3>
            <div className="h-40 flex items-end justify-between space-x-2">
              {monthlyData.map((data, index) => (
                <div key={index} className="flex flex-col items-center space-y-2 flex-1">
                  <div className="flex space-x-1 items-end">
                    <div 
                      className="bg-[#ffac00] rounded-t w-4"
                      style={{ 
                        height: `${(data.scans / 300) * 120}px`,
                        backgroundColor: 'var(--theme-chart-color)'
                      }}
                    />
                    <div 
                      className="rounded-t w-4 opacity-60"
                      style={{ 
                        height: `${(data.reviews / 300) * 120}px`,
                        backgroundColor: 'var(--theme-chart-color-secondary)'
                      }}
                    />
                  </div>
                  <span className="text-[#aeafae] text-[8px] [font-family:'Inter',Helvetica] font-normal">
                    {data.month}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center space-x-4 mt-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-theme-chart rounded" />
                <span className="text-[#6b7280] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                  Scans
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded opacity-60" style={{ backgroundColor: 'var(--theme-chart-color-secondary)' }} />
                <span className="text-[#6b7280] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                  Reviews
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#F4F4F4] rounded-[22px] border-0">
          <CardContent className="p-6">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
              Game Performance
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-medium">
                  Christmas Wheel
                </span>
                <div className="flex items-center space-x-2">
                  <div className="w-20 bg-[#d3dbbe] rounded-full h-2">
                    <div className="w-16 bg-theme-chart h-2 rounded-full" />
                  </div>
                  <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-medium">
                    80%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-medium">
                  Holiday Scratch
                </span>
                <div className="flex items-center space-x-2">
                  <div className="w-20 bg-[#d3dbbe] rounded-full h-2">
                    <div className="w-12 bg-theme-chart h-2 rounded-full" />
                  </div>
                  <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-medium">
                    60%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-medium">
                  New Year Quiz
                </span>
                <div className="flex items-center space-x-2">
                  <div className="w-20 bg-[#D8BFD8] rounded-full h-2">
                    <div className="w-18 bg-theme-chart h-2 rounded-full" />
                  </div>
                  <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-medium">
                    90%
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-[#F4F4F4] rounded-[22px] h-[200px] mb-8 border-0">
        <CardContent className="p-6">
          <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-4">
            Recent Activity
          </h3>
          <div className="space-y-3 overflow-y-auto h-[140px]">
            <div className="flex items-center justify-between py-2 border-b border-[#D8BFD8]">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                  New 5-star review received for Christmas Wheel
                </span>
              </div>
              <span className="text-[#6b7280] text-[9px] [font-family:'Inter',Helvetica] font-normal">
                2 min ago
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#D8BFD8]">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-blue-500 rounded-full" />
                <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                  QR code scanned 15 times in the last hour
                </span>
              </div>
              <span className="text-[#6b7280] text-[9px] [font-family:'Inter',Helvetica] font-normal">
                1 hour ago
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-orange-500 rounded-full" />
                <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                  Holiday Scratch game reached 100 plays milestone
                </span>
              </div>
              <span className="text-[#6b7280] text-[9px] [font-family:'Inter',Helvetica] font-normal">
                3 hours ago
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
};