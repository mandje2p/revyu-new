"use client";

import { useState } from "react";
import { Copy, Plus, ScanLine, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { formatDate, useDashboard } from "@/components/sites/dashboard/store";
import { ActionRow, Badge, PageHeader, Panel, PanelTitle, StatTile, WhiteButton } from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";
import { publicUrl } from "@/lib/base-path";
import { StaffAccess } from "@/components/sites/dashboard/staff-access";

// "Gérer le staff": team list, the selected person's card, and what you can do with their access.

const ROLE = { staff: "Équipe (scanner)", manager: "Gérant" } as const;

export default function StaffPage() {
  const { team, openModal, setInviteRole, removeInvite, showToast } = useDashboard();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const person = team.find((t) => t.id === selectedId) ?? team[0];
  const link = (role: keyof typeof ROLE) => publicUrl(role === "manager" ? "/dashboard" : "/scanner");

  return (
    <>
      <PageHeader
        eyebrow="Équipe"
        title="Gérer le staff"
        action={
          <WhiteButton icon={<Plus className="size-[14px]" />} onClick={() => openModal("invite")}>
            Ajouter un membre
          </WhiteButton>
        }
      />
      <StaffAccess />
      <div className="grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[594fr_472fr_352fr]">
        <Panel className="flex min-h-[360px] flex-col">
          <PanelTitle eyebrow="Équipe" title="Membres du staff" size="lg" badge={<Badge>{team.length} membre{team.length > 1 ? "s" : ""}</Badge>} />
          {team.length ? (
            <div className="flex flex-col gap-[7px]">
              {team.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={cn("flex items-center gap-[10px] rounded-[16px] p-[10px] text-left transition-colors", t.id === person?.id ? "bg-tile" : "bg-card2 hover:bg-tile/60")}
                >
                  <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-pink font-heading text-[14px] text-bordeaux">{(t.email[0] ?? "?").toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{t.email}</span>
                    <span className="block text-[12px] text-ink/60">{ROLE[t.role]}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="m-auto max-w-[260px] text-center">
              <p className="text-[14px] font-semibold">Aucun membre pour le moment</p>
              <p className="mt-[4px] text-[12.5px] text-ink/60">Invitez un collaborateur pour lui donner accès au scanner du comptoir.</p>
            </div>
          )}
        </Panel>

        <Panel className="flex flex-col">
          {person ? (
            <>
              <PanelTitle eyebrow="Fiche" title={person.email} size="lg" />
              <div className="grid grid-cols-2 gap-[8px]">
                <StatTile label="Rôle" value={ROLE[person.role]} />
                <StatTile label="Ajouté le" value={formatDate(new Date(person.invitedAt))} />
              </div>
              <div className="mt-[10px] rounded-[14px] bg-card2 px-[12px] py-[10px]">
                <p className="text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Lien d’accès</p>
                <p className="mt-[2px] truncate font-mono text-[12.5px] select-all">{link(person.role)}</p>
                <p className="mt-[4px] text-[12px] text-ink/55">Donnez-lui aussi le mot de passe du tableau de bord.</p>
              </div>
            </>
          ) : (
            <p className="m-auto text-[13px] text-ink/60">Sélectionnez un membre pour voir sa fiche.</p>
          )}
        </Panel>

        <Panel>
          <PanelTitle eyebrow="Actions" title="Accès" size="lg" />
          {person ? (
            <div className="flex flex-col gap-[6px]">
              <ActionRow
                icon={<Copy />}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link(person.role));
                    showToast("Lien copié");
                  } catch {
                    showToast("Copie bloquée : sélectionnez le lien sur la fiche");
                  }
                }}
              >
                Copier le lien d’accès
              </ActionRow>
              {person.role === "staff" ? (
                <ActionRow icon={<ShieldCheck />} onClick={() => setInviteRole(person.id, "manager")}>
                  Passer en gérant
                </ActionRow>
              ) : (
                <ActionRow icon={<ScanLine />} onClick={() => setInviteRole(person.id, "staff")}>
                  Limiter au scanner
                </ActionRow>
              )}
              <ActionRow
                icon={<Trash2 />}
                onClick={() => {
                  if (window.confirm(`Retirer ${person.email} de l’équipe ?`)) removeInvite(person.id);
                }}
              >
                Retirer de l’équipe
              </ActionRow>
            </div>
          ) : (
            <p className="flex items-center gap-[8px] text-[13px] text-ink/60">
              <UserRound className="size-[15px]" /> Sélectionnez un membre pour gérer son accès.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
