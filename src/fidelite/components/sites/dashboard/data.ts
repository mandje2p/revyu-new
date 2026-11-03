// Fictional sample data. No real customer data is copied from the source.
export const BRAND = "Nina";
export const OWNER_FIRST_NAME = "Paul";

export const business = {
  name: "nomad",
  category: "Café",
  address: "12 Rue de l'Exemple, 59000 Lille, France",
  city: "Lille",
  country: "France",
};

export const program = {
  name: "étest",
  type: "Tampons",
  status: "Actif",
  passId: "6BFB24A6",
  description: "Carte de fidélité du café",
  hours: "Lun–Sam 8h–19h",
  stampsGoal: 12,
};

export type Member = {
  id: string;
  name: string;
  email: string;
  initials: string;
  visits: number;
  points: number;
  stamps: number;
  joined: string;
  joinedAgo: string;
  /** ISO date the member signed up; missing on the static sample members. */
  joinedAt?: string;
  /** Secret in the member's Apple Wallet link and pass (lets the phone fetch updates). */
  walletToken?: string;
  /** Program the member joined; seed members belong to the first program. */
  programId?: string;
  /** Member who invited them with their « Parrainez un ami » link. */
  referredBy?: string;
  /** Set once the referral bonus stamps were given (at their first visit). */
  referralRewarded?: boolean;
};

export const members: Member[] = [
  {
    id: "m1",
    name: "Camille Martin",
    email: "camille@exemple.fr",
    initials: "CM",
    visits: 0,
    points: 0,
    stamps: 0,
    joined: "octobre 2026",
    joinedAgo: "il y a 7 heures",
  },
  {
    id: "m2",
    name: "Léo Bernard",
    email: "leo@exemple.fr",
    initials: "LB",
    visits: 0,
    points: 0,
    stamps: 0,
    joined: "octobre 2026",
    joinedAgo: "hier",
  },
];

export type Notification = {
  id: string;
  emoji: string;
  title: string;
  message: string;
  date: string;
  kind: "instant" | "auto";
};

export const notifications: Notification[] = [
  {
    id: "n1",
    emoji: "😏",
    title: "On pensait à vous",
    message: "Petit signe de notre part : passez nous voir, ça peut valoir le détour ✨",
    date: "30 oct. 2026, 14:04",
    kind: "instant",
  },
  {
    id: "n2",
    emoji: "💜",
    title: "Ça fait un moment",
    message: "Votre progression fidélité vous attend. Revenez débloquer la suite 🚀",
    date: "30 oct. 2026, 13:28",
    kind: "instant",
  },
];
