import Link from "next/link";
import { getSessionContext } from "@/lib/data/session";
import { SidebarNav } from "@/components/shell/sidebar-nav";
import { MobileNav } from "@/components/shell/mobile-nav";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { UserMenu } from "@/components/shell/user-menu";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirects to /login on its own if signed out. cache()d, so the page below
  // calling it again costs nothing.
  const ctx = await getSessionContext();
  const sections = [...ctx.sections];

  return (
    <div className="flex min-h-svh">
      {/* Desktop sidebar — the second neutral layer, separating chrome from content. */}
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border bg-sidebar md:block">
        <div className="flex h-14 items-center px-5">
          <Link href="/" className="font-display text-lg font-semibold tracking-tight">
            O&apos;Padel
          </Link>
        </div>
        <SidebarNav sections={sections} isAdmin={ctx.isAdmin} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-sm">
          <MobileNav sections={sections} isAdmin={ctx.isAdmin} />
          <Link
            href="/"
            className="font-display text-base font-semibold md:hidden"
          >
            O&apos;Padel
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <UserMenu
              fullName={ctx.profile.full_name}
              email={ctx.profile.email}
              role={ctx.profile.role}
            />
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
