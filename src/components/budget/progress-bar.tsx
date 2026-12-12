import type { CategoryStatus } from "@/lib/budget/report";
import { cn } from "@/lib/utils";

const TONE: Record<CategoryStatus, string> = {
  ok: "bg-[#5cbf94]",
  warning: "bg-[#f0a43a]",
  over: "bg-destructive",
  noPlan: "bg-muted-foreground",
};

export function ProgressBar({ ratio, status }: { ratio: number | null; status: CategoryStatus }) {
  const width = ratio === null ? 100 : Math.min(ratio, 1) * 100;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-all", TONE[status])} style={{ width: `${width}%` }} />
    </div>
  );
}
