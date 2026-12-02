"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy, Link2, Mail, Plus, QrCode, Share2, Trash2, X } from "lucide-react";
import { RealQr } from "./qr-mock";
import { useDashboard } from "./store";
import { Badge, Panel, PanelTitle } from "./ui";
import { apiFetch } from "@/lib/api";
import { publicUrl } from "@/lib/base-path";

type Staff = { id: string; name: string; email: string | null; connected: boolean; createdAt: string };
type Shown = { name: string; code: string; expires: number };
type Invite = { id: string; name: string; link: string };

/** Waiters: a personal QR code opens a scanner-only access on their phone, no account or password. */
export function StaffAccess() {
  const { showToast } = useDashboard();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [name, setName] = useState("");
  const [shown, setShown] = useState<Shown | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);

  const load = async () => {
    const res = await apiFetch("/staff");
    if (res.ok) setStaff(((await res.json()) as { staff: Staff[] }).staff);
  };
  useEffect(() => {
    void load();
  }, []);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch("/staff", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    const body = (await res.json()) as { error?: string; name: string; code: string; expires: number };
    if (!res.ok) return showToast(body.error ?? "Ajout impossible");
    setName("");
    setShown({ name: body.name, code: body.code, expires: body.expires });
    void load();
  };

  const renew = async (s: Staff) => {
    if (s.connected && !window.confirm(`Le téléphone actuel de ${s.name} sera déconnecté. Créer un nouveau QR code ?`)) return;
    const res = await apiFetch(`/staff/${s.id}/code`, { method: "POST" });
    if (!res.ok) return showToast("QR code impossible à créer");
    setShown({ name: s.name, ...((await res.json()) as { code: string; expires: number }) });
    void load();
  };

  const sendInvite = async (s: Staff) => {
    const res = await apiFetch(`/staff/${s.id}/invitation`, { method: "POST" });
    if (!res.ok) return showToast("Lien impossible à créer");
    const { code } = (await res.json()) as { code: string };
    setInvite({ id: s.id, name: s.name, link: publicUrl(`/serveur#invitation=${code}`) });
  };

  const remove = async (s: Staff) => {
    if (!window.confirm(`Retirer l’accès de ${s.name} ? Son téléphone sera déconnecté.`)) return;
    const res = await apiFetch(`/staff/${s.id}`, { method: "DELETE" });
    if (res.ok) showToast(`Accès de ${s.name} retiré`);
    void load();
  };

  return (
    <Panel className="mb-[12px]">
      <PanelTitle eyebrow="Serveurs" title="Accès par QR code" size="lg" badge={<Badge>Scanner seulement</Badge>} />
      <p className="mb-[12px] max-w-[620px] text-[13px] text-ink/60">
        Chaque serveur accède au scanner avec son QR code, ou avec l’e-mail et le mot de passe qu’il choisit grâce à son lien d’invitation. Il ne voit ni le tableau de bord, ni les statistiques, ni les e-mails des clients.
      </p>
      <form onSubmit={add} className="flex max-w-[420px] gap-[8px]">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={40}
          placeholder="Prénom du serveur"
          aria-label="Prénom du serveur"
          className="h-[44px] min-w-0 flex-1 rounded-[12px] bg-card2 px-[12px] text-[14px] outline-none focus:ring-2 focus:ring-bordeaux/40"
        />
        <button className="flex h-[44px] items-center gap-[6px] rounded-[12px] bg-bordeaux px-[16px] text-[14px] font-semibold text-cream">
          <Plus className="size-[16px]" /> Ajouter
        </button>
      </form>

      {staff && staff.length > 0 && (
        <ul className="mt-[12px] grid gap-[8px] md:grid-cols-2 xl:grid-cols-3">
          {staff.map((s) => (
            <li key={s.id} className="flex items-center gap-[8px] rounded-[14px] bg-card2 p-[10px]">
              <span className="min-w-0 flex-1 pl-[4px]">
                <span className="block truncate text-[14px] font-semibold">{s.name}</span>
                <span className="block truncate text-[12px] text-ink/60">
                  {s.connected ? "Téléphone connecté" : "Pas encore connecté"}
                  {s.email ? ` · ${s.email}` : ""}
                </span>
              </span>
              <button onClick={() => void sendInvite(s)} className="flex h-[36px] items-center gap-[6px] rounded-[10px] bg-panel px-[10px] text-[13px] font-semibold hover:bg-tile">
                <Link2 className="size-[15px]" /> Inviter
              </button>
              <button onClick={() => void renew(s)} className="flex h-[36px] items-center gap-[6px] rounded-[10px] bg-panel px-[10px] text-[13px] font-semibold hover:bg-tile">
                <QrCode className="size-[15px]" /> QR code
              </button>
              <button onClick={() => void remove(s)} aria-label={`Retirer ${s.name}`} className="flex size-[36px] items-center justify-center rounded-[10px] text-ink/60 hover:bg-tile hover:text-bordeaux">
                <Trash2 className="size-[15px]" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {shown && <CodeDialog shown={shown} onClose={() => setShown(null)} />}
      {invite && <InviteDialog invite={invite} onClose={() => setInvite(null)} onRenewed={(link) => setInvite({ ...invite, link })} />}
    </Panel>
  );
}

function CodeDialog({ shown, onClose }: { shown: Shown; onClose: () => void }) {
  const [left, setLeft] = useState(() => shown.expires - Date.now());
  useEffect(() => {
    const id = setInterval(() => setLeft(shown.expires - Date.now()), 1000);
    return () => clearInterval(id);
  }, [shown.expires]);
  const minutes = Math.max(0, Math.ceil(left / 60_000));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`QR code de ${shown.name}`} className="relative w-full max-w-[380px] rounded-[24px] bg-panel p-[24px] text-center text-ink shadow-2xl">
        <button onClick={onClose} aria-label="Fermer" className="absolute top-[12px] right-[12px] flex size-[36px] items-center justify-center rounded-full hover:bg-tile">
          <X className="size-[16px]" />
        </button>
        <h2 className="font-heading text-[24px] leading-[28px]">QR code de {shown.name}</h2>
        {left > 0 ? (
          <>
            <span className="mx-auto mt-[16px] block w-fit rounded-[16px] bg-white p-[12px]">
              <RealQr value={publicUrl(`/serveur#code=${shown.code}`)} className="size-[220px]" />
            </span>
            <p className="mt-[12px] text-[14px] text-ink/70">À scanner une seule fois avec Nina Scanner ou l’appareil photo du téléphone.</p>
            <p className="mt-[4px] text-[13px] font-semibold text-bordeaux">Expire dans {minutes} min</p>
          </>
        ) : (
          <p className="mt-[16px] text-[14px] text-ink/70">Ce QR code a expiré. Créez-en un nouveau depuis la liste.</p>
        )}
      </div>
    </div>
  );
}

function InviteDialog({ invite, onClose, onRenewed }: { invite: Invite; onClose: () => void; onRenewed: (link: string) => void }) {
  const { showToast } = useDashboard();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  // Envoi par e-mail : le serveur crée un nouveau lien et l'envoie (l'ancien lien ne sert plus).
  const sendByMail = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    const res = await apiFetch(`/staff/${invite.id}/invitation`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: email.trim() }) });
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string; sent?: boolean };
    setSending(false);
    if (!res.ok || !body.code) return showToast(body.error ?? "Envoi impossible");
    onRenewed(publicUrl(`/serveur#invitation=${body.code}`));
    if (!body.sent) return showToast("L’e-mail n’a pas pu partir : copiez ou partagez le lien");
    setEmail("");
    showToast(`Invitation envoyée à ${email.trim()}`);
  };
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  const message = `Votre accès au scanner Nina : ouvrez ce lien et choisissez votre mot de passe (valable 24 h).\n${invite.link}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.link);
      showToast("Lien copié");
    } catch {
      showToast("Copie bloquée : sélectionnez le lien");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Inviter ${invite.name}`} className="relative w-full max-w-[420px] rounded-[24px] bg-panel p-[24px] text-ink shadow-2xl">
        <button onClick={onClose} aria-label="Fermer" className="absolute top-[12px] right-[12px] flex size-[36px] items-center justify-center rounded-full hover:bg-tile">
          <X className="size-[16px]" />
        </button>
        <h2 className="pr-[32px] font-heading text-[24px] leading-[28px]">Inviter {invite.name}</h2>
        <p className="mt-[8px] text-[14px] text-ink/70">
          Envoyez-lui ce lien par message. Il y choisit son e-mail et son mot de passe, puis se connecte au scanner sur n’importe quel téléphone.
        </p>
        <p className="mt-[14px] rounded-[12px] bg-card2 px-[12px] py-[10px] font-mono text-[12.5px] break-all select-all">{invite.link}</p>
        <div className="mt-[12px] grid grid-cols-2 gap-[8px]">
          <button onClick={() => void copy()} className="flex h-[44px] items-center justify-center gap-[6px] rounded-[12px] bg-card2 text-[14px] font-semibold hover:bg-tile">
            <Copy className="size-[15px]" /> Copier le lien
          </button>
          <button
            disabled={!canShare}
            onClick={() => void navigator.share({ title: "Accès au scanner Nina", text: message }).catch(() => undefined)}
            className="flex h-[44px] items-center justify-center gap-[6px] rounded-[12px] bg-bordeaux text-[14px] font-semibold text-cream disabled:opacity-40"
          >
            <Share2 className="size-[15px]" /> Partager
          </button>
        </div>
        <form onSubmit={sendByMail} className="mt-[14px] border-t border-ink/10 pt-[14px]">
          <label htmlFor="invite-email" className="text-[13px] font-semibold">
            Ou envoyez-le par e-mail
          </label>
          <div className="mt-[6px] flex gap-[8px]">
            <input
              id="invite-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="serveur@exemple.fr"
              className="h-[44px] min-w-0 flex-1 rounded-[12px] bg-card2 px-[12px] text-[15px] outline-none focus:ring-2 focus:ring-bordeaux/40"
            />
            <button disabled={sending || !email.includes("@")} className="flex h-[44px] shrink-0 items-center gap-[6px] rounded-[12px] bg-bordeaux px-[14px] text-[14px] font-semibold text-cream disabled:opacity-40">
              <Mail className="size-[15px]" /> {sending ? "Envoi…" : "Envoyer"}
            </button>
          </div>
        </form>
        <p className="mt-[12px] text-[12.5px] text-ink/55">Valable 24 h et une seule fois. Il sert aussi à choisir un nouveau mot de passe en cas d’oubli.</p>
      </div>
    </div>
  );
}
