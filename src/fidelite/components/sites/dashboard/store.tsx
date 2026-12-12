"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  members as seedMembers,
  notifications as seedNotifications,
  OWNER_FIRST_NAME,
  type Member,
  type Notification,
} from "./data";
import { buildMember, memberCode, newWalletToken, uid, type NewMember } from "@/lib/members";
import { activePromo, promoBonus } from "@/lib/promos";
import { apiFetch, toNinaLogin } from "@/lib/api";
import { BUSINESS_LIMIT_HINT, MAX_BUSINESSES } from "@/lib/features";
import { withVipPerk } from "@/lib/vip";
import type { StampIconKey } from "@/lib/stamp-icons";
import type { StampShapeKey } from "@/lib/stamp-shapes";
import { withReferralBonus } from "@/lib/referral";
import type { SegmentKey } from "@/lib/segments";
import { balanceOf, discountOn, earning, euros, formatCredit, vouchersOf } from "@/lib/purchases";

export { memberCode, type NewMember };

// Client-side store for the dashboard. The data is saved by Nina's server, one document
// per Nina account (/api/fidelite/data): every change is applied here at once, then sent to the server.
// If the server changed meanwhile (a customer signed up by QR code, another
// device), the change is re-applied on top of the newer data and sent again.
// The page also checks the server every few seconds for new sign-ups.

export type ProgramType = "Tampons" | "Cashback" | "Réduction" | "Points";

/** One-line rule shown to customers. For Cashback/Réduction, stampsGoal holds the percentage. */
export const programRule = (p: { type: ProgramType; stampsGoal: number }) =>
  p.type === "Cashback"
    ? `${p.stampsGoal} % de chaque achat dans votre cagnotte`
    : p.type === "Réduction"
      ? `−${p.stampsGoal} % sur vos achats`
      : `${p.stampsGoal} ${p.type.toLowerCase()} = 1 cadeau offert`;

/** Logo crop: zoom over the contained fit, centre moved by (x, y) frame widths / heights. */
export type LogoCrop = { x: number; y: number; zoom: number };

/** Pass look and extras chosen in the programme wizard (/programmes/nouveau). */
/** Motif drawn in the stamp strip (see src/fidelite/lib/pass-effects.ts). */
export type PassEffect =
  | "none" | "stripes" | "dots" | "waves" | "glow" | "confetti" | "halftone"
  | "rays" | "paper" | "bubbles" | "beans" | "gingham" | "cups" | "sparkles" | "hearts" | "snow";

export type PassDesign = {
  bg: string;
  /** Background effect of the stamp strip (colour strips only). */
  effect?: PassEffect;
  /** Cropped Apple Wallet header logo (PNG data URL); the pass uses this one. */
  logo?: string;
  /** Logo as uploaded, and its crop, to adjust it again later. */
  logoSrc?: string;
  logoCrop?: LogoCrop;
  /** Round Google Wallet badge (PNG data URL), cropped from logoSrc or from its own image. */
  googleLogo?: string;
  googleLogoSrc?: string;
  googleCrop?: LogoCrop;
  banner: { kind: "color"; color: string } | { kind: "image"; src: string };
  /** Keys of STAMP_SHAPES (src/fidelite/lib/stamp-shapes.ts). */
  stampShape: StampShapeKey;
  /** Keys of STAMP_ICONS (src/fidelite/lib/stamp-icons.ts); the same list for both. */
  stampIcon: StampIconKey;
  rewardIcon: StampIconKey;
  /** Stamps drawn with an icon (default) or with the merchant's own images. */
  stampMode?: "icon" | "image";
  /** Colours of the stamp shape, stamp icon and reward icon; null = removed (no fill / no icon). */
  shapeColor?: string | null;
  stampColor?: string | null;
  rewardColor?: string | null;
  /** Own stamp and reward images (PNG data URLs), for the "image" mode. */
  stampImage?: string;
  rewardImage?: string;
  /** In "image" mode, each slot can still use a base icon instead ("icon"); default: its image. */
  stampUse?: "image" | "icon";
  rewardUse?: "image" | "icon";
  /** Originals and crops of those images, to adjust them again later (the images above are the result). */
  stampImageSrc?: string;
  stampCrop?: LogoCrop;
  rewardImageSrc?: string;
  rewardCrop?: LogoCrop;
  vip?: VipSettings;
  /** Fields under the header field ("Commerce"), in display order. */
  fields: string[];
  expirationDays: number;
  referral: boolean;
  /** Bonus stamps for the sponsor, per friend whose first visit is recorded (0–3, default 1). */
  referrerReward?: number;
  /** Bonus stamps for the friend, on top of their first visit's stamp (0–3, default 1). */
  refereeReward?: number;
  /** Cashback programmes: euros put in the sponsor's and the friend's cagnotte (0–50, default 5). */
  referrerCredit?: number;
  refereeCredit?: number;
  /** Cashback programmes: boosted rate (%) for a referred friend's purchases, 0 = off. */
  refereeBoost?: number;
  /** Réduction programmes: the friend's discount (%) on their first purchase, and the sponsor's one-time voucher (%). */
  refereeDiscount?: number;
  referrerVoucher?: number;
  /** Points programmes: points earned per euro spent (1–100, default 10). */
  pointsPerEuro?: number;
  /** Points programmes: the gifts and their cost in points (programmes made before: one gift at stampsGoal). */
  pointRewards?: PointReward[];
  /** Points programmes: points for the sponsor and for the friend (0–1000, default 100). */
  referrerPoints?: number;
  refereePoints?: number;
  /** Points programmes: the friend's purchases earn double points for a while. */
  refereeDoublePoints?: boolean;
  /** How long the boosted rate / doubled points last, in days from the friend's sign-up (default 30). */
  refereeBoostDays?: number;
  poster27: boolean;
  actions: string[];
  back: Record<"phone" | "booking" | "website" | "google" | "facebook" | "instagram" | "linkedin" | "twitter" | "thanks", string>;
};

export type AutomationKey = "birthday" | "inactivity" | "nearReward" | "newStamp" | "rewardUnlocked" | "nearby";
/** An automatic push for one programme; `value` is the delay (days) or the stamps left, when the kind has one. */
/** « À proximité » message for a time of day (« 07:00 » to « 11:00 »). */
export type NearbySlot = { id: string; from: string; to: string; message: string };
export type Automation = { enabled: boolean; title: string; message: string; value?: number; slots?: NearbySlot[] };

export type Owner = {
  firstName: string;
  email: string;
  lastName?: string;
  phone?: string;
  company?: { name: string; category: string; website: string; siret: string };
};

export type Business = {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  country: string;
};

export type Program = {
  id: string;
  name: string;
  type: ProgramType;
  status: "Actif" | "En pause";
  passId: string;
  description: string;
  hours: string;
  stampsGoal: number;
  businessId: string;
  /** Set for programmes made with the full-page wizard; older ones use the default Nina pass. */
  design?: PassDesign;
  /** Customised automatic notifications; missing keys use the defaults. */
  automations?: Partial<Record<AutomationKey, Automation>>;
};

/**
 * "bonus": stamps given for free (VIP perks, referral); they count on the card, not as visits.
 * Cashback and Points programmes: a "visit" is a purchase (`amount`, in cents) that adds `credit` to
 * the balance (cents of cagnotte, or points), a "bonus" adds `credit` (referral), a "reward" spends it.
 */
export type ActivityEvent = {
  id: string;
  memberId: string;
  kind: "visit" | "reward" | "bonus";
  at: string;
  /** Bonus donné par un événement (promotion) en cours. */
  promoId?: string;
  amount?: number;
  credit?: number;
  label?: string;
  /** Réduction programmes: cents taken off this purchase. */
  discount?: number;
  /** Réduction programmes: a one-time voucher (%), earned ("bonus") or used ("reward"). */
  voucher?: number;
};
/** A gift of a Points programme, exchanged for `cost` points. */
export type PointReward = { id: string; name: string; cost: number };

/** « Statut VIP » step of the wizard: VIP after `visits` visits, with one perk. */
export type VipSettings = {
  enabled: boolean;
  visits: number;
  perk: "bonus" | "double" | "discount" | "custom" | "none";
  /** « bonus »: stamps offered on each new card (1–3). */
  bonusStamps?: number;
  /** « discount »: percentage off (1–50). */
  discount?: number;
  /** « custom »: perk written by the merchant. */
  text?: string;
};

export type StoredNotification = Notification & {
  programId: string;
  /** "all", a member id, or "segment" (then `recipients` holds the members, fixed when it was created). */
  target: string;
  /** Category picked for a "segment" notification, and its members at that moment. */
  segment?: SegmentKey;
  recipients?: string[];
  status: "sent" | "scheduled";
  scheduledAt?: string;
};

export type NewNotification = Pick<StoredNotification, "title" | "message" | "programId" | "target" | "segment" | "recipients"> & {
  scheduledAt?: Date;
};

export type PromoKind = "double" | "gift" | "happy" | "other";

export type Promo = {
  id: string;
  programId: string;
  kind: PromoKind;
  title: string;
  start: string;
  end: string;
  /** « Offert » : tampons, points ou centimes offerts (sinon la valeur par défaut, voir lib/promos). */
  amount?: number;
};

export type TeamRole = "staff" | "manager";

export type Invite = { id: string; email: string; role: TeamRole; invitedAt: string };

type Data = {
  businesses: Business[];
  programs: Program[];
  members: Member[];
  notifications: StoredNotification[];
  events: ActivityEvent[];
  selectedBusinessId: string;
  selectedProgramId: string;
  promos: Promo[];
  team: Invite[];
  owner: Owner;
  /** No longer used: read state was a count of all activity, so a scan made old notifications unread again. */
  seenActivity: number;
  /** Notifications the owner has read; missing on accounts from before it existed, where all count as read. */
  readNotifications?: string[];
};

export type ModalKind = "program" | "business" | "edit-program" | "delete-program" | "delete-business" | "event" | "scanner" | "invite" | "profile" | "member";

// Shape of an empty dashboard, shown until the account's data arrives from Nina's server.
// A new account starts with no business, no programme and no customers.
const SEED: Data = {
  businesses: [],
  programs: [],
  members: [],
  notifications: [],
  events: [],
  selectedBusinessId: "",
  selectedProgramId: "",
  promos: [],
  team: [],
  owner: { firstName: "", email: "" },
  seenActivity: 0,
};

/** Where the dashboard used to live before the server; read once to migrate. */
const STORAGE_KEY = "nina-dashboard-v2";

const passId = () => Math.random().toString(16).slice(2, 10).toUpperCase();
export const formatDate = (d: Date) =>
  d.toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

type Store = Data & {
  hydrated: boolean;
  /** Selected business; undefined once every business has been deleted. */
  business: Business | undefined;
  /** Selected programme; undefined once every programme is deleted. */
  program: Program | undefined;
  selectBusiness: (id: string) => void;
  selectProgram: (id: string) => void;
  addBusiness: (b: Omit<Business, "id">) => void;
  saveBusiness: (b: Business) => void;
  /** Removes a business; its programmes, clients and history are kept but detached. */
  deleteBusiness: (id: string) => void;
  addProgram: (p: Pick<Program, "name" | "type" | "stampsGoal" | "businessId" | "description"> & Partial<Pick<Program, "hours" | "design">>) => void;
  updateProgram: (p: Program) => void;
  saveAutomation: (programId: string, key: AutomationKey, a: Automation) => void;
  togglePause: (id: string) => void;
  deleteProgram: (id: string) => void;
  /** Pour un passage : le bonus d'un événement en cours (tampons en plus) et son nom. */
  addEvent: (memberId: string, kind: ActivityEvent["kind"]) => { bonus: number; promo?: string } | void;
  addPromo: (p: Omit<Promo, "id">, notify: boolean) => void;
  deletePromo: (id: string) => void;
  invite: (email: string, role: TeamRole) => void;
  removeInvite: (id: string) => void;
  setInviteRole: (id: string, role: TeamRole) => void;
  updateOwner: (o: Data["owner"]) => void;
  addMember: (m: NewMember, opts?: { silent?: boolean }) => Member;
  addTestMembers: (count: number, programId: string) => void;
  deleteMember: (id: string) => void;
  /** Moves a customer to another card (e.g. their card was deleted). */
  attachMember: (memberId: string, programId: string) => void;
  /** The member's Apple Wallet token, created if they signed up before passes existed. */
  walletTokenFor: (id: string) => string;
  /** Ids of the notifications not read yet. */
  unreadNotifications: string[];
  markNotificationsRead: () => void;
  addNotification: (n: NewNotification) => void;
  /** `recipients`: the members of a "segment" notification. */
  recipientCount: (programId: string, target: string, recipients?: string[]) => number;
  countFor: (memberId: string, kind: ActivityEvent["kind"]) => number;
  /** Stamps currently on the member's card: each used reward consumes a full card. */
  card: (memberId: string) => { stamps: number; goal: number; full: boolean };
  /** Cashback and Points programmes: records a purchase (cents) and adds what it earns to the balance. */
  /** Ce que l'achat a rapporté en tout (événement en cours compris) et le nom de l'événement. */
  addPurchase: (memberId: string, amount: number) => { credit: number; promo?: string } | void;
  /** Réduction programmes: records a purchase (cents) with its discount, using the oldest voucher when asked. */
  addDiscountPurchase: (memberId: string, amount: number, useVoucher?: boolean) => void;
  /** Réduction programmes: the member's unused vouchers (%). */
  vouchers: (memberId: string) => number[];
  /** Spends `amount` of the balance: cents of cagnotte, or the points of a gift named `label` (at most what it holds). */
  spendBalance: (memberId: string, amount: number, label?: string) => void;
  /** The member's balance: cents of cagnotte, or points. */
  balance: (memberId: string) => number;
  modal: { kind: ModalKind; programId?: string } | null;
  openModal: (kind: ModalKind, programId?: string) => void;
  closeModal: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
};

const StoreContext = createContext<Store | null>(null);

// Pages a customer opens without the dashboard password: they never load the shop's data.
const PUBLIC_PAGE = /^\/(rejoindre|connexion)(\/|$)/;
// Nouvelles inscriptions et changements des autres appareils : toutes les 30 s (chaque appel interroge MySQL).
const POLL_MS = 30_000;

type Change = (d: Data) => Data;

export function DashboardStoreProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPublic = PUBLIC_PAGE.test(pathname);
  const [data, setLocal] = useState<Data>(SEED);
  const [hydrated, setHydrated] = useState(false);
  const [modal, setModal] = useState<Store["modal"]>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Last data confirmed by the server, its revision, and changes not yet saved.
  const base = useRef<Data>(SEED);
  const rev = useRef(0);
  const pending = useRef<Change[]>([]);
  const flushing = useRef(false);
  const loaded = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Not signed in to Nina (or the session expired): back to Nina's login page.
  const toLogin = useCallback(() => toNinaLogin(), []);
  // Trial over or subscription inactive: the dashboard is locked, like the rest of Nina.
  const [locked, setLocked] = useState(false);

  // Newer server data arrived: keep unsaved changes on top and announce new sign-ups.
  const adopt = useCallback(
    (next: Data, nextRev: number) => {
      const known = new Set(base.current.members.map((m) => m.id));
      const joined = loaded.current ? next.members.filter((m) => !known.has(m.id)) : [];
      base.current = next;
      rev.current = nextRev;
      setLocal(pending.current.reduce((d, f) => f(d), next));
      if (joined.length === 1) showToast(`Nouveau client : ${joined[0].name} 🎉`);
      else if (joined.length > 1) showToast(`${joined.length} nouveaux clients 🎉`);
    },
    [showToast],
  );

  const flush = useCallback(async () => {
    if (flushing.current || !pending.current.length) return;
    flushing.current = true;
    try {
      while (pending.current.length) {
        const batch = pending.current.length;
        const next = pending.current.reduce((d, f) => f(d), base.current);
        const res = await apiFetch("/data", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ baseRev: rev.current, data: next }),
        });
        if (res.status === 401) return toLogin();
        if (res.status === 402) return setLocked(true);
        if (res.status === 409) {
          const latest = (await res.json()) as { rev: number; data: Data | null };
          adopt({ ...SEED, ...latest.data }, latest.rev);
          continue;
        }
        if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "Erreur serveur");
        rev.current = ((await res.json()) as { rev: number }).rev;
        base.current = next;
        pending.current.splice(0, batch);
      }
    } catch (err) {
      showToast(`Pas enregistré : ${err instanceof Error ? err.message : "serveur injoignable"} — nouvel essai…`);
      setTimeout(() => void flush(), 4000);
    } finally {
      flushing.current = false;
    }
  }, [adopt, showToast, toLogin]);

  // Every change goes through here: shown at once, then saved on the Mac.
  const setData = useCallback(
    (change: Change) => {
      pending.current.push(change);
      setLocal(change);
      void flush();
    },
    [flush],
  );

  useEffect(() => {
    if (isPublic || loaded.current) return;
    let stop = false;
    (async () => {
      try {
        const res = await apiFetch("/data");
        if (res.status === 401) return toLogin();
        if (res.status === 402) return setLocked(true);
        const doc = (await res.json()) as { rev: number; data: Data | null };
        if (stop) return;
        if (doc.data) {
          adopt({ ...SEED, ...doc.data }, doc.rev);
        } else {
          // First start with the server: bring over what this browser had saved so far.
          let start = SEED;
          try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) start = { ...SEED, ...(JSON.parse(raw) as Partial<Data>) };
          } catch {
            // Nothing usable in this browser: start from the sample data.
          }
          rev.current = doc.rev;
          setData(() => start);
        }
        loaded.current = true;
        setHydrated(true);
      } catch {
        showToast("Serveur injoignable — vérifiez votre connexion");
      }
    })();
    return () => {
      stop = true;
    };
  }, [isPublic, adopt, setData, showToast, toLogin]);

  // Pick up sign-ups and changes from other devices.
  useEffect(() => {
    if (isPublic || !hydrated) return;
    const id = setInterval(async () => {
      if (document.hidden || pending.current.length || flushing.current) return;
      try {
        const res = await apiFetch(`/data?depuis=${rev.current}`);
        if (res.status === 401) return toLogin();
        if (res.status !== 200) return;
        const doc = (await res.json()) as { rev: number; data: Data | null };
        if (doc.data && doc.rev !== rev.current && !pending.current.length) adopt({ ...SEED, ...doc.data }, doc.rev);
      } catch {
        // Offline for a moment: try again on the next tick.
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [isPublic, hydrated, adopt, toLogin]);

  const store = useMemo<Store>(() => {
    const business = data.businesses.find((b) => b.id === data.selectedBusinessId) ?? data.businesses[0];
    const program = data.programs.find((p) => p.id === data.selectedProgramId) ?? data.programs[0];
    return {
      ...data,
      // Notification programmée dont l'heure est passée (événement commencé) : elle est partie, on l'affiche « Envoyée ».
      notifications: data.notifications.map((n) => (n.status === "scheduled" && n.scheduledAt && Date.parse(n.scheduledAt) <= Date.now() ? { ...n, status: "sent" as const } : n)),
      hydrated,
      business,
      program,
      selectBusiness: (id) => setData((d) => ({ ...d, selectedBusinessId: id })),
      selectProgram: (id) => setData((d) => ({ ...d, selectedProgramId: id })),
      addBusiness: (b) => {
        if (data.businesses.length >= MAX_BUSINESSES) {
          showToast(BUSINESS_LIMIT_HINT);
          return;
        }
        const id = uid("b");
        // A first business after all were deleted picks up the detached programmes.
        setData((d) => ({
          ...d,
          businesses: [...d.businesses, { id, ...b }],
          programs: d.businesses.length ? d.programs : d.programs.map((p) => (p.businessId ? p : { ...p, businessId: id })),
          selectedBusinessId: id,
        }));
        showToast(`Commerce « ${b.name} » créé`);
      },
      saveBusiness: (b) => {
        setData((d) => ({ ...d, businesses: d.businesses.map((x) => (x.id === b.id ? b : x)) }));
        showToast("Modifications enregistrées");
      },
      deleteBusiness: (id) => {
        const target = data.businesses.find((b) => b.id === id);
        if (!target) return;
        // Clients, programmes and history stay, just no longer attached to this business.
        setData((d) => {
          const businesses = d.businesses.filter((b) => b.id !== id);
          return {
            ...d,
            businesses,
            programs: d.programs.map((p) => (p.businessId === id ? { ...p, businessId: "" } : p)),
            selectedBusinessId: d.selectedBusinessId === id ? (businesses[0]?.id ?? "") : d.selectedBusinessId,
          };
        });
        showToast(`Commerce « ${target.name} » supprimé`);
      },
      addProgram: (p) => {
        const id = uid("p");
        const full: Program = { id, hours: "", ...p, status: "Actif", passId: passId() };
        // Customers whose card was deleted join the new card, so the scanner still finds them.
        const known = new Set(data.programs.map((x) => x.id));
        const orphans = data.members.filter((m) => !known.has(m.programId ?? "p1")).length;
        setData((d) => {
          const ids = new Set(d.programs.map((x) => x.id));
          return {
            ...d,
            programs: [...d.programs, full],
            members: d.members.map((m) => (ids.has(m.programId ?? "p1") ? m : { ...m, programId: id })),
            selectedProgramId: id,
          };
        });
        showToast(`Programme « ${p.name} » créé${orphans ? ` · ${orphans} client${orphans > 1 ? "s" : ""} sans carte rattaché${orphans > 1 ? "s" : ""}` : ""}`);
      },
      updateProgram: (p) => {
        setData((d) => ({ ...d, programs: d.programs.map((x) => (x.id === p.id ? p : x)) }));
        showToast("Programme mis à jour");
      },
      saveAutomation: (programId, key, a) => {
        setData((d) => ({
          ...d,
          programs: d.programs.map((p) => (p.id === programId ? { ...p, automations: { ...p.automations, [key]: a } } : p)),
        }));
        showToast(a.enabled ? "Automatisation activée" : "Automatisation désactivée");
      },
      togglePause: (id) => {
        const target = data.programs.find((p) => p.id === id);
        if (!target) return;
        const status = target.status === "Actif" ? "En pause" : "Actif";
        setData((d) => ({ ...d, programs: d.programs.map((p) => (p.id === id ? { ...p, status } : p)) }));
        showToast(status === "En pause" ? `« ${target.name} » est en pause` : `« ${target.name} » est de nouveau actif`);
      },
      deleteProgram: (id) => {
        const target = data.programs.find((p) => p.id === id);
        if (!target) return;
        setData((d) => {
          const programs = d.programs.filter((p) => p.id !== id);
          return { ...d, programs, selectedProgramId: d.selectedProgramId === id ? (programs[0]?.id ?? "") : d.selectedProgramId };
        });
        showToast(`Programme « ${target.name} » supprimé`);
      },
      addPromo: (p, notify) => {
        setData((d) => {
          const promo: Promo = { id: uid("v"), ...p };
          let notifications = d.notifications;
          if (notify) {
            const start = new Date(p.start);
            const scheduled = start > new Date();
            const notif: StoredNotification = {
              id: uid("n"),
              emoji: "",
              title: p.title,
              message: `Du ${formatDate(start)} au ${formatDate(new Date(p.end))} — on vous attend !`,
              programId: p.programId,
              target: "all",
              kind: "instant",
              status: scheduled ? "scheduled" : "sent",
              date: formatDate(scheduled ? start : new Date()),
              scheduledAt: scheduled ? start.toISOString() : undefined,
            };
            notifications = [notif, ...notifications];
          }
          return { ...d, promos: [...d.promos, promo], notifications };
        });
        showToast(notify ? `Événement « ${p.title} » créé, membres prévenus` : `Événement « ${p.title} » créé`);
      },
      deletePromo: (id) => {
        setData((d) => ({ ...d, promos: d.promos.filter((x) => x.id !== id) }));
        showToast("Événement supprimé");
      },
      invite: (email, role) => {
        setData((d) => ({ ...d, team: [...d.team, { id: uid("t"), email, role, invitedAt: new Date().toISOString() }] }));
        showToast(`Invitation prête pour ${email}`);
      },
      setInviteRole: (id, role) => {
        setData((d) => ({ ...d, team: d.team.map((x) => (x.id === id ? { ...x, role } : x)) }));
        showToast(role === "manager" ? "Accès gérant accordé" : "Accès limité au scanner");
      },
      removeInvite: (id) => {
        setData((d) => ({ ...d, team: d.team.filter((x) => x.id !== id) }));
        showToast("Invitation retirée");
      },
      addMember: (m, opts) => {
        const member = buildMember(m);
        setData((d) => ({ ...d, members: [...d.members, member] }));
        if (!opts?.silent) showToast(`${member.name} a rejoint le programme`);
        return member;
      },
      addTestMembers: (count, programId) => {
        const taken = new Set(data.members.map((m) => m.name));
        const pool = TEST_NAMES.filter(([f, l]) => !taken.has(`${f} ${l}`));
        const picked = pool.slice(0, count).map(([firstName, lastName], i) =>
          buildMember({ firstName, lastName, email: `${firstName}.${lastName}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") + "@test.fr", programId }, i),
        );
        if (!picked.length) {
          showToast("Plus de noms de test disponibles");
          return;
        }
        setData((d) => ({ ...d, members: [...d.members, ...picked] }));
        showToast(`${picked.length} clients de test ajoutés`);
      },
      walletTokenFor: (id) => {
        const existing = data.members.find((m) => m.id === id)?.walletToken;
        if (existing) return existing;
        const token = newWalletToken();
        setData((d) => ({ ...d, members: d.members.map((m) => (m.id === id && !m.walletToken ? { ...m, walletToken: token } : m)) }));
        return token;
      },
      deleteMember: (id) => {
        const target = data.members.find((m) => m.id === id);
        setData((d) => ({ ...d, members: d.members.filter((m) => m.id !== id), events: d.events.filter((e) => e.memberId !== id) }));
        if (target) showToast(`${target.name} supprimé`);
      },
      attachMember: (memberId, programId) => {
        const target = data.members.find((m) => m.id === memberId);
        const program = data.programs.find((p) => p.id === programId);
        if (!target || !program) return;
        setData((d) => ({ ...d, members: d.members.map((m) => (m.id === memberId ? { ...m, programId } : m)) }));
        showToast(`${target.name} rattaché à « ${program.name} »`);
      },
      updateOwner: (owner) => {
        setData((d) => ({ ...d, owner }));
        showToast("Informations enregistrées");
      },
      // Compte créé avant la liste des notifications lues : rien n'est encore marqué lu, tout compte comme non lu
      // (avant, rien ne l'était jamais et la cloche ne s'allumait pas, même après la création d'un événement).
      unreadNotifications: data.notifications.filter((n) => !(data.readNotifications ?? []).includes(n.id)).map((n) => n.id),
      markNotificationsRead: () => setData((d) => ({ ...d, readNotifications: d.notifications.map((n) => n.id) })),
      addEvent: (memberId, kind) => {
        if (kind === "reward") {
          const m = data.members.find((x) => x.id === memberId);
          const goal = data.programs.find((p) => p.id === (m?.programId ?? "p1"))?.stampsGoal ?? 10;
          const visits = data.events.filter((e) => e.memberId === memberId && (e.kind === "visit" || e.kind === "bonus")).length + (m?.visits ?? 0);
          const used = data.events.filter((e) => e.memberId === memberId && e.kind === "reward").length;
          const stamps = Math.max(0, visits - used * goal);
          if (stamps < goal) {
            showToast(`Carte incomplète — ${Math.min(stamps, goal)}/${goal} tampons`);
            return;
          }
        }
        const at = new Date().toISOString();
        // A referred friend's first visit also gives the referral bonus stamps (to both), once;
        // then a VIP's perk adds its own bonus stamps (double stamps, or a head start on each new card).
        // Événement en cours (double tampons, tampon offert…) : ses tampons en plus suivent le passage.
        const member = data.members.find((x) => x.id === memberId);
        const card = data.programs.find((p) => p.id === (member?.programId ?? "p1"));
        const promoFor = (d: Data) =>
          kind === "visit" && card ? promoBonus({ promo: activePromo(d.promos, card.id, at), type: card.type, memberId, events: d.events, at, newId: () => uid("e") }) : { events: [], bonus: 0 };
        const withEvent = (d: Data) => {
          const base = kind === "visit" ? (withReferralBonus(d, memberId, () => uid("e"), at)?.doc ?? d) : d;
          return { ...base, events: [...base.events, { id: uid("e"), memberId, kind, at }, ...promoFor(d).events] };
        };
        const promoNow = promoFor(data);
        const referral = kind === "visit" ? withReferralBonus(data, memberId, () => uid("e"), at) : null;
        const perk = withVipPerk(withEvent(data), memberId, kind, () => uid("e"), at);
        setData((d) => {
          const next = withEvent(d);
          return withVipPerk(next, memberId, kind, () => uid("e"), at)?.doc ?? next;
        });
        if (referral && (referral.referee || referral.referrer)) {
          const friend = data.members.find((x) => x.id === memberId)?.name.split(" ")[0] ?? "le client";
          const sponsor = referral.referrerName?.split(" ")[0];
          showToast(`Tampon ajouté + parrainage : ${friend} +${referral.referee}${sponsor && referral.referrer ? `, ${sponsor} +${referral.referrer}` : ""} 🎉`);
        } else if (perk && kind === "reward") showToast(`Récompense utilisée 🎁 — nouvelle carte VIP : ${perk.bonus} tampon${perk.bonus > 1 ? "s" : ""} offert${perk.bonus > 1 ? "s" : ""} ⭐`);
        else if (perk) showToast("Tampon ajouté — compte double pour ce client VIP ⭐");
        else if (promoNow.bonus) showToast(`Tampon ajouté + ${promoNow.bonus} offert${promoNow.bonus > 1 ? "s" : ""} (${promoNow.title}) 🎉`);
        else showToast(kind === "visit" ? "Tampon ajouté" : "Récompense utilisée 🎁 — la carte repart à zéro");
        return kind === "visit" ? { bonus: promoNow.bonus, promo: promoNow.title } : undefined;
      },
      addPurchase: (memberId, amount) => {
        const m = data.members.find((x) => x.id === memberId);
        const program = m && data.programs.find((p) => p.id === (m.programId ?? "p1"));
        if (!m || !program || amount <= 0) return;
        const at = new Date().toISOString();
        const { earn, label, boosted, vipDouble } = earning(program, m, data.events, at);
        const credit = earn(amount);
        const unit = (n: number) => formatCredit(program.type, n);
        // A referred friend's first purchase also gives the referral credit to both, once.
        // Événement en cours : points / cashback doublés, ou bonus offert (une fois par client).
        const promoFor = (d: Data) => promoBonus({ promo: activePromo(d.promos, program.id, at), type: program.type, memberId, events: d.events, at, credit, newId: () => uid("e") });
        const withPurchase = (d: Data) => {
          const base = withReferralBonus(d, memberId, () => uid("e"), at)?.doc ?? d;
          return { ...base, events: [...base.events, { id: uid("e"), memberId, kind: "visit" as const, at, amount, credit }, ...promoFor(d).events] };
        };
        const promoNow = promoFor(data);
        const referral = withReferralBonus(data, memberId, () => uid("e"), at);
        setData(withPurchase);
        const points = program.type === "Points";
        const why = boosted ? ` (parrainage : ${label})` : vipDouble ? ` (${points ? "points doublés" : "cashback doublé"} VIP ⭐)` : "";
        let msg = `Achat de ${euros(amount)} : +${unit(credit + promoNow.bonus)}${points ? "" : " dans la cagnotte"}${why}${promoNow.bonus ? ` (${promoNow.title} 🎉)` : ""}`;
        if (referral && (referral.referee || referral.referrer)) {
          const friend = m.name.split(" ")[0];
          const sponsor = referral.referrerName?.split(" ")[0];
          msg += ` · parrainage : ${friend} +${unit(referral.referee)}${sponsor && referral.referrer ? `, ${sponsor} +${unit(referral.referrer)}` : ""} 🎉`;
        }
        showToast(msg);
        return { credit: credit + promoNow.bonus, promo: promoNow.title };
      },
      addDiscountPurchase: (memberId, amount, useVoucher) => {
        const m = data.members.find((x) => x.id === memberId);
        const program = m && data.programs.find((p) => p.id === (m.programId ?? "p1"));
        if (!m || !program || amount <= 0) return;
        const at = new Date().toISOString();
        const { rate, reason, voucher, off } = discountOn(program, m, data.events, useVoucher);
        const discount = off(amount);
        const usedVoucher = reason.startsWith("bon") && voucher;
        // A referred friend's first purchase gives the sponsor a one-time voucher, once.
        const referral = withReferralBonus(data, memberId, () => uid("e"), at);
        setData((d) => {
          const base = withReferralBonus(d, memberId, () => uid("e"), at)?.doc ?? d;
          const events: ActivityEvent[] = [
            { id: uid("e"), memberId, kind: "visit", at, amount, discount, ...(reason ? { label: `−${rate} %, ${reason}` } : {}) },
            ...(usedVoucher ? [{ id: uid("e"), memberId, kind: "reward" as const, at, voucher: usedVoucher }] : []),
          ];
          return { ...base, events: [...base.events, ...events] };
        });
        let msg = `Réduction −${rate} %${reason ? ` (${reason})` : ""} : −${euros(discount)}, à payer ${euros(amount - discount)}`;
        const sponsor = referral?.referrerName?.split(" ")[0];
        if (referral?.referrer && sponsor) msg += ` · ${sponsor} reçoit un bon de −${referral.referrer} % 🎉`;
        showToast(msg);
      },
      vouchers: (memberId) => vouchersOf(memberId, data.events),
      spendBalance: (memberId, amount, label) => {
        const m = data.members.find((x) => x.id === memberId);
        const program = m && data.programs.find((p) => p.id === (m.programId ?? "p1"));
        if (!program) return;
        const available = balanceOf(memberId, data.events);
        const points = program.type === "Points";
        // Points: a gift costs the whole threshold. Cashback: any part of the cagnotte.
        const spent = points ? (available >= amount ? amount : 0) : Math.min(amount, available);
        if (spent <= 0) {
          showToast(points ? `Pas assez de points : ${formatCredit("Points", available)} sur ${formatCredit("Points", amount)}` : "La cagnotte est vide");
          return;
        }
        const at = new Date().toISOString();
        setData((d) => ({ ...d, events: [...d.events, { id: uid("e"), memberId, kind: "reward", at, credit: spent, ...(label ? { label } : {}) }] }));
        showToast(
          points
            ? `${label || "Cadeau"} échangé 🎁 — reste ${formatCredit("Points", available - spent)}`
            : `${euros(spent)} utilisés — reste ${euros(available - spent)} dans la cagnotte`,
        );
      },
      balance: (memberId) => balanceOf(memberId, data.events),
      addNotification: ({ scheduledAt, ...n }) => {
        const notif: StoredNotification = {
          id: uid("n"),
          ...n,
          emoji: "",
          kind: "instant",
          status: scheduledAt ? "scheduled" : "sent",
          date: formatDate(scheduledAt ?? new Date()),
          scheduledAt: scheduledAt?.toISOString(),
        };
        setData((d) => ({ ...d, notifications: [notif, ...d.notifications] }));
        const reach = n.target === "all" ? memberCountFor(n.programId, data.members) : n.target === "segment" ? (n.recipients?.length ?? 0) : 1;
        if (scheduledAt) showToast(`Notification programmée pour le ${formatDate(scheduledAt)}`);
        else showToast(reach ? `Notification envoyée à ${reach} membre${reach > 1 ? "s" : ""}` : "Notification enregistrée (aucun membre pour l’instant)");
      },
      recipientCount: (programId, target, recipients) =>
        target === "all" ? memberCountFor(programId, data.members) : target === "segment" ? (recipients?.length ?? 0) : 1,
      countFor: (memberId, kind) =>
        data.events.filter((e) => e.memberId === memberId && e.kind === kind).length +
        (kind === "visit" ? (data.members.find((m) => m.id === memberId)?.visits ?? 0) : 0),
      card: (memberId) => {
        const m = data.members.find((x) => x.id === memberId);
        const goal = data.programs.find((p) => p.id === (m?.programId ?? "p1"))?.stampsGoal ?? 10;
        const visits = data.events.filter((e) => e.memberId === memberId && (e.kind === "visit" || e.kind === "bonus")).length + (m?.visits ?? 0);
        const used = data.events.filter((e) => e.memberId === memberId && e.kind === "reward").length;
        const stamps = Math.min(goal, Math.max(0, visits - used * goal));
        return { stamps, goal, full: stamps >= goal };
      },
      modal,
      openModal: (kind, programId) => setModal({ kind, programId }),
      closeModal: () => setModal(null),
      toast,
      showToast,
    };
  }, [data, hydrated, modal, toast, showToast, setData]);

  if (locked && !isPublic) return <LockedScreen />;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/** Essai terminé ou abonnement inactif : même blocage que le reste de Nina, avec le lien vers le paiement. */
function LockedScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-5">
      <div className="w-full max-w-[520px] rounded-[28px] bg-white/70 p-8 text-center">
        <h1 className="font-heading text-[30px] leading-tight text-ink">Version d&apos;essai expirée</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink/70">
          Veuillez procéder au paiement pour activer vos services. Votre programme, vos clients et leurs cartes sont conservés.
        </p>
        <a href="/settings?abonnement=1" className="mt-6 inline-flex h-11 items-center rounded-full bg-bordeaux px-6 text-[14px] font-bold text-cream">
          Procéder au paiement
        </a>
      </div>
    </main>
  );
}

export function useDashboard() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useDashboard must be used inside DashboardStoreProvider");
  return ctx;
}

// Programs whose members are the seeded customers; new programs start empty.
const inProgram = (m: Member, programId: string) => (m.programId ?? "p1") === programId;
const memberCountFor = (programId: string, members: Member[]) => members.filter((m) => inProgram(m, programId)).length;

// Fictional names for one-click test customers.
const TEST_NAMES: [string, string][] = [
  ["Inès", "Moreau"], ["Hugo", "Lefèvre"], ["Chloé", "Garnier"], ["Lucas", "Fontaine"], ["Manon", "Rousseau"],
  ["Nathan", "Blanc"], ["Sarah", "Girard"], ["Théo", "Bonnet"], ["Emma", "Lambert"], ["Jules", "Mercier"],
  ["Lina", "Dupuis"], ["Adam", "Faure"], ["Zoé", "André"], ["Louis", "Gauthier"], ["Jade", "Perrin"],
];

export const programMembers = (store: Pick<Store, "members">, programId: string) => store.members.filter((m) => inProgram(m, programId));
