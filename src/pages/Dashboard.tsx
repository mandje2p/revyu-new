import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { TrendingUpIcon, UsersIcon, StarIcon, BarChart3Icon } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext.tsx";

export const Dashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const metricCards = [
    {
      title: t('dashboard.metrics.activeGames'),
      subtitle: t('dashboard.metrics.totalActiveGames'),
      icon: "🎮",
      bgColor: "bg-[#222222]",
      borderColor: "border-[#1d1d1d]",
      titleColor: "text-[#9d9e9d]",
      subtitleColor: "text-[#6b6b6b]",
    },
    {
      title: t('dashboard.metrics.endedGames'),
      subtitle: t('dashboard.metrics.totalEndedGames'),
      icon: "🎯",
      bgColor: "bg-white",
      borderColor: "",
      titleColor: "text-[#707070]",
      subtitleColor: "text-[#bebfbe]",
    },
    {
      title: t('dashboard.metrics.totalScans'),
      subtitle: t('dashboard.metrics.qrCodeScans'),
      icon: "📱",
      bgColor: "bg-[#fefffe]",
      borderColor: "border-[#fbfbfa]",
      titleColor: "text-[#6a6a6a]",
      subtitleColor: "text-[#c0c1c0]",
    },
    {
      title: t('dashboard.metrics.totalReviews'),
      subtitle: t('dashboard.metrics.googleReviews'),
      icon: "⭐",
      bgColor: "bg-white",
      borderColor: "",
      titleColor: "text-[#6a6a6a]",
      subtitleColor: "text-[#bdbebd]",
    },
  ];

  const reviewRatings = [
    { stars: 5, percentage: "94%", progressWidth: "w-[85%]" },
    { stars: 4, percentage: "05%", progressWidth: "w-[5%]" },
    { stars: 3, percentage: "00%", progressWidth: "w-0" },
    { stars: 2, percentage: "00%", progressWidth: "w-0" },
    { stars: 1, percentage: "00%", progressWidth: "w-0" },
  ];

  const articles = [
    {
      title: t('dashboard.articles.title'),
      description: t('dashboard.articles.description'),
      date: "23.09.2025",
    },
    {
      title: t('dashboard.articles.title'),
      description: t('dashboard.articles.description'),
      date: "23.09.2025",
    },
  ];

  const faqItems = [
    {
      title: "Christmas Wheel",
      subtitle: "Christmas Wheel",
      members: "12+ members",
    },
    {
      title: "Christmas Wheel",
      subtitle: "Christmas Wheel", 
      members: "12+ members",
    },
  ];

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] rounded-[25px] shadow-xl p-6">
        <header className="mb-[31px]">
          <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
            {t('dashboard.title')}
          </h1>
          <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
            {t('dashboard.welcome')}
          </p>
        </header>

        {/* Metric Cards */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          {metricCards.map((card, index) => (
            <Card
              key={index}
              className="bg-white rounded-[15px] h-[62px] relative border border-gray-200"
            >
              <CardContent className="p-0 h-full">
                <div className="absolute top-3 left-[13px]">
                  <div
                    className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-1"
                  >
                    {card.title}
                  </div>
                  <div
                    className="text-[#aeafae] text-[12px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]"
                  >
                    {card.subtitle}
                  </div>
                </div>
                <div className="absolute text-base top-[13px] right-[13px]">
                  {card.icon}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Game Analytics */}
        <Card className="bg-[#F4F4F4] rounded-[22px] h-[420px] mb-8 border-0">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-1">
                  {t('dashboard.analytics.title')}
                </h2>
                <p className="text-[#aeafae] text-[12px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                  {t('dashboard.analytics.subtitle')}
                </p>
              </div>
            </div>
            
            {/* Analytics Metrics Row */}
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">1,250</div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.totalScans')}</div>
                <div className="text-green-500 text-[10px] font-medium">+12.5%</div>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">890</div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.reviews')}</div>
                <div className="text-green-500 text-[10px] font-medium">+8.3%</div>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">71.2%</div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.conversion')}</div>
                <div className="text-red-500 text-[10px] font-medium">-2.1%</div>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">4.8</div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.avgRating')}</div>
                <div className="text-green-500 text-[10px] font-medium">+0.2</div>
              </div>
            </div>
            
            {/* Full Width Chart */}
            <div className="h-48 bg-white rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[#595959] text-[14px] font-medium">{t('dashboard.analytics.weeklyPerformance')}</h3>
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#ffac00] rounded" />
                    <span className="text-[#aeafae] text-[10px]">{t('dashboard.analytics.scans')}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-[#ffac00] rounded opacity-60" />
                    <span className="text-[#aeafae] text-[10px]">{t('dashboard.analytics.reviews')}</span>
                  </div>
                </div>
              </div>
              <div className="h-32 flex items-end justify-between space-x-2">
                {[
                  { day: 'Mon', scans: 85, reviews: 65 },
                  { day: 'Tue', scans: 92, reviews: 78 },
                  { day: 'Wed', scans: 78, reviews: 82 },
                  { day: 'Thu', scans: 105, reviews: 90 },
                  { day: 'Fri', scans: 88, reviews: 75 },
                  { day: 'Sat', scans: 115, reviews: 88 },
                  { day: 'Sun', scans: 95, reviews: 95 },
                  { day: 'Mon', scans: 102, reviews: 85 },
                  { day: 'Tue', scans: 88, reviews: 72 },
                  { day: 'Wed', scans: 96, reviews: 89 },
                  { day: 'Thu', scans: 110, reviews: 95 },
                  { day: 'Fri', scans: 125, reviews: 108 },
                  { day: 'Sat', scans: 118, reviews: 102 },
                  { day: 'Sun', scans: 108, reviews: 98 }
                ].map((data, index) => (
                  <div key={index} className="flex flex-col items-center space-y-1 flex-1">
                    <div className="flex space-x-1 items-end">
                      <div 
                        className="bg-[#ffac00] rounded-t w-2"
                        style={{ height: `${(data.scans / 125) * 100}px` }}
                      />
                      <div 
                        className="bg-[#ffac00] rounded-t w-2 opacity-60"
                        style={{ height: `${(data.reviews / 125) * 100}px` }}
                      />
                    </div>
                    <span className="text-[#aeafae] text-[8px] [font-family:'Inter',Helvetica] font-normal">
                      {data.day}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reviews and Stats Section */}
        <div className="grid grid-cols-2 gap-6 h-[240px] mb-8">
          {/* Google Reviews Progress */}
          <Card className="bg-[#F4F4F4] rounded-[22px] h-[281px] border-0">
            <CardContent className="p-4">
              {/* En-tête avec espacement réduit */}
              <div className="mb-3">
                <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-2">
                  {t('dashboard.reviews.title')}
                </h3>
                {/* Espacement réduit entre la date et le titre */}
                <p className="text-[#aeafae] text-[12px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal] mb-1">
                  {t('dashboard.reviews.updated')}
                </p>
              </div>

              {/* Section note avec espacement réduit */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center">
                  <span className="text-[#2d2d2d] text-[36px] [font-family:'Inter',Helvetica] font-semibold tracking-[-1.05px] mr-3">
                    4.90
                  </span>
                  {/* Étoiles avec espacement optimisé */}
                  <div className="flex items-center space-x-1">
                    <span className="text-[#ffac00] text-[20px]">★</span>
                    <span className="text-[#ffac00] text-[20px]">★</span>
                    <span className="text-[#ffac00] text-[20px]">★</span>
                    <span className="text-[#ffac00] text-[20px]">★</span>
                    <span className="text-[#ffac00] text-[20px]">★</span>
                  </div>
                </div>
                {/* Total avis aligné à droite */}
                <p className="text-[#aeafae] text-[12px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                  {t('dashboard.reviews.totalReviews')} : 293
                </p>
              </div>

              {/* Barres de progression avec espacement réduit */}
              <div className="space-y-1.5">
                {reviewRatings.map((rating, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <span className="text-[#2d2d2d] text-[12px] [font-family:'Inter',Helvetica] font-semibold tracking-[-0.35px] w-2">
                      {rating.stars}
                    </span>
                    <span className="text-[#ffac00] text-[12px]">★</span>
                    {/* Barre de progression avec hauteur optimisée */}
                    <div className="flex-1 bg-[#d3dbbe] rounded-[30px] h-2 relative">
                      <div
                        className={`${rating.progressWidth} bg-[#ffac00] h-2 rounded-[30px]`}
                      />
                    </div>
                    {/* Pourcentage avec largeur réduite */}
                    <span className="text-[#2d2d2d] text-[10px] [font-family:'Inter',Helvetica] font-semibold tracking-[-0.30px] w-6 text-right">
                      {rating.percentage}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Right Column Stats */}
          <div className="space-y-6">
            <Card className="bg-[#F4F4F4] rounded-[22px] h-[130px] border-0">
              <CardContent className="p-6">
                <h4 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-3">
                  {t('dashboard.stats.repliedVsNotReplied')}
                </h4>

                <div className="bg-[#d3dbbe] rounded-[30px] h-[12px] mb-3 relative">
                  <div className="w-[95%] h-[12px] bg-[#ffac00] rounded-[30px]" />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                      95%
                    </span>
                    <div className="w-[14px] h-[14px] bg-[#ffac00] rounded-[7px]" />
                    <span className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                      {t('dashboard.stats.replied')}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                      5%
                    </span>
                    <div className="w-[14px] h-[14px] bg-[#d3dbbe] rounded-[7px]" />
                    <span className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                      {t('dashboard.stats.notReplied')}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-[#F4F4F4] rounded-[22px] h-[130px] border-0">
              <CardContent className="p-6">
                <h4 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-3">
                  {t('dashboard.stats.textVsNoText')}
                </h4>

                <div className="bg-[#d3dbbe] rounded-[30px] h-[12px] mb-3 relative">
                  <div className="w-[76%] h-[12px] bg-[#ffac00] rounded-[30px]" />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                      76%
                    </span>
                    <div className="w-[14px] h-[14px] bg-[#ffac00] rounded-[7px]" />
                    <span className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                      {t('dashboard.stats.text')}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                      24%
                    </span>
                    <div className="w-[14px] h-[14px] bg-[#d3dbbe] rounded-[7px]" />
                    <span className="text-[#aeafae] text-[10px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                      {t('dashboard.stats.noText')}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Bottom spacing for better layout */}
        <div className="h-4"></div>
      </div>

      {/* Right Sidebar */}
      <div className="w-80 flex flex-col gap-6 h-[calc(100vh-120px)] flex-shrink-0">
        <div className="bg-[#F4F4F4] rounded-[25px] shadow-xl p-6">
          {/* Articles Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold">
              {t('dashboard.articles.ourArticles')}
            </h3>
            <Button className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-4 py-2 rounded-full text-[12px] font-medium">
              {t('dashboard.articles.readMore')}
            </Button>
          </div>

          {/* Articles List */}
          <div className="space-y-6 flex-1">
            {articles.map((article, index) => (
              <div key={index} className="space-y-4">
                {/* Article Image */}
                <div className="w-full h-32 rounded-[15px] overflow-hidden">
                  <a 
                    href="https://example.com/article" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block w-full h-full"
                  >
                    <img 
                      src="/Backgroundblog.png" 
                      alt={article.title}
                      className="w-full h-full object-cover hover:opacity-90 transition-opacity cursor-pointer"
                    />
                  </a>
                </div>
                
                {/* Article Content */}
                <div className="space-y-2">
                  <a 
                    href="https://example.com/article" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <h4 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold leading-tight hover:text-[#C4BAD9] transition-colors cursor-pointer">
                      {article.title}
                    </h4>
                  </a>
                  <p className="text-[#aeafae] text-[11px] [font-family:'Inter',Helvetica] font-normal leading-relaxed line-clamp-3">
                  </p>
                  <p className="text-[#9C9C9B] text-[11px] [font-family:'Inter',Helvetica] font-normal leading-relaxed line-clamp-3">
                    {article.description}
                  </p>
                </div>
                
                {/* Separator line except for last article */}
                {index < articles.length - 1 && (
                  <div className="w-full h-px bg-[#D8BFD8] mt-4"></div>
                )}
              </div>
            ))}
          </div>
        </div>
        
        {/* Preview/CTA Block */}
        <div className="bg-[#212121] rounded-[25px] px-6 py-[82px] h-[200px] flex flex-col justify-center">
          <div className="text-center space-y-4">
            {/* Preview/Overview Section */}
            <div className="space-y-2">
              <h4 className="text-white text-[16px] [font-family:'Inter',Helvetica] font-semibold">
                {t('dashboard.help.title')}
              </h4>
              <p className="text-[#9C9C9B] text-[12px] [font-family:'Inter',Helvetica] font-normal leading-relaxed">
                {t('dashboard.help.description')}
              </p>
            </div>
            
            {/* CTA Button */}
            <Button 
              onClick={() => navigate('/faq')}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-6 py-2 rounded-full text-[12px] font-medium w-full"
            >
              {t('dashboard.help.viewFAQ')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};