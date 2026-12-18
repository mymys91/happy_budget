"use client";

import Link, { useLinkStatus } from "next/link";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * "‹" / "›" button of the month switcher.
 * The neighbouring month is prefetched as soon as the button is on screen, so a tap shows it at once.
 * If the tap still has to wait for the server, the arrow turns into a spinner so it never looks frozen.
 */
export function MonthArrow({ href, label, direction }: { href: string; label: string; direction: "previous" | "next" }) {
  return (
    <Button asChild variant="outline" size="icon" aria-label={label}>
      <Link href={href} prefetch>
        <ArrowIcon direction={direction} />
      </Link>
    </Button>
  );
}

/** Must sit inside the <Link>: useLinkStatus reads the state of its closest parent link. */
function ArrowIcon({ direction }: { direction: "previous" | "next" }) {
  const { pending } = useLinkStatus();
  if (pending) return <LoaderCircle className="animate-spin" />;
  return direction === "previous" ? <ChevronLeft /> : <ChevronRight />;
}
