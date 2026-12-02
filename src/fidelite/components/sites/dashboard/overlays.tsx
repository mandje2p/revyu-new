"use client";

import { apiFetch } from "@/lib/api";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check, ChevronDown, Copy, ExternalLink, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AddressSearch } from "./address-search";
import { RealQr } from "./qr-mock";
import { PROGRAM_TYPES, ProgramTypeGuide, TYPE_COLOR } from "./program-type-guide";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDashboard, type ModalKind, type Program, type ProgramType, type PromoKind, type TeamRole } from "./store";
import { publicUrl, withBase } from "@/lib/base-path";

export const inputCls =
  "h-[40px] w-full rounded-[12px] bg-card2 px-[11px] text-[14.4px] font-semibold tracking-[-0.02em] outline-none focus:ring-1 focus:ring-bordeaux/40";

export function FormField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-[4px] block px-[2px] text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">{label}</span>
      {children}
    </label>
  );
}

function SelectField({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <span className="relative block">
      <select className={cn(inputCls, "appearance-none")} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-[12px] right-[8px] size-[15px]" />
    </span>
  );
}

function SubmitRow({ label, disabled }: { label: string; disabled?: boolean }) {
  const { closeModal } = useDashboard();
  return (
    <div className="mt-[18px] flex justify-end gap-[8px]">
      <button type="button" onClick={closeModal} className="h-[38px] rounded-[11px] px-[16px] text-[13.76px] font-semibold text-ink/60 hover:text-ink">
        Annuler
      </button>
      <button
        type="submit"
        disabled={disabled}
        className="h-[38px] rounded-[11px] bg-bordeaux px-[18px] text-[13.76px] font-semibold text-cream hover:bg-bordeaux/90 disabled:bg-bordeaux/35"
      >
        {label}
      </button>
    </div>
  );
}

const CATEGORIES = ["Café", "Restaurant", "Bar", "Boulangerie", "Boutique", "Beauté"];

function BusinessForm() {
  const router = useRouter();
  const { addBusiness, closeModal, businesses, programs } = useDashboard();
  const [f, setF] = useState({ name: "", category: "Café", address: "", city: "", country: "France" });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    addBusiness(f);
    closeModal();
    // A new merchant goes straight on to their first loyalty card.
    if (!businesses.length && !programs.length) router.push("/programmes/nouveau");
  };
  return (
    <form onSubmit={submit} className="space-y-[10px]">
      <FormField label="Nom">
        <input autoFocus required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex. Le Petit Comptoir" />
      </FormField>
      <FormField label="Catégorie">
        <SelectField value={f.category} onChange={(category) => setF({ ...f, category })} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
      </FormField>
      <FormField label="Adresse">
        <AddressSearch
          className={inputCls}
          value={f.address}
          onChange={(address) => setF({ ...f, address })}
          onPick={(p) =>
            setF({
              ...f,
              name: f.name.trim() ? f.name : p.name,
              category: p.category ?? f.category,
              address: p.address,
              city: p.city || f.city,
              country: p.country || f.country,
            })
          }
        />
      </FormField>
      <div className="grid grid-cols-2 gap-[10px]">
        <FormField label="Ville">
          <input className={inputCls} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
        </FormField>
        <FormField label="Pays">
          <input className={inputCls} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />
        </FormField>
      </div>
      <SubmitRow label="Créer le commerce" disabled={!f.name.trim()} />
    </form>
  );
}

// The number each programme type needs; stored in Program.stampsGoal.
const GOAL: Record<ProgramType, { label: string; initial: number; min: number; max: number }> = {
  Tampons: { label: "Tampons pour 1 cadeau", initial: 10, min: 3, max: 20 },
  Cashback: { label: "% de chaque achat dans la cagnotte", initial: 5, min: 1, max: 30 },
  Réduction: { label: "% de réduction", initial: 10, min: 1, max: 50 },
  Points: { label: "Points pour 1 cadeau", initial: 250, min: 10, max: 5000 },
};

function ProgramForm({ edit }: { edit?: Program }) {
  const { addProgram, updateProgram, closeModal, businesses, business } = useDashboard();
  const [f, setF] = useState(
    edit
      ? { name: edit.name, type: edit.type, stampsGoal: edit.stampsGoal, businessId: edit.businessId, description: edit.description, hours: edit.hours }
      : { name: "", type: "Tampons" as ProgramType, stampsGoal: 10, businessId: business?.id ?? "", description: "", hours: "" },
  );
  const [guide, setGuide] = useState(false);
  // Switching type resets the number to that type's usual value.
  const setType = (type: ProgramType) => setF((cur) => (cur.type === type ? cur : { ...cur, type, stampsGoal: GOAL[type].initial }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (edit) updateProgram({ ...edit, ...f });
    else addProgram(f);
    closeModal();
  };
  return (
    <form onSubmit={submit} className="space-y-[10px]">
      <FormField label="Nom du programme">
        <input autoFocus required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex. Café offert" />
      </FormField>
      <div>
        <span className="mb-[4px] block px-[2px] text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Type de programme</span>
        <div className="grid grid-cols-2 gap-[6px]">
          {PROGRAM_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={cn(
                "flex h-[40px] items-center justify-center gap-[7px] rounded-full text-[13.5px] font-semibold transition-colors",
                f.type === t ? "bg-bordeaux text-cream" : "bg-card2 text-ink/65 hover:bg-tile",
              )}
            >
              <span className="size-[8px] rounded-full" style={{ background: TYPE_COLOR[t] }} />
              {t}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setGuide(true)} className="mx-auto mt-[6px] block text-[12.5px] font-semibold text-ink/55 underline-offset-2 hover:text-bordeaux hover:underline">
          Que choisir ?
        </button>
      </div>
      <FormField label={GOAL[f.type].label}>
        <input
          type="number"
          min={GOAL[f.type].min}
          max={GOAL[f.type].max}
          className={inputCls}
          value={f.stampsGoal}
          onChange={(e) => setF({ ...f, stampsGoal: Number(e.target.value) })}
        />
      </FormField>
      <FormField label="Commerce">
        <SelectField
          value={f.businessId}
          onChange={(businessId) => setF({ ...f, businessId })}
          options={[
            ...businesses.map((b) => ({ value: b.id, label: b.name })),
            ...(businesses.some((b) => b.id === f.businessId) ? [] : [{ value: f.businessId, label: "Aucun commerce" }]),
          ]}
        />
      </FormField>
      <FormField label="Description">
        <input className={inputCls} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex. 10 cafés achetés = 1 offert" />
      </FormField>
      <FormField label="Horaires (au dos du pass)">
        <input className={inputCls} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} placeholder="Ex. Lun–Sam 8h–19h" />
      </FormField>
      <SubmitRow
        label={edit ? "Enregistrer" : "Créer la carte"}
        disabled={!f.name.trim() || f.stampsGoal < GOAL[f.type].min || f.stampsGoal > GOAL[f.type].max}
      />
      <AnimatePresence>
        {guide && (
          <ProgramTypeGuide
            initial={f.type}
            onClose={() => setGuide(false)}
            onChoose={(t) => {
              setType(t);
              setGuide(false);
            }}
          />
        )}
      </AnimatePresence>
    </form>
  );
}

function DeleteProgram({ program }: { program: Program }) {
  const { programs, deleteProgram, closeModal, members } = useDashboard();
  const last = programs.length <= 1;
  const memberCount = members.filter((m) => (m.programId ?? "p1") === program.id).length;
  return (
    <div>
      <p className="text-[14px] text-ink/70">
        Le programme <b className="text-ink">« {program.name} »</b> sera supprimé
        {memberCount ? `, et ses ${memberCount} membres ne pourront plus utiliser leur carte` : ""}. Cette action est définitive.
      </p>
      {last && <p className="mt-[8px] text-[13px] text-ink/60">C’est votre seul programme : vous repartirez sans aucun programme.</p>}
      <div className="mt-[18px] flex justify-end gap-[8px]">
        <button onClick={closeModal} className="h-[38px] rounded-[11px] px-[16px] text-[13.76px] font-semibold text-ink/60 hover:text-ink">
          Annuler
        </button>
        <button
          onClick={() => {
            deleteProgram(program.id);
            closeModal();
          }}
          className="h-[38px] rounded-[11px] bg-bordeaux px-[18px] text-[13.76px] font-semibold text-cream hover:bg-bordeaux/90"
        >
          Supprimer définitivement
        </button>
      </div>
    </div>
  );
}

/** In a programme-based modal while the account has no programme. */
function NeedsProgram() {
  const { closeModal } = useDashboard();
  return (
    <div>
      <p className="text-[14px] text-ink/70">Créez d’abord un programme de fidélité.</p>
      <div className="mt-[18px] flex justify-end gap-[8px]">
        <button onClick={closeModal} className="h-[38px] rounded-[11px] px-[16px] text-[13.76px] font-semibold text-ink/60 hover:text-ink">
          Fermer
        </button>
        <Link
          href="/programmes/nouveau"
          onClick={closeModal}
          className="flex h-[38px] items-center rounded-[11px] bg-bordeaux px-[18px] text-[13.76px] font-semibold text-cream hover:bg-bordeaux/90"
        >
          Créer une carte
        </Link>
      </div>
    </div>
  );
}

function DeleteBusiness() {
  const { business, deleteBusiness, closeModal } = useDashboard();
  if (!business) return null;
  return (
    <div>
      <p className="text-[14px] text-ink/70">
        « {business.name} » sera définitivement supprimé. Vos clients et l’historique des transactions sont conservés, mais ne seront plus
        rattachés à ce commerce.
      </p>
      <div className="mt-[18px] grid grid-cols-2 gap-[8px]">
        <button onClick={closeModal} className="h-[42px] rounded-[12px] bg-card2 text-[14px] font-semibold hover:bg-tile">
          Annuler
        </button>
        <button
          onClick={() => {
            deleteBusiness(business.id);
            closeModal();
          }}
          className="h-[42px] rounded-[12px] bg-bordeaux text-[14px] font-semibold text-cream hover:bg-bordeaux/90"
        >
          Supprimer
        </button>
      </div>
    </div>
  );
}

const PROMO_KINDS: { value: PromoKind; label: string; title: string }[] = [
  { value: "double", label: "Double tampons", title: "Double tampons" },
  { value: "gift", label: "Tampon offert", title: "Un tampon offert" },
  { value: "happy", label: "Happy hour", title: "Happy hour" },
  { value: "other", label: "Autre", title: "" },
];
// A Cashback or Points card has no stamps: the same events, in euros or in points.
const CASHBACK_PROMO_KINDS: { value: PromoKind; label: string; title: string }[] = [
  { value: "double", label: "Cashback doublé", title: "Cashback doublé" },
  { value: "gift", label: "Bonus cagnotte", title: "Bonus dans votre cagnotte" },
  { value: "happy", label: "Happy hour", title: "Happy hour" },
  { value: "other", label: "Autre", title: "" },
];
const DISCOUNT_PROMO_KINDS: { value: PromoKind; label: string; title: string }[] = [
  { value: "double", label: "Réduction doublée", title: "Réduction doublée" },
  { value: "gift", label: "Remise flash", title: "Remise flash" },
  { value: "happy", label: "Happy hour", title: "Happy hour" },
  { value: "other", label: "Autre", title: "" },
];
const POINTS_PROMO_KINDS: { value: PromoKind; label: string; title: string }[] = [
  { value: "double", label: "Points doublés", title: "Points doublés" },
  { value: "gift", label: "Points offerts", title: "Des points offerts" },
  { value: "happy", label: "Happy hour", title: "Happy hour" },
  { value: "other", label: "Autre", title: "" },
];

// Value for <input type="datetime-local"> in local time.
const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

function EventForm({ program }: { program: Program }) {
  const { addPromo, closeModal } = useDashboard();
  const [f, setF] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(9, 0, 0, 0);
    const end = new Date(start);
    end.setHours(19);
    return { kind: "double" as PromoKind, title: program.type === "Cashback" ? "Cashback doublé" : program.type === "Points" ? "Points doublés" : program.type === "Réduction" ? "Réduction doublée" : "Double tampons", start: toLocalInput(start), end: toLocalInput(end), notify: true };
  });
  const endBeforeStart = new Date(f.end) <= new Date(f.start);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    addPromo(
      { programId: program.id, kind: f.kind, title: f.title.trim(), start: new Date(f.start).toISOString(), end: new Date(f.end).toISOString() },
      f.notify,
    );
    closeModal();
  };
  return (
    <form onSubmit={submit} className="space-y-[10px]">
      <p className="text-[13px] text-ink/60">Pour le programme « {program.name} ».</p>
      <div className="flex flex-wrap gap-[6px]">
        {(program.type === "Cashback" ? CASHBACK_PROMO_KINDS : program.type === "Points" ? POINTS_PROMO_KINDS : program.type === "Réduction" ? DISCOUNT_PROMO_KINDS : PROMO_KINDS).map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => setF({ ...f, kind: k.value, title: k.title || f.title })}
            className={cn("rounded-full px-[11px] py-[6px] text-[12.5px] font-semibold", f.kind === k.value ? "bg-bordeaux text-cream" : "bg-card2 hover:bg-tile")}
          >
            {k.label}
          </button>
        ))}
      </div>
      <FormField label="Nom de l'événement">
        <input required maxLength={40} className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ex. Semaine du croissant" />
      </FormField>
      <div className="grid grid-cols-2 gap-[10px]">
        <FormField label="Début">
          <input type="datetime-local" required className={cn(inputCls, "text-[13px]")} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
        </FormField>
        <FormField label="Fin">
          <input type="datetime-local" required className={cn(inputCls, "text-[13px]")} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
        </FormField>
      </div>
      {endBeforeStart && <p className="text-[12.5px] font-semibold text-bordeaux">La fin doit être après le début.</p>}
      <label className="flex cursor-pointer items-center gap-[8px] rounded-[12px] bg-card2 px-[11px] py-[10px] text-[13.5px] font-semibold">
        <input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} className="size-[16px] accent-[#7b1f1f]" />
        Prévenir les membres par notification au début
      </label>
      <SubmitRow label="Créer l'événement" disabled={!f.title.trim() || endBeforeStart} />
    </form>
  );
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function ScannerInfo() {
  const { closeModal, showToast } = useDashboard();
  const url = publicUrl("/scanner");
  return (
    <div className="space-y-[12px]">
      <p className="text-[13.5px] text-ink/70">
        Ouvrez le scanner sur le téléphone ou la tablette du comptoir : il suffit de scanner ce QR code ou d’ouvrir le lien. Aucune installation, puis
        « Ajouter à l’écran d’accueil » pour l’avoir comme une app.
      </p>
      <div className="flex items-center gap-[14px] rounded-[16px] bg-card2 p-[12px]">
        <span className="rounded-[8px] bg-white p-[6px] text-ink">
          <RealQr value={url} className="size-[86px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Lien du scanner</p>
          <p className="truncate font-mono text-[12.5px] select-all">{url}</p>
          <button
            onClick={async () => showToast((await copy(url)) ? "Lien du scanner copié" : "Copie bloquée : sélectionnez le lien")}
            className="mt-[6px] flex items-center gap-[5px] rounded-[9px] bg-tile px-[9px] py-[5px] text-[12px] font-semibold hover:bg-tile/70"
          >
            <Copy className="size-[13px]" /> Copier le lien
          </button>
        </div>
      </div>
      <div className="flex justify-end gap-[8px]">
        <button onClick={closeModal} className="h-[38px] rounded-[11px] px-[16px] text-[13.76px] font-semibold text-ink/60 hover:text-ink">
          Fermer
        </button>
        <a
          href={withBase("/scanner")}
          target="_blank"
          rel="noreferrer"
          className="flex h-[38px] items-center gap-[6px] rounded-[11px] bg-bordeaux px-[16px] text-[13.76px] font-semibold text-cream hover:bg-bordeaux/90"
        >
          <ExternalLink className="size-[14px]" /> Ouvrir le scanner
        </a>
      </div>
    </div>
  );
}

const ROLES: { value: TeamRole; title: string; text: string }[] = [
  { value: "staff", title: "Employé", text: "Scanne les cartes au comptoir" },
  { value: "manager", title: "Gérant", text: "Accès complet au tableau de bord" },
];

function InviteForm() {
  const { invite, team, closeModal, showToast } = useDashboard();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("staff");
  const [sent, setSent] = useState<string | null>(null);
  // Employé : un vrai accès serveur (prénom), invité par e-mail. Gérant : reste dans la liste de l'équipe.
  const [firstName, setFirstName] = useState("");
  const [busy, setBusy] = useState(false);
  const [mailed, setMailed] = useState<boolean | null>(null);
  const exists = team.some((t) => t.email.toLowerCase() === email.trim().toLowerCase());
  const path = role === "manager" ? "/dashboard" : "/scanner";
  const link = publicUrl(path);

  if (sent && mailed !== null) {
    return (
      <div className="space-y-[12px]">
        <p className="flex items-center gap-[8px] text-[14px] font-semibold">
          <span className="flex size-[24px] items-center justify-center rounded-full bg-sage text-olive-dark">
            <Check className="size-[14px]" />
          </span>
          {mailed ? `Invitation envoyée à ${sent}.` : `Accès créé pour ${firstName.trim()}.`}
        </p>
        <p className="text-[13px] text-ink/65">
          {mailed
            ? "Elle contient un lien valable 24 h pour choisir son mot de passe et ouvrir le scanner."
            : "L’e-mail n’a pas pu partir : dans Profil → Équipe, utilisez « Inviter » pour copier ou partager son lien."}
        </p>
        <div className="flex justify-end">
          <button onClick={closeModal} className="h-[38px] rounded-[11px] bg-bordeaux px-[18px] text-[13.76px] font-semibold text-cream hover:bg-bordeaux/90">
            Terminé
          </button>
        </div>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="space-y-[12px]">
        <p className="flex items-center gap-[8px] text-[14px] font-semibold">
          <span className="flex size-[24px] items-center justify-center rounded-full bg-sage text-olive-dark">
            <Check className="size-[14px]" />
          </span>
          {sent} a été ajouté à votre équipe.
        </p>
        <p className="text-[13px] text-ink/65">
          L’envoi automatique d’e-mails n’est pas encore branché : envoyez-lui ce lien vous-même (SMS, WhatsApp, e-mail)
          {role === "manager" ? " pour accéder au tableau de bord." : " pour ouvrir le scanner du comptoir."}
        </p>
        <div className="flex items-center gap-[8px] rounded-[12px] bg-card2 px-[11px] py-[9px]">
          <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] select-all">{link}</span>
          <button
            onClick={async () => showToast((await copy(link)) ? "Lien copié" : "Copie bloquée : sélectionnez le lien")}
            className="flex items-center gap-[5px] rounded-[9px] bg-tile px-[9px] py-[5px] text-[12px] font-semibold hover:bg-tile/70"
          >
            <Copy className="size-[13px]" /> Copier
          </button>
        </div>
        <div className="flex justify-end">
          <button onClick={closeModal} className="h-[38px] rounded-[11px] bg-bordeaux px-[18px] text-[13.76px] font-semibold text-cream hover:bg-bordeaux/90">
            Terminé
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (role === "manager") {
          invite(email.trim(), role);
          setSent(email.trim());
          return;
        }
        setBusy(true);
        const created = await apiFetch("/staff", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: firstName.trim() }) });
        const staff = (await created.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!created.ok || !staff.id) {
          setBusy(false);
          return showToast(staff.error ?? "Ajout impossible");
        }
        const res = await apiFetch(`/staff/${staff.id}/invitation`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: email.trim() }) });
        const body = (await res.json().catch(() => ({}))) as { sent?: boolean };
        setBusy(false);
        setSent(email.trim());
        setMailed(Boolean(res.ok && body.sent));
      }}
      className="space-y-[10px]"
    >
      {role === "staff" && (
        <FormField label="Prénom">
          <input required className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Léa" maxLength={40} />
        </FormField>
      )}
      <FormField label="E-mail de la personne">
        <input autoFocus required type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom@exemple.fr" />
      </FormField>
      {exists && <p className="text-[12.5px] font-semibold text-bordeaux">Cette personne fait déjà partie de l’équipe.</p>}
      <div className="grid grid-cols-2 gap-[8px]">
        {ROLES.map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => setRole(r.value)}
            className={cn("rounded-[14px] p-[11px] text-left ring-2", role === r.value ? "bg-tile ring-bordeaux" : "bg-card2 ring-transparent hover:bg-tile")}
          >
            <span className="block text-[13.5px] font-semibold">{r.title}</span>
            <span className="block text-[11.5px] text-ink/60">{r.text}</span>
          </button>
        ))}
      </div>
      <SubmitRow label={busy ? "Envoi…" : role === "staff" ? "Envoyer l’invitation" : "Inviter"} disabled={busy || !email.includes("@") || exists || (role === "staff" && !firstName.trim())} />
    </form>
  );
}

function MemberForm({ program }: { program: Program }) {
  const { programs, addMember, closeModal } = useDashboard();
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", programId: program.id });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        addMember({ firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), programId: f.programId });
        closeModal();
      }}
      className="space-y-[10px]"
    >
      <div className="grid grid-cols-2 gap-[10px]">
        <FormField label="Prénom">
          <input autoFocus required className={inputCls} value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
        </FormField>
        <FormField label="Nom">
          <input required className={inputCls} value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
        </FormField>
      </div>
      <FormField label="E-mail">
        <input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="client@exemple.fr" />
      </FormField>
      {programs.length > 1 && (
        <FormField label="Programme">
          <SelectField value={f.programId} onChange={(programId) => setF({ ...f, programId })} options={programs.map((p) => ({ value: p.id, label: p.name }))} />
        </FormField>
      )}
      <SubmitRow label="Ajouter le client" disabled={!f.firstName.trim() || !f.lastName.trim()} />
    </form>
  );
}

function ProfileForm() {
  const { owner, updateOwner, closeModal } = useDashboard();
  const [f, setF] = useState(owner);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updateOwner({ ...owner, firstName: f.firstName.trim(), email: f.email.trim() });
        closeModal();
      }}
      className="space-y-[10px]"
    >
      <FormField label="Prénom">
        <input autoFocus required className={inputCls} value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
      </FormField>
      <FormField label="E-mail">
        <input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="vous@exemple.fr" />
      </FormField>
      <p className="text-[12px] text-ink/55">Votre prénom s’affiche dans le message d’accueil du tableau de bord.</p>
      <SubmitRow label="Enregistrer" disabled={!f.firstName.trim()} />
    </form>
  );
}

const TITLES: Record<ModalKind, string> = {
  program: "Nouvelle carte",
  business: "Nouveau commerce",
  "edit-program": "Modifier le programme",
  "delete-program": "Supprimer le programme ?",
  "delete-business": "Supprimer ce commerce ?",
  event: "Créer un événement",
  scanner: "App scanner",
  invite: "Inviter un membre de l’équipe",
  profile: "Informations personnelles",
  member: "Ajouter un client",
};

export function Modals() {
  const { modal, closeModal, program } = useDashboard();
  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeModal();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, closeModal]);

  return (
    <AnimatePresence>
      {modal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e: React.MouseEvent) => e.target === e.currentTarget && closeModal()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={TITLES[modal.kind]}
            className="w-full max-w-[440px] rounded-[21.6px] bg-panel p-[18px] text-ink shadow-2xl"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            <div className="mb-[14px] flex items-center justify-between">
              <h2 className="font-heading text-[22px]">{TITLES[modal.kind]}</h2>
              <button onClick={closeModal} aria-label="Fermer" className="flex size-[32px] items-center justify-center rounded-full hover:bg-tile">
                <X className="size-[16px]" />
              </button>
            </div>
            {modal.kind === "business" && <BusinessForm />}
            {modal.kind === "program" && <ProgramForm />}
            {modal.kind === "edit-program" && (program ? <ProgramForm edit={program} /> : <NeedsProgram />)}
            {modal.kind === "delete-program" && (program ? <DeleteProgram program={program} /> : <NeedsProgram />)}
            {modal.kind === "delete-business" && <DeleteBusiness />}
            {modal.kind === "event" && (program ? <EventForm program={program} /> : <NeedsProgram />)}
            {modal.kind === "scanner" && <ScannerInfo />}
            {modal.kind === "invite" && <InviteForm />}
            {modal.kind === "profile" && <ProfileForm />}
            {modal.kind === "member" && (program ? <MemberForm program={program} /> : <NeedsProgram />)}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toast() {
  const { toast } = useDashboard();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[24px] z-[60] flex justify-center px-[16px]">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            role="status"
            className="rounded-[14px] bg-ink px-[16px] py-[10px] text-[13.5px] font-semibold text-cream shadow-lg"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
