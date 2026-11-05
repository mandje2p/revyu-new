"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, LogOut, MessageSquareDot, Settings, Store, Users, WalletCards } from "lucide-react";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";
import { NinaFideliteLogo } from "./nina-logo";
import { useDashboard } from "./store";

export const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutGrid },
  { href: "/dashboard/businesses", label: "Commerces", icon: Store },
  { href: "/dashboard/loyalty", label: "Programmes", icon: WalletCards },
  { href: "/dashboard/customers", label: "Clients", icon: Users },
  { href: "/dashboard/push-notifications", label: "Notifications", icon: MessageSquareDot },
];

const COLLAPSED_KEY = "fidelite-sidebar-collapsed";

/**
 * Left sidebar on large screens, like the Nina admin: logo, pages, then the account at the bottom.
 * It folds down to icons only; the choice is remembered in this browser. Pressing a button or a
 * link in the page folds it too, to give the page more room.
 */
export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { owner } = useDashboard();
  const [collapsed, setCollapsed] = useState(false);
  const aside = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {
      // Storage blocked (private window): keep it open.
    }
  }, []);
  const remember = (folded: boolean) => {
    try {
      localStorage.setItem(COLLAPSED_KEY, folded ? "1" : "0");
    } catch {
      // Not remembered, it still folds.
    }
  };
  const toggle = () =>
    setCollapsed((c) => {
      remember(!c);
      return !c;
    });

  useEffect(() => {
    if (collapsed) return;
    // On « click », after the page has handled it: folding on press would slide the page left
    // before the release, and the button would no longer be under the cursor.
    const onPress = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || aside.current?.contains(target)) return;
      if (!target.closest('button, a, input, select, textarea, label, [role="button"], [role="tab"]')) return;
      setCollapsed(true);
      remember(true);
    };
    document.addEventListener("click", onPress);
    return () => document.removeEventListener("click", onPress);
  }, [collapsed]);

  const initial = (owner.firstName[0] ?? owner.email[0] ?? "?").toUpperCase();
  const roundBtn = "flex size-[44px] shrink-0 items-center justify-center rounded-full bg-cream/12 text-cream transition-colors hover:bg-cream/22";

  return (
    <aside ref={aside} className={cn("sticky top-0 h-screen shrink-0 p-[16px] pr-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", collapsed ? "w-[112px]" : "w-[316px]", className)}>
      <div className="flex h-full flex-col rounded-[30px] bg-bordeaux p-[16px] text-cream">
        <div className={cn("mb-[22px] flex items-center", collapsed ? "flex-col gap-[16px]" : "justify-between gap-[8px] pl-[6px]")}>
          <Link href="/dashboard" aria-label="Nina Fidélité" className="flex items-center">
            {collapsed ? (
              <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="Nina Fidélité" width={147} height={132} priority className="nina-head-wiggle h-[52px] w-auto" />
            ) : (
              <NinaFideliteLogo priority className="h-[56px]" />
            )}
          </Link>
          <button type="button" onClick={toggle} aria-label={collapsed ? "Ouvrir le menu" : "Réduire le menu"} className={cn(roundBtn, "size-[40px]")}>
            {collapsed ? <ChevronRight className="size-[18px]" /> : <ChevronLeft className="size-[18px]" />}
          </button>
        </div>

        <nav className="flex flex-col gap-[8px]">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                title={collapsed ? label : undefined}
                className={cn(
                  "flex h-[52px] items-center gap-[12px] rounded-full text-[16px] font-semibold transition-colors",
                  collapsed ? "justify-center" : "px-[18px]",
                  active ? "bg-cream text-bordeaux" : "text-cream hover:bg-cream/10",
                )}
              >
                <Icon className="size-[21px] shrink-0" strokeWidth={1.8} />
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-[10px]">
          {collapsed ? (
            <div className="flex flex-col items-center gap-[10px]">
              <span className="flex size-[48px] items-center justify-center rounded-full bg-cream font-heading text-[18px] text-bordeaux">{initial}</span>
              <button type="button" onClick={() => router.push("/dashboard/profile")} aria-label="Mon profil" className={roundBtn}>
                <Settings className="size-[18px]" />
              </button>
              <button type="button" onClick={() => window.location.assign("/dashboard")} aria-label="Retour à Nina" className={roundBtn}>
                <LogOut className="size-[18px]" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-[12px] rounded-[22px] bg-cream/10 p-[12px]">
                <span className="flex size-[48px] shrink-0 items-center justify-center rounded-full bg-cream font-heading text-[18px] text-bordeaux">{initial}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold">{owner.firstName || "Mon compte"}</span>
                  <span className="block truncate text-[12.5px] text-cream/65">{owner.email || "E-mail non renseigné"}</span>
                </span>
                <button type="button" onClick={() => router.push("/dashboard/profile")} aria-label="Mon profil" className="flex size-[36px] shrink-0 items-center justify-center rounded-full text-cream/80 hover:bg-cream/12 hover:text-cream">
                  <Settings className="size-[18px]" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => window.location.assign("/dashboard")}
                className="flex h-[48px] items-center gap-[10px] rounded-full bg-cream/10 px-[18px] text-[14.5px] font-semibold hover:bg-cream/18"
              >
                <LogOut className="size-[18px]" /> Retour à Nina
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
