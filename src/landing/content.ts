/**
 * Contenu de la landing page publique.
 *
 * Tous les textes, liens et données d'exemple de la landing sont ici : pour changer
 * la copy, il suffit d'éditer ce fichier (les composants ne contiennent aucun texte).
 */

import { AUTH_LOGIN_PATH, AUTH_SIGNUP_PATH, DASHBOARD_PATH } from "../lib/routes";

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
  // TODO : pages Mentions légales, Confidentialité et CGV à créer ; liens en attente.
  links: [
    { label: "Mentions légales", href: "#" },
    { label: "Confidentialité", href: "#" },
    { label: "CGV", href: "#" },
    { label: "Contact", href: landingLinks.contact },
  ],
};
