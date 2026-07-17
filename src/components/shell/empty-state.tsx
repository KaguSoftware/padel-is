import type { LucideIcon } from "lucide-react";

/**
 * Empty states teach — they say what this screen is for and how to start it,
 * never "nothing here". The court-line signature appears only on the first-run
 * variant (`signature`), not on "your filter found nothing".
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  signature = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  signature?: boolean;
}) {
  return (
    <div className="grid place-items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
      {signature && <div className="court-line mb-6 h-0.5 w-24" aria-hidden="true" />}
      <Icon className="size-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="mt-4 font-display text-base font-medium">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground text-pretty">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
