"use client";

import { eventLabel } from "@/lib/purchases";
import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { CircleCheck, Gift, Store, UserPlus, Users, WalletCards } from "lucide-react";
import { useDashboard } from "@/components/sites/dashboard/store";
import { FlipNumber } from "@/components/sites/dashboard/flip-number";
import { Greeting } from "@/components/sites/dashboard/greeting";
import { GettingStarted, StepPopup, useGettingStarted } from "@/components/sites/dashboard/getting-started";
import { cn } from "@/lib/utils";
import { Avatar, Badge, Eyebrow, PageHeader, Panel, PanelTitle, Segmented } from "@/components/sites/dashboard/ui";

type Range = "today" | "7d" | "month" | "6m" | "year" | "all";

const RANGES: { value: Range; label: string }[] = [
  { value: "today", label: "Aujourd'hui" },
  { value: "7d", label: "7 jours" },
  { value: "month", label: "Mois" },
  { value: "6m", label: "6 mois" },
  { value: "year", label: "Année" },
  { value: "all", label: "Tout" },
];

type Bucket = { start: number; end: number; label: string };

const dayLabel = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const monthLabel = (d: Date) => d.toLocaleDateString("fr-FR", { month: "short" });

// Chart columns for a period, oldest first: hours for today, days for a week or month, months beyond.
function buckets(range: Range, now: Date, firstEvent: number | null): Bucket[] {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  if (range === "today") {
    return Array.from({ length: 6 }, (_, i) => {
      const start = new Date(y, m, d, i * 4);
      return { start: +start, end: +new Date(y, m, d, i * 4 + 4), label: `${i * 4} h` };
    });
  }
  if (range === "7d" || range === "month") {
    const n = range === "7d" ? 7 : 30;
    return Array.from({ length: n }, (_, i) => {
      const start = new Date(y, m, d - (n - 1 - i));
      return { start: +start, end: +new Date(y, m, d - (n - 2 - i)), label: dayLabel(start) };
    });
  }
  let n = range === "6m" ? 6 : 12;
  if (range === "all" && firstEvent) {
    const first = new Date(firstEvent);
    n = Math.max(1, (y - first.getFullYear()) * 12 + m - first.getMonth() + 1);
  }
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(y, m - (n - 1 - i), 1);
    return { start: +start, end: +new Date(y, m - (n - 2 - i), 1), label: monthLabel(start) };
  });
}

function timeAgo(at: number, now: number) {
  const min = Math.round((now - at) / 60_000);
  if (min < 1) return "à l’instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} heure${h > 1 ? "s" : ""}`;
  const days = Math.round(h / 24);
  if (days === 1) return "hier";
  if (days < 30) return `il y a ${days} jours`;
  return new Date(at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export default function DashboardPage() {
  const [range, setRange] = useState<Range>("7d");
  const [now] = useState(() => new Date());
  const { members, businesses, business, programs, events, countFor, owner, hydrated } = useDashboard();
  const guide = useGettingStarted();
  const visits = members.reduce((n, m) => n + countFor(m.id, "visit"), 0);
  // Sign-ups of the day (and of yesterday, for comparison), by the members' join date.
  const dayKey = (d: Date) => d.toDateString();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const joinedOn = (day: Date) => members.filter((m) => m.joinedAt && dayKey(new Date(m.joinedAt)) === dayKey(day)).length;
  const joinedToday = joinedOn(now);
  const joinedYesterday = joinedOn(yesterday);
  const KPIS = [
    { label: "Membres", value: members.length, sub: `${businesses.length} commerce${businesses.length > 1 ? "s" : ""}`, icon: Users },
    { label: "Visite", value: visits, sub: "Passages enregistrés", icon: Store },
    { label: "Inscrits aujourd’hui", value: joinedToday, sub: `${joinedYesterday} hier`, icon: UserPlus },
    { label: "Programme", value: programs.length, sub: "Actifs et brouillons", icon: WalletCards },
  ];

  const visitEvents = events.filter((e) => e.kind === "visit").map((e) => ({ ...e, time: Date.parse(e.at) }));
  const firstEvent = visitEvents.length ? Math.min(...visitEvents.map((e) => e.time)) : null;
  const cols = buckets(range, now, firstEvent);
  const from = cols[0].start;
  const inRange = visitEvents.filter((e) => e.time >= from && e.time < cols[cols.length - 1].end);
  const counts = cols.map((c) => inRange.filter((e) => e.time >= c.start && e.time < c.end).length);
  const max = Math.max(1, ...counts);
  // Show at most ~7 axis labels so long periods stay readable.
  const labelEvery = Math.ceil(cols.length / 7);
  const rangeLabel = RANGES.find((r) => r.value === range)!.label;

  const ranking = members
    .map((m) => ({ m, n: inRange.filter((e) => e.memberId === m.id).length }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

  const nameOf = (id: string) => members.find((m) => m.id === id)?.name;
  const timeline = [
    ...events
      .filter((e) => nameOf(e.memberId))
      .map((e) => ({
        key: e.id,
        at: Date.parse(e.at),
        kind: e.kind,
        title: (() => {
          const type = programs.find((p) => p.id === (members.find((m) => m.id === e.memberId)?.programId ?? "p1"))?.type;
          const label = eventLabel(e, type);
          return label.detail ? `${label.title} (${label.detail})` : e.kind === "bonus" ? "Tampon offert ⭐" : label.title;
        })(),
        name: nameOf(e.memberId)!,
        ago: "",
      })),
    ...members.map((m) => ({
      key: m.id,
      at: m.joinedAt ? Date.parse(m.joinedAt) : 0,
      kind: "member" as const,
      title: "Nouveau membre",
      name: m.name,
      ago: m.joinedAgo,
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);

  return (
    <>
      <PageHeader eyebrow="Tableau de bord" title={<Greeting name={owner.firstName || business?.name || ""} />} />
      {/* A new account sees its first steps instead of empty figures. */}
      {guide.show && <GettingStarted guide={guide} />}
      <StepPopup guide={guide} />
      <div className={cn("grid grid-cols-2 gap-[12px] lg:grid-cols-4", guide.show && guide.left > 0 && "hidden", guide.show && "mt-[12px]")}>
        {KPIS.map(({ label, value, sub, icon: Icon }, i) => (
          <Panel key={label} className="h-[120px]">
            <div className="flex items-start justify-between">
              <Eyebrow>{label}</Eyebrow>
              <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-card2 text-ink/80">
                <Icon className="size-[16px]" />
              </span>
            </div>
            <p className="font-heading -mt-[6px] text-[30px] leading-[32px]"><FlipNumber value={value} delay={0.15 + i * 0.12} /></p>
            <p className="mt-[4px] text-[12.8px] text-ink/60">{sub}</p>
          </Panel>
        ))}
      </div>

      <div className="mt-[12px] grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[836fr_594fr]">
        <Panel className="flex flex-col">
          <PanelTitle
            eyebrow="Visites"
            title={`${inRange.length} visite${inRange.length > 1 ? "s" : ""}`}
            badge={<Badge>{rangeLabel}</Badge>}
            className="mb-[12px]"
          />
          <Segmented value={range} onChange={setRange} options={RANGES} />
          <div className="relative mt-[16px] min-h-[228px] flex-1 rounded-[12px] bg-card2 px-[12px] pt-[16px]">
            {[0.06, 0.5, 0.94].map((t) => (
              <div key={t} className="absolute inset-x-0 h-px bg-ink/10" style={{ top: `${t * 100}%` }} />
            ))}
            {hydrated && (
              <div className="absolute inset-x-[12px] top-[6%] bottom-[6%] flex items-end gap-[4px]">
                {counts.map((n, i) => (
                  <div key={`${range}-${i}`} className="group relative flex h-full flex-1 items-end justify-center">
                    {/* The current period is the one that matters: full bordeaux, the earlier ones lighter. */}
                    <motion.div
                      className={cn("w-full max-w-[40px] rounded-t-[6px]", i === counts.length - 1 ? "bg-bordeaux" : "bg-bordeaux/20")}
                      initial={{ height: 0 }}
                      animate={{ height: n ? `${(n / max) * 100}%` : 2 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.015 }}
                      style={{ opacity: n ? 1 : 0.4 }}
                    />
                    {n > 0 && (
                      <span className="pointer-events-none absolute -top-[24px] rounded-[6px] bg-ink px-[6px] py-[2px] text-[12px] font-semibold text-cream tabular-nums opacity-0 transition-opacity group-hover:opacity-100">
                        {n}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {hydrated && inRange.length === 0 && (
              <p className="absolute inset-0 flex items-center justify-center text-[13px] text-ink/50">Aucune visite sur cette période</p>
            )}
          </div>
          <div className="mt-[8px] flex gap-[4px] px-[12px] text-[12px] text-ink/60 tabular-nums">
            {hydrated &&
              cols.map((c, i) => (
                <span key={c.start} className="flex-1 text-center whitespace-nowrap">
                  {i % labelEvery === 0 || i === cols.length - 1 ? c.label : ""}
                </span>
              ))}
          </div>
        </Panel>

        <div className="flex flex-col gap-[12px]">
          <Panel className="flex min-h-[191px] flex-col">
            <PanelTitle eyebrow="Membres réguliers" title="Classement" badge={<Badge>{rangeLabel}</Badge>} />
            {ranking.length ? (
              <div className="flex flex-col gap-[6px]">
                {ranking.map(({ m, n }, i) => (
                  // Opens the customer's sheet on the Clients page.
                  <Link
                    key={m.id}
                    href={`/dashboard/customers?client=${encodeURIComponent(m.id)}`}
                    title={`Voir la fiche de ${m.name}`}
                    className="flex items-center gap-[10px] rounded-[12px] bg-card2 px-[10px] py-[7px] transition-colors hover:bg-tile"
                  >
                    <span className="w-[16px] text-center font-heading text-[14px] text-ink/50">{i + 1}</span>
                    <Avatar initials={m.initials} size={30} />
                    <span className="flex-1 text-[13.5px] font-semibold">{m.name}</span>
                    <span className="text-[12.5px] text-ink/60">
                      {n} visite{n > 1 ? "s" : ""}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="m-auto text-[13px] text-ink/60">Aucune visite sur cette période</p>
            )}
          </Panel>
          <Panel className="flex-1">
            <PanelTitle
              eyebrow="Dernières activités"
              title="Timeline"
              badge={<CircleCheck className="size-[18px] text-ink/60" />}
            />
            <div className="divide-y divide-ink/10">
              {timeline.map((t) => (
                <div key={t.key} className="flex items-center gap-[12px] py-[10px]">
                  <span className="flex size-[34px] items-center justify-center rounded-full bg-bordeaux/10 text-bordeaux">
                    {t.kind === "member" ? <UserPlus className="size-[15px]" /> : t.kind === "visit" ? <Store className="size-[15px]" /> : <Gift className="size-[15px]" />}
                  </span>
                  <div className="flex-1">
                    <p className="text-[14px] font-semibold">{t.title}</p>
                    <p className="text-[12.5px] text-ink/60">{t.name}</p>
                  </div>
                  <span className="self-start text-[11.5px] text-ink/48">{t.at ? (hydrated ? timeAgo(t.at, now.getTime()) : "") : t.ago}</span>
                </div>
              ))}
              {timeline.length === 0 && <p className="py-6 text-center text-[13px] text-ink/60">Aucune activité pour le moment</p>}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
