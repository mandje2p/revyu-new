"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutGrid, LogOut, MessageSquareDot, Settings, Store, Users, WalletCards } from "lucide-react";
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

/**
 * Left sidebar on large screens, like the Nina admin: logo, pages, then the account at the bottom.
 * It shows icons only and opens while the mouse is over it (or the keyboard is in it), over the
 * page so nothing moves underneath; it closes when the mouse leaves.
 */
export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { owner } = useDashboard();
  const [open, setOpen] = useState(false);
  const collapsed = !open;
  // Short delays: crossing the bar on the way elsewhere doesn't open it, and a brief slip out doesn't close it.
  const timer = useRef<number>();
  const later = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const initial = (owner.firstName[0] ?? owner.email[0] ?? "?").toUpperCase();
  const roundBtn = "flex size-[44px] shrink-0 items-center justify-center rounded-full bg-cream/12 text-cream transition-colors hover:bg-cream/22";

  return (
    <aside
      className={cn("sticky top-0 z-40 h-screen w-[112px] shrink-0", className)}
      onMouseEnter={() => later(true, 80)}
      onMouseLeave={() => later(false, 150)}
      onFocus={() => later(true, 0)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && later(false, 0)}
    >
      <div
        className={cn(
          "absolute top-[16px] bottom-[16px] left-[16px] overflow-hidden rounded-[30px] bg-bordeaux p-[16px] text-cream transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "w-[300px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)]" : "w-[96px]",
        )}
      >
        {/* Fixed width inside: while the bar slides, the content is uncovered rather than squeezed. */}
        <div className={cn("flex h-full flex-col", open ? "w-[268px]" : "w-[64px]")}>
          <div className={cn("mb-[22px] flex h-[56px] items-center", collapsed ? "justify-center" : "pl-[6px]")}>
            <Link href="/dashboard" aria-label="Nina Fidélité" className="flex items-center">
              {collapsed ? (
                <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="Nina Fidélité" width={147} height={132} priority className="nina-head-wiggle h-[52px] w-auto" />
              ) : (
                <NinaFideliteLogo priority className="h-[56px]" />
              )}
            </Link>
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
      </div>
    </aside>
  );
}
