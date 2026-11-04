"use client";

import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bell,
  CalendarPlus,
  Check,
  Download,
  Link2,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  Repeat,
  ScanLine,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { DesignedPass, DesignedPassBack } from "@/components/sites/dashboard/designed-pass";
import { FlipCard } from "@/components/sites/dashboard/flip-card";
import { DistributionDialog, type DistributionKind } from "@/components/sites/dashboard/distribution-dialogs";
import { PassBack, PassCard, PhoneThumb, type PassVariant } from "@/components/sites/dashboard/pass-preview";
import { formatDate, programMembers, useDashboard, type Program } from "@/components/sites/dashboard/store";
import {
  ActionRow,
  Avatar,
  Badge,
  Eyebrow,
  PageHeader,
  Panel,
  PanelTitle,
  Segmented,
  StatTile,
  WhiteButton,
} from "@/components/sites/dashboard/ui";
import { NoProgram } from "@/components/sites/dashboard/no-program";
import { balanceName, formatCredit, isPurchaseProgram, noStamps } from "@/lib/purchases";
import { cn } from "@/lib/utils";

type Tab = "distribution" | "infos" | "pass" | "membres";

function Distribution({ program }: { program: Program }) {
  const { businesses } = useDashboard();
  const [open, setOpen] = useState<DistributionKind | null>(null);
  const biz = businesses.find((b) => b.id === program.businessId);

  const items: { kind: DistributionKind; icon: typeof QrCode; title: string; text: string }[] = [
    { kind: "qr", icon: QrCode, title: "Affiche & QR code", text: "Imprimez une affiche à poser au comptoir." },
    { kind: "link", icon: Link2, title: "Lien de partage", text: "Diffusez le lien par message, e-mail ou réseaux." },
    { kind: "nfc", icon: Smartphone, title: "Tag NFC", text: "Programmez un badge à approcher du téléphone." },
  ];

  return (
    <div className="flex flex-col gap-[14px]">
      <div className="rounded-[18.4px] bg-card2 p-[14.4px]">
        <p className="text-[11.2px] font-semibold tracking-[0.12em] text-orange uppercase">Pass prêt</p>
        <h3 className="font-heading text-[18.4px] leading-[21px]">Votre pass est prêt à être distribué</h3>
        <p className="mt-[5px] text-[13.6px] leading-[19px] font-medium tracking-[-0.02em] text-ink/48">
          Il ne reste plus qu’à inscrire vos clients. Choisissez parmi les 3 façons ci-dessous pour commencer.
        </p>
      </div>
      <div className="flex flex-col gap-[9px]">
        {items.map(({ kind, icon: Icon, title, text }) => (
          <button
            key={kind}
            onClick={() => setOpen(kind)}
            className="group flex items-center gap-[11px] rounded-[16.8px] bg-card2 p-[12px] text-left transition-colors hover:bg-tile"
          >
            <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12.8px] bg-orange/14 text-orange">
              <Icon className="size-[20px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.72px] font-semibold tracking-[-0.02em]">{title}</span>
              <span className="block truncate text-[12.8px] font-medium tracking-[-0.02em] text-ink/48">{text}</span>
            </span>
            <ArrowRight className="size-[16px] text-ink/48 transition-transform group-hover:translate-x-[2px]" />
          </button>
        ))}
      </div>
      <DistributionDialog kind={open} onClose={() => setOpen(null)} programName={program.name} businessName={biz?.name ?? ""} passId={program.passId} />
    </div>
  );
}

const promoState = (start: string, end: string, now: Date) =>
  now < new Date(start) ? "À venir" : now > new Date(end) ? "Terminé" : "En cours";

function ProgramEvents({ programId }: { programId: string }) {
  const { promos, deletePromo } = useDashboard();
  const list = promos.filter((p) => p.programId === programId);
  const [now] = useState(() => new Date());
  if (!list.length) return null;
  return (
    <div className="mt-[10px] space-y-[6px]">
      {list.map((p) => {
        const state = promoState(p.start, p.end, now);
        return (
          <div key={p.id} className="flex items-center gap-[8px] rounded-[12px] bg-card2/60 px-[10px] py-[7px]">
            <CalendarPlus className="size-[14px] shrink-0 text-gold" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold">{p.title}</p>
              <p className="truncate text-[11px] text-ink/55">
                {formatDate(new Date(p.start))} → {formatDate(new Date(p.end))}
              </p>
            </div>
            <span className={cn("rounded-[6px] px-[6px] py-[1px] text-[10.5px] font-semibold", state === "En cours" ? "bg-sage text-olive-dark" : state === "À venir" ? "bg-gold/25 text-bordeaux" : "bg-tile text-ink/55")}>
              {state}
            </span>
            <button aria-label={`Supprimer ${p.title}`} onClick={() => deletePromo(p.id)} className="flex size-[22px] items-center justify-center rounded-full text-ink/45 hover:bg-tile hover:text-bordeaux">
              <X className="size-[13px]" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function TeamList() {
  const { team, removeInvite } = useDashboard();
  if (!team.length) return null;
  return (
    <div className="mt-[10px] space-y-[6px]">
      {team.map((t) => (
        <div key={t.id} className="flex items-center gap-[8px] rounded-[12px] bg-card2/60 px-[10px] py-[7px]">
          <Avatar initials={t.email.slice(0, 2).toUpperCase()} size={22} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold">{t.email}</p>
            <p className="text-[11px] text-ink/55">{t.role === "manager" ? "Gérant" : "Employé"} · invitation en attente</p>
          </div>
          <button aria-label={`Retirer ${t.email}`} onClick={() => removeInvite(t.id)} className="flex size-[22px] items-center justify-center rounded-full text-ink/45 hover:bg-tile hover:text-bordeaux">
            <X className="size-[13px]" />
          </button>
        </div>
      ))}
    </div>
  );
}

function Infos({ program }: { program: Program }) {
  const { businesses } = useDashboard();
  const biz = businesses.find((b) => b.id === program.businessId);
  return (
    <div className="flex flex-col gap-[9px]">
      <div className="grid grid-cols-2 gap-[9px]">
        <StatTile label="Commerce" value={biz?.name ?? "—"} />
        <StatTile label="Catégorie" value={program.type} />
        <StatTile label="Statut" value={program.status} />
        <StatTile label="Pass" value={program.passId} />
      </div>
      <StatTile label="Description" value={<span className="text-ink/48">{program.description || "—"}</span>} />
      <div className="rounded-[14px] bg-card2 p-[12px]">
        <p className="mb-[9px] text-[10.88px] font-semibold tracking-[0.12em] text-ink/48 uppercase">Au dos du pass</p>
        <StatTile label="Horaires" value={program.hours || "—"} className="bg-panel" />
      </div>
    </div>
  );
}

const passContent = (p: Program, businessName?: string) => ({
  name: p.name,
  type: p.type,
  goal: p.stampsGoal,
  businessName: businessName ?? "Mon commerce",
  hours: p.hours,
  description: p.description,
  design: p.design!,
});

function Pass({ program }: { program: Program }) {
  const { businesses } = useDashboard();
  const biz = businesses.find((b) => b.id === program.businessId);
  const [os, setOs] = useState<PassVariant>("ios26");
  const [back, setBack] = useState(false);
  return (
    <div className="flex flex-col gap-[9px]">
      <Segmented
        value={os}
        onChange={(v) => {
          setOs(v);
          setBack(false);
        }}
        options={[
          { value: "google", label: "Google" },
          { value: "ios26", label: "Apple (iOS 26)" },
          { value: "ios27", label: "iOS 27" },
        ]}
      />
      <div className="flex flex-col items-center gap-[12px] rounded-[16px] bg-card2 px-[12px] py-[16px] [perspective:1000px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={os}
            className="w-[256px]"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* « Voir le verso / le recto »: the card turns over, like in the programme wizard. */}
            <FlipCard
              back={back}
              front={
                program.design ? (
                  <DesignedPass c={passContent(program, biz?.name)} view={os} />
                ) : (
                  <PassCard variant={os} goal={program.stampsGoal} businessName={biz?.name ?? "Mon commerce"} filled={program.id === "p1" ? 2 : 0} />
                )
              }
              rear={
                program.design ? (
                  <DesignedPassBack c={passContent(program, biz?.name)} address={biz?.address || biz?.city || ""} />
                ) : (
                  <PassBack program={program} business={biz} />
                )
              }
            />
          </motion.div>
        </AnimatePresence>
        <div className="flex gap-[6px]">
          <button
            onClick={() => setBack((b) => !b)}
            className="flex h-[32px] items-center gap-[6px] rounded-[10px] bg-ink px-[12px] text-[12.8px] font-semibold text-cream hover:bg-ink/85"
          >
            <Repeat className="size-[14px]" />
            {back ? "Voir le recto" : "Voir le verso"}
          </button>
          <button className="flex h-[32px] items-center gap-[6px] rounded-[10px] bg-bordeaux px-[12px] text-[12.8px] font-semibold text-cream hover:bg-bordeaux/90">
            <Download className="size-[14px]" />
            Télécharger
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-[9px]">
        <StatTile label="ID du pass" value={program.passId} />
        <StatTile label="Portefeuille" value="Apple / Google" />
      </div>
    </div>
  );
}

function Membres({ program }: { program: Program }) {
  const store = useDashboard();
  const list = programMembers(store, program.id);
  return (
    <div className="flex flex-col gap-[9px]">
      <div className="grid grid-cols-3 gap-[9px]">
        <StatTile label="Membres" value={list.length} />
        <StatTile label="Actifs" value={list.length} />
        <StatTile label="Nouveaux ce mois" value={list.length} />
      </div>
      <div className="rounded-[14px] bg-card2 p-[12px]">
        <p className="mb-[9px] text-[10.88px] font-semibold tracking-[0.12em] text-ink/48 uppercase">Membres du programme</p>
        {list.length === 0 && (
          <p className="py-6 text-center text-[13px] text-ink/60">Aucun membre pour l’instant — partagez le lien pour commencer.</p>
        )}
        <div className="flex flex-col gap-[9px]">
          {list.map((m) => {
            const stamps = store.card(m.id).stamps;
            return (
              <div key={m.id} className="rounded-[12px] bg-panel p-[10px]">
                <div className="flex items-center gap-[10px]">
                  <Avatar initials={m.initials} size={24} />
                  <div className="flex-1">
                    <p className="text-[13px] font-semibold">{m.name}</p>
                    <p className="text-[11.5px] text-ink/48">
                      {program.type === "Réduction"
                        ? `${store.countFor(m.id, "visit")} achat${store.countFor(m.id, "visit") > 1 ? "s" : ""}`
                        : isPurchaseProgram(program.type)
                          ? `${balanceName(program.type)} : ${formatCredit(program.type, store.balance(m.id))}`
                          : `${stamps} / ${program.stampsGoal} tampons`} · Membre depuis {m.joined}
                    </p>
                  </div>
                  <Badge>Actif</Badge>
                </div>
                {!noStamps(program.type) && (
                <div className="mt-[8px] flex gap-[4px] pr-[40px] pl-[34px]">
                  {Array.from({ length: Math.min(program.stampsGoal, 20) }).map((_, i) => (
                    <span key={i} className={cn("h-[5px] flex-1 rounded-full", i < stamps ? "bg-bordeaux" : "bg-tile")} />
                  ))}
                </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * A programme in « Vos cartes ». When it gets selected, the tile springs, its pass slides up
 * into the phone with a little wobble, a shine sweeps across it and the check pops in.
 * Animated imperatively (see tip-note.tsx) so it also plays on tiles that are already mounted.
 */
function ProgramTile({ p, businessName, active, members, onSelect }: { p: Program; businessName?: string; active: boolean; members: number; onSelect: () => void }) {
  const [scope, animate] = useAnimate<HTMLButtonElement>();
  const reduceMotion = useReducedMotion();
  const played = useRef(0);

  // Played on every click, even on the card already selected (with a single programme it always is).
  const play = () => {
    if (reduceMotion) return;
    played.current += 1;
    animate(scope.current, { scale: [0.96, 1.03, 1] }, { type: "spring", stiffness: 420, damping: 14 });
    animate("[data-pass]", { y: [46, -6, 0], rotate: [-4, 2, 0] }, { duration: 0.6, ease: "easeOut" });
    animate("[data-shine]", { x: ["-120%", "220%"], opacity: [0, 0.9, 0] }, { delay: 0.25, duration: 0.7, ease: "easeInOut" });
    if (active) animate("[data-check]", { scale: [0.6, 1.35, 1] }, { delay: 0.15, type: "spring", stiffness: 500, damping: 15 });
  };

  // The check is mounted when the card becomes active: pop it in.
  useEffect(() => {
    if (!active || !played.current || reduceMotion) return;
    animate("[data-check]", { scale: [0, 1.35, 1], rotate: [-90, 0] }, { delay: 0.15, type: "spring", stiffness: 500, damping: 15 });
  }, [active, animate, reduceMotion]);

  return (
    <button
      ref={scope}
      onClick={() => {
        play();
        onSelect();
      }}
      className={cn(
        "shrink-0 overflow-hidden rounded-[16px] bg-tile text-left ring-2 transition-[opacity,box-shadow]",
        active ? "ring-bordeaux" : "opacity-80 ring-transparent hover:opacity-100",
      )}
    >
      <div className="relative overflow-hidden">
        <div data-pass>
          {p.design ? (
            <div className="flex h-[176px] items-start justify-center overflow-hidden bg-pink pt-[18px]">
              <div className="w-[112px] rounded-t-[20px] border-[3px] border-b-0 border-[#3a3a3a] bg-[#f4f4f4] p-[4px] pb-0">
                <div className="mx-auto mb-[3px] h-[6px] w-[34px] rounded-full bg-[#2b2b2b]" />
                <div className="w-[98px] overflow-hidden">
                  <DesignedPass c={passContent(p, businessName)} view="ios26" className="w-[300px] origin-top-left scale-[0.3267]" />
                </div>
              </div>
            </div>
          ) : (
            <PhoneThumb goal={p.stampsGoal} businessName={businessName} filled={p.id === "p1" ? 2 : 0} />
          )}
        </div>
        {/* Shine swept across the card when it gets selected. */}
        <span data-shine className="pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-0">
          <span className="block size-full -skew-x-12 bg-linear-to-r from-transparent via-white/70 to-transparent" />
        </span>
        {active && (
          <span data-check className="absolute top-[10px] right-[10px] flex size-[23px] items-center justify-center rounded-full bg-bordeaux text-cream">
            <Check className="size-[14px]" strokeWidth={3} />
          </span>
        )}
      </div>
      <div className="px-[11px] py-[10px]">
        <div className="flex items-center justify-between">
          <span className="text-[14.4px] font-semibold">{p.name}</span>
          <Badge className={cn("bg-panel", p.status === "En pause" && "text-bordeaux")}>{p.status}</Badge>
        </div>
        <div className="mt-[2px] flex justify-between text-[11.84px] text-ink/48">
          <span>{p.type}</span>
          <span>{members} membres</span>
        </div>
      </div>
    </button>
  );
}

export default function LoyaltyPage() {
  const store = useDashboard();
  const { programs, program, businesses, selectProgram, openModal, togglePause } = store;
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("distribution");
  const biz = businesses.find((b) => b.id === program?.businessId);

  return (
    <>
      <PageHeader
        eyebrow="Fidélité"
        title="Programmes"
        action={
          <WhiteButton icon={<Plus className="size-[14px]" />} onClick={() => router.push("/programmes/nouveau")}>
            Créer un programme
          </WhiteButton>
        }
      />
      {program ? (
      <div className="grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[473fr_594fr_352fr]">
        <Panel>
          <PanelTitle
            eyebrow="Programmes configurés"
            title="Vos cartes"
            size="lg"
            badge={<Badge>{programs.length} programme{programs.length > 1 ? "s" : ""}</Badge>}
          />
          <div className="flex max-h-[470px] flex-col gap-[10px] overflow-y-auto">
            {programs.map((p) => {
              const active = p.id === program.id;
              const pBiz = businesses.find((b) => b.id === p.businessId);
              return <ProgramTile key={p.id} p={p} businessName={pBiz?.name} active={active} members={programMembers(store, p.id).length} onSelect={() => selectProgram(p.id)} />;
            })}
          </div>
        </Panel>

        <Panel>
          <PanelTitle eyebrow="Programme" title={program.name} size="lg" badge={<Badge className={cn(program.status === "En pause" && "text-bordeaux")}>{program.status}</Badge>} />
          <Segmented
            className="mb-[12px]"
            value={tab}
            onChange={setTab}
            options={[
              { value: "distribution", label: "Distribution" },
              { value: "infos", label: "Infos" },
              { value: "pass", label: "Pass" },
              { value: "membres", label: "Membres" },
            ]}
          />
          {tab === "distribution" && <Distribution program={program} />}
          {tab === "infos" && <Infos program={program} />}
          {tab === "pass" && <Pass key={program.id} program={program} />}
          {tab === "membres" && <Membres program={program} />}
        </Panel>

        <Panel>
          <PanelTitle eyebrow="Actions" title="Programme" size="lg" />
          <div className="mb-[14px] rounded-[16px] bg-card2 p-[11px]">
            <p className="text-[14.4px] font-semibold">{program.name}</p>
            <p className="text-[11.84px] text-ink/48">
              {biz?.name ?? "—"} · {program.type}
            </p>
          </div>
          <Eyebrow className="mb-[8px] text-[10.88px]">Gestion</Eyebrow>
          <div className="flex flex-col gap-[9px]">
            <ActionRow icon={<Pencil />} onClick={() => router.push(`/programmes/${program.id}/modifier`)}>
              Modifier le programme
            </ActionRow>
            <ActionRow icon={<Bell />} onClick={() => router.push(`/notifications/nouvelle?programme=${program.id}`)}>
              Envoyer une notification
            </ActionRow>
            <ActionRow icon={<CalendarPlus />} onClick={() => openModal("event")}>
              Créer un événement
            </ActionRow>
            <ActionRow icon={program.status === "En pause" ? <Play /> : <Pause />} onClick={() => togglePause(program.id)}>
              {program.status === "En pause" ? "Réactiver" : "Mettre en pause"}
            </ActionRow>
            <ActionRow icon={<Trash2 />} danger onClick={() => openModal("delete-program")}>
              Supprimer
            </ActionRow>
          </div>
          <ProgramEvents programId={program.id} />
          <Eyebrow className="mt-[14px] mb-[8px] text-[10.88px]">Équipe</Eyebrow>
          <div className="flex flex-col gap-[9px]">
            <ActionRow icon={<ScanLine />} onClick={() => openModal("scanner")}>
              Télécharger l&apos;app scanner
            </ActionRow>
            <ActionRow icon={<UserPlus />} onClick={() => openModal("invite")}>
              Inviter un membre
            </ActionRow>
          </div>
          <TeamList />
        </Panel>
      </div>
      ) : (
        <NoProgram text="Créez une carte de fidélité pour commencer à distribuer des tampons à vos clients." className="flex-1" />
      )}
    </>
  );
}
