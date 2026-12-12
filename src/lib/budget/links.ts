import { isAsset, type Asset } from "@/lib/invest/assets";

/**
 * What an expense can pay for: a savings goal or an investment holding.
 * In forms it travels as one select value: "goal:<id>" or "invest:<asset>:<company>".
 */
export type LinkTarget = { kind: "goal"; goalId: string } | { kind: "invest"; asset: Asset; company: string };

export type LinkOptions = {
  goals: { id: string; name: string }[];
  holdings: { asset: Asset; company: string }[];
};

export function encodeLink(target: LinkTarget): string {
  return target.kind === "goal" ? `goal:${target.goalId}` : `invest:${target.asset}:${target.company}`;
}

/** Reads a select value back. "" means no link; anything malformed is null. */
export function parseLink(value: string): LinkTarget | "none" | null {
  if (value === "") return "none";
  const [kind, ...rest] = value.split(":");
  if (kind === "goal" && rest.length === 1 && rest[0]) return { kind: "goal", goalId: rest[0] };
  if (kind === "invest" && rest.length >= 2) {
    const [asset, ...name] = rest;
    const company = name.join(":").trim(); // company names may contain ":"
    if (isAsset(asset) && company) return { kind: "invest", asset, company };
  }
  return null;
}
