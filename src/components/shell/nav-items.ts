import {
  LayoutDashboard,
  Users,
  CalendarDays,
  MapPin,
  Wallet,
  Dumbbell,
  UserCog,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import type { Section } from "@/lib/types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** null = always visible (the dashboard). Otherwise gated by this section. */
  section: Section | null;
  /** Not built yet — rendered as a disabled "yakında" row so partial scope is obvious. */
  comingSoon?: boolean;
};

// SCOPE(P1): only Panel + Üyeler are real. GROWS LATER -> each item below loses
// its comingSoon flag as its module lands. See HANDOFF.md's scope ledger.
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Panel", icon: LayoutDashboard, section: null },
  { href: "/clients", label: "Üyeler", icon: Users, section: "clients" },
  {
    href: "/bookings",
    label: "Rezervasyonlar",
    icon: CalendarDays,
    section: "bookings",
    comingSoon: true,
  },
  {
    href: "/resources",
    label: "Kortlar & Alanlar",
    icon: MapPin,
    section: "resources",
    comingSoon: true,
  },
  {
    href: "/finance",
    label: "Finans",
    icon: Wallet,
    section: "finance",
    comingSoon: true,
  },
  {
    href: "/equipment",
    label: "Ekipman",
    icon: Dumbbell,
    section: "equipment",
    comingSoon: true,
  },
  {
    href: "/staff",
    label: "Personel",
    icon: UserCog,
    section: "staff",
    comingSoon: true,
  },
  {
    href: "/reports",
    label: "Raporlar",
    icon: BarChart3,
    section: "reports",
    comingSoon: true,
  },
];
