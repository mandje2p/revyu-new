"use client";

import { useEffect, useState } from "react";
import { Download, FlaskConical, Gift, Plus, QrCode, Search, Store, Trash2, UserPlus } from "lucide-react";
import { RealQr } from "@/components/sites/dashboard/qr-mock";
import { FlipNumber } from "@/components/sites/dashboard/flip-number";
import { formatDate, memberCode, useDashboard } from "@/components/sites/dashboard/store";
import { Avatar, Badge, Panel, PanelTitle, PageHeader, Segmented, StatTile } from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";
import { publicUrl, withBase } from "@/lib/base-path";
import { isVip } from "@/lib/members";
import { vipPerkText, vipRule } from "@/lib/vip";
import { balanceName, euros, eventLabel, formatCredit, isPurchaseProgram } from "@/lib/purchases";
import { PurchaseCounter } from "@/components/sites/dashboard/purchase-counter";
import { DiscountCounter } from "@/components/sites/dashboard/discount-counter";
import type { Member } from "@/components/sites/dashboard/data";
import { apiUrl } from "@/lib/api";

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Small « VIP » badge next to a customer's name (rule set in the programme's « Statut VIP » step, as on their Wallet pass). */
function VipBadge() {
  return (
    <span title="Client VIP" className="rounded-full bg-gold/20 px-[7px] py-[1px] font-sans text-[11px] font-bold tracking-[0.04em] text-gold uppercase">
      ⭐ VIP
    </span>
  );
}

export default function CustomersPage() {
  const { members, programs, program, events, countFor, card, balance, vouchers, addEvent, showToast, openModal, addTestMembers, deleteMember, walletTokenFor } = useDashboard();
  const [appleWallet, setAppleWallet] = useState(false);
  useEffect(() => {
    // Same flag the sign-up page uses: is the Apple certificate installed on the Mac?
    if (!program?.passId) return;
    fetch(apiUrl(`/public/programme/${program.passId}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { appleWallet?: boolean } | null) => setAppleWallet(Boolean(b?.appleWallet)))
      .catch(() => undefined);
  }, [program?.passId]);
  const vip = (c: Member) => {
    const p = programs.find((x) => x.id === (c.programId ?? "p1"));
    return p ? isVip(c, events, p) : false;
  };
  const vipPerkOf = (c: Member) => {
    const p = programs.find((x) => x.id === (c.programId ?? "p1"));
    return p ? vipPerkText(vipRule(p), p.type) : null;
  };
  const [query, setQuery] = useState("");
  // « ?client=<id> » (from the dashboard's ranking) opens that customer's sheet.
  const [selectedId, setSelectedId] = useState<string | null>(() => new URLSearchParams(window.location.search).get("client"));
  const [tab, setTab] = useState<"infos" | "historique">("infos");
  const [mode, setMode] = useState<"add" | "reward">("add");

  const list = members.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()));
  const m = members.find((x) => x.id === selectedId) ?? members[0];
  const mVisits = m ? countFor(m.id, "visit") : 0;
  const mRewards = m ? countFor(m.id, "reward") : 0;
  const mCard = m ? card(m.id) : { stamps: 0, goal: 10, full: false };
  // Referral: who invited this customer, and the friends they invited.
  const sponsor = m?.referredBy ? members.find((x) => x.id === m.referredBy) : undefined;
  const referred = m ? members.filter((x) => x.referredBy === m.id) : [];
  const mProgram = m ? programs.find((p) => p.id === (m.programId ?? "p1")) : undefined;
  const mPassId = mProgram?.passId;
  const typeOf = (c: Member) => programs.find((p) => p.id === (c.programId ?? "p1"))?.type ?? "Tampons";
  // Customer whose card QR code is shown (it carries their secret card token).
  const [qrFor, setQrFor] = useState<string | null>(null);
  const history = m ? events.filter((e) => e.memberId === m.id).slice().reverse() : [];
  const totalVisits = members.reduce((n, x) => n + countFor(x.id, "visit"), 0);
  const totalRewards = members.reduce((n, x) => n + countFor(x.id, "reward"), 0);

  const exportCsv = () => {
    const rows = [
      ["Nom", "Email", "Passages", "Points", "Récompenses", "Membre depuis"],
      ...members.map((c) => [c.name, c.email, countFor(c.id, "visit"), c.points, countFor(c.id, "reward"), c.joined]),
    ];
    // BOM + semicolons so Excel (FR) opens accents and columns correctly.
    const csv = "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `clients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${members.length} clients exportés (CSV)`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Clients"
        title="Liste et fiche client"
        action={
          <label className="flex h-[44px] w-[320px] items-center gap-[8px] rounded-[14px] bg-panel px-[14px]">
            <Search className="size-[15px] text-ink/60" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un client"
              className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink/50"
            />
          </label>
        }
      />
      <div className="grid grid-cols-1 gap-[12px] lg:grid-cols-[594fr_472fr_352fr]">
        <Panel className="min-h-[395px]">
          <PanelTitle
            eyebrow="Liste clients"
            size="lg"
            title={
              <>
                Membres fidelite{" "}
                <span className="font-sans text-[13px] font-medium tracking-normal text-ink/60 normal-case">
                  · {members.length} clients
                </span>
              </>
            }
            badge={
              <div className="flex gap-[6px]">
                <button
                  onClick={exportCsv}
                  className="flex h-[25px] items-center gap-[5px] rounded-[8px] bg-card2 px-[9px] text-[11.5px] font-semibold hover:bg-tile"
                >
                  <Download className="size-[12px]" /> Exporter
                </button>
                <button
                  onClick={() => openModal("member")}
                  className="flex h-[25px] items-center gap-[5px] rounded-[8px] bg-bordeaux px-[9px] text-[11.5px] font-semibold text-cream hover:bg-bordeaux/90"
                >
                  <UserPlus className="size-[12px]" /> Ajouter
                </button>
              </div>
            }
          />
          <div className="flex flex-col gap-[7px]">
            {list.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={cn(
                  "flex items-center gap-[10px] rounded-[16px] p-[10px] text-left transition-colors",
                  c.id === selectedId ? "bg-tile" : "bg-card2 hover:bg-tile/60",
                )}
              >
                <Avatar initials={c.initials} />
                <div className="flex-1">
                  <p className="flex items-center gap-[6px] text-[14.4px] font-semibold">
                    {c.name}
                    {vip(c) && <VipBadge />}
                  </p>
                  <p className="text-[11.84px] text-ink/60">
                    {typeOf(c) === "Réduction" ? (
                      `${countFor(c.id, "visit")} achat${countFor(c.id, "visit") > 1 ? "s" : ""}${vouchers(c.id).length ? ` · 🎟️ bon −${vouchers(c.id)[0]} %` : ""}`
                    ) : isPurchaseProgram(typeOf(c)) ? (
                      `${balanceName(typeOf(c))} : ${formatCredit(typeOf(c), balance(c.id))}`
                    ) : (
                      <>
                        {card(c.id).stamps}/{card(c.id).goal} tampons{card(c.id).full ? " · 🎁 cadeau à offrir" : ""}
                        {countFor(c.id, "reward") > 0 && ` · ${countFor(c.id, "reward")} 🎁`}
                      </>
                    )}
                  </p>
                </div>
                <Badge className="bg-panel">Actif</Badge>
              </button>
            ))}
            {list.length === 0 && <p className="py-6 text-center text-[13px] text-ink/60">Aucun client trouvé</p>}
          </div>
          {program && (
          <button
            onClick={() => addTestMembers(5, program.id)}
            className="mt-[10px] flex w-full items-center justify-center gap-[6px] rounded-[14px] border border-dashed border-ink/25 py-[9px] text-[12.5px] font-semibold text-ink/65 hover:border-bordeaux/50 hover:text-bordeaux"
          >
            <FlaskConical className="size-[14px]" /> Ajouter 5 clients de test à « {program.name} »
          </button>
          )}
        </Panel>

        {m ? (
          <>
        <Panel>
          <p className="text-[11.52px] font-semibold tracking-[0.12em] text-ink/35 uppercase">Client</p>
          <div className="mt-[6px] mb-[14px] flex items-center gap-[13px]">
            <Avatar initials={m.initials} size={51} />
            <div>
              <h2 className="flex flex-wrap items-center gap-[8px] font-heading text-[24px] leading-[26px]">
                {m.name}
                {vip(m) && <VipBadge />}
              </h2>
              <p className="text-[12px] text-ink/60">{m.email || "E-mail non renseigné"}</p>
            </div>
            <button
              onClick={() => {
                if (window.confirm(`Supprimer ${m.name} ? Ses passages et récompenses seront effacés.`)) deleteMember(m.id);
              }}
              aria-label={`Supprimer ${m.name}`}
              title="Supprimer ce client"
              className="ml-auto flex size-[32px] shrink-0 items-center justify-center self-start rounded-full text-ink/45 hover:bg-tile hover:text-bordeaux"
            >
              <Trash2 className="size-[15px]" />
            </button>
          </div>
          <Segmented
            className="mb-[10px]"
            value={tab}
            onChange={setTab}
            options={[
              { value: "infos", label: "Infos" },
              { value: "historique", label: "Historique" },
            ]}
          />
          {tab === "infos" ? (
            <div className="grid grid-cols-2 gap-[8px]">
              {mProgram?.type === "Réduction" ? (
                <>
                  <StatTile label="Réduction" value={`−${mProgram.stampsGoal} %`} />
                  <StatTile label="Achats" value={mVisits} />
                  <StatTile label="Économisé" value={euros(events.filter((e) => e.memberId === m.id).reduce((n, e) => n + (e.discount ?? 0), 0))} />
                  <StatTile label="Bons de réduction" value={vouchers(m.id).length ? vouchers(m.id).map((v) => `−${v} %`).join(", ") : "Aucun"} />
                </>
              ) : mProgram && isPurchaseProgram(mProgram.type) ? (
                <>
                  <StatTile label={balanceName(mProgram.type)} value={formatCredit(mProgram.type, balance(m.id))} />
                  <StatTile label="Achats" value={mVisits} />
                  <StatTile label={mProgram.type === "Points" ? "Cadeaux échangés" : "Cagnotte utilisée"} value={`${mRewards} fois`} />
                </>
              ) : (
                <>
                  <StatTile label="Carte" value={`${mCard.stamps}/${mCard.goal} tampons${mCard.full ? " 🎁" : ""}`} />
                  <StatTile label="Passages" value={mVisits} />
                  <StatTile label="Récompenses" value={mRewards} />
                </>
              )}
              <StatTile label="Statut" value={vip(m) ? "⭐ Client VIP" : "Membre"} />
              {vip(m) && vipPerkOf(m) && <StatTile className="col-span-2" label="Avantage VIP" value={vipPerkOf(m)} />}
              <StatTile label="Dernier passage" value={mVisits ? "Aujourd'hui" : "Aucune visite"} />
              {(sponsor || referred.length > 0) && (
                <StatTile
                  label="Parrainage"
                  value={[
                    sponsor ? `Parrainé par ${sponsor.name}${m.referralRewarded ? "" : " · bonus à sa 1re visite"}` : "",
                    referred.length ? `${referred.length} ami${referred.length > 1 ? "s" : ""} parrainé${referred.length > 1 ? "s" : ""} : ${referred.map((r) => r.name.split(" ")[0]).join(", ")}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              )}
              <StatTile label="Code carte" value={<span className="font-mono">{memberCode(m)}</span>} />
              {mPassId &&
                (qrFor === m.id && m.walletToken ? (
                  <div className="col-span-2 flex items-center gap-[12px] rounded-[14px] bg-card2 p-[12px]">
                    <span className="shrink-0 rounded-[10px] bg-white p-[8px]">
                      <RealQr value={publicUrl(`/rejoindre/${mPassId}#carte=${encodeURIComponent(m.id)}&t=${m.walletToken}`)} className="size-[112px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold">Carte de {m.name.split(" ")[0]}</p>
                      <p className="mt-[3px] text-[12px] leading-[16px] text-ink/60">
                        Le client scanne ce QR code avec son téléphone pour retrouver sa carte (code, QR code{appleWallet ? ", Apple Wallet" : ""}).
                      </p>
                      <button onClick={() => setQrFor(null)} className="mt-[6px] text-[12px] font-semibold text-bordeaux hover:underline">
                        Masquer
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      walletTokenFor(m.id);
                      setQrFor(m.id);
                    }}
                    className="col-span-2 flex h-[40px] items-center justify-center gap-[7px] rounded-[12px] bg-bordeaux text-[13px] font-semibold text-cream hover:bg-bordeaux/90"
                  >
                    <QrCode className="size-[15px]" /> QR code de sa carte
                  </button>
                ))}
            </div>
          ) : history.length ? (
            <div className="flex max-h-[260px] flex-col gap-[6px] overflow-y-auto">
              {history.map((e) => {
                const label = eventLabel(e, mProgram?.type);
                return (
                <div key={e.id} className="flex items-center gap-[10px] rounded-[12px] bg-card2 px-[11px] py-[9px]">
                  <span className="text-[16px]">{label.icon}</span>
                  <span className="flex-1 text-[13px] font-semibold">
                    {label.title}
                    {label.detail && <span className={cn("ml-[6px]", label.detail.startsWith("−") ? "text-bordeaux" : "text-olive-dark")}>{label.detail}</span>}
                  </span>
                  <span className="text-[11.5px] text-ink/60">
                    {e.by ? `${e.by} · ` : ""}
                    {formatDate(new Date(e.at))}
                  </span>
                </div>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-[13px] text-ink/60">Aucun historique</p>
          )}
        </Panel>

        <Panel>
          <PanelTitle eyebrow="Actions manuelles" title="Scan manuel" size="lg" className="mb-[4px]" />
          <p className="text-[12.5px] leading-[17px] text-ink/60">
            {mProgram?.type === "Réduction"
              ? "Appliquez la réduction sur un achat de ce client, comme si sa carte avait été scannée."
              : mProgram && isPurchaseProgram(mProgram.type)
              ? `Enregistrez un achat ou ${mProgram.type === "Points" ? "échangez ses points contre le cadeau" : "utilisez sa cagnotte"}, comme si sa carte avait été scannée.`
              : "Enregistrez un passage ou une récompense pour ce client, comme si sa carte avait été scannée."}
          </p>
          {mProgram && <p className="mt-[14px] mb-[8px] text-[13px] font-medium text-ink/60">{mProgram.name}</p>}
          {mProgram?.type === "Réduction" ? (
            <DiscountCounter key={m.id} member={m} program={mProgram} />
          ) : mProgram && isPurchaseProgram(mProgram.type) ? (
            <PurchaseCounter key={m.id} member={m} program={mProgram} />
          ) : (
          <div className="rounded-[16px] bg-card2 p-[10px]">
            <Segmented
              className="mb-[10px] bg-tile/60"
              value={mode}
              onChange={setMode}
              options={[
                { value: "add", label: "Ajouter" },
                { value: "reward", label: "Récompenser" },
              ]}
            />
            <div className="mb-[10px] flex items-center gap-[10px]">
              <span
                className={cn(
                  "flex size-[38px] items-center justify-center rounded-[10px]",
                  mode === "add" ? "bg-green/15 text-green" : "bg-gold/20 text-gold",
                )}
              >
                {mode === "add" ? <Store className="size-[17px]" /> : <Gift className="size-[17px]" />}
              </span>
              <div>
                <p className="text-[14.4px] font-semibold">{mode === "add" ? "Ajouter un passage" : "Utiliser la récompense"}</p>
                <p className="text-[11px] text-ink/60">
                  {mode === "add" ? `Crédit manuel pour ${m.name}` : `Tampons : ${mCard.stamps}/${mCard.goal}`}
                </p>
              </div>
            </div>
            {mode === "add" ? (
              <button
                onClick={() => addEvent(m.id, "visit")}
                className="flex h-[32px] w-full items-center justify-center gap-[6px] rounded-[10px] bg-bordeaux text-[13px] font-semibold text-cream hover:bg-bordeaux/90"
              >
                <Plus className="size-[14px]" /> Ajouter un passage
              </button>
            ) : (
              <>
                <button
                  disabled={!mCard.full}
                  onClick={() => addEvent(m.id, "reward")}
                  className="flex h-[32px] w-full items-center justify-center gap-[6px] rounded-[10px] bg-gold text-[13px] font-semibold text-ink hover:bg-gold/90 disabled:bg-ink/15 disabled:text-ink/45"
                >
                  <Gift className="size-[14px]" /> Utiliser la récompense
                </button>
                <p className={cn("mt-[8px] text-[12px]", mCard.full ? "font-semibold text-olive-dark" : "text-ink/55")}>
                  {mCard.full ? "Carte complète 🎁 — le cadeau peut être offert." : `Carte incomplète — ${mCard.stamps}/${mCard.goal} tampons.`}
                </p>
              </>
            )}
          </div>
          )}
        </Panel>
          </>
        ) : (
          <Panel className="flex flex-col items-center justify-center gap-[10px] text-center lg:col-span-2">
            <p className="font-heading text-[22px]">Aucun client pour l’instant</p>
            <p className="max-w-[320px] text-[13px] text-ink/60">Ajoutez un client à la main, générez des clients de test, ou partagez le lien d’inscription.</p>
            <button onClick={() => openModal("member")} className="flex h-[36px] items-center gap-[6px] rounded-[11px] bg-bordeaux px-[14px] text-[13px] font-semibold text-cream">
              <UserPlus className="size-[14px]" /> Ajouter un client
            </button>
          </Panel>
        )}
      </div>

      <div className="mt-[12px] grid flex-1 grid-cols-2 gap-[12px] lg:grid-cols-4">
        {[
          [members.length, "Clients"],
          [0, "Points émis"],
          [totalVisits, "Passages"],
          [totalRewards, "Récompenses"],
        ].map(([v, l], i) => (
          <Panel key={l} className="min-h-[120px]">
            <p className="font-heading text-[28px] leading-[34px]">
              <FlipNumber value={v} delay={0.15 + i * 0.12} />
            </p>
            <p className="text-[13px] text-ink/60">{l}</p>
          </Panel>
        ))}
      </div>
    </>
  );
}
