"use client";

import { Archive, ArchiveRestore, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useActionTransition } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

// Icons are chosen by name: server pages cannot pass components (functions) to client components.
const ICONS = { trash: Trash2, archive: Archive, restore: ArchiveRestore } as const;

/** Small icon button that asks first, then runs a server action (delete, hide…). */
export function ConfirmActionButton({
  action,
  label,
  confirmText,
  icon,
  className,
}: {
  action: () => Promise<unknown>;
  label: string;
  /** Leave out to run without asking. */
  confirmText?: string;
  icon: keyof typeof ICONS;
  className?: string;
}) {
  const [isPending, startTransition] = useActionTransition();
  const Icon = ICONS[icon];

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      disabled={isPending}
      className={cn("size-8 shrink-0 text-muted-foreground hover:text-destructive", className)}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        startTransition(async () => {
          await action();
        });
      }}
    >
      <Icon />
    </Button>
  );
}
