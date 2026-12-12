"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";

/** Adds dots while typing, so "1500000" shows as "1.500.000". The server re-parses the digits. */
function withDots(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function MoneyInput({
  defaultValue,
  onValueChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type" | "defaultValue" | "value" | "onChange"> & {
  defaultValue?: number | null;
  /** Called with the amount in VND (0 when empty) on every change, e.g. for live totals. */
  onValueChange?: (amount: number) => void;
}) {
  const [value, setValue] = useState(defaultValue ? withDots(String(defaultValue)) : "");

  return (
    <div className="relative">
      <Input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const next = withDots(e.target.value);
          setValue(next);
          onValueChange?.(Number(next.replace(/\D/g, "")) || 0);
        }}
        className="pr-10 text-right tabular-nums"
      />
      <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">
        ₫
      </span>
    </div>
  );
}
