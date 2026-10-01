/**
 * Contenu de la landing page publique.
 *
 * Tous les textes, liens et données d'exemple de la landing sont ici : pour changer
 * la copy, il suffit d'éditer ce fichier (les composants ne contiennent aucun texte).
 */

import { AUTH_LOGIN_PATH, AUTH_SIGNUP_PATH, DASHBOARD_PATH, LEGAL_PATHS } from "../lib/routes";

/** Adresse de contact (démo, questions). TODO : confirmer l'adresse définitive. */
const CONTACT_EMAIL = "contact@revyu.co";

export const landingLinks = {
  login: AUTH_LOGIN_PATH,
  signup: AUTH_SIGNUP_PATH,
  /** Affiché à la place de « Connexion » quand une session existe déjà sur l'appareil. */
  app: DASHBOARD_PATH,
  // TODO : confirmer l'adresse et l'objet des e-mails de démo / contact.
  demo: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Demande de démo Nina")}`,
  contact: `mailto:${CONTACT_EMAIL}`,
};

export const seo = {
  title: "Nina · Plus d'avis Google et de clients fidèles, en un scan",
  description:
    "Vos clients scannent un QR code, laissent un avis ou s'abonnent à vos réseaux, puis tournent la roue pour gagner un cadeau à récupérer chez vous.",
};

export const nav = {
  brand: "Nina",
  links: [
    { label: "Fonctionnement", href: "#fonctionnement" },
    { label: "Fonctionnalités", href: "#fonctionnalites" },
    { label: "Tarifs", href: "#tarifs" },
    { label: "FAQ", href: "#faq" },
  ],
  login: "Connexion",
  app: "Mon espace",
  cta: "Essayer gratuitement",
  openMenu: "Ouvrir le menu",
  closeMenu: "Fermer le menu",
};

export const hero = {
  badge: "Restaurants, bars, commerces",
  title: "Chaque client qui scanne devient un avis 5 étoiles.",
  text: "Vos clients scannent un QR code, laissent un avis ou s'abonnent à vos réseaux, puis tournent la roue pour gagner un cadeau à récupérer chez vous.",
  primaryCta: "Créer mon jeu",
  secondaryCta: { label: "Voir comment ça marche", href: "#fonctionnement" },
  proof: "Sans application, sans compétence technique",
  phone: {
    business: "Votre établissement",
    title: "Tournez la roue et gagnez",
    play: "Jouer",
  },
  toast: { title: "Nouvel avis Google", meta: "★★★★★ · à l'instant" },
};

export const howItWorks = {
  id: "fonctionnement",
  eyebrow: "Fonctionnement",
  title: "Quatre étapes, moins d'une minute.",
  steps: [
    { title: "Le client scanne", text: "Un QR code sur la table, le comptoir ou la vitrine ouvre votre jeu. Aucune application à installer." },
    { title: "Il réalise une action", text: "Laisser un avis Google, suivre votre Instagram ou votre TikTok : vous choisissez." },
    { title: "Il tourne la roue", text: "Suspense sur son téléphone, puis il découvre son gain : dessert, boisson, réduction." },
    { title: "Il revient le récupérer", text: "Le cadeau se retire dans votre établissement. Une visite de plus, un client fidélisé." },
  ],
};

export type BenefitIcon = "star" | "handshake" | "chart" | "rocket";

export const benefits = {
  id: "benefices",
  eyebrow: "Vos bénéfices",
  title: "Ce que Nina change pour votre établissement.",
  items: [
    { icon: "star" as BenefitIcon, title: "Plus d'avis Google", text: "Générez plus d'avis Google et boostez votre visibilité en ligne." },
    { icon: "handshake" as BenefitIcon, title: "Des clients fidèles", text: "Fidélisez vos clients durablement grâce à des récompenses qui les encouragent à revenir." },
    { icon: "chart" as BenefitIcon, title: "Des données précieuses", text: "Collectez des données sur vos clients pour mieux les comprendre et développer vos actions marketing." },
    { icon: "rocket" as BenefitIcon, title: "Simple et automatisé", text: "Un outil simple, automatisé et 100 % personnalisable pour développer votre activité." },
  ],
};

export const pricing = {
  id: "tarifs",
  eyebrow: "Tarifs",
  title: "Un prix simple, sans surprise.",
  text: "Commencez gratuitement pendant 7 jours, sans carte bancaire. Passez ensuite à la formule qui vous ressemble.",
  monthly: "Mensuel",
  yearly: "Annuel",
  yearlyBadge: "2 mois offerts",
  trialCta: "Démarrer l'essai gratuit",
  paidCta: (tier: string) => `Choisir ${tier}`,
  note: "Prix en dirhams (AED). Sans engagement en mensuel, résiliable à tout moment.",
};

export type FeatureIcon = "wheel" | "gift" | "star" | "users";

export const features = {
  id: "fonctionnalites",
  eyebrow: "Fonctionnalités",
  title: "Tout se pilote depuis un seul tableau de bord.",
  actionsBlock: {
    title: "Choisissez ce que vos clients font avant de jouer.",
    text: "Jusqu'à 3 actions par jeu, dans l'ordre que vous voulez. Les liens sont repris depuis votre fiche entreprise.",
    actions: [
      { short: "G", name: "Avis Google", goal: "Collectez des avis" },
      { short: "IG", name: "Instagram", goal: "Gagnez des abonnés" },
      { short: "TT", name: "TikTok", goal: "Gagnez des abonnés" },
    ],
  },
  cards: [
    { icon: "wheel" as FeatureIcon, title: "Un jeu à votre image", text: "Roue de la fortune avec votre logo au centre. Carte à gratter bientôt disponible." },
    { icon: "gift" as FeatureIcon, title: "Vos gains, vos règles", text: "Définissez chaque récompense et sa probabilité, ou passez en jeu 100 % gagnant." },
    { icon: "star" as FeatureIcon, title: "Votre réputation Google", text: "Note, nombre d'avis et derniers commentaires, synchronisés depuis votre fiche." },
    { icon: "users" as FeatureIcon, title: "Une base clients qualifiée", text: "Nom, e-mail et téléphone de chaque joueur, avec son gain. Export CSV en un clic." },
  ],
};

export const dashboard = {
  eyebrow: "Tableau de bord",
  title: "Suivez chaque scan, chaque avis, chaque cadeau.",
  text: "Contacts captés, parties jouées, gains distribués et note Google, mis à jour en temps réel.",
  cardTitle: "Parcours client",
  period: "30 derniers jours",
  note: "Données d'exemple",
  funnel: [
    { label: "Contacts captés", value: 248, tone: "bordeaux" as const },
    { label: "Parties jouées", value: 231, tone: "bordeaux" as const },
    { label: "Avis laissés", value: 187, tone: "sage" as const },
    { label: "Cadeaux récupérés", value: 142, tone: "sage" as const },
  ],
};

export const faq = {
  id: "faq",
  eyebrow: "FAQ",
  title: "Vos questions.",
  contactPrefix: "Une autre question ?",
  contactLabel: "Écrivez-nous",
  items: [
    { q: "Faut-il une application pour jouer ?", a: "Non. Le client scanne le QR code avec l'appareil photo de son téléphone et le jeu s'ouvre directement dans le navigateur." },
    { q: "Puis-je personnaliser le jeu ?", a: "Oui. Ajoutez votre logo au centre de la roue, choisissez vos gains et leurs probabilités." },
    { q: "Est-ce conforme aux règles de Google ?", a: "Le jeu récompense la participation, pas le contenu de l'avis. Le client reste libre de sa note et de son commentaire." },
    { q: "Quels établissements l'utilisent ?", a: "Restaurants, bars, commerces et lieux de loisirs : tout établissement qui accueille des clients sur place." },
    { q: "Quand voit-on les premiers résultats ?", a: "Dès les premières parties : contacts, avis et gains apparaissent en temps réel dans votre tableau de bord." },
  ],
};

export const finalCta = {
  id: "essai",
  title: "Lancez votre premier jeu aujourd'hui.",
  text: "Configuration en quelques minutes. QR code prêt à imprimer.",
  primary: "Essayer gratuitement",
  secondary: "Demander une démo",
};

export const footer = {
  copyright: `© ${new Date().getFullYear()} Nina`,
  links: [
    { label: "Mentions légales", href: LEGAL_PATHS.mentionsLegales },
    { label: "Confidentialité", href: LEGAL_PATHS.confidentialite },
    { label: "CGV", href: LEGAL_PATHS.cgv },
    { label: "Contact", href: landingLinks.contact },
  ],
};

/** Assistante de la landing (bulle en bas à droite). Les réponses IA viennent de `POST /api/chat`. */
export const chatbot = {
  greeting:
    "Bonjour, je suis Nina 👋 Je vous explique comment transformer vos clients en avis Google et en abonnés, en un scan. Une question ?",
  teaser: "Une question ? Je vous réponds en quelques secondes 👋",
  status: "En ligne · répond tout de suite",
  cta: "Essayer gratuitement 7 jours",
  suggestions: ["Comment ça marche ?", "Combien ça coûte ?", "Est-ce conforme à Google ?", "Être rappelé"],
  leadFormTitle: "Laissez votre e-mail, l'équipe vous recontacte :",
  leadThanks: (email: string) =>
    `Merci ! L'équipe vous écrit très vite à ${email}. En attendant, vous pouvez créer votre jeu gratuitement : https://app.revyu.co/auth/signup`,
  localFollowUp: "Vous pouvez l'essayer gratuitement 7 jours, sans carte bancaire.",
  localFallback:
    "Bonne question ! Laissez-moi votre e-mail ci-dessous et l'équipe vous répond rapidement. Vous pouvez aussi essayer Nina gratuitement 7 jours.",
  /** Réponses locales supplémentaires (mode sans IA). */
  extraAnswers: [
    { q: "Comment ça marche fonctionnement scanne roue", a: "Le client scanne un QR code, laisse un avis Google ou suit votre Instagram / TikTok, puis tourne la roue et gagne un cadeau à récupérer chez vous." },
    { q: "Combien ça coûte prix tarif abonnement starter pro", a: "L'essai est gratuit 7 jours sans carte bancaire. Ensuite : Starter à 399 AED par mois (ou 3 990 AED par an) et Pro à 499 AED par mois (ou 4 990 AED par an)." },
    { q: "Être rappelé rappel contact démo humain", a: "Avec plaisir : laissez votre e-mail ci-dessous et l'équipe vous recontacte." },
  ],
};
