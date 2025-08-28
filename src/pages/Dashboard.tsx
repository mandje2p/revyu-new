import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { TrendingUpIcon, UsersIcon, StarIcon, BarChart3Icon } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext.tsx";
import { useTheme } from "../contexts/ThemeContext";

export const Dashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { currentTheme } = useTheme();
  const [selectedPeriod, setSelectedPeriod] = useState('Week');

  // Calculate motivational message
  const calculateMotivationalMessage = () => {
    const currentRating = 4.90;
    const currentReviews = 293;
    const targetRating = 5.0;
    
    // Calculate reviews needed to reach 5.0 rating
    // Assuming all new reviews are 5-star
    const reviewsNeeded = Math.ceil(
      (targetRating * (currentReviews + 1) - currentRating * currentReviews) / 
      (5 - targetRating)
    );
    
    return t('dashboard.motivational.message').replace('{count}', reviewsNeeded.toString());
  };

  // Get metrics data based on selected period
  const getMetricsData = (period: string) => {
    const metricsMap = {
      'Day': {
        totalScans: 150,
        reviews: 108,
        conversion: 72.0,
        avgRating: 4.9,
        trends: { scans: '+8.2%', reviews: '+12.1%', conversion: '+3.8%', rating: '+0.1' }
      },
      'Week': {
        totalScans: 1250,
        reviews: 890,
        conversion: 71.2,
        avgRating: 4.8,
        trends: { scans: '+12.5%', reviews: '+8.3%', conversion: '-2.1%', rating: '+0.2' }
      },
      'Month': {
        totalScans: 2620,
        reviews: 1890,
        conversion: 72.1,
        avgRating: 4.8,
        trends: { scans: '+15.3%', reviews: '+18.7%', conversion: '+1.2%', rating: '+0.3' }
      },
      'Year': {
        totalScans: 15800,
        reviews: 11250,
        conversion: 71.2,
        avgRating: 4.7,
        trends: { scans: '+22.5%', reviews: '+28.3%', conversion: '-0.8%', rating: '+0.5' }
      }
    };
    return metricsMap[period] || metricsMap['Week'];
  };

  // Get chart data based on selected period
  const getChartData = (period: string) => {
    const chartDataMap = {
      'Day': [
        { label: '00h', scans: 8, reviews: 6 },
        { label: '04h', scans: 12, reviews: 9 },
        { label: '08h', scans: 25, reviews: 18 },
        { label: '12h', scans: 35, reviews: 25 },
        { label: '16h', scans: 42, reviews: 30 },
        { label: '20h', scans: 28, reviews: 20 }
      ],
      'Week': [
        { label: 'Mon', scans: 85, reviews: 65 },
        { label: 'Tue', scans: 92, reviews: 78 },
        { label: 'Wed', scans: 78, reviews: 82 },
        { label: 'Thu', scans: 105, reviews: 90 },
        { label: 'Fri', scans: 88, reviews: 75 },
        { label: 'Sat', scans: 115, reviews: 88 },
        { label: 'Sun', scans: 95, reviews: 95 }
      ],
      'Month': [
        { label: 'W1', scans: 420, reviews: 315 },
        { label: 'W2', scans: 380, reviews: 290 },
        { label: 'W3', scans: 450, reviews: 340 },
        { label: 'W4', scans: 520, reviews: 395 }
      ],
      'Year': [
        { label: 'Jan', scans: 1200, reviews: 890 },
        { label: 'Feb', scans: 1350, reviews: 980 },
        { label: 'Mar', scans: 1180, reviews: 850 },
        { label: 'Apr', scans: 1420, reviews: 1050 },
        { label: 'May', scans: 1380, reviews: 1020 },
        { label: 'Jun', scans: 1580, reviews: 1180 }
      ]
    };
    return chartDataMap[period] || chartDataMap['Week'];
  };

  const currentMetrics = getMetricsData(selectedPeriod);
  const currentChartData = getChartData(selectedPeriod);
  const maxValue = Math.max(...currentChartData.map(d => Math.max(d.scans, d.reviews)));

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

  // Recent reviews data
  const recentReviews = [
    {
      id: 1,
      customerName: "Marie D.",
      rating: 5,
      comment: "Excellent service ! Le jeu était amusant et j'ai gagné un super prix. Je recommande vivement !",
      date: "Il y a 2 heures",
      prize: "10% de réduction"
    },
    {
      id: 2,
      customerName: "Pierre M.",
      rating: 5,
      comment: "Très bonne expérience, personnel accueillant et le concept du jeu est génial.",
      date: "Il y a 5 heures",
      prize: "Café gratuit"
    },
    {
      id: 3,
      customerName: "Sophie B.",
      rating: 4,
      comment: "Service rapide et efficace. Le jeu ajoute une touche ludique à l'expérience.",
      date: "Il y a 1 jour",
      prize: "Dessert gratuit"
    },
    {
      id: 4,
      customerName: "Lucas P.",
      rating: 5,
      comment: "Fantastique ! J'ai adoré le concept et la qualité du service. À refaire !",
      date: "Il y a 1 jour",
      prize: "20% de réduction"
    },
    {
      id: 5,
      customerName: "Emma R.",
      rating: 5,
      comment: "Une expérience unique ! Le personnel est très sympa et les prix sont attractifs.",
      date: "Il y a 2 jours",
      prize: "Café gratuit"
    }
  ];

  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);

  const nextReview = () => {
    setCurrentReviewIndex((prev) => {
      const totalPages = Math.ceil(recentReviews.length / 2);
      return (prev + 1) % totalPages;
    });
  };

  const prevReview = () => {
    setCurrentReviewIndex((prev) => {
      const totalPages = Math.ceil(recentReviews.length / 2);
      return (prev - 1 + totalPages) % totalPages;
    });
  };

  // FAQ data for the help block slider
  const helpFaqItems = [
    {
      question: "Qu'est-ce que Revyu et comment ça fonctionne ?",
      preview: "Revyu est une plateforme de gamification qui aide les entreprises à collecter des avis Google..."
    },
    {
      question: "Combien coûte Revyu ?",
      preview: "Revyu propose des plans tarifaires flexibles à partir de 29€/mois pour les petites entreprises..."
    },
    {
      question: "Est-il légal d'inciter les avis de cette façon ?",
      preview: "Oui, Revyu fonctionne dans le respect des politiques d'avis de Google..."
    },
    {
      question: "Puis-je personnaliser les jeux pour ma marque ?",
      preview: "Absolument ! Revyu permet une personnalisation complète de vos jeux..."
    },
    {
      question: "Quels types d'entreprises fonctionnent le mieux ?",
      preview: "Revyu fonctionne parfaitement pour les restaurants, magasins de détail..."
    }
  ];

  const [currentFaqIndex, setCurrentFaqIndex] = useState(0);

  const nextFaq = () => {
    setCurrentFaqIndex((prev) => (prev + 1) % helpFaqItems.length);
  };

  const prevFaq = () => {
    setCurrentFaqIndex((prev) => (prev - 1 + helpFaqItems.length) % helpFaqItems.length);
  };

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
        <div 
          className="flex-1 bg-theme-gradient rounded-[25px] shadow-xl p-6 flex flex-col justify-end"
        >
        <header className="mb-[31px] flex items-start justify-between">
          <div>
            <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
              {t('dashboard.title')}
            </h1>
            <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
              {t('dashboard.welcome')}
            </p>
          </div>
        </header>

        {/* Metric Cards */}
        <div className="grid grid-cols-3 gap-4 mb-6">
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
        <Card 
          className="rounded-[22px] h-[450px] mb-6 border-0 overflow-hidden"
          style={{ backgroundColor: currentTheme.colors.cardBackground }}
        >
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
              
              {/* Analysis Period Selector */}
              <div className="flex items-center space-x-3">
                <label className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-medium">
                  {t('dashboard.period.label')}
                </label>
                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="bg-gray-100 border border-gray-300 rounded-lg px-3 py-2 text-[12px] [font-family:'Inter',Helvetica] font-medium text-[#595959] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 hover:bg-gray-50"
                >
                  <option value="Day">{t('dashboard.period.day')}</option>
                  <option value="Week">{t('dashboard.period.week')}</option>
                  <option value="Month">{t('dashboard.period.month')}</option>
                  <option value="Year">{t('dashboard.period.year')}</option>
                </select>
              </div>
            </div>
            
            {/* Analytics Metrics Row */}
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">
                  {currentMetrics.totalScans.toLocaleString()}
                </div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.totalScans')}</div>
                <div className={`text-[10px] font-medium ${
                  currentMetrics.trends.scans.startsWith('+') ? 'text-green-500' : 'text-red-500'
                }`}>
                  {currentMetrics.trends.scans}
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">
                  {currentMetrics.reviews.toLocaleString()}
                </div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.reviews')}</div>
                <div className={`text-[10px] font-medium ${
                  currentMetrics.trends.reviews.startsWith('+') ? 'text-green-500' : 'text-red-500'
                }`}>
                  {currentMetrics.trends.reviews}
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">
                  {currentMetrics.conversion}%
                </div>
                <div className="text-[#aeafae] text-[12px]">Gains récupérés</div>
                <div className={`text-[10px] font-medium ${
                  currentMetrics.trends.conversion.startsWith('+') ? 'text-green-500' : 'text-red-500'
                }`}>
                  {currentMetrics.trends.conversion}
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-[#595959] text-[20px] font-bold">
                  {currentMetrics.avgRating}
                </div>
                <div className="text-[#aeafae] text-[12px]">{t('dashboard.analytics.avgRating')}</div>
                <div className={`text-[10px] font-medium ${
                  currentMetrics.trends.rating.startsWith('+') ? 'text-green-500' : 'text-red-500'
                }`}>
                  {currentMetrics.trends.rating}
                </div>
              </div>
            </div>
            
            {/* Full Width Chart */}
            <div className="h-80 bg-white rounded-lg p-4 overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[#595959] text-[14px] font-medium">
                  {selectedPeriod === 'Day' && 'Hourly Performance'}
                  {selectedPeriod === 'Week' && 'Weekly Performance'}
                  {selectedPeriod === 'Month' && 'Monthly Performance'}
                  {selectedPeriod === 'Year' && 'Yearly Performance'}
                </h3>
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-theme-chart rounded" />
                    <span className="text-[#aeafae] text-[10px]">Games Played</span>
                  </div>
                </div>
              </div>
              <div className="h-64 relative overflow-hidden">
                <svg width="100%" height="100%" viewBox="0 0 800 250" className="absolute inset-0">
                  <defs>
                    <linearGradient id="performanceGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="var(--theme-chart-color)" stopOpacity="0.4"/>
                      <stop offset="100%" stopColor="var(--theme-chart-color)" stopOpacity="0.05"/>
                    </linearGradient>
                    <filter id="glow">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge> 
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>
                  
                  {/* Grid lines for better readability */}
                  <defs>
                    <pattern id="grid" width="80" height="25" patternUnits="userSpaceOnUse">
                      <path d="M 80 0 L 0 0 0 25" fill="none" stroke="#f0f0f0" strokeWidth="1"/>
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                  
                  {/* Performance line chart with enhanced styling */}
                  {(() => {
                    const maxPlays = Math.max(...currentChartData.map(d => d.scans));
                    const padding = 60;
                    const chartWidth = 800 - (padding * 2);
                    const chartHeight = 200;
                    
                    const points = currentChartData.map((data, index) => {
                      const x = (index / (currentChartData.length - 1)) * chartWidth + padding;
                      const y = 220 - ((data.scans / maxPlays) * chartHeight);
                      return `${x},${y}`;
                    }).join(' ');
                    
                    const areaPoints = `${padding},220 ${points} ${padding + chartWidth},220`;
                    
                    return (
                      <>
                        {/* Gradient area under curve */}
                        <polygon
                          points={areaPoints}
                          fill="url(#performanceGradient)"
                        />
                        
                        {/* Main performance line with glow effect */}
                        <polyline
                          points={points}
                          fill="none"
                          stroke="var(--theme-chart-color)"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          filter="url(#glow)"
                        />
                        
                        {/* Interactive data points */}
                        {currentChartData.map((data, index) => {
                          const x = (index / (currentChartData.length - 1)) * chartWidth + padding;
                          const y = 220 - ((data.scans / maxPlays) * chartHeight);
                          return (
                            <g
                              key={index}
                            >
                              {/* Outer glow circle */}
                              <circle
                                cx={x}
                                cy={y}
                                r="8"
                                fill="var(--theme-chart-color)"
                                fillOpacity="0.2"
                              />
                              {/* Main data point */}
                              <circle
                                cx={x}
                                cy={y}
                                r="5"
                                fill="var(--theme-chart-color)"
                                stroke="white"
                                strokeWidth="3"
                                className="hover:r-6 transition-all duration-200 cursor-pointer"
                              />
                              {/* Data value on hover */}
                              <text
                                x={x}
                                y={y - 15}
                                textAnchor="middle"
                                fontSize="11"
                                fill="#595959"
                                fontWeight="600"
                                opacity="0"
                                className="hover:opacity-100 transition-opacity duration-200"
                              >
                                {data.scans}
                              </text>
                            </g>
                          );
                        })}
                        
                        {/* Y-axis labels */}
                        {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => {
                          const y = 220 - (ratio * chartHeight);
                          const value = Math.round(maxPlays * ratio);
                          return (
                            <g key={index}>
                              <line
                                x1={padding - 5}
                                y1={y}
                                x2={padding}
                                y2={y}
                                stroke="#999"
                                strokeWidth="1"
                              />
                              <text
                                x={padding - 10}
                                y={y + 4}
                                textAnchor="end"
                                fontSize="10"
                                fill="#999"
                              >
                                {value}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
                
                {/* X-axis labels */}
                <div className="absolute bottom-0 left-0 right-0 flex justify-between px-16">
                  {currentChartData.map((data, index) => (
                    <span key={index} className="text-[#aeafae] text-[11px] font-medium">
                      {data.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reviews and Stats Section */}
        <div className="grid grid-cols-2 gap-6 h-[240px] flex-1">
          {/* Recent Reviews - Now on the left, taking full height */}
          <Card 
            className="rounded-[22px] h-[281px] border-0"
            style={{ backgroundColor: currentTheme.colors.cardBackground }}
          >
            <CardContent className="p-4 h-full flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                  Avis récents
                </h4>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={prevReview}
                    className="w-6 h-6 bg-white rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors shadow-sm"
                  >
                    <span className="text-[#595959] text-[12px]">‹</span>
                  </button>
                  <span className="text-[#aeafae] text-[10px]">
                    {currentReviewIndex + 1}/{Math.ceil(recentReviews.length / 2)}
                  </span>
                  <button
                    onClick={nextReview}
                    className="w-6 h-6 bg-white rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors shadow-sm"
                  >
                    <span className="text-[#595959] text-[12px]">›</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-hidden">
                {(() => {
                  const startIndex = currentReviewIndex * 2;
                  const currentPageReviews = recentReviews.slice(startIndex, startIndex + 2);
                  
                  return currentPageReviews.map((review, index) => (
                    <div key={startIndex + index} className="bg-white rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-2">
                          <span className="text-[#595959] text-[15px] font-semibold">
                            {review.customerName}
                          </span>
                          <div className="flex items-center">
                            {[...Array(review.rating)].map((_, i) => (
                              <span key={i} className="text-[#ffac00] text-[13px]">★</span>
                            ))}
                          </div>
                        </div>
                        <span className="text-[#aeafae] text-[10px]">
                          {review.date}
                        </span>
                      </div>
                      <p className="text-[#6b7280] text-[12px] line-clamp-3 leading-relaxed mb-3">
                        {review.comment}
                      </p>
                      <div className="pt-2 border-t border-gray-100">
                        <div className="flex items-center justify-between">
                          <span className="text-[#C4BAD9] text-[11px] font-medium">
                            Prix gagné: {review.prize}
                          </span>
                          <div className="flex items-center space-x-1">
                            <span className="text-[#aeafae] text-[9px]">Avis</span>
                            <span className="text-[#595959] text-[9px] font-semibold">#{startIndex + index + 1}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </CardContent>
          </Card>

          {/* Right Column - Stacked: Google Reviews Progress + Replied vs Not Replied */}
          <div className="space-y-6">
            {/* Google Reviews Progress - Now stacked on top */}
            <Card 
              className="rounded-[22px] h-[180px] border-0"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-3 h-full flex flex-col">
                {/* Compact Header */}
                <div className="mb-2">
                  <h3 className="text-[#595959] text-[13px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-1">
                    {t('dashboard.reviews.title')}
                  </h3>
                  <p className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                    {t('dashboard.reviews.updated')}
                  </p>
                </div>

                {/* Rating section - more compact */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-[#2d2d2d] text-[18px] [font-family:'Inter',Helvetica] font-semibold tracking-[-0.7px]">
                      4.90
                    </span>
                    {/* Compact stars */}
                    <div className="flex items-center">
                      <span className="text-[#ffac00] text-[10px]">★★★★★</span>
                    </div>
                  </div>
                  {/* Total reviews - smaller text */}
                  <p className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                    {t('dashboard.reviews.totalReviews')} : 293
                  </p>
                </div>

                {/* Rating bars - optimized for available space */}
                <div className="flex-1 space-y-1">
                  {reviewRatings.map((rating, index) => (
                    <div key={index} className="flex items-center space-x-1.5">
                      {/* Star number - fixed width */}
                      <span className="text-[#2d2d2d] text-[9px] [font-family:'Inter',Helvetica] font-semibold tracking-[-0.25px] w-2 text-center">
                        {rating.stars}
                      </span>
                      {/* Single star */}
                      <span className="text-[#ffac00] text-[8px]">★</span>
                      {/* Progress bar - optimized */}
                      <div className="flex-1 bg-[#e5e7eb] rounded-full h-1.5 relative overflow-hidden">
                        <div
                          className={`${rating.progressWidth} bg-[#ffac00] h-full rounded-full transition-all duration-300`}
                        />
                      </div>
                      {/* Percentage - fixed width for alignment */}
                      <span className="text-[#2d2d2d] text-[8px] [font-family:'Inter',Helvetica] font-semibold tracking-[-0.25px] w-8 text-right">
                        {rating.percentage}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Replied vs Not Replied - Reduced height for better space utilization */}
            <Card 
              className="rounded-[22px] h-[75px] border-0"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-3 h-full flex flex-col">
                <h4 className="text-[#595959] text-[13px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal] mb-2">
                  {t('dashboard.stats.repliedVsNotReplied')}
                </h4>

                {/* Progress bar - centered in remaining space */}
                <div className="flex-1 flex flex-col justify-center">
                  <div className="bg-[#e5e7eb] rounded-full h-[8px] mb-2 relative overflow-hidden">
                    <div className="w-[95%] h-full bg-[#ffac00] rounded-full transition-all duration-300" />
                  </div>
                  
                  {/* Legend - compact layout */}
                  <div className="flex items-center justify-center space-x-4">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                        95%
                      </span>
                      <div className="w-[6px] h-[6px] bg-[#ffac00] rounded-full" />
                      <span className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                        {t('dashboard.stats.replied')}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[#595959] text-[10px] [font-family:'Inter',Helvetica] font-semibold tracking-[0] leading-[normal]">
                        5%
                      </span>
                      <div className="w-[6px] h-[6px] bg-[#e5e7eb] rounded-full" />
                      <span className="text-[#aeafae] text-[9px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                        {t('dashboard.stats.notReplied')}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

      </div>

      {/* Right Sidebar */}
      <div className="w-80 flex flex-col gap-6 h-[calc(100vh-32px)] flex-shrink-0">
        <div 
          className="rounded-[25px] shadow-xl p-6"
          style={{ backgroundColor: currentTheme.colors.cardBackground }}
        >
          {/* Articles Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-[#595959] text-[16px] [font-family:'Inter',Helvetica] font-semibold">
              {t('dashboard.articles.ourArticles')}
            </h3>
            <Button 
              className="text-[#2d2d2d] px-4 py-2 rounded-full text-[12px] font-medium transition-colors"
              style={{ 
                backgroundColor: currentTheme.colors.primary,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = currentTheme.colors.primaryHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = currentTheme.colors.primary;
              }}
            >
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
        <div className="bg-[#212121] rounded-[25px] px-6 py-6 flex-1 flex flex-col min-h-[200px]">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-white text-[16px] [font-family:'Inter',Helvetica] font-semibold">
              {t('dashboard.help.title')}
            </h4>
            <div className="flex items-center space-x-2">
              <button
                onClick={prevFaq}
                className="w-6 h-6 bg-[#3a3a3a] hover:bg-[#4a4a4a] rounded-full flex items-center justify-center transition-colors"
              >
                <span className="text-white text-[12px]">‹</span>
              </button>
              <span className="text-[#9C9C9B] text-[10px]">
                {currentFaqIndex + 1}/{helpFaqItems.length}
              </span>
              <button
                onClick={nextFaq}
                className="w-6 h-6 bg-[#3a3a3a] hover:bg-[#4a4a4a] rounded-full flex items-center justify-center transition-colors"
              >
                <span className="text-white text-[12px]">›</span>
              </button>
            </div>
          </div>

          {/* FAQ Slider Content */}
          <div className="flex-1 mb-4">
            <div className="bg-[#2a2a2a] rounded-lg p-4 h-full">
              <h5 className="text-white text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-2 line-clamp-2 leading-tight">
                {helpFaqItems[currentFaqIndex].question}
              </h5>
              <p className="text-[#9C9C9B] text-[11px] [font-family:'Inter',Helvetica] font-normal leading-relaxed line-clamp-3 mb-3">
                {helpFaqItems[currentFaqIndex].preview}
              </p>
              <button
                onClick={() => navigate('/faq')}
                className="text-[#C4BAD9] hover:text-[#B8A8D1] text-[10px] font-medium transition-colors"
              >
                Voir plus →
              </button>
            </div>
          </div>
          
          {/* CTA Button */}
          <Button 
            onClick={() => navigate('/faq')}
            className="text-[#2d2d2d] px-6 py-2 rounded-full text-[12px] font-medium w-full transition-colors"
            style={{ 
              backgroundColor: currentTheme.colors.primary,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = currentTheme.colors.primaryHover;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = currentTheme.colors.primary;
            }}
          >
            {t('dashboard.help.viewFAQ')}
          </Button>
        </div>
      </div>
    </div>
  );
};