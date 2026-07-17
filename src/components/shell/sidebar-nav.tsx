"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import type { Section } from "@/lib/types";

export function SidebarNav({
  sections,
  isAdmin,
  onNavigate,
}: {
  sections: Section[];
  isAdmin: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const granted = new Set(sections);
  const visible = NAV_ITEMS.filter(
    (item) => item.section === null || isAdmin || granted.has(item.section),
  );

  return (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="Ana menü">
      {visible.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;

        if (item.comingSoon) {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              className="flex cursor-not-allowed items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground/60"
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {/* Quiet on purpose: an unbuilt module is the least important
                  thing on the page, so it must not out-shout the live ones. */}
              <span className="ml-auto rounded-sm border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground/70">
                yakında
              </span>
            </span>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors duration-150",
              // Active = full tinted shape, never a side-stripe.
              active
                ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
