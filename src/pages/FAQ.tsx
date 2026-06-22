import { useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { ChevronDownIcon, ChevronUpIcon, PlayIcon, ClockIcon, HelpCircleIcon, VideoIcon } from "lucide-react";
import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { useLanguage } from "../contexts/LanguageContext";

/**
 * Affiche la FAQ et les tutoriels dans une surface premium alignée avec l'onboarding.
 *
 * @returns {JSX.Element} Vue support avec bascule FAQ/tutoriels.
 * @throws {Error} Si le composant est rendu hors `LanguageProvider`.
 * @example
 * <Route path="/faq" element={<FAQ />} />
 */
export const FAQ = (): JSX.Element => {
  const { t } = useLanguage();
  const [expandedItems, setExpandedItems] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<'faq' | 'tutorials'>('faq');
  
  const faqItems = [
    {
      question: "Qu'est-ce que Revyu et comment la plateforme fonctionne-t-elle ?",
      answer:
        "Revyu est une plateforme de gamification qui aide les établissements à collecter plus d'avis Google grâce à des mécaniques comme la roue de la fortune. Vos clients interagissent avec le jeu, gagnent un lot et sont ensuite redirigés vers vos canaux d'engagement configurés.",
    },
    {
      question: "Combien coûte Revyu ?",
      answer:
        "Revyu propose plusieurs formules selon le niveau d'accompagnement souhaité, le volume de jeux et les besoins de reporting. Pour connaître l'offre la plus adaptée à votre établissement, contactez l'équipe Revyu depuis votre espace ou via le support.",
    },
    {
      question: "Est-ce légal d'encourager l'engagement client de cette manière ?",
      answer:
        "Oui, à condition de respecter les règles des plateformes et de demander des retours authentiques. Revyu est conçu pour favoriser l'engagement de vrais clients, sans faux avis ni automatisation trompeuse.",
    },
    {
      question: "Puis-je personnaliser les jeux aux couleurs de mon établissement ?",
      answer:
        "Oui. Vous pouvez personnaliser les couleurs, le logo, les textes, les gains, les probabilités, les actions et l'habillage global afin d'obtenir une expérience cohérente avec votre image de marque.",
    },
    {
      question: "Quels types d'établissements utilisent le mieux Revyu ?",
      answer:
        "Revyu fonctionne particulièrement bien pour les restaurants, commerces de proximité, salons, établissements de loisirs, hôtels et plus largement tous les lieux accueillant du public et souhaitant développer leur réputation locale.",
    },
    {
      question: "En combien de temps puis-je voir les premiers résultats ?",
      answer:
        "Les premiers résultats apparaissent généralement dès les premiers jours une fois le jeu diffusé. Le volume d'interactions dépend ensuite du trafic, de vos gains et des actions configurées, mais la montée en puissance est souvent rapide sur un point de vente actif.",
    },
  ];

  const tutorials = [
    {
      id: 1,
      title: "Prise en main de Revyu",
      description: "Découvrez les bases pour configurer votre compte et lancer votre premier jeu",
      duration: "5:30",
      difficulty: "Débutant",
      thumbnail: "https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=400",
      category: "Premiers pas",
    },
    {
      id: 2,
      title: "Créer votre première roue de la fortune",
      description: "Le guide pas à pas pour lancer un jeu attractif et collecter plus d'interactions",
      duration: "8:45",
      difficulty: "Débutant",
      thumbnail: "https://images.pexels.com/photos/3184360/pexels-photo-3184360.jpeg?auto=compress&cs=tinysrgb&w=400",
      category: "Création de jeu",
    },
    {
      id: 3,
      title: "Configurer les gains et les probabilités",
      description: "Apprenez à paramétrer vos lots, vos conditions et la répartition des probabilités",
      duration: "6:20",
      difficulty: "Intermédiaire",
      thumbnail: "https://images.pexels.com/photos/3184465/pexels-photo-3184465.jpeg?auto=compress&cs=tinysrgb&w=400",
      category: "Création de jeu",
    },
    {
      id: 4,
      title: "Connecter votre fiche Google",
      description: "Reliez votre établissement à Google pour suivre votre réputation et vos avis",
      duration: "7:15",
      difficulty: "Intermédiaire",
      thumbnail: "https://images.pexels.com/photos/3184339/pexels-photo-3184339.jpeg?auto=compress&cs=tinysrgb&w=400",
      category: "Intégration",
    },
  ];

  const toggleExpanded = (index: number) => {
    setExpandedItems(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Débutant": return "text-green-600 bg-green-100";
      case "Intermédiaire": return "text-orange-600 bg-orange-100";
      case "Avancé": return "text-red-600 bg-red-100";
      default: return "text-gray-600 bg-gray-100";
    }
  };

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Support premium"
        title={t('faq.title')}
        description={t('faq.subtitle')}
        badge={activeTab === 'faq' ? "FAQ" : "Tutoriels"}
      />

      <div className="rounded-[28px] border border-white/60 bg-white/50 p-4 shadow-[0_24px_80px_rgba(77,46,129,0.08)] backdrop-blur-sm sm:p-6">
        <header className="mb-6">
          <h2 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
            {t('faq.title')}
          </h2>
          <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
            {t('faq.subtitle')}
          </p>
        </header>

      {/* Tab Navigation */}
      <div className="flex items-center justify-center mb-6">
        <div className="flex items-center space-x-1 bg-gray-100 rounded-lg p-1">
        <button
          onClick={() => setActiveTab('faq')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-md text-[14px] font-medium transition-all duration-200 ${
            activeTab === 'faq'
              ? 'bg-white text-[#2d2d2d] shadow-sm'
              : 'text-[#6b7280] hover:text-[#2d2d2d]'
          }`}
        >
          <HelpCircleIcon className="w-4 h-4" />
          <span>FAQ</span>
        </button>
        <button
          onClick={() => setActiveTab('tutorials')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-md text-[14px] font-medium transition-all duration-200 ${
            activeTab === 'tutorials'
              ? 'bg-white text-[#2d2d2d] shadow-sm'
              : 'text-[#6b7280] hover:text-[#2d2d2d]'
          }`}
        >
          <VideoIcon className="w-4 h-4" />
          <span>Tutoriels vidéo</span>
        </button>
      </div>
      </div>

      <div className="h-[calc(100%-140px)] overflow-y-auto">
        {activeTab === 'faq' && (
          <div className="space-y-3">
            {faqItems.map((item, index) => (
              <Card key={index} className="bg-white rounded-[15px] border-0">
                <CardContent className="p-0">
                  <button
                    onClick={() => toggleExpanded(index)}
                    className="w-full p-4 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-medium pr-4">
                      {item.question}
                    </h3>
                    {expandedItems.includes(index) ? (
                      <ChevronUpIcon className="w-5 h-5 text-[#aeafae] flex-shrink-0" />
                    ) : (
                      <ChevronDownIcon className="w-5 h-5 text-[#aeafae] flex-shrink-0" />
                    )}
                  </button>
                  
                  {expandedItems.includes(index) && (
                    <div className="px-4 pb-4 border-t border-[#f0f0f0]">
                      <p className="text-[#aeafae] text-[12px] [font-family:'Inter',Helvetica] font-normal leading-relaxed pt-3">
                        {item.answer}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'tutorials' && (
          <div className="grid grid-cols-2 gap-6">
            {tutorials.map((tutorial) => (
              <Card key={tutorial.id} className="bg-white rounded-[15px] border-0 hover:shadow-xl transition-all duration-300 cursor-pointer group overflow-hidden">
                <CardContent className="p-0">
                  {/* Large Video Thumbnail */}
                  <div className="relative h-48 bg-gradient-to-br from-[#ECE8F3] to-[#C4BAD9] flex items-center justify-center overflow-hidden">
                    <img 
                      src={tutorial.thumbnail} 
                      alt={tutorial.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-300 flex items-center justify-center">
                      <div className="w-16 h-16 bg-white bg-opacity-90 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-75 group-hover:scale-100">
                        <PlayIcon className="w-8 h-8 text-[#2d2d2d] ml-1" />
                      </div>
                    </div>
                    
                    {/* Duration Badge */}
                    <div className="absolute bottom-3 right-3 bg-black bg-opacity-75 text-white px-2 py-1 rounded text-[12px] font-medium flex items-center space-x-1">
                      <ClockIcon className="w-3 h-3" />
                      <span>{tutorial.duration}</span>
                    </div>
                    
                    {/* Difficulty Badge */}
                    <div className={`absolute top-3 left-3 px-2 py-1 rounded text-[11px] font-medium ${getDifficultyColor(tutorial.difficulty)}`}>
                      {tutorial.difficulty}
                    </div>
                  </div>
                  
                  {/* Video Info */}
                  <div className="p-4">
                    <h3 className="text-[#2d2d2d] text-[16px] [font-family:'Inter',Helvetica] font-semibold mb-2 line-clamp-2 group-hover:text-theme-icon transition-colors duration-200">
                      {tutorial.title}
                    </h3>
                    
                    <p className="text-[#6b7280] text-[13px] [font-family:'Inter',Helvetica] font-normal line-clamp-2 leading-relaxed">
                      {tutorial.description}
                    </p>
                    
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <div className="flex items-center justify-between">
                        <span className="text-[#aeafae] text-[11px] font-medium bg-gray-100 px-2 py-1 rounded">
                          {tutorial.category}
                        </span>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="text-theme-icon hover:bg-theme-primary hover:text-theme-text text-[12px] px-3 py-1 opacity-0 group-hover:opacity-100 transition-all duration-200"
                        >
                          Voir le tuto
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
      </div>
    </PremiumPage>
  );
};
