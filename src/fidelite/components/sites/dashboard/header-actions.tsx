"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronRight,
  Clock,
  Gift,
  LogOut,
  PauseCircle,
  Plus,
  ScanLine,
  Send,
  Store,
  User,
  UserCog,
  Users,
  WalletCards,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { programMembers, useDashboard } from "./store";
import { pointRewards } from "@/lib/purchases";
import { withBase } from "@/lib/base-path";
import { MAX_BUSINESSES } from "@/lib/features";

// Right-hand header pill. Like the source, the pill itself morphs into a
// panel (quick actions / to-do + notifications / profile) and the page behind
// is dimmed and blurred.

type Menu = "plus" | "bell" | "profile";
type BellTab = "important" | "todo";
const DAY = 86_400_000;
const CLOSED = { width: 152, height: 54 };
const OPEN_WIDTH = 320;
const EASE = [0.22, 1, 0.36, 1] as const;

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-[12px] first:mt-[4px]">
      <div className="mb-[6px] flex items-center justify-between px-[4px]">
        <p className="text-[11px] font-bold tracking-[0.12em] text-cream/55 uppercase">{title}</p>
        {aside}
      </div>
      <div className="flex flex-col gap-[6px]">{children}</div>
    </div>
  );
}

function Row({ icon, children, onClick, aside, done, disabled }: { icon: ReactNode; children: ReactNode; onClick?: () => void; aside?: ReactNode; done?: boolean; disabled?: boolean }) {
  return (
    <motion.button
      variants={{ hidden: { opacity: 0, y: -6 }, shown: { opacity: 1, y: 0 } }}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-h-[40px] w-full items-center gap-[10px] rounded-[13px] bg-cream/10 px-[10px] py-[8px] text-left text-[13.5px] font-semibold text-cream transition-colors hover:bg-cream/18 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-cream/10",
        done && "text-cream/55",
      )}
    >
      <span className="flex shrink-0 [&_svg]:size-[16px]">{icon}</span>
      <span className={cn("flex-1", done && "line-through decoration-cream/40")}>{children}</span>
      {aside}
    </motion.button>
  );
}

export function HeaderActions() {
  const store = useDashboard();
  const { programs, businesses, team, events, promos, notifications, owner, activityCount, seenActivity, markActivitySeen, openModal } = store;
  const router = useRouter();
  const pathname = usePathname();
  const [menu, setMenu] = useState<Menu | null>(null);
  const [bellTab, setBellTab] = useState<BellTab | null>(null);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  // Close the panel when navigating to another page.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenu(null);
  }

  const toggle = (m: Menu) => {
    // The bell opens on « Important » whenever something needs attention.
    if (m === "bell") setBellTab(null);
    setMenu((cur) => (cur === m ? null : m));
  };
  const go = (fn: () => void) => {
    setMenu(null);
    fn();
  };

  const todo = [
    { label: "Ajoutez votre commerce", done: businesses.length > 0, icon: <Store />, run: () => router.push("/dashboard/businesses") },
    { label: "Créez votre programme de fidélité", done: programs.length > 0, icon: <WalletCards />, run: () => router.push("/programmes/nouveau") },
    { label: "Invitez votre équipe", done: team.length > 0, icon: <Users />, run: () => openModal("invite") },
    { label: "Scannez votre première visite", done: events.some((e) => e.kind === "visit"), icon: <ScanLine />, run: () => openModal("scanner") },
    { label: "Créez un événement", done: promos.length > 0, icon: <CalendarPlus />, run: () => router.push("/dashboard/loyalty") },
    { label: "Envoyez une notification", done: notifications.length > 0, icon: <Send />, run: () => router.push("/notifications/nouvelle") },
  ];
  const doneCount = todo.filter((t) => t.done).length;

  // What needs the merchant's attention now, worked out from their data.
  const now = Date.now();
  const important: { key: string; icon: ReactNode; label: string; run: () => void }[] = [];
  for (const p of programs) {
    if (!businesses.some((b) => b.id === p.businessId))
      important.push({ key: `biz-${p.id}`, icon: <Store />, label: `« ${p.name} » n’est relié à aucun commerce`, run: () => router.push(`/programmes/${p.id}/modifier`) });
    if (p.status === "En pause") important.push({ key: `pause-${p.id}`, icon: <PauseCircle />, label: `« ${p.name} » est en pause`, run: () => router.push("/dashboard/loyalty") });
    const members = programMembers(store, p.id);
    if (p.status !== "En pause" && members.length === 0)
      important.push({ key: `empty-${p.id}`, icon: <Users />, label: `Aucun client n’a encore rejoint « ${p.name} »`, run: () => router.push("/dashboard/loyalty") });
    const cheapest = p.type === "Points" ? pointRewards(p)[0]?.cost : undefined;
    const waiting = members.filter((m) => (p.type === "Tampons" ? store.card(m.id).full : cheapest !== undefined && store.balance(m.id) >= cheapest)).length;
    if (waiting)
      important.push({
        key: `reward-${p.id}`,
        icon: <Gift />,
        label: `${waiting} client${waiting > 1 ? "s ont" : " a"} une récompense à récupérer`,
        run: () => router.push("/dashboard/customers"),
      });
  }
  for (const e of promos) {
    const end = Date.parse(e.end);
    if (Date.parse(e.start) <= now && end >= now && end - now < 2 * DAY)
      important.push({
        key: `promo-${e.id}`,
        icon: <CalendarClock />,
        label: `L’événement « ${e.title} » se termine ${end - now < DAY && new Date(end).getDate() === new Date(now).getDate() ? "aujourd’hui" : "demain"}`,
        run: () => router.push("/dashboard/loyalty"),
      });
  }
  const tab: BellTab = bellTab ?? (important.length ? "important" : "todo");
  const quickTodo = programs.length === 0 ? 1 : 0;
  const unread = activityCount > seenActivity;
  const initials = (owner.firstName[0] ?? "?").toUpperCase();

  return (
    <>
      <AnimatePresence>
        {menu && (
          <motion.div
            className="fixed inset-0 z-40 bg-ink/25 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setMenu(null)}
          />
        )}
      </AnimatePresence>

      <div className="relative z-50 shrink-0" style={CLOSED}>
        <motion.div
          className="absolute top-0 right-0 overflow-hidden rounded-[22.4px] bg-bordeaux shadow-[0_18px_50px_-20px_rgba(32,30,29,0.55)]"
          initial={false}
          animate={menu ? { width: OPEN_WIDTH, height: "auto" } : CLOSED}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <div className="flex h-[54px] items-center justify-end gap-[4px] p-[5px]">
            <button
              aria-label="Créer"
              aria-expanded={menu === "plus"}
              onClick={() => toggle("plus")}
              className={cn("relative flex size-[44px] items-center justify-center rounded-[17px] text-cream transition-colors", menu === "plus" ? "bg-cream/25" : "bg-cream/12 hover:bg-cream/20")}
            >
              <motion.span animate={{ rotate: menu === "plus" ? 45 : 0 }} transition={{ duration: 0.3, ease: EASE }} className="flex">
                <Plus className="size-[22px]" />
              </motion.span>
              {quickTodo > 0 && (
                <span className="absolute -top-[4px] -right-[4px] flex size-[18px] items-center justify-center rounded-full bg-gold text-[11px] font-bold text-ink">{quickTodo}</span>
              )}
            </button>
            <button
              aria-label="Notifications"
              aria-expanded={menu === "bell"}
              onClick={() => toggle("bell")}
              className={cn("relative flex size-[44px] items-center justify-center rounded-[17px] text-cream transition-colors", menu === "bell" ? "bg-cream/25" : "bg-cream/12 hover:bg-cream/20")}
            >
              <motion.span
                className="flex origin-top"
                animate={unread && !menu ? { rotate: [0, 14, -12, 8, -4, 0] } : { rotate: 0 }}
                transition={{ duration: 0.8, repeat: unread && !menu ? Infinity : 0, repeatDelay: 3 }}
              >
                <Bell className="size-[20px]" />
              </motion.span>
              {important.length > 0 ? (
                <span className="absolute -top-[4px] -right-[4px] flex size-[18px] items-center justify-center rounded-full bg-gold text-[11px] font-bold text-ink">{important.length}</span>
              ) : (
                unread && <span className="absolute top-[9px] right-[10px] size-[8px] rounded-full bg-gold ring-2 ring-bordeaux" />
              )}
            </button>
            <button
              aria-label="Profil"
              aria-expanded={menu === "profile"}
              onClick={() => toggle("profile")}
              className={cn("flex size-[44px] items-center justify-center rounded-[17px] transition-colors", menu === "profile" ? "bg-cream text-bordeaux ring-2 ring-gold" : "bg-cream text-bordeaux hover:bg-cream/90")}
            >
              <User className="size-[22px]" />
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {menu && (
              <motion.div
                key={menu}
                className="w-[320px] px-[10px] pb-[12px]"
                initial="hidden"
                animate="shown"
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                variants={{ hidden: { opacity: 0 }, shown: { opacity: 1, transition: { delayChildren: 0.1, staggerChildren: 0.035 } } }}
              >
                {menu === "plus" && (
                  <Section title="Actions rapides">
                    <Row
                      icon={<Store />}
                      onClick={() => go(() => openModal("business"))}
                      disabled={businesses.length >= MAX_BUSINESSES}
                      aside={businesses.length >= MAX_BUSINESSES && <span className="text-[11px] text-cream/60">1 max</span>}
                    >
                      Ajouter un commerce
                    </Row>
                    <Row
                      icon={<WalletCards />}
                      onClick={() => go(() => router.push("/programmes/nouveau"))}
                      aside={
                        programs.length === 0 && (
                          <span className="flex items-center gap-[3px] rounded-full bg-gold/25 px-[7px] py-[2px] text-[11px] text-gold">
                            <Clock className="size-[11px]" /> À faire
                          </span>
                        )
                      }
                    >
                      Créer un programme
                    </Row>
                    <Row icon={<Send />} onClick={() => go(() => router.push("/notifications/nouvelle"))}>
                      Envoyer une notification
                    </Row>
                  </Section>
                )}

                {menu === "bell" && (
                  <>
                    <motion.div
                      variants={{ hidden: { opacity: 0, y: -6 }, shown: { opacity: 1, y: 0 } }}
                      className="mt-[4px] mb-[8px] grid grid-cols-2 gap-[4px] rounded-[14px] bg-cream/10 p-[4px]"
                      role="tablist"
                    >
                      {(
                        [
                          { value: "important", label: "Important", count: important.length ? String(important.length) : null },
                          { value: "todo", label: "À faire", count: `${doneCount}/${todo.length}` },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.value}
                          role="tab"
                          aria-selected={tab === t.value}
                          onClick={() => setBellTab(t.value)}
                          className={cn(
                            "flex h-[34px] items-center justify-center gap-[6px] rounded-[10px] text-[12.5px] font-bold transition-colors",
                            tab === t.value ? "bg-cream text-bordeaux" : "text-cream/70 hover:text-cream",
                          )}
                        >
                          {t.label}
                          {t.count && (
                            <span
                              className={cn(
                                "rounded-full px-[6px] py-[0.5px] text-[11px]",
                                t.value === "important" ? "bg-gold text-ink" : tab === t.value ? "bg-bordeaux/12" : "bg-gold/25 text-gold",
                              )}
                            >
                              {t.count}
                            </span>
                          )}
                        </button>
                      ))}
                    </motion.div>
                    {tab === "important" ? (
                      <div className="flex flex-col gap-[6px]">
                        {important.map((a) => (
                          <Row key={a.key} icon={<span className="text-gold">{a.icon}</span>} onClick={() => go(a.run)} aside={<ChevronRight className="size-[15px] text-cream/50" />}>
                            {a.label}
                          </Row>
                        ))}
                        {important.length === 0 && (
                          <motion.p
                            variants={{ hidden: { opacity: 0, y: -6 }, shown: { opacity: 1, y: 0 } }}
                            className="flex items-center gap-[8px] rounded-[13px] bg-cream/10 px-[10px] py-[10px] text-[12.5px] text-cream/70"
                          >
                            <Check className="size-[16px] text-sage" /> Rien d’important pour le moment.
                          </motion.p>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-[6px]">
                        {todo.map((t) => (
                          <Row
                            key={t.label}
                            done={t.done}
                            icon={t.done ? <Check className="text-sage" /> : <Clock className="text-gold" />}
                            onClick={() => go(t.run)}
                            aside={<ChevronRight className="size-[15px] text-cream/50" />}
                          >
                            {t.label}
                          </Row>
                        ))}
                      </div>
                    )}
                    <Section
                      title="Notifications"
                      aside={
                        <button onClick={markActivitySeen} disabled={!unread} className="text-[11.5px] text-cream/60 hover:text-cream disabled:opacity-40">
                          Marquer comme lu
                        </button>
                      }
                    >
                      {notifications.slice(0, 3).map((n, i) => (
                        <motion.div
                          key={n.id}
                          variants={{ hidden: { opacity: 0, y: -6 }, shown: { opacity: 1, y: 0 } }}
                          className="flex items-start gap-[8px] rounded-[13px] bg-cream/10 px-[10px] py-[8px] text-cream"
                        >
                          <span className={cn("mt-[6px] size-[7px] shrink-0 rounded-full", unread && i < activityCount - seenActivity ? "bg-gold" : "bg-transparent")} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold">{[n.emoji, n.title].filter(Boolean).join(" ")}</span>
                            <span className="block text-[11.5px] text-cream/60">
                              {n.status === "scheduled" ? "Programmée" : "Envoyée"} · {n.date}
                            </span>
                          </span>
                        </motion.div>
                      ))}
                      {notifications.length === 0 && <p className="px-[4px] text-[12.5px] text-cream/60">Aucune notification pour le moment.</p>}
                    </Section>
                  </>
                )}

                {menu === "profile" && (
                  <>
                    <motion.div variants={{ hidden: { opacity: 0, y: -6 }, shown: { opacity: 1, y: 0 } }} className="mt-[4px] flex items-center gap-[10px] px-[4px] text-cream">
                      <span className="flex size-[38px] items-center justify-center rounded-full bg-cream font-heading text-[16px] text-bordeaux">{initials}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{owner.firstName}</span>
                        <span className="block truncate text-[12px] text-cream/60">{owner.email || "E-mail non renseigné"}</span>
                      </span>
                    </motion.div>
                    <Section title="Profil">
                      <Row icon={<UserCog />} onClick={() => go(() => router.push("/dashboard/profile"))}>
                        Informations personnelles
                      </Row>
                    </Section>
                    <Section title="Équipe">
                      <Row icon={<Users />} onClick={() => go(() => router.push("/dashboard/profile/staff"))} aside={team.length > 0 && <span className="text-[12px] text-cream/60">{team.length}</span>}>
                        Gérer mon équipe
                      </Row>
                      <Row icon={<ScanLine />} onClick={() => go(() => openModal("scanner"))}>
                        Télécharger l&apos;app scanner
                      </Row>
                    </Section>
                    <Section title="Compte">
                      <Row
                        icon={<LogOut />}
                        onClick={() =>
                          go(() => window.location.assign("/dashboard"))
                        }
                      >
                        Retour à Nina
                      </Row>
                    </Section>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
}
