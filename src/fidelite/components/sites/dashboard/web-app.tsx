"use client";

import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";
import { withBase } from "@/lib/base-path";

// The scanner as a web app: added to the phone's home screen, it opens full screen with Nina's icon.
// fidelite.html belongs to Nina, so the page adds its own manifest and iPhone tags while it is open.

type InstallPrompt = Event & { prompt: () => Promise<void> };

const TIP_KEY = "fideliteInstallTipHidden";

function setHead(tag: "link" | "meta", attrs: Record<string, string>) {
  const key = tag === "link" ? `link[rel="${attrs.rel}"]` : `meta[name="${attrs.name}"]`;
  const existing = document.head.querySelector<HTMLElement>(key);
  const el = existing ?? document.createElement(tag);
  const before = existing ? Object.fromEntries(Object.keys(attrs).map((k) => [k, existing.getAttribute(k)])) : null;
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  if (!existing) document.head.appendChild(el);
  // Undo on leaving the page: the dashboard is not part of the web app.
  return () => {
    if (!before) return el.remove();
    Object.entries(before).forEach(([k, v]) => (v === null ? el.removeAttribute(k) : el.setAttribute(k, v)));
  };
}

export const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
// Inside the Nina Scanner iPhone app there is nothing to install.
export const inNativeApp = () => Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

/** Makes the current page installable as « Nina Scanner » and remembers the browser's install prompt. */
export function useWebApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const undo = [
      setHead("link", { rel: "manifest", href: withBase("/sites/app/scanner.webmanifest") }),
      setHead("link", { rel: "apple-touch-icon", href: withBase("/sites/app/icone-180.png") }),
      setHead("meta", { name: "apple-mobile-web-app-capable", content: "yes" }),
      setHead("meta", { name: "mobile-web-app-capable", content: "yes" }),
      setHead("meta", { name: "apple-mobile-web-app-title", content: "Nina Scanner" }),
      setHead("meta", { name: "apple-mobile-web-app-status-bar-style", content: "default" }),
      setHead("meta", { name: "theme-color", content: "#fbf4eb" }),
    ];
    const keep = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", keep);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      undo.forEach((u) => u());
    };
  }, []);
  return prompt;
}

/** « Ajoutez le scanner à l'écran d'accueil », on phones only, until it is installed or dismissed. */
export function InstallTip({ prompt }: { prompt: InstallPrompt | null }) {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    let hidden = false;
    try {
      hidden = localStorage.getItem(TIP_KEY) === "1";
    } catch {
      // Storage blocked: the tip shows, and can still be closed for this visit.
    }
    const phone = window.matchMedia("(pointer: coarse)").matches;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setShow(phone && !hidden && !standalone() && !inNativeApp());
  }, []);
  if (!show) return null;

  const hide = () => {
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
      // Private mode: hidden for this visit only.
    }
    setShow(false);
  };

  return (
    <aside className="relative mb-[12px] flex items-center gap-[12px] rounded-[20px] bg-panel p-[12px] pr-[44px]">
      <img src={withBase("/sites/app/icone-180.png")} alt="" className="size-[48px] shrink-0 rounded-[12px]" />
      <div className="min-w-0 text-[13.5px] leading-[18px]">
        <p className="font-semibold">Gardez le scanner sur votre écran d’accueil</p>
        {prompt ? (
          <button
            onClick={async () => {
              await prompt.prompt();
              hide();
            }}
            className="mt-[6px] h-[34px] rounded-[10px] bg-bordeaux px-[12px] text-[13px] font-semibold text-cream"
          >
            Installer Nina Scanner
          </button>
        ) : ios ? (
          <p className="mt-[2px] text-ink/65">
            Touchez <Share className="inline size-[14px] align-[-2px]" aria-label="Partager" /> puis « Sur l’écran d’accueil ».
          </p>
        ) : (
          <p className="mt-[2px] text-ink/65">Menu du navigateur, puis « Ajouter à l’écran d’accueil ».</p>
        )}
      </div>
      <button onClick={hide} aria-label="Fermer" className="absolute top-[8px] right-[8px] flex size-[32px] items-center justify-center rounded-full text-ink/55 hover:bg-tile">
        <X className="size-[16px]" />
      </button>
    </aside>
  );
}
