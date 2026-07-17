import type { Metadata } from "next";
import { Manrope, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Toaster } from "@/components/ui/sonner";

// Both families are the ones opadel.co already loads — see DESIGN.md.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "latin-ext"], // latin-ext carries ş/ğ/ı/İ/ö/ç/ü
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "O'Padel — Kulüp Yönetimi",
    template: "%s · O'Padel",
  },
  description: "O'Padel Sarıyer — kulüp yönetim sistemi.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning is required by next-themes: it writes the theme
    // class onto <html> before paint, which by definition differs from the SSR
    // markup. Without this React logs a hydration mismatch on every load.
    <html
      lang="tr"
      suppressHydrationWarning
      className={`${manrope.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
