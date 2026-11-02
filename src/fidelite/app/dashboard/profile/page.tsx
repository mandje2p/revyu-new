"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { FormField, inputCls } from "@/components/sites/dashboard/overlays";
import { useDashboard, type Owner } from "@/components/sites/dashboard/store";
import { PageHeader, Panel, PanelTitle } from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

// "Informations personnelles": the owner's identity, company details and the
// dashboard password, in sections like the source's profile page.

type Section = "identite" | "entreprise" | "connexion";

const SECTIONS: { key: Section; title: string; text: string }[] = [
  { key: "identite", title: "Identité", text: "Gestion du compte" },
  { key: "entreprise", title: "Entreprise", text: "Informations de votre entreprise" },
  { key: "connexion", title: "Connexion", text: "Mot de passe du tableau de bord" },
];

const CATEGORIES = ["Café", "Restaurant", "Bar", "Boulangerie", "Boutique", "Beauté", "Autre"];

function SaveButton({ disabled, children = "Enregistrer les modifications" }: { disabled?: boolean; children?: ReactNode }) {
  return (
    <button disabled={disabled} className="h-[40px] rounded-[12px] bg-bordeaux px-[16px] text-[13.5px] font-semibold text-cream hover:bg-bordeaux/90 disabled:opacity-40">
      {children}
    </button>
  );
}

function Identity({ owner }: { owner: Owner }) {
  const { updateOwner } = useDashboard();
  const [f, setF] = useState({ firstName: owner.firstName, lastName: owner.lastName ?? "", email: owner.email, phone: owner.phone ?? "" });
  const dirty = f.firstName !== owner.firstName || f.lastName !== (owner.lastName ?? "") || f.email !== owner.email || f.phone !== (owner.phone ?? "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updateOwner({ ...owner, firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), phone: f.phone.trim() });
      }}
      className="space-y-[10px]"
    >
      <PanelTitle eyebrow="Identité" title="Gestion du compte" size="lg" />
      <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
        <FormField label="Prénom">
          <input required className={inputCls} value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
        </FormField>
        <FormField label="Nom">
          <input className={inputCls} value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
        </FormField>
      </div>
      <FormField label="E-mail">
        <input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="vous@exemple.fr" />
      </FormField>
      <FormField label="Téléphone">
        <input type="tel" className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+33 6 12 34 56 78" />
      </FormField>
      <SaveButton disabled={!dirty || !f.firstName.trim()} />
    </form>
  );
}

function Company({ owner }: { owner: Owner }) {
  const { updateOwner } = useDashboard();
  const saved = owner.company ?? { name: "", category: "", website: "", siret: "" };
  const [f, setF] = useState(saved);
  const siretOk = !f.siret || /^\d{14}$/.test(f.siret.replace(/\s/g, ""));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updateOwner({ ...owner, company: { ...f, siret: f.siret.replace(/\s/g, "") } });
      }}
      className="space-y-[10px]"
    >
      <PanelTitle eyebrow="Entreprise" title="Informations de votre entreprise" size="lg" />
      <FormField label="Nom de l’entreprise">
        <input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </FormField>
      <FormField label="Catégorie">
        <select className={cn(inputCls, "appearance-none")} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          <option value="">Café, Restaurant, Boutique…</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </FormField>
      <FormField label="Site web">
        <input type="url" className={inputCls} value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} placeholder="https://mon-commerce.com" />
      </FormField>
      <FormField label="Numéro SIRET">
        <input inputMode="numeric" className={inputCls} value={f.siret} onChange={(e) => setF({ ...f, siret: e.target.value })} placeholder="14 chiffres" />
      </FormField>
      {!siretOk && <p className="text-[12px] font-semibold text-bordeaux">Le SIRET doit contenir 14 chiffres.</p>}
      <SaveButton disabled={JSON.stringify(f) === JSON.stringify(saved) || !siretOk} />
    </form>
  );
}

function Password() {
  // Connexion = compte Nina : le mot de passe se change dans les Paramètres de Nina.
  return (
    <div className="space-y-[10px]">
      <PanelTitle eyebrow="Connexion" title="Mot de passe" size="lg" />
      <p className="text-[13.5px] leading-relaxed text-ink/70">
        Le tableau de bord de fidélité utilise votre compte Nina : même adresse e-mail, même mot de passe.
      </p>
      <a href="/settings" className="inline-flex h-10 items-center rounded-full bg-bordeaux px-5 text-[13.5px] font-bold text-cream">
        Modifier dans les Paramètres de Nina
      </a>
    </div>
  );
}

export default function ProfilePage() {
  const { owner, hydrated } = useDashboard();
  const [section, setSection] = useState<Section>("identite");
  const fullName = [owner.firstName, owner.lastName].filter(Boolean).join(" ");

  return (
    <>
      <PageHeader eyebrow="Profil" title="Informations personnelles" />
      <div className="grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[480fr_946fr]">
        <Panel>
          <div className="mb-[14px] flex items-center gap-[11px] rounded-[16px] bg-card2 p-[11px]">
            <span className="flex size-[44px] items-center justify-center rounded-[12px] bg-gold font-heading text-[18px] text-cream">
              {(owner.firstName[0] ?? "?").toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] font-semibold">{fullName}</span>
              <span className="block truncate text-[12px] text-ink/60">{owner.email || "E-mail non renseigné"}</span>
            </span>
          </div>
          <p className="mb-[6px] px-[2px] text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Sections</p>
          <div className="flex flex-col gap-[6px]">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSection(s.key)}
                className={cn("rounded-[14px] px-[12px] py-[10px] text-left transition-colors", section === s.key ? "bg-tile" : "bg-card2 hover:bg-tile/60")}
              >
                <span className="block text-[14px] font-semibold">{s.title}</span>
                <span className="block text-[12px] text-ink/60">{s.text}</span>
              </button>
            ))}
          </div>
        </Panel>
        <Panel>
          {/* Keyed on the saved values so a form starts again from them after a save. */}
          {hydrated && section === "identite" && <Identity key={JSON.stringify(owner)} owner={owner} />}
          {hydrated && section === "entreprise" && <Company key={JSON.stringify(owner.company ?? {})} owner={owner} />}
          {section === "connexion" && <Password />}
        </Panel>
      </div>
    </>
  );
}
