import { useState } from "react";
import { ChevronDownIcon, PlayIcon, ClockIcon } from "lucide-react";
import { Card, NinaPage, PageHeader, SegmentedControl, Tag } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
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
  const reveal = useStaggeredReveal();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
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
    // Une seule question ouverte à la fois.
    setOpenIndex((current) => (current === index ? null : index));
  };

  const difficultyTone = (difficulty: string) => {
    switch (difficulty) {
      case "Débutant":
        return "sage" as const;
      case "Intermédiaire":
        return "gold" as const;
      default:
        return "tint" as const;
    }
  };

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Aide"
        title={t('faq.title')}
        description={t('faq.subtitle')}
        actions={
          <SegmentedControl
            ariaLabel="Type de contenu"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: "faq", label: t('faq.faqTab') },
              { value: "tutorials", label: t('faq.tutorialsTab') },
            ]}
          />
        }
      />

      {activeTab === 'faq' ? (
        <div className="flex max-w-[880px] flex-col gap-2">
          {faqItems.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <Card key={index} padded={false} {...reveal()}>
                <button
                  type="button"
                  onClick={() => toggleExpanded(index)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 rounded-[28px] px-6 py-5 text-left"
                >
                  <h3 className="text-[16px] font-bold leading-snug">{item.question}</h3>
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
                      isOpen ? "bg-nina-bordeaux text-nina-card" : "bg-nina-sand text-nina-bordeaux"
                    }`}
                  >
                    <ChevronDownIcon className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} strokeWidth={2.75} />
                  </span>
                </button>
                <div className="nina-collapse" data-open={isOpen}>
                  <div>
                    <p className="px-6 pb-6 text-[15px] leading-relaxed text-nina-muted">{item.answer}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {tutorials.map((tutorial) => (
            <Card key={tutorial.id} padded={false} {...reveal("group cursor-pointer overflow-hidden")}>
              <div className="relative h-48 overflow-hidden bg-nina-sand">
                <img src={tutorial.thumbnail} alt={tutorial.title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 grid place-items-center">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-nina-card text-nina-bordeaux transition-transform duration-300 group-hover:scale-110">
                    <PlayIcon className="ml-0.5 h-6 w-6" fill="currentColor" strokeWidth={2.5} />
                  </span>
                </div>
                <Tag tone={difficultyTone(tutorial.difficulty)} className="absolute left-3 top-3">
                  {tutorial.difficulty}
                </Tag>
                <Tag tone="neutral" className="absolute bottom-3 right-3 bg-nina-card" icon={<ClockIcon className="h-3 w-3" strokeWidth={2.75} />}>
                  {tutorial.duration}
                </Tag>
              </div>
              <div className="p-6">
                <h3 className="line-clamp-2 text-[17px] font-bold">{tutorial.title}</h3>
                <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-nina-muted">{tutorial.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <Tag tone="neutral">{tutorial.category}</Tag>
                  <span className="text-[14px] font-bold text-nina-bordeaux">{t('faq.seeVideo')}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </NinaPage>
  );
};
