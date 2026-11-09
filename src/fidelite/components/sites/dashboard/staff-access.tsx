"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, QrCode, Trash2, X } from "lucide-react";
import { RealQr } from "./qr-mock";
import { useDashboard } from "./store";
import { Badge, Panel, PanelTitle } from "./ui";
import { apiFetch } from "@/lib/api";
import { publicUrl } from "@/lib/base-path";

type Staff = { id: string; name: string; connected: boolean; createdAt: string };
type Shown = { name: string; code: string; expires: number };

/** Waiters: a personal QR code opens a scanner-only access on their phone, no account or password. */
export function StaffAccess() {
  const { showToast } = useDashboard();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [name, setName] = useState("");
  const [shown, setShown] = useState<Shown | null>(null);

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
        Chaque serveur scanne son QR code et accède au scanner, sans compte ni mot de passe. Il ne voit ni le tableau de bord, ni les statistiques, ni les e-mails des clients.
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
                <span className="block text-[12px] text-ink/60">{s.connected ? "Téléphone connecté" : "Pas encore connecté"}</span>
              </span>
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
