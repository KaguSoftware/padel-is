import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Next 16: searchParams is a promise.
  const { next } = await searchParams;

  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            O&apos;Padel
          </h1>
          {/* The signature: one lime court line. Login + empty states only. */}
          <div className="court-line mt-3 h-0.5 w-full" aria-hidden="true" />
          <p className="mt-3 text-sm text-muted-foreground">
            Kulüp yönetim sistemi
          </p>
        </div>

        <LoginForm next={next} />
      </div>
    </main>
  );
}
