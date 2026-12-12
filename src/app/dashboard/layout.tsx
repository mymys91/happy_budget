import { redirect } from "next/navigation";

import { DashboardNav } from "@/components/budget/dashboard-nav";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The middleware already redirects signed-out visitors; this is a second safety net.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <>
      <DashboardNav />
      {/* Bottom padding keeps content clear of the phone navigation bar. */}
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-6 pb-28 md:pb-12">{children}</div>
    </>
  );
}
