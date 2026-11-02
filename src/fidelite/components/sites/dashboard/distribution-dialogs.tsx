"use client";

import { AnimatePresence, motion } from "motion/react";
import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, Link2, Mail, MessageCircle, Printer, QrCode, Share2, Smartphone, X } from "lucide-react";
import { RealQr } from "./qr-mock";
import { publicUrl, withBase } from "@/lib/base-path";

// The three ways to hand out a programme (Distribution tab), each in its own
// dialog like the source: QR code & printing, share link, NFC tag.

export type DistributionKind = "qr" | "link" | "nfc";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API blocked: fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function UrlRow({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <div className="flex items-center gap-[6px] rounded-[12px] bg-cream px-[10px] py-[8px]">
      <span className="min-w-0 flex-1 truncate font-mono text-[12px] select-all">{url}</span>
      <button
        type="button"
        aria-label="Copier le lien"
        onClick={async () => {
          const ok = await copyText(url);
          setState(ok ? "copied" : "failed");
          setTimeout(() => setState("idle"), 2000);
        }}
        className="flex h-[28px] shrink-0 items-center gap-[4px] rounded-[8px] px-[7px] text-[12px] font-semibold hover:bg-tile"
      >
        {state === "copied" ? <Check className="size-[14px] text-green" /> : <Copy className="size-[14px]" />}
        {state === "copied" ? "Copié" : state === "failed" ? "Sélectionnez le lien" : ""}
      </button>
    </div>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-[18px] bg-card2 p-[12px]">
      <div className="mb-[10px] flex items-center gap-[8px]">
        <span className="flex size-[30px] items-center justify-center rounded-[9px] bg-orange/14 text-orange [&_svg]:size-[16px]">{icon}</span>
        <span className="text-[14px] font-semibold">{title}</span>
      </div>
      {children}
    </div>
  );
}

async function downloadQr(url: string, fileName: string) {
  const png = await QRCode.toDataURL(url, { width: 1024, margin: 2, color: { dark: "#201e1d", light: "#ffffff" } });
  const a = document.createElement("a");
  a.href = png;
  a.download = fileName;
  a.click();
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "programme";

export function DistributionDialog({
  kind,
  onClose,
  programName,
  businessName,
  passId,
}: {
  kind: DistributionKind | null;
  onClose: () => void;
  programName: string;
  businessName: string;
  passId: string;
}) {
  useEffect(() => {
    if (!kind) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kind, onClose]);

  // Nothing on first render (server and browser alike); the dialog opens on a click.
  if (!kind || typeof window === "undefined") return null;
  const url = publicUrl(`/rejoindre/${passId}`);
  const message = `Rejoignez le programme de fidélité ${programName}${businessName ? ` de ${businessName}` : ""} : ${url}`;
  const title = kind === "qr" ? "QR code & impression" : kind === "link" ? "Lien de partage" : "Tag NFC";

  return createPortal(
    <AnimatePresence>
      {kind && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e: React.MouseEvent) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="w-full max-w-[560px] rounded-[21.6px] bg-panel p-[18px] text-ink shadow-2xl"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            <div className="mb-[14px] flex items-center justify-between">
              <h2 className="font-heading text-[22px]">{title}</h2>
              <button onClick={onClose} aria-label="Fermer" className="flex size-[32px] items-center justify-center rounded-full hover:bg-tile">
                <X className="size-[16px]" />
              </button>
            </div>

            {kind === "qr" && (
              <Section icon={<QrCode />} title="QR code & impression">
                <div className="grid grid-cols-2 gap-[8px]">
                  <div className="flex flex-col items-center justify-center rounded-[14px] bg-cream p-[14px] text-center">
                    <span className="rounded-[10px] bg-white p-[8px] shadow-sm">
                      <RealQr value={url} className="size-[96px]" />
                    </span>
                    <p className="mt-[8px] text-[14px] font-semibold">{programName}</p>
                    <p className="text-[12px] text-ink/55">{businessName || "Mon commerce"}</p>
                  </div>
                  <a
                    href={withBase(`/affiche/${passId}`)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-col items-center justify-center gap-[8px] rounded-[14px] bg-cream p-[14px] text-center hover:bg-tile/60"
                  >
                    <span className="flex size-[64px] items-center justify-center rounded-[14px] bg-panel">
                      <Printer className="size-[26px] text-ink/60" />
                    </span>
                    <span className="text-[12.5px] font-semibold text-ink/65">Affiche A4 à imprimer</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void downloadQr(url, `qr-${slug(programName)}.png`)}
                    className="flex h-[38px] items-center justify-center gap-[6px] rounded-[11px] bg-cream text-[13px] font-semibold hover:bg-tile"
                  >
                    <Download className="size-[14px]" /> Télécharger le QR code
                  </button>
                  <a
                    href={withBase(`/affiche/${passId}`)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-[38px] items-center justify-center gap-[6px] rounded-[11px] bg-cream text-[13px] font-semibold hover:bg-tile"
                  >
                    <Printer className="size-[14px]" /> Télécharger l’affiche
                  </a>
                </div>
              </Section>
            )}

            {kind === "link" && (
              <Section icon={<Link2 />} title="Lien de partage">
                <UrlRow url={url} />
                <div className="mt-[10px] flex flex-wrap gap-[6px]">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-[32px] items-center gap-[5px] rounded-[9px] bg-cream px-[10px] text-[12.5px] font-semibold hover:bg-tile"
                  >
                    <MessageCircle className="size-[14px]" /> WhatsApp
                  </a>
                  <a
                    href={`mailto:?subject=${encodeURIComponent(`Votre carte de fidélité ${programName}`)}&body=${encodeURIComponent(message)}`}
                    className="flex h-[32px] items-center gap-[5px] rounded-[9px] bg-cream px-[10px] text-[12.5px] font-semibold hover:bg-tile"
                  >
                    <Mail className="size-[14px]" /> E-mail
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      if (navigator.share) await navigator.share({ title: programName, text: message, url }).catch(() => null);
                      else await copyText(url);
                    }}
                    className="flex h-[32px] items-center gap-[5px] rounded-[9px] bg-cream px-[10px] text-[12.5px] font-semibold hover:bg-tile"
                  >
                    <Share2 className="size-[14px]" /> Partager
                  </button>
                </div>
              </Section>
            )}

            {kind === "nfc" && (
              <Section icon={<Smartphone />} title="Tag NFC">
                <p className="mb-[8px] text-[13px] text-ink/65">Programmez un sticker NFC avec cette adresse pour que vos clients rejoignent le programme d’un simple contact.</p>
                <UrlRow url={url} />
                <ol className="mt-[10px] space-y-[3px] text-[12.5px] text-ink/60">
                  <li>1. Prenez un tag NFC compatible (NTAG213 ou plus).</li>
                  <li>2. Écrivez cette adresse dans le tag (app « NFC Tools » par exemple).</li>
                  <li>3. Vos clients approchent leur téléphone pour rejoindre le programme.</li>
                </ol>
              </Section>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
