"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  LayoutGrid,
  MessageSquareDot,
  Store,
  Users,
  WalletCards,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { BRAND } from "./data";
import { HeaderActions } from "./header-actions";
import { Modals, Toast } from "./overlays";
import { SPRING } from "./ui";
import { withBase } from "@/lib/base-path";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/dashboard/businesses", label: "Commerces", icon: Store },
  { href: "/dashboard/loyalty", label: "Fidélité", icon: WalletCards },
  { href: "/dashboard/customers", label: "Clients", icon: Users },
  { href: "/dashboard/push-notifications", label: "Notifications", icon: MessageSquareDot },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen flex-col bg-cream px-[20px] text-ink">
      <header className="flex items-start justify-between gap-[8px] pt-[20px]">
        <Link
          href="/dashboard"
          aria-label={BRAND}
          className="flex h-[54px] shrink-0 items-center rounded-[22.4px] bg-bordeaux px-[10px] lg:px-[14px]"
        >
          <Image src={withBase("/sites/ninaapp/nina-fidelite-logo.png")} alt={`${BRAND} Fidélité`} width={1578} height={360} priority className="hidden h-[36px] w-auto lg:block" />
          <Image src={withBase("/sites/ninaapp/nina-head.png")} alt={BRAND} width={147} height={132} priority className="h-[38px] w-auto lg:hidden" />
        </Link>

        <div className="flex flex-col">
          <nav className="flex h-[54px] items-center gap-[4px] rounded-[22.4px] bg-bordeaux p-[5px]">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={label}
                  className={cn(
                    "relative flex h-[44px] items-center rounded-[17px] px-[12px] text-[14.72px] font-semibold tracking-[-0.02em] transition-colors",
                    active ? "text-cream" : "text-cream/70 hover:text-cream",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-[17px] bg-cream/15"
                      transition={SPRING}
                    />
                  )}
                  <Icon className="relative size-[20px]" strokeWidth={1.8} />
                  <AnimatePresence initial={false}>
                    {active && (
                      <motion.span
                        key="label"
                        className="relative hidden overflow-hidden whitespace-nowrap lg:block"
                        initial={{ width: 0, opacity: 0, marginLeft: 0 }}
                        animate={{ width: "auto", opacity: 1, marginLeft: 8 }}
                        exit={{ width: 0, opacity: 0, marginLeft: 0 }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </Link>
              );
            })}
          </nav>
        </div>

        <HeaderActions />
      </header>

      <main className="flex flex-1 flex-col">{children}</main>

      <footer className="flex flex-wrap justify-center gap-x-[13px] py-[20px] text-[11.5px] text-ink/48">
        <span>© 2026 {BRAND}</span>
        <a href="#">Mentions légales</a>
        <a href="#">CGU</a>
        <a href="#">CGV</a>
        <a href="#">Confidentialité</a>
      </footer>
      <Modals />
      <Toast />
    </div>
  );
}
