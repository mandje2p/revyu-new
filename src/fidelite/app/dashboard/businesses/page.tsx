"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, ChevronDown, MapPin, Plus } from "lucide-react";
import { AddressSearch } from "@/components/sites/dashboard/address-search";
import { FlipNumber } from "@/components/sites/dashboard/flip-number";
import { FormField as Field, inputCls } from "@/components/sites/dashboard/overlays";
import { formatDate, programMembers, useDashboard, type Business } from "@/components/sites/dashboard/store";
import { Badge, Eyebrow, PageHeader, Panel, PanelTitle, WhiteButton } from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";
import { BUSINESS_LIMIT_HINT, MAX_BUSINESSES } from "@/lib/features";
import { withBase } from "@/lib/base-path";

const CATEGORIES = ["Café", "Restaurant", "Bar", "Boulangerie", "Boutique", "Beauté"];

/** The business's logo: the one of a card linked to it, or Nina's head when there is none. */
function BusinessLogo({ businessId, className, imgClassName }: { businessId: string; className?: string; imgClassName?: string }) {
  const { programs } = useDashboard();
  const logo = programs.find((p) => p.businessId === businessId && p.design?.logo)?.design?.logo;
  return (
    <span className={cn("flex items-center justify-center overflow-hidden", className)}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
        <img src={logo} alt="" className={cn("size-full object-contain", imgClassName)} />
      ) : (
        <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="" width={147} height={132} className={cn("w-[70%] object-contain", imgClassName)} />
      )}
    </span>
  );
}

// Remounted (via key) whenever the selected business or its saved values change.
function BusinessForm({ saved }: { saved: Business }) {
  const { saveBusiness, openModal } = useDashboard();
  const mapQuery = [saved.address, saved.city, saved.country].filter(Boolean).join(", ");
  const [form, setForm] = useState(saved);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = (k: keyof Business) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Panel>
        <PanelTitle eyebrow="Fiche commerce" title={form.name || "—"} size="lg" />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dirty && form.name.trim()) saveBusiness(form);
          }}
        >
          <div className="grid grid-cols-[139px_1fr_1fr] gap-x-[10px] gap-y-[10px]">
            <BusinessLogo businessId={saved.id} className="row-span-2 rounded-[16px] bg-card2 p-[12px]" />
            <Field label="Nom">
              <input className={inputCls} value={form.name} onChange={set("name")} />
            </Field>
            <Field label="Catégorie">
              <span className="relative block">
                <select className={`${inputCls} appearance-none`} value={form.category} onChange={set("category")}>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-[12px] right-[8px] size-[15px]" />
              </span>
            </Field>
            <Field label="Adresse" className="col-span-2">
              <AddressSearch
                className={inputCls}
                value={form.address}
                onChange={(address) => setForm({ ...form, address })}
                onPick={(p) => setForm({ ...form, address: p.address, city: p.city || form.city, country: p.country || form.country })}
              />
            </Field>
          </div>
          <div className="mt-[10px] grid grid-cols-2 gap-[10px]">
            <Field label="Ville">
              <input className={inputCls} value={form.city} onChange={set("city")} />
            </Field>
            <Field label="Pays">
              <input className={inputCls} value={form.country} onChange={set("country")} />
            </Field>
          </div>
          <div className="mt-[14px] flex items-center gap-[12px]">
            <button
              type="button"
              onClick={() => openModal("delete-business")}
              className="mr-auto text-[12.8px] text-ink/60 hover:text-bordeaux"
            >
              Supprimer ce commerce
            </button>
            {dirty && (
              <button type="button" onClick={() => setForm(saved)} className="text-[12.8px] text-ink/60 hover:text-ink">
                Annuler
              </button>
            )}
            <button
              type="submit"
              disabled={!dirty || !form.name.trim()}
              className="h-[36px] rounded-[11px] bg-bordeaux px-[31px] text-[13.76px] font-semibold text-cream disabled:bg-bordeaux/35 disabled:text-cream"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Panel>
      <Panel className="flex-1">
        <PanelTitle eyebrow="Localisation" title={form.name} />
        {saved.address || saved.city ? (
          // Uses the saved address so the map doesn't reload on every keystroke.
          <iframe
            title={`Carte de ${saved.name}`}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=16&output=embed`}
            loading="lazy"
            className="h-[150px] w-full rounded-[16px] border-0 bg-card2"
          />
        ) : (
          <div className="flex h-[88px] flex-col items-center justify-center rounded-[16px] bg-card2 text-[12.8px] text-ink/60">
            <MapPin className="size-[30px] fill-orange text-black" strokeWidth={1.5} />
            Adresse non renseignée
          </div>
        )}
      </Panel>
    </>
  );
}

function BusinessStats({ business }: { business: Business }) {
  const store = useDashboard();
  const { programs } = store;
  const bizPrograms = programs.filter((p) => p.businessId === business.id);
  const bizMembers = bizPrograms.flatMap((p) => programMembers(store, p.id));
  const memberIds = new Set(bizMembers.map((m) => m.id));
  const bizEvents = store.events.filter((e) => memberIds.has(e.memberId));
  const stampCount = bizEvents.filter((e) => e.kind === "visit").length;
  const rewardCount = bizEvents.length - stampCount;
  const lastEvent = bizEvents.reduce<string | null>((last, e) => (!last || e.at > last ? e.at : last), null);

  return (
    <Panel>
      <PanelTitle eyebrow="Stats commerce" title={business.name} size="lg" className="mb-[2px]" />
      <p className="mb-[12px] text-[12.8px] text-ink/60">
        {lastEvent ? `Dernière activité : ${formatDate(new Date(lastEvent))}` : "Aucune activité enregistrée"}
      </p>
      <div className="flex flex-col gap-[9px]">
        {[
          ["Programme", bizPrograms.length],
          ["Membres", bizMembers.length],
        ].map(([l, v], i) => (
          <div key={l} className="rounded-[16px] bg-card2 px-[11px] py-[10px]">
            <Eyebrow className="text-[11px] text-ink/48">{l}</Eyebrow>
            <p className="font-heading text-[20px]">
              <FlipNumber value={v} delay={0.15 + i * 0.12} />
            </p>
          </div>
        ))}
        <div className="rounded-[16px] bg-card2 px-[11px] py-[10px]">
          <Eyebrow className="text-[11px] text-ink/48">Scan</Eyebrow>
          <p className="font-heading text-[20px]">
            <FlipNumber value={bizEvents.length} delay={0.39} />
          </p>
          <div className="mt-[6px] flex flex-wrap gap-[5px]">
            {(
              [
                [stampCount, "tampon"],
                [0, "point"],
                [rewardCount, "récompense"],
                [0, "cashback"],
              ] as const
            ).map(([n, k]) => (
              <span key={k} className="rounded-[7px] bg-tile px-[6px] py-[3px] text-[11px] text-ink/80">
                <b className="text-ink">{n}</b> {k}
                {n > 1 ? "s" : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

export default function BusinessesPage() {
  const { businesses, business, programs, members, selectBusiness, openModal } = useDashboard();

  return (
    <>
      <PageHeader
        eyebrow="Commerces"
        title="Points de vente"
        action={
          <WhiteButton
            icon={<Plus className="size-[14px]" />}
            onClick={() => openModal("business")}
            disabled={businesses.length >= MAX_BUSINESSES}
            title={businesses.length >= MAX_BUSINESSES ? BUSINESS_LIMIT_HINT : undefined}
          >
            Créer un commerce
          </WhiteButton>
        }
      />
      <div className="grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[473fr_594fr_352fr]">
        <Panel>
          <PanelTitle
            eyebrow="Liste commerces"
            title="Vos points de vente"
            size="lg"
            badge={<Badge>{businesses.length} commerce{businesses.length > 1 ? "s" : ""}</Badge>}
          />
          <div className="flex flex-col gap-[7px]">
            {businesses.map((b) => {
              const active = b.id === business?.id;
              return (
                <button
                  key={b.id}
                  onClick={() => selectBusiness(b.id)}
                  className={cn(
                    "flex items-center gap-[10px] rounded-[16px] p-[10px] text-left transition-colors",
                    active ? "bg-tile" : "bg-card2 hover:bg-tile/60",
                  )}
                >
                  <BusinessLogo businessId={b.id} className="size-[32px] shrink-0 rounded-[9px] bg-cream p-[3px]" imgClassName="w-[85%]" />
                  <div className="flex-1">
                    <p className="text-[14.4px] font-semibold">{b.name}</p>
                    <p className="text-[11.84px] text-ink/60">{[b.city, b.country].filter(Boolean).join(", ") || "—"}</p>
                  </div>
                  {active && (
                    <span className="flex size-[25px] items-center justify-center rounded-full bg-bordeaux text-cream">
                      <Check className="size-[14px]" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Panel>

        {business ? (
          <>
            <div className="flex flex-col gap-[16px]">
              <BusinessForm key={business.id + JSON.stringify(business)} saved={business} />
            </div>
            <BusinessStats business={business} />
          </>
        ) : (
          <Panel className="flex flex-col items-center justify-center gap-[10px] text-center lg:col-span-2">
            <p className="font-heading text-[22px]">Aucun commerce</p>
            <p className="max-w-[340px] text-[13px] text-ink/60">
              {programs.length || members.length
                ? "Vos clients, programmes et leur historique sont toujours là. Créez un commerce pour y rattacher vos programmes."
                : "Créez votre commerce : son nom et son adresse s’afficheront sur les cartes de vos clients."}
            </p>
            <button
              onClick={() => openModal("business")}
              disabled={businesses.length >= MAX_BUSINESSES}
              title={businesses.length >= MAX_BUSINESSES ? BUSINESS_LIMIT_HINT : undefined}
              className="flex h-[36px] items-center gap-[6px] rounded-[11px] bg-bordeaux px-[14px] text-[13px] font-semibold text-cream disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="size-[14px]" /> Créer un commerce
            </button>
          </Panel>
        )}
      </div>
    </>
  );
}
