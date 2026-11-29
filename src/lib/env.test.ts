import { describe, expect, it } from "vitest";

import { normalizeSupabaseUrl } from "./env";

describe("normalizeSupabaseUrl", () => {
  it.each([
    "https://abc.supabase.co",
    "https://abc.supabase.co/",
    "https://abc.supabase.co/rest/v1/",
    "  https://abc.supabase.co/rest/v1  ",
  ])("turns %j into the bare project address", (input) => {
    expect(normalizeSupabaseUrl(input)).toBe("https://abc.supabase.co");
  });

  it("explains what is wrong with an invalid value", () => {
    expect(() => normalizeSupabaseUrl("abc.supabase.co")).toThrow(/should look like/);
  });
});
