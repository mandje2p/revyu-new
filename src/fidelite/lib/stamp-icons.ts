import {
  CirclePercent,
  Cake,
  CircleCheck,
  Coffee,
  Cookie,
  Croissant,
  Crown,
  CupSoda,
  Flower,
  Gift,
  Hamburger,
  Heart,
  IceCreamBowl,
  Martini,
  Pizza,
  ShoppingBag,
  SquareScissors,
  Star,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";

// Icons a merchant can put in their stamps and reward (« Icônes tampons » step).
// The real Apple Wallet pass draws the same ones: server/src/lib/fidelite/stampIcons.ts
// holds their SVG, generated from this list (keep both in step).

/** Lucide has no cupcake: same 24 × 24 grid and stroke style. */
export const Cupcake = createLucideIcon("cupcake", [
  ["path", { d: "M5 11a7 7 0 0 1 14 0z", key: "dome" }],
  ["circle", { cx: "12", cy: "2.5", r: "1", key: "cherry" }],
  ["path", { d: "M6 11l1.6 9.2a1 1 0 0 0 1 .8h6.8a1 1 0 0 0 1-.8L18 11", key: "case" }],
  ["path", { d: "M10 11l.5 10", key: "pleat-l" }],
  ["path", { d: "M14 11l-.5 10", key: "pleat-r" }],
]);

export const STAMP_ICONS = {
  check: { label: "Validé", icon: CircleCheck },
  coffee: { label: "Café", icon: CupSoda },
  star: { label: "Étoile", icon: Star },
  heart: { label: "Cœur", icon: Heart },
  gift: { label: "Cadeau", icon: Gift },
  pizza: { label: "Pizza", icon: Pizza },
  cupcake: { label: "Cupcake", icon: Cupcake },
  cookie: { label: "Cookie", icon: Cookie },
  cake: { label: "Gâteau", icon: Cake },
  shopping: { label: "Shopping", icon: ShoppingBag },
  promo: { label: "Promo", icon: CirclePercent },
  burger: { label: "Burger", icon: Hamburger },
  icecream: { label: "Glace", icon: IceCreamBowl },
  croissant: { label: "Croissant", icon: Croissant },
  tea: { label: "Thé", icon: Coffee },
  drink: { label: "Boisson", icon: Martini },
  scissors: { label: "Ciseaux", icon: SquareScissors },
  flower: { label: "Fleur", icon: Flower },
  crown: { label: "Couronne", icon: Crown },
} satisfies Record<string, { label: string; icon: LucideIcon }>;

export type StampIconKey = keyof typeof STAMP_ICONS;

/** Icon of a stamp or reward; unknown keys (older or edited data) fall back to « Validé ». */
export const stampIcon = (key: string) => STAMP_ICONS[key as StampIconKey] ?? STAMP_ICONS.check;
