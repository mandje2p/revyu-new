"use client";

import { SEGMENTS } from "@/lib/segments";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { AutomationsTab } from "@/components/sites/dashboard/automations";
import {
  useDashboard,
  type AutomationKey,
  type StoredNotification,
} from "@/components/sites/dashboard/store";
import {
  Badge,
  Eyebrow,
  PageHeader,
  Panel,
  PanelTitle,
  Segmented,
  StatTile,
  WhiteButton,
} from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";

function StatusBadge({ status }: { status: StoredNotification["status"] }) {
  return status === "scheduled" ? (
    <span className="rounded-[6px] bg-gold/25 px-[6px] py-[2px] text-[10.5px] font-medium text-bordeaux">
      Programmée
    </span>
  ) : (
    <span className="rounded-[6px] bg-sage px-[6px] py-[2px] text-[10.5px] font-medium text-olive-dark">
      Envoyée
    </span>
  );
}

export default function NotificationsPage() {
  const store = useDashboard();
  const { notifications, programs, members, recipientCount } = store;
  const router = useRouter();
  // « ?automatisation=nearby » (from the bell's to-do list) opens that automation directly.
  const opened = useSearchParams().get("automatisation") as AutomationKey | null;
  const [kind, setKind] = useState<"instant" | "auto">(opened ? "auto" : "instant");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = notifications.filter((n) => n.kind === kind);
  // Default to the most recent one, so a just-sent notification shows its details.
  const n = notifications.find((x) => x.id === selectedId) ?? notifications[0];
  const programName = (id: string) =>
    programs.find((p) => p.id === id)?.name ?? "—";
  const switcher = (
    <Segmented
      className="mb-[12px] w-full max-w-[336px]"
      value={kind}
      onChange={setKind}
      options={[
        { value: "instant", label: "Instantanée" },
        { value: "auto", label: "Automatisé" },
      ]}
    />
  );

  return (
    <>
      <PageHeader
        eyebrow="Notifications"
        title="Notifications push"
        action={
          <WhiteButton
            icon={<Plus className="size-[14px]" />}
            onClick={() => router.push("/notifications/nouvelle")}
          >
            Envoyer une notification
          </WhiteButton>
        }
      />
      {kind === "auto" ? (
        <AutomationsTab switcher={switcher} initialKey={opened ?? undefined} />
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[958fr_472fr]">
          <Panel>
            <PanelTitle
              eyebrow="Historique"
              title="Notifications"
              size="lg"
              badge={<Badge>{notifications.length} envois</Badge>}
            />
            {switcher}
            <div className="flex max-h-[440px] flex-col gap-[9px] overflow-y-auto">
              {list.map((x) => (
                <button
                  key={x.id}
                  onClick={() => setSelectedId(x.id)}
                  className={cn(
                    "shrink-0 rounded-[16px] p-[12px] text-left transition-colors",
                    x.id === n?.id ? "bg-tile" : "bg-card2 hover:bg-tile/60",
                  )}
                >
                  <div className="flex items-center gap-[6px]">
                    <span className="text-[14.4px] font-semibold">
                      {[x.emoji, x.title].filter(Boolean).join(" ")}
                    </span>
                    <StatusBadge status={x.status} />
                  </div>
                  <p className="mt-[4px] text-[12.5px] text-ink/60">
                    {x.message}
                  </p>
                  <p className="mt-[4px] text-[11px] text-ink/48">
                    {programName(x.programId)} · {x.date}
                  </p>
                </button>
              ))}
              {list.length === 0 && (
                <p className="py-10 text-center text-[13px] text-ink/60">
                  Aucune notification automatisée
                </p>
              )}
            </div>
          </Panel>

          {n && (
            <Panel>
              <PanelTitle
                eyebrow="Détails campagne"
                title={[n.emoji, n.title].filter(Boolean).join(" ")}
                size="lg"
              />
              <div className="grid grid-cols-2 gap-[9px]">
                <StatTile
                  label="Statut"
                  value={n.status === "scheduled" ? "Programmée" : "Envoyée"}
                />
                <StatTile label="Programme" value={programName(n.programId)} />
                <StatTile
                  label="Cible"
                  value={
                    n.target === "all"
                      ? "Tous les membres"
                      : n.target === "segment"
                        ? (() => {
                            const x = SEGMENTS.find((s) => s.key === n.segment);
                            return x ? `${x.emoji} ${x.label}` : "Une catégorie";
                          })()
                        : (members.find((m) => m.id === n.target)?.name ??
                        "Un client")
                  }
                />
                <StatTile
                  label={n.status === "scheduled" ? "Envoi prévu" : "Envoi"}
                  value={n.date}
                />
                <StatTile
                  label="Destinataires"
                  value={recipientCount(n.programId, n.target, n.recipients)}
                />
                <StatTile
                  label="Livrées"
                  value={
                    n.status === "scheduled"
                      ? "—"
                      : recipientCount(n.programId, n.target, n.recipients)
                  }
                />
                <StatTile label="Injoignables" value="0" />
                <StatTile label="Échecs" value="0" />
              </div>
              <div className="mt-[14px] rounded-[14px] bg-card2 px-[13px] py-[12px]">
                <Eyebrow className="text-[10.88px] text-ink/48">
                  Message
                </Eyebrow>
                <p className="mt-[4px] text-[13px]">{n.message}</p>
              </div>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
