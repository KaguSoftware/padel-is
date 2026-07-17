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

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Panel", icon: LayoutDashboard, section: null },
  { href: "/bookings", label: "Rezervasyonlar", icon: CalendarDays, section: "bookings" },
  { href: "/clients", label: "Üyeler", icon: Users, section: "clients" },
  { href: "/resources", label: "Kortlar & Alanlar", icon: MapPin, section: "resources" },
  { href: "/finance", label: "Finans", icon: Wallet, section: "finance" },
  { href: "/equipment", label: "Ekipman", icon: Dumbbell, section: "equipment" },
  { href: "/staff", label: "Personel", icon: UserCog, section: "staff" },
  { href: "/reports", label: "Raporlar", icon: BarChart3, section: "reports" },
];
