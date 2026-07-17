import { cn } from "@/lib/utils";
import { CLIENT_STATUS_LABELS, type ClientStatus } from "@/lib/types";

// `active` is ~85% of rows, so painting it lime made the most ordinary state the
// loudest thing on the screen — the exact "if everything is highlighted, nothing
// is" failure DESIGN.md warns about. Normal is quiet; only the states that need
// a human decision (blocked) carry colour.
const STYLES: Record<ClientStatus, string> = {
  active: "bg-muted text-foreground",
  inactive: "bg-muted text-muted-foreground",
  blocked: "bg-destructive/12 text-destructive",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ClientStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        STYLES[status],
        className,
      )}
    >
      {CLIENT_STATUS_LABELS[status]}
    </span>
  );
}
