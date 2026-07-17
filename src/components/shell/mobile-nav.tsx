"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SidebarNav } from "./sidebar-nav";
import type { Section } from "@/lib/types";

export function MobileNav({
  sections,
  isAdmin,
}: {
  sections: Section[];
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Menüyü aç"
        >
          <Menu className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-sidebar p-0">
        <SheetHeader className="border-b border-sidebar-border px-5 py-4">
          <SheetTitle className="font-display text-left text-lg font-semibold">
            O&apos;Padel
          </SheetTitle>
        </SheetHeader>
        {/* Closing on navigate matters: without it the sheet stays open over the
            page the user just asked for. */}
        <SidebarNav
          sections={sections}
          isAdmin={isAdmin}
          onNavigate={() => setOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
