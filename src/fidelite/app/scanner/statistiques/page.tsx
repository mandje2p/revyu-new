"use client";

import Link from "next/link";
import { useEffect } from "react";
import { X } from "lucide-react";
import { useDashboard } from "@/components/sites/dashboard/store";
import { eventLabel } from "@/lib/purchases";
import { cn } from "@/lib/utils";

// Statistics of the counter app (Nina Scanner): the week, new customers first, then since the start.

const DAY = 86_400_000;
const startOfDay = (t: number) => new Date(new Date(t).toDateString()).getTime();
const shortDay = (t: number) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function ago(at: number, now: number) {
  const days = Math.floor((startOfDay(now) - startOfDay(at)) / DAY);
  if (days <= 0) return "aujourd’hui";
  if (days === 1) return "hier";
  return `il y a ${days} j`;
}

/** « +2 vs semaine dernière », « −1 vs… », « comme la semaine dernière ». */
function versus(now: number, before: number) {
  if (now === before) return "comme la semaine dernière";
  return `${now > before ? "+" : "−"}${Math.abs(now - before)} vs semaine dernière`;
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export default function AppStatsPage() {
  const { members, events, programs, hydrated } = useDashboard();
  const now = Date.now();
  const today = startOfDay(now);
  const at = (e: { at: string }) => Date.parse(e.at);
  const joined = (m: { joinedAt?: string }) => (m.joinedAt ? Date.parse(m.joinedAt) : 0);
  const visits = events.filter((e) => e.kind === "visit");
  const between = (t: number, from: number, to: number) => t >= from && t < to;

  // The last 14 days, one bar each, today last.
  const days = Array.from({ length: 14 }, (_, i) => today - (13 - i) * DAY);
  const perDay = days.map((d) => visits.filter((e) => between(at(e), d, d + DAY)).length);
  const peak = Math.max(1, ...perDay);
  const weekStart = today - 6 * DAY;
  const weekVisits = visits.filter((e) => at(e) >= weekStart).length;
  const lastWeekVisits = visits.filter((e) => between(at(e), weekStart - 7 * DAY, weekStart)).length;

  // New customers: who joined, and whether they came back to the counter.
  const newThisWeek = members.filter((m) => joined(m) >= weekStart);
  const newLastWeek = members.filter((m) => between(joined(m), weekStart - 7 * DAY, weekStart));
  const newMonth = members.filter((m) => joined(m) >= today - 29 * DAY);
  const visitsOf = (id: string) => visits.filter((e) => e.memberId === id).length + (members.find((m) => m.id === id)?.visits ?? 0);
  const cameBack = newMonth.filter((m) => visitsOf(m.id) > 0).length;
  const latest = [...members].sort((a, b) => joined(b) - joined(a)).slice(0, 5);

  const active = members.filter((m) => visits.some((e) => e.memberId === m.id && at(e) >= today - 29 * DAY)).length;
  const rewards = events.filter((e) => e.kind === "reward").length;
  const best = members
    .map((m) => ({ m, n: visitsOf(m.id), last: Math.max(0, ...visits.filter((e) => e.memberId === m.id).map(at)) }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  const typeOf = (memberId: string) => programs.find((p) => p.id === (members.find((m) => m.id === memberId)?.programId ?? "p1"))?.type;
  const recent = [...events].sort((a, b) => at(b) - at(a)).slice(0, 20);
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "Client";

  // « Voir la suite » on the scanner lands on the recent activity, once the data is there.
  useEffect(() => {
    if (hydrated && location.hash === "#activite") document.getElementById("activite")?.scrollIntoView();
  }, [hydrated]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col bg-cream px-[16px] py-[20px] text-ink">
      <header className="mb-[16px] flex items-center justify-between">
        <h1 className="font-heading text-[32px] leading-[36px]">Statistiques</h1>
        <Link href="/scanner" aria-label="Fermer" className="flex size-[44px] items-center justify-center rounded-full bg-panel">
          <X className="size-[20px]" />
        </Link>
      </header>

      {!hydrated ? null : (
        <>
          <section className="rounded-[24px] bg-panel p-[20px]">
            <h2 className="text-[14px] font-semibold text-ink/55">Cette semaine</h2>
            <p className="mt-[4px] flex items-baseline gap-[8px]">
              <span className="font-heading text-[48px] leading-[52px] tabular-nums">{weekVisits}</span>
              <span className="text-[16px] text-ink/60">{weekVisits > 1 ? "visites" : "visite"}</span>
            </p>
            <p className="text-[13px] text-ink/60">{versus(weekVisits, lastWeekVisits)}</p>
            <div className="mt-[16px] flex h-[72px] items-end gap-[4px]" aria-hidden>
              {perDay.map((n, i) => (
                <span
                  key={days[i]}
                  className={cn("flex-1 rounded-[6px]", n === 0 ? "bg-tile" : i === perDay.length - 1 ? "bg-bordeaux" : "bg-bordeaux/30")}
                  style={{ height: n ? `${Math.max(14, (n / peak) * 100)}%` : "14%" }}
                />
              ))}
            </div>
            <div className="mt-[6px] flex justify-between text-[12px] text-ink/50 tabular-nums">
              <span>{shortDay(days[0])}</span>
              <span>{shortDay(days[13])}</span>
            </div>
          </section>

          <h2 className="mt-[24px] mb-[8px] px-[4px] font-heading text-[22px]">Nouveaux clients</h2>
          <section className="rounded-[24px] bg-panel p-[20px]">
            <div className="grid grid-cols-2 gap-[12px]">
              <div>
                <p className="text-[13px] text-ink/60">Cette semaine</p>
                <p className="font-heading text-[32px] leading-[36px] tabular-nums">{newThisWeek.length}</p>
                <p className="text-[12px] text-ink/55">{versus(newThisWeek.length, newLastWeek.length)}</p>
              </div>
              <div>
                <p className="text-[13px] text-ink/60">30 derniers jours</p>
                <p className="font-heading text-[32px] leading-[36px] tabular-nums">{newMonth.length}</p>
                <p className="text-[12px] text-ink/55">{newMonth.length ? `${cameBack} déjà passé${cameBack > 1 ? "s" : ""} au comptoir` : "aucun pour l’instant"}</p>
              </div>
            </div>
            {latest.length > 0 && (
              <ul className="mt-[16px] divide-y divide-ink/10">
                {latest.map((m) => (
                  <li key={m.id} className="flex items-center gap-[12px] py-[10px]">
                    <span className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-card2 font-heading text-[14px] text-bordeaux">{m.initials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{m.name}</span>
                      <span className="block text-[13px] text-ink/60">Inscrit {joined(m) ? ago(joined(m), now) : "avant le suivi"}</span>
                    </span>
                    <span className="shrink-0 text-right text-[13px] text-ink/60 tabular-nums">{visitsOf(m.id) ? plural(visitsOf(m.id), "visite") : "Pas encore venu"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <h2 className="mt-[24px] mb-[8px] px-[4px] font-heading text-[22px]">Depuis le début</h2>
          <div className="grid grid-cols-2 gap-[8px]">
            {[
              { label: "Clients", value: members.length, dot: "bg-bordeaux" },
              { label: "Actifs (30 j)", value: active, dot: "bg-olive-dark" },
              { label: "Visites", value: visits.length, dot: "bg-gold" },
              { label: "Récompenses", value: rewards, dot: "bg-tile" },
            ].map((f) => (
              <div key={f.label} className="rounded-[20px] bg-panel p-[16px]">
                <p className="flex items-center gap-[6px] text-[13px] text-ink/60">
                  <span className={cn("size-[8px] rounded-full", f.dot)} />
                  {f.label}
                </p>
                <p className="mt-[4px] font-heading text-[32px] leading-[36px] tabular-nums">{f.value}</p>
              </div>
            ))}
          </div>

          {best.length > 0 && (
            <>
              <h2 className="mt-[24px] mb-[8px] px-[4px] font-heading text-[22px]">Meilleurs clients</h2>
              <ol className="flex flex-col gap-[8px]">
                {best.map(({ m, n, last }, i) => (
                  <li key={m.id} className="flex items-center gap-[12px] rounded-[20px] bg-panel p-[14px]">
                    <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[12px] bg-bordeaux font-heading text-[16px] text-cream">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{m.name}</span>
                      {last > 0 && <span className="block text-[13px] text-ink/60">Dernière visite {ago(last, now)}</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-heading text-[22px] leading-[24px] tabular-nums">{n}</span>
                      <span className="block text-[12px] text-ink/55">{n > 1 ? "visites" : "visite"}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}

          {recent.length > 0 && (
            <>
              <h2 id="activite" className="mt-[24px] mb-[8px] scroll-mt-[16px] px-[4px] font-heading text-[22px]">Activité récente</h2>
              <ul className="divide-y divide-ink/10 rounded-[20px] bg-panel px-[16px]">
                {recent.map((e) => {
                  const label = eventLabel(e, typeOf(e.memberId));
                  return (
                    <li key={e.id} className="flex items-center gap-[12px] py-[12px]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{nameOf(e.memberId)}</span>
                        <span className="block truncate text-[13px] text-ink/60">
                          {label.title}
                          {label.detail ? ` · ${label.detail}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] text-ink/55">{ago(at(e), now)}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  );
}
