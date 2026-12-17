/** Placeholder while a dashboard page loads, so taps feel instant on slow phones. */
export default function DashboardLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-2">
        <div className="h-8 w-48 rounded-xl bg-muted" />
        <div className="h-4 w-72 max-w-full rounded-xl bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-3xl bg-muted" />
        ))}
      </div>
      <div className="h-64 rounded-3xl bg-muted" />
    </div>
  );
}
