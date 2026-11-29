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
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type" | "defaultValue" | "value" | "onChange"> & {
  defaultValue?: number | null;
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
        onChange={(e) => setValue(withDots(e.target.value))}
        className="pr-10 text-right tabular-nums"
      />
      <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">
        ₫
      </span>
    </div>
  );
}
